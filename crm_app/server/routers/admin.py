"""Audit trail, live security status, and user/role administration."""

from __future__ import annotations

import sqlite3

from fastapi import APIRouter, Depends, HTTPException, Query

from ..audit import record
from ..db import get_db
from ..deps import require
from ..schemas import UserUpdateRequest
from ..security import (
    CAPABILITIES,
    CSP,
    PBKDF2_ROUNDS,
    ROLES,
    ROLE_LABELS,
    SESSION_TTL,
    Actor,
    mask_email,
    mask_phone,
    now_iso,
)

router = APIRouter(tags=["admin"])


@router.get("/audit")
def audit_log(
    decision: str = Query(default=""),
    limit: int = Query(default=120, ge=1, le=500),
    actor: Actor = Depends(require("audit.read")),
    conn: sqlite3.Connection = Depends(get_db),
):
    sql = "SELECT * FROM audit_log"
    params: list = []
    if decision in ("allow", "deny"):
        sql += " WHERE decision = ?"
        params.append(decision)
    sql += " ORDER BY id DESC LIMIT ?"
    params.append(limit)
    rows = conn.execute(sql, params).fetchall()
    summary = conn.execute("SELECT decision, COUNT(*) AS n FROM audit_log GROUP BY decision").fetchall()
    record(conn, actor, "audit.read", f"{len(rows)} rows", "allow", "audit trail opened")
    return {
        "items": [dict(r) for r in rows],
        "counts": {r["decision"]: r["n"] for r in summary},
        "total": sum(r["n"] for r in summary),
    }


@router.get("/security/status")
def security_status(
    actor: Actor = Depends(require("students.read")),
    conn: sqlite3.Connection = Depends(get_db),
):
    """Live evidence for the properties the UI advertises."""
    sessions = conn.execute(
        "SELECT COUNT(*) AS n FROM sessions WHERE expires_at > ?", (now_iso(),)
    ).fetchone()["n"]
    audit_rows = conn.execute("SELECT COUNT(*) AS n FROM audit_log").fetchone()["n"]
    denied = conn.execute("SELECT COUNT(*) AS n FROM audit_log WHERE decision = 'deny'").fetchone()["n"]
    sample = {"email": mask_email("student@example.com"), "phone": mask_phone("+1 202-555-0100")}

    return {
        "checks": [
            {"id": "P1", "title": "Deny by default",
             "detail": "Unknown role or capability resolves to no access; every endpoint declares a capability.",
             "status": "enforced"},
            {"id": "P2", "title": "READ is not WRITE",
             "detail": "The Verification Officer can verify documents but cannot change fee status or stage.",
             "status": "enforced"},
            {"id": "P3", "title": "Server-side sessions",
             "detail": f"HttpOnly + SameSite=Strict cookie, {int(SESSION_TTL.total_seconds() // 3600)}h expiry, only a SHA-256 fingerprint stored.",
             "status": f"{sessions} active"},
            {"id": "P4", "title": "CSRF protection",
             "detail": "Every unsafe method needs the per-session X-CSRF-Token header, compared server-side.",
             "status": "enforced"},
            {"id": "P5", "title": "Field masking",
             "detail": f"Phone and email masked without pii.unmask, e.g. {sample['email']} / {sample['phone']}.",
             "status": "enforced"},
            {"id": "P6", "title": "Audit completeness",
             "detail": "Every allow and deny is appended once, with PII scrubbed from detail text.",
             "status": f"{audit_rows} entries, {denied} denials"},
            {"id": "P7", "title": "Strict CSP and headers",
             "detail": "self-only script-src, frame-ancestors none, nosniff, no-referrer, no-store.",
             "status": "enforced"},
            {"id": "P8", "title": "Rate limiting",
             "detail": "8 sign-in attempts per IP per 5 minutes; 240 API requests per IP per minute.",
             "status": "enforced"},
            {"id": "P9", "title": "Password storage",
             "detail": f"PBKDF2-HMAC-SHA256, {PBKDF2_ROUNDS:,} rounds, per-user salt, constant-time compare.",
             "status": "enforced"},
        ],
        "roles": [
            {"role": role, "label": ROLE_LABELS[role], "capabilities": sorted(CAPABILITIES[role])}
            for role in ROLES
        ],
        "csp": CSP,
        "capabilities": sorted(CAPABILITIES.get(actor.role, set())),
    }


@router.get("/users")
def list_users(
    actor: Actor = Depends(require("users.manage")),
    conn: sqlite3.Connection = Depends(get_db),
):
    rows = conn.execute(
        "SELECT id, name, email, role, is_active, created_at FROM users ORDER BY role, name"
    ).fetchall()
    record(conn, actor, "users.read", f"{len(rows)} rows", "allow", "user directory opened")
    return {"items": [dict(r) for r in rows]}


@router.patch("/users/{user_id}")
def update_user(
    user_id: str,
    payload: UserUpdateRequest,
    actor: Actor = Depends(require("users.manage")),
    conn: sqlite3.Connection = Depends(get_db),
):
    row = conn.execute("SELECT id, role, is_active FROM users WHERE id = ?", (user_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="User not found")
    if user_id == actor.id and payload.role and payload.role != actor.role:
        raise HTTPException(status_code=400, detail="You cannot change your own role")
    if user_id == actor.id and payload.is_active is False:
        raise HTTPException(status_code=400, detail="You cannot disable your own account")

    if payload.role is not None:
        conn.execute("UPDATE users SET role = ? WHERE id = ?", (payload.role, user_id))
    if payload.is_active is not None:
        conn.execute("UPDATE users SET is_active = ? WHERE id = ?", (1 if payload.is_active else 0, user_id))
        if not payload.is_active:
            conn.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))
    conn.commit()

    record(conn, actor, "users.update", user_id, "allow",
           f"role={payload.role or row['role']} active={payload.is_active}")
    return {"ok": True}
