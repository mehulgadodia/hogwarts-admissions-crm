"""Request dependencies: session lookup, CSRF, capability checks."""

from __future__ import annotations

import os
import sqlite3

from fastapi import Cookie, Depends, Header, HTTPException, Request, status

from .audit import record_denied
from .db import get_db
from .security import Actor, SESSION_TTL, can, fingerprint, now_iso

COOKIE_NAME = "crm_session"
UNSAFE_METHODS = {"POST", "PATCH", "PUT", "DELETE"}


def get_actor(
    request: Request,
    crm_session: str | None = Cookie(default=None),
    conn: sqlite3.Connection = Depends(get_db),
) -> Actor:
    if not crm_session:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not signed in")

    row = conn.execute(
        "SELECT s.token_fp, s.csrf_token, s.expires_at, u.id, u.name, u.email, u.role, u.is_active"
        " FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_fp = ?",
        (fingerprint(crm_session),),
    ).fetchone()

    if row is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session expired")
    if row["expires_at"] <= now_iso():
        conn.execute("DELETE FROM sessions WHERE token_fp = ?", (row["token_fp"],))
        conn.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session expired")
    if not row["is_active"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account disabled")

    actor = Actor(
        id=row["id"],
        name=row["name"],
        email=row["email"],
        role=row["role"],
        session_fp=row["token_fp"],
        csrf_token=row["csrf_token"],
    )

    if request.method in UNSAFE_METHODS:
        supplied = request.headers.get("x-csrf-token", "")
        if not supplied or supplied != actor.csrf_token:
            record_denied(conn, actor, f"{request.method} {request.url.path}", "csrf", "csrf token mismatch")
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid CSRF token")

    return actor


def require(capability: str):
    """Dependency factory: deny by default, and log every denial."""

    def dependency(
        actor: Actor = Depends(get_actor),
        conn: sqlite3.Connection = Depends(get_db),
    ) -> Actor:
        if not can(actor.role, capability):
            record_denied(
                conn,
                actor,
                f"capability:{capability}",
                "endpoint",
                f"role {actor.role} lacks {capability}",
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role {actor.role} cannot perform {capability}",
            )
        return actor

    return dependency


TRUST_PROXY = os.environ.get("CRM_TRUST_PROXY", "").strip().lower() in ("1", "true", "yes", "on")


def client_ip(request: Request) -> str:
    """The address the rate limiters key on.

    X-Forwarded-For is only honoured when CRM_TRUST_PROXY is set, i.e. when the
    app really runs behind a reverse proxy that overwrites the header. Trusting
    it unconditionally would let any caller rotate the header and walk straight
    past the per-IP sign-in limit.
    """
    if TRUST_PROXY:
        forwarded = request.headers.get("x-forwarded-for", "")
        if forwarded:
            return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"
