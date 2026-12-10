"""Append-only audit trail.

One row per decision: every allowed mutation, every denied attempt, and every
sensitive read. Free-text detail is scrubbed of PII before it is stored, and the
table has no UPDATE or DELETE path in the application.
"""

from __future__ import annotations

import sqlite3

from .security import Actor, now_iso, scrub


def record(
    conn: sqlite3.Connection,
    actor: Actor | None,
    action: str,
    target: str,
    decision: str,
    detail: str = "",
) -> None:
    conn.execute(
        "INSERT INTO audit_log (ts, actor_id, actor_role, action, target, decision, detail)"
        " VALUES (?, ?, ?, ?, ?, ?, ?)",
        (
            now_iso(),
            actor.id if actor else None,
            actor.role if actor else None,
            action,
            target,
            decision,
            scrub(detail),
        ),
    )
    conn.commit()


def record_denied(
    conn: sqlite3.Connection, actor: Actor | None, action: str, target: str, reason: str
) -> None:
    record(conn, actor, action, target, "deny", reason)
