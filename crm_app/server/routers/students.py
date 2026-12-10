"""Student records: list, detail (360 view), create, stage change, interactions."""

from __future__ import annotations

import secrets
import sqlite3

from fastapi import APIRouter, Depends, HTTPException, Query

from ..audit import record, record_denied
from ..db import get_db
from ..deps import require
from ..schemas import InteractionRequest, NewStudentRequest, StageUpdateRequest
from ..security import Actor, can, mask_email, mask_phone, now_iso

router = APIRouter(tags=["students"])

CLOSED_STAGES = ("Declined", "Cancelled", "Seat Confirmed")


def _scope(actor: Actor) -> tuple[str, list]:
    """Counselors only ever see their own book of students."""
    if can(actor.role, "students.read_all"):
        return "", []
    return " AND s.counselor_id = ?", [actor.id]


def _may_unmask(actor: Actor, counselor_id: str) -> bool:
    if can(actor.role, "pii.unmask"):
        return True
    return actor.role == "counselor" and counselor_id == actor.id


def _fee_status(total: int, paid: int) -> str:
    if total <= 0:
        return "Pending"
    if paid >= total:
        return "Paid"
    return "Partial" if paid > 0 else "Pending"


def student_summary(row: sqlite3.Row, actor: Actor, paid: int) -> dict:
    unmask = _may_unmask(actor, row["counselor_id"])
    return {
        "id": row["id"],
        "applicationId": row["application_id"],
        "name": row["name"],
        "email": row["email"] if unmask else mask_email(row["email"]),
        "phone": row["phone"] if unmask else mask_phone(row["phone"]),
        "contactMasked": not unmask,
        "program": row["program"],
        "intakeCycle": row["intake_cycle"],
        "quotaCategory": row["quota_category"],
        "leadSource": row["lead_source"],
        "stage": row["stage"],
        "counselorId": row["counselor_id"],
        "counselorName": row["counselor_name"],
        "city": row["city"],
        "state": row["state"],
        "totalFee": row["total_fee"],
        "paidAmount": paid,
        "feeStatus": _fee_status(row["total_fee"], paid),
        "nextFollowUpAt": row["next_follow_up_at"],
        "lastContactAt": row["last_contact_at"],
        "createdAt": row["created_at"],
        "overdueFollowUp": bool(
            row["next_follow_up_at"]
            and row["next_follow_up_at"] < now_iso()
            and row["stage"] not in CLOSED_STAGES
        ),
    }


BASE_SELECT = """
    SELECT s.*, u.name AS counselor_name,
           COALESCE((SELECT SUM(f.amount) FROM fee_payments f
                     WHERE f.student_id = s.id AND f.status = 'Paid'), 0) AS paid_amount
    FROM students s JOIN users u ON u.id = s.counselor_id
"""


@router.get("/students")
def list_students(
    search: str = Query(default="", max_length=80),
    program: str = Query(default=""),
    stage: str = Query(default=""),
    cycle: str = Query(default=""),
    source: str = Query(default=""),
    quota: str = Query(default=""),
    fee_status: str = Query(default=""),
    counselor: str = Query(default=""),
    actor: Actor = Depends(require("students.read")),
    conn: sqlite3.Connection = Depends(get_db),
):
    where = ["1=1"]
    params: list = []
    scope_sql, scope_params = _scope(actor)
    where.append("1=1" + scope_sql)
    params.extend(scope_params)

    if search:
        where.append("(s.name LIKE ? OR s.application_id LIKE ? OR s.city LIKE ?)")
        like = f"%{search.strip()}%"
        params.extend([like, like, like])
    for column, value in (
        ("s.program", program), ("s.stage", stage), ("s.intake_cycle", cycle),
        ("s.lead_source", source), ("s.quota_category", quota), ("s.counselor_id", counselor),
    ):
        if value:
            where.append(f"{column} = ?")
            params.append(value)

    rows = conn.execute(
        BASE_SELECT + " WHERE " + " AND ".join(where) + " ORDER BY s.created_at DESC", params
    ).fetchall()

    items = [student_summary(r, actor, r["paid_amount"]) for r in rows]
    if fee_status:
        items = [i for i in items if i["feeStatus"] == fee_status]

    record(conn, actor, "students.list", f"{len(items)} rows", "allow",
           f"filters search={bool(search)} stage={stage or 'any'}")
    return {"items": items, "total": len(items)}


