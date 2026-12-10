"""Authentication endpoints."""

from __future__ import annotations

import sqlite3

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status

from ..audit import record
from ..db import get_db
from ..deps import COOKIE_NAME, client_ip, get_actor
from ..schemas import LoginRequest
from ..security import (
    CAPABILITIES,
    ROLE_LABELS,
    SESSION_TTL,
    Actor,
    fingerprint,
    login_limiter,
    mask_email,
    new_token,
    now_iso,
    session_expiry,
    verify_password,
)

router = APIRouter(tags=["auth"])


def _user_payload(actor: Actor, csrf_token: str) -> dict:
    return {
        "user": {
            "id": actor.id,
            "name": actor.name,
            "email": actor.email,
            "role": actor.role,
            "roleLabel": ROLE_LABELS.get(actor.role, actor.role),
            "capabilities": sorted(CAPABILITIES.get(actor.role, set())),
        },
        "csrfToken": csrf_token,
    }


@router.post("/auth/login")
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    conn: sqlite3.Connection = Depends(get_db),
):
    ip = client_ip(request)
    if not login_limiter.allow(f"login:{ip}", 8, 300):
        record(conn, None, "auth.login", "rate-limit", "deny", f"too many attempts from {ip}")
        raise HTTPException(status_code=429, detail="Too many sign-in attempts. Try again in a few minutes.")

    email = payload.email.strip().lower()
    row = conn.execute(
        "SELECT id, name, email, role, password_hash, salt, is_active FROM users WHERE email = ?",
        (email,),
    ).fetchone()

    # Constant-ish work whether or not the account exists.
    valid = bool(row) and verify_password(payload.password, row["salt"], row["password_hash"])
    if not row or not valid or not row["is_active"]:
        record(conn, None, "auth.login", mask_email(email), "deny", "invalid credentials")
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")

    token = new_token()
    csrf_token = new_token()
    conn.execute(
        "INSERT INTO sessions (token_fp, user_id, csrf_token, created_at, expires_at, user_agent)"
        " VALUES (?,?,?,?,?,?)",
        (
            fingerprint(token),
            row["id"],
            csrf_token,
            now_iso(),
            session_expiry(),
            (request.headers.get("user-agent") or "")[:180],
        ),
    )
    conn.commit()

    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="strict",
        secure=request.url.scheme == "https",
        max_age=int(SESSION_TTL.total_seconds()),
        path="/",
    )

    actor = Actor(
        id=row["id"], name=row["name"], email=row["email"], role=row["role"],
        session_fp=fingerprint(token), csrf_token=csrf_token,
    )
    record(conn, actor, "auth.login", mask_email(email), "allow", "session created")
    return _user_payload(actor, csrf_token)


@router.post("/auth/logout")
def logout(
    response: Response,
    actor: Actor = Depends(get_actor),
    conn: sqlite3.Connection = Depends(get_db),
):
    conn.execute("DELETE FROM sessions WHERE token_fp = ?", (actor.session_fp,))
    conn.commit()
    record(conn, actor, "auth.logout", actor.email, "allow", "session destroyed")
    response.delete_cookie(COOKIE_NAME, path="/")
    return {"ok": True}


@router.get("/auth/me")
def me(actor: Actor = Depends(get_actor)):
    return _user_payload(actor, actor.csrf_token)
