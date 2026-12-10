"""SQLite access layer.

Security notes:
- Every query is parameterised; no string interpolation of user input.
- The database lives outside the web root and is never served statically.
- Writes go through explicit transactions.
"""

from __future__ import annotations

import os
import sqlite3
from pathlib import Path

DEFAULT_DB = Path(os.environ.get("CRM_DB", Path(__file__).resolve().parents[2] / "crm.sqlite3"))

SCHEMA = """
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    email         TEXT NOT NULL UNIQUE,
    name          TEXT NOT NULL,
    role          TEXT NOT NULL CHECK (role IN ('dean', 'verifier', 'counselor')),
    password_hash TEXT NOT NULL,
    salt          TEXT NOT NULL,
    is_active     INTEGER NOT NULL DEFAULT 1,
    created_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
    token_fp   TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    csrf_token TEXT NOT NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    user_agent TEXT
);

CREATE TABLE IF NOT EXISTS students (
    id              TEXT PRIMARY KEY,
    application_id  TEXT NOT NULL UNIQUE,
    name            TEXT NOT NULL,
    phone           TEXT NOT NULL,
    email           TEXT NOT NULL,
    date_of_birth   TEXT NOT NULL,
    gender          TEXT NOT NULL,
    father_name     TEXT NOT NULL,
    mother_name     TEXT NOT NULL,
    address         TEXT NOT NULL,
    city            TEXT NOT NULL,
    state           TEXT NOT NULL,
    pincode         TEXT NOT NULL,
    intake_cycle    TEXT NOT NULL,
    program         TEXT NOT NULL,
    quota_category  TEXT NOT NULL,
    lead_source     TEXT NOT NULL,
    stage           TEXT NOT NULL,
    counselor_id    TEXT NOT NULL,
    total_fee       INTEGER NOT NULL DEFAULT 0,
    seat_deposit    INTEGER NOT NULL DEFAULT 0,
    seat_deposit_paid INTEGER NOT NULL DEFAULT 0,
    next_follow_up_at TEXT,
    last_contact_at TEXT,
    notes           TEXT NOT NULL DEFAULT '',
    created_at      TEXT NOT NULL,
    updated_at      TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_students_stage ON students(stage);
CREATE INDEX IF NOT EXISTS idx_students_counselor ON students(counselor_id);

CREATE TABLE IF NOT EXISTS documents (
    id             TEXT PRIMARY KEY,
    student_id     TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    type           TEXT NOT NULL,
    status         TEXT NOT NULL,
    submitted_at   TEXT,
    verified_at    TEXT,
    rejection_reason TEXT
);
CREATE INDEX IF NOT EXISTS idx_documents_student ON documents(student_id);

CREATE TABLE IF NOT EXISTS interactions (
    id          TEXT PRIMARY KEY,
    student_id  TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    type        TEXT NOT NULL,
    occurred_at TEXT NOT NULL,
    counselor_id TEXT NOT NULL,
    notes       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_interactions_student ON interactions(student_id);

CREATE TABLE IF NOT EXISTS fee_payments (
    id             TEXT PRIMARY KEY,
    student_id     TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    type           TEXT NOT NULL,
    amount         INTEGER NOT NULL,
    status         TEXT NOT NULL,
    due_date       TEXT NOT NULL,
    paid_at        TEXT,
    transaction_id TEXT
);
CREATE INDEX IF NOT EXISTS idx_fees_student ON fee_payments(student_id);

CREATE TABLE IF NOT EXISTS support_tickets (
    id          TEXT PRIMARY KEY,
    student_id  TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    type        TEXT NOT NULL,
    status      TEXT NOT NULL,
    title       TEXT NOT NULL,
    description TEXT NOT NULL,
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL,
    assigned_to TEXT,
    resolution  TEXT
);
CREATE INDEX IF NOT EXISTS idx_tickets_student ON support_tickets(student_id);

CREATE TABLE IF NOT EXISTS audit_log (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    ts      TEXT NOT NULL,
    actor_id TEXT,
    actor_role TEXT,
    action  TEXT NOT NULL,
    target  TEXT NOT NULL,
    decision TEXT NOT NULL CHECK (decision IN ('allow', 'deny')),
    detail  TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_audit_ts ON audit_log(ts);
"""


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DEFAULT_DB, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db() -> None:
    conn = connect()
    try:
        conn.executescript(SCHEMA)
        conn.commit()
    finally:
        conn.close()


def get_db():
    """FastAPI dependency: one connection per request, always closed."""
    conn = connect()
    try:
        yield conn
    finally:
        conn.close()