@router.get("/students/{student_id}")
def get_student(
    student_id: str,
    actor: Actor = Depends(require("students.read")),
    conn: sqlite3.Connection = Depends(get_db),
):
    row = conn.execute(BASE_SELECT + " WHERE s.id = ?", (student_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Student not found")

    if not can(actor.role, "students.read_all") and row["counselor_id"] != actor.id:
        record_denied(conn, actor, "students.read", student_id, "student not in actor's book")
        raise HTTPException(status_code=403, detail="This student is not assigned to you")

    unmask = _may_unmask(actor, row["counselor_id"])
    documents = [dict(r) for r in conn.execute(
        "SELECT * FROM documents WHERE student_id = ? ORDER BY type", (student_id,))]
    fees = [dict(r) for r in conn.execute(
        "SELECT * FROM fee_payments WHERE student_id = ? ORDER BY due_date", (student_id,))]
    interactions = [dict(r) for r in conn.execute(
        "SELECT * FROM interactions WHERE student_id = ? ORDER BY occurred_at DESC", (student_id,))]
    tickets = [dict(r) for r in conn.execute(
        "SELECT * FROM support_tickets WHERE student_id = ? ORDER BY created_at DESC", (student_id,))]

    record(conn, actor, "students.read", student_id, "allow",
           "360 view opened" + ("" if unmask else " (contact masked)"))

    return {
        "student": {
            **student_summary(row, actor, row["paid_amount"]),
            "dateOfBirth": row["date_of_birth"],
            "gender": row["gender"],
            "fatherName": row["father_name"],
            "motherName": row["mother_name"],
            "address": row["address"],
            "pincode": row["pincode"],
            "notes": row["notes"],
            "seatDeposit": row["seat_deposit"],
            "seatDepositPaid": bool(row["seat_deposit_paid"]),
            "updatedAt": row["updated_at"],
        },
        "documents": documents,
        "fees": fees,
        "interactions": interactions,
        "tickets": tickets,
    }


@router.post("/students", status_code=201)
def create_student(
    payload: NewStudentRequest,
    actor: Actor = Depends(require("students.create")),
    conn: sqlite3.Connection = Depends(get_db),
):
    duplicate = conn.execute(
        "SELECT id, name FROM students WHERE phone = ?", (payload.phone,)
    ).fetchone()
    if duplicate:
        record(conn, actor, "students.create", payload.name, "deny",
               "duplicate phone matches an existing record")
        raise HTTPException(status_code=409, detail="A student with this phone number already exists")

    count = conn.execute("SELECT COUNT(*) AS n FROM students").fetchone()["n"]
    while True:
        count += 1
        student_id = f"s-{count:04d}"
        application_id = f"HGW-2026-{count:04d}"
        if conn.execute(
            "SELECT 1 FROM students WHERE id = ? OR application_id = ?",
            (student_id, application_id),
        ).fetchone() is None:
            break
    timestamp = now_iso()
    counselor_id = actor.id if actor.role == "counselor" else "u-coun-1"

    conn.execute(
        """INSERT INTO students (
            id, application_id, name, phone, email, date_of_birth, gender, father_name,
            mother_name, address, city, state, pincode, intake_cycle, program,
            quota_category, lead_source, stage, counselor_id, total_fee, seat_deposit,
            seat_deposit_paid, next_follow_up_at, last_contact_at, notes, created_at, updated_at
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
        (
            student_id, application_id, payload.name, payload.phone, payload.email,
            payload.date_of_birth, payload.gender, payload.father_name, payload.mother_name,
            "", payload.city, payload.state, "", payload.intake_cycle, payload.program,
            payload.quota_category, payload.lead_source, "Inquiry", counselor_id,
            0, 0, 0, None, timestamp, "", timestamp, timestamp,
        ),
    )
    conn.commit()
    record(conn, actor, "students.create", application_id, "allow", "new inquiry created")
    return {"id": student_id, "applicationId": application_id}


@router.patch("/students/{student_id}/stage")
def update_stage(
    student_id: str,
    payload: StageUpdateRequest,
    actor: Actor = Depends(require("students.write")),
    conn: sqlite3.Connection = Depends(get_db),
):
    row = conn.execute("SELECT id, stage, counselor_id FROM students WHERE id = ?", (student_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Student not found")
    if actor.role == "counselor" and row["counselor_id"] != actor.id:
        record_denied(conn, actor, "students.stage", student_id, "not assigned to actor")
        raise HTTPException(status_code=403, detail="This student is not assigned to you")

    conn.execute(
        "UPDATE students SET stage = ?, updated_at = ? WHERE id = ?",
        (payload.stage, now_iso(), student_id),
    )
    conn.commit()
    record(conn, actor, "students.stage", student_id, "allow", f"{row['stage']} -> {payload.stage}")
    return {"ok": True, "stage": payload.stage}


@router.post("/students/{student_id}/interactions", status_code=201)
def add_interaction(
    student_id: str,
    payload: InteractionRequest,
    actor: Actor = Depends(require("students.write")),
    conn: sqlite3.Connection = Depends(get_db),
):
    row = conn.execute("SELECT id, counselor_id FROM students WHERE id = ?", (student_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Student not found")
    if actor.role == "counselor" and row["counselor_id"] != actor.id:
        record_denied(conn, actor, "students.interaction", student_id, "not assigned to actor")
        raise HTTPException(status_code=403, detail="This student is not assigned to you")

    timestamp = now_iso()
    conn.execute(
        "INSERT INTO interactions (id, student_id, type, occurred_at, counselor_id, notes)"
        " VALUES (?,?,?,?,?,?)",
        (f"int-{secrets.token_hex(8)}", student_id, payload.type,
         timestamp, actor.id, payload.notes),
    )
    conn.execute(
        "UPDATE students SET last_contact_at = ?, updated_at = ? WHERE id = ?",
        (timestamp, timestamp, student_id),
    )
    conn.commit()
    record(conn, actor, "students.interaction", student_id, "allow", f"logged {payload.type}")
    return {"ok": True}
