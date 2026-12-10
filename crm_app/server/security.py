"""Authentication, authorisation, masking, rate limiting and headers.

The security model enforces the P1-P9 properties:
deny by default, READ != WRITE, no implicit trust of the client, masking of PII,
append-only audit. Everything here is enforced server-side; the UI only reflects it.
"""

from __future__ import annotations

import hashlib
import hmac
import re
import secrets
import threading
import time
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

PBKDF2_ROUNDS = 240_000
SESSION_TTL = timedelta(hours=8)

# --------------------------------------------------------------------------- #
# Roles and capabilities (deny by default)
# --------------------------------------------------------------------------- #

ROLES = ("dean", "verifier", "counselor")

ROLE_LABELS = {
    "dean": "Dean / Management",
    "verifier": "Verification Officer",
    "counselor": "Admissions Counselor",
}

CAPABILITIES: dict[str, set[str]] = {
    "dean": {
        "students.read", "students.read_all", "students.write", "students.create",
        "pii.unmask", "documents.verify", "fees.read", "fees.write",
        "tickets.read", "tickets.write", "metrics.read", "audit.read", "users.manage",
    },
    "verifier": {
        "students.read", "students.read_all", "documents.verify",
        "fees.read", "tickets.read", "metrics.read",
    },
    "counselor": {
        "students.read", "students.write", "students.create",
        "fees.read", "tickets.read", "tickets.write", "metrics.read",
    },
}


def can(role: str, capability: str) -> bool:
    """Deny by default: unknown role or unknown capability is False."""
    return capability in CAPABILITIES.get(role, set())


# --------------------------------------------------------------------------- #
# Passwords and tokens
# --------------------------------------------------------------------------- #

def hash_password(password: str, salt_hex: str | None = None) -> tuple[str, str]:
    salt = bytes.fromhex(salt_hex) if salt_hex else secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, PBKDF2_ROUNDS)
    return digest.hex(), salt.hex()


def verify_password(password: str, salt_hex: str, expected_hash: str) -> bool:
    digest, _ = hash_password(password, salt_hex)
    return hmac.compare_digest(digest, expected_hash)


def new_token() -> str:
    return secrets.token_urlsafe(32)


def fingerprint(token: str) -> str:
    """Only a SHA-256 fingerprint of a session token is stored, never the token."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def session_expiry() -> str:
    return (datetime.now(timezone.utc) + SESSION_TTL).isoformat(timespec="seconds")


# --------------------------------------------------------------------------- #
# PII masking
# --------------------------------------------------------------------------- #

_EMAIL_RE = re.compile(r"([^@\s]{1,3})[^@\s]*(@[^\s]+)")


def mask_email(value: str) -> str:
    if not value or "@" not in value:
        return "***"
    return _EMAIL_RE.sub(lambda m: m.group(1) + "***" + m.group(2), value)


def mask_phone(value: str) -> str:
    digits = re.sub(r"\D", "", value or "")
    if len(digits) < 5:
        return "***"
    return "+" + digits[:2] + "*" * (len(digits) - 5) + digits[-3:]


_PII_PATTERNS = [
    (re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+"), "[email]"),
    (re.compile(r"\+?\d[\d\s-]{8,}\d"), "[phone]"),
]


def scrub(text: str) -> str:
    """Strip PII from free text before it is written to the audit log."""
    out = text or ""
    for pattern, replacement in _PII_PATTERNS:
        out = pattern.sub(replacement, out)
    return out[:400]


# --------------------------------------------------------------------------- #
# Rate limiting (in-process, per key)
# --------------------------------------------------------------------------- #

class RateLimiter:
    """Sliding-window limiter. Good enough for a single-process demo deployment."""

    def __init__(self) -> None:
        self._hits: dict[str, list[float]] = {}
        self._lock = threading.Lock()

    def allow(self, key: str, limit: int, window_seconds: int) -> bool:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            hits = [t for t in self._hits.get(key, []) if t > cutoff]
            if len(hits) >= limit:
                self._hits[key] = hits
                return False
            hits.append(now)
            self._hits[key] = hits
            return True

    def reset(self, key: str) -> None:
        with self._lock:
            self._hits.pop(key, None)


login_limiter = RateLimiter()
api_limiter = RateLimiter()


# --------------------------------------------------------------------------- #
# Response headers
# --------------------------------------------------------------------------- #

CSP = (
    "default-src 'self'; "
    "script-src 'self'; "
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
    "font-src 'self' https://fonts.gstatic.com; "
    "img-src 'self' data:; "
    "connect-src 'self'; "
    "frame-ancestors 'none'; "
    "base-uri 'none'; "
    "form-action 'self'; "
    "object-src 'none'"
)

SECURITY_HEADERS = {
    "Content-Security-Policy": CSP,
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Cache-Control": "no-store",
}


@dataclass(frozen=True)
class Actor:
    id: str
    name: str
    email: str
    role: str
    session_fp: str
    csrf_token: str

    @property
    def role_label(self) -> str:
        return ROLE_LABELS.get(self.role, self.role)
