"""Dashboard metrics, fees, documents and support tickets."""

from __future__ import annotations

import secrets
import sqlite3

from fastapi import APIRouter, Depends, HTTPException, Query

from ..audit import record, record_denied
from ..db import get_db
from ..deps import require
from ..schemas import DocumentUpdateRequest, FeeUpdateRequest, TicketCreateRequest, TicketUpdateRequest
from ..security import Actor, can, now_iso
from .students import _scope

router = APIRouter(tags=["operations"])

SANCTIONED = {
    "B.Tech CSE": 18, "B.Tech ECE": 12, "B.Tech ME": 10, "B.Tech CE": 10,
    "BBA": 12, "MBA": 12, "BCA": 12, "MCA": 8, "B.Com (Hons)": 10,
    "BA (Hons) Psychology": 8,
}
FUNNEL_ORDER = [
    "Inquiry", "Contacted", "Campus Visit", "Counseling", "Applied",
    "Docs Submitted", "Docs Verified", "Offered", "Seat Confirmed",
    "Waitlisted", "Declined", "Cancelled",
]


def _scoped(actor: Actor) -> tuple[str, list]:
    scope_sql, params = _scope(actor)
    return (" WHERE 1=1" + scope_sql), params


@router.get("/dashboard")
def dashboard(
    actor: Actor = Depends(require("metrics.read")),
    conn: sqlite3.Connection = Depends(get_db),
):
    where, params = _scoped(actor)

    total = conn.execute(f"SELECT COUNT(*) AS n FROM students s{where}", params).fetchone()["n"]
    by_stage = {
        r["stage"]: r["n"]
        for r in conn.execute(f"SELECT stage, COUNT(*) AS n FROM students s{where} GROUP BY stage", params)
    }
    verified = sum(by_stage.get(s, 0) for s in ("Docs Verified", "Offered", "Seat Confirmed", "Waitlisted"))
    offers = by_stage.get("Offered", 0) + by_stage.get("Seat Confirmed", 0)
    confirmed = by_stage.get("Seat Confirmed", 0)

    overdue_followups = conn.execute(
        f"""SELECT COUNT(*) AS n FROM students s{where}
            AND s.next_follow_up_at IS NOT NULL AND s.next_follow_up_at < ?
            AND s.stage NOT IN ('Seat Confirmed','Declined','Cancelled')""",
        params + [now_iso()],
    ).fetchone()["n"]

    funnel = [{"stage": stage, "count": by_stage.get(stage, 0)} for stage in FUNNEL_ORDER]
    funnel_total = max(total, 1)
    for item in funnel:
        item["percentage"] = round(item["count"] * 100 / funnel_total, 1)

    matrix_rows = conn.execute(
        f"SELECT program, stage, COUNT(*) AS n FROM students s{where} GROUP BY program, stage", params
    ).fetchall()
    matrix: dict[str, dict] = {}
    for program, sanctioned in SANCTIONED.items():
        matrix[program] = {
            "program": program, "sanctioned": sanctioned, "offered": 0,
            "confirmed": 0, "waitlisted": 0, "vacancy": sanctioned,
        }
    for row in matrix_rows:
        entry = matrix.setdefault(
            row["program"],
            {"program": row["program"], "sanctioned": 0, "offered": 0,
             "confirmed": 0, "waitlisted": 0, "vacancy": 0},
        )
        if row["stage"] in ("Offered", "Seat Confirmed"):
            entry["offered"] += row["n"]
        if row["stage"] == "Seat Confirmed":
            entry["confirmed"] += row["n"]
        if row["stage"] == "Waitlisted":
            entry["waitlisted"] += row["n"]
    for entry in matrix.values():
        entry["vacancy"] = max(entry["sanctioned"] - entry["confirmed"], 0)

    counselors = conn.execute(
        """SELECT u.id, u.name,
                  COUNT(s.id) AS assigned,
                  SUM(CASE WHEN s.stage = 'Seat Confirmed' THEN 1 ELSE 0 END) AS converted,
                  SUM(CASE WHEN s.next_follow_up_at IS NOT NULL AND s.next_follow_up_at < ?
                            AND s.stage NOT IN ('Seat Confirmed','Declined','Cancelled')
                           THEN 1 ELSE 0 END) AS overdue
           FROM users u LEFT JOIN students s ON s.counselor_id = u.id
           WHERE u.role = 'counselor' GROUP BY u.id ORDER BY assigned DESC""",
        [now_iso()],
    ).fetchall()
    counselor_perf = [
        {
            "counselorId": r["id"], "counselorName": r["name"], "assigned": r["assigned"],
            "converted": r["converted"] or 0,
            "conversionRate": round((r["converted"] or 0) * 100 / r["assigned"], 1) if r["assigned"] else 0.0,
            "overdueFollowUps": r["overdue"] or 0,
        }
        for r in counselors
    ]

    sources = conn.execute(
        f"""SELECT s.lead_source AS source, COUNT(*) AS inquiries,
                   SUM(CASE WHEN s.stage IN ('Docs Verified','Offered','Seat Confirmed','Waitlisted') THEN 1 ELSE 0 END) AS verified,
                   SUM(CASE WHEN s.stage IN ('Offered','Seat Confirmed') THEN 1 ELSE 0 END) AS offers,
                   SUM(CASE WHEN s.stage = 'Seat Confirmed' THEN 1 ELSE 0 END) AS confirmed
            FROM students s{where} GROUP BY s.lead_source ORDER BY inquiries DESC""",
        params,
    ).fetchall()
    source_roi = [
        {
            "source": r["source"], "inquiries": r["inquiries"], "verified": r["verified"] or 0,
            "offers": r["offers"] or 0, "confirmed": r["confirmed"] or 0,
            "conversionRate": round((r["confirmed"] or 0) * 100 / r["inquiries"], 1) if r["inquiries"] else 0.0,
        }
        for r in sources
    ]

    record(conn, actor, "dashboard.read", "metrics", "allow", "overview loaded")
    return {
        "kpis": {
            "totalInquiries": total,
            "verifiedApplicants": verified,
            "offersIssued": offers,
            "seatsConfirmed": confirmed,
            "seatsConfirmedPercentage": round(confirmed * 100 / max(offers, 1), 1),
            "overdueFollowUps": overdue_followups,
        },
        "funnel": funnel,
        "seatMatrix": sorted(matrix.values(), key=lambda m: -m["confirmed"]),
        "counselorPerformance": counselor_perf,
        "sourceRoi": source_roi,
        "scope": "all" if can(actor.role, "students.read_all") else "own",
    }


@router.get("/fees")
def fees(
    actor: Actor = Depends(require("fees.read")),
    conn: sqlite3.Connection = Depends(get_db),
):
    where, params = _scoped(actor)
    billed = conn.execute(
        f"SELECT COALESCE(SUM(s.total_fee), 0) AS n FROM students s{where}", params
    ).fetchone()["n"]
    collected = conn.execute(
        f"""SELECT COALESCE(SUM(f.amount), 0) AS n
            FROM fee_payments f JOIN students s ON s.id = f.student_id{where} AND f.status = 'Paid'""",
        params,
    ).fetchone()["n"]

    overdue = conn.execute(
        f"""SELECT f.id, f.type, f.amount, f.status, f.due_date,
                   s.id AS student_id, s.name AS student_name, s.application_id
            FROM fee_payments f JOIN students s ON s.id = f.student_id{where}
            AND f.status IN ('Pending','Partial') AND f.due_date < ?
            ORDER BY f.due_date ASC LIMIT 100""",
        params + [now_iso()],
    ).fetchall()

    pending = conn.execute(
        f"""SELECT f.id, f.type, f.amount, f.status, f.due_date,
                   s.id AS student_id, s.name AS student_name, s.application_id
            FROM fee_payments f JOIN students s ON s.id = f.student_id{where}
            AND f.status IN ('Pending','Partial') ORDER BY f.due_date ASC LIMIT 200""",
        params,
    ).fetchall()

    record(conn, actor, "fees.read", "fees", "allow", "fee dashboard loaded")
    return {
        "summary": {
            "billed": billed,
            "collected": collected,
            "outstanding": max(billed - collected, 0),
            "collectionRate": round(collected * 100 / billed, 1) if billed else 0.0,
            "overdueCount": len(overdue),
        },
        "overdue": [dict(r) for r in overdue],
        "pending": [dict(r) for r in pending],
        "canWrite": can(actor.role, "fees.write"),
    }


@router.patch("/fees/{fee_id}")
def update_fee(
    fee_id: str,
    payload: FeeUpdateRequest,
    actor: Actor = Depends(require("fees.write")),
    conn: sqlite3.Connection = Depends(get_db),
):
    row = conn.execute("SELECT id, status FROM fee_payments WHERE id = ?", (fee_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Payment not found")
    paid_at = now_iso() if payload.status == "Paid" else None
    conn.execute(
        "UPDATE fee_payments SET status = ?, paid_at = COALESCE(?, paid_at) WHERE id = ?",
        (payload.status, paid_at, fee_id),
    )
    conn.commit()
    record(conn, actor, "fees.update", fee_id, "allow", f"{row['status']} -> {payload.status}")
    return {"ok": True, "status": payload.status}


@router.get("/documents")
def documents(
    status_filter: str = Query(default="", alias="status"),
    actor: Actor = Depends(require("students.read")),
    conn: sqlite3.Connection = Depends(get_db),
):
    where, params = _scoped(actor)
    sql = f"""SELECT d.*, s.name AS student_name, s.application_id, s.program, s.stage
              FROM documents d JOIN students s ON s.id = d.student_id{where}"""
    if status_filter:
        sql += " AND d.status = ?"
        params = params + [status_filter]
    sql += " ORDER BY CASE d.status WHEN 'Submitted' THEN 0 WHEN 'Pending' THEN 1 ELSE 2 END, d.type"
    rows = conn.execute(sql, params).fetchall()
    record(conn, actor, "documents.read", f"{len(rows)} rows", "allow", f"status={status_filter or 'any'}")
    return {"items": [dict(r) for r in rows], "canVerify": can(actor.role, "documents.verify")}


@router.patch("/documents/{document_id}")
def update_document(
    document_id: str,
    payload: DocumentUpdateRequest,
    actor: Actor = Depends(require("documents.verify")),
    conn: sqlite3.Connection = Depends(get_db),
):
    row = conn.execute("SELECT id, status FROM documents WHERE id = ?", (document_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Document not found")
    if payload.status == "Rejected" and not payload.reason.strip():
        raise HTTPException(status_code=422, detail="A rejection reason is required")

    timestamp = now_iso()
    conn.execute(
        """UPDATE documents SET status = ?,
               verified_at = CASE WHEN ? = 'Verified' THEN ? ELSE verified_at END,
               rejection_reason = CASE WHEN ? = 'Rejected' THEN ? ELSE rejection_reason END
           WHERE id = ?""",
        (payload.status, payload.status, timestamp, payload.status, payload.reason.strip(), document_id),
    )
    conn.commit()
    record(conn, actor, "documents.update", document_id, "allow", f"{row['status']} -> {payload.status}")
    return {"ok": True, "status": payload.status}


@router.get("/tickets")
def tickets(
    actor: Actor = Depends(require("tickets.read")),
    conn: sqlite3.Connection = Depends(get_db),
):
    where, params = _scoped(actor)
    rows = conn.execute(
        f"""SELECT t.*, s.name AS student_name, s.application_id
            FROM support_tickets t JOIN students s ON s.id = t.student_id{where}
            ORDER BY CASE t.status WHEN 'Open' THEN 0 WHEN 'In Progress' THEN 1 ELSE 2 END,
                     t.created_at DESC""",
        params,
    ).fetchall()
    record(conn, actor, "tickets.read", f"{len(rows)} rows", "allow", "ticket queue loaded")
    return {"items": [dict(r) for r in rows], "canWrite": can(actor.role, "tickets.write")}


@router.post("/tickets", status_code=201)
def create_ticket(
    payload: TicketCreateRequest,
    actor: Actor = Depends(require("tickets.write")),
    conn: sqlite3.Connection = Depends(get_db),
):
    student = conn.execute("SELECT id, counselor_id FROM students WHERE id = ?", (payload.student_id,)).fetchone()
    if student is None:
        raise HTTPException(status_code=404, detail="Student not found")
    if actor.role == "counselor" and student["counselor_id"] != actor.id:
        record_denied(conn, actor, "tickets.create", payload.student_id, "not assigned to actor")
        raise HTTPException(status_code=403, detail="This student is not assigned to you")

    ticket_id = f"tkt-{secrets.token_hex(8)}"
    timestamp = now_iso()
    conn.execute(
        "INSERT INTO support_tickets (id, student_id, type, status, title, description, created_at, updated_at)"
        " VALUES (?,?,?,?,?,?,?,?)",
        (ticket_id, payload.student_id, payload.type, "Open", payload.title,
         payload.description, timestamp, timestamp),
    )
    conn.commit()
    record(conn, actor, "tickets.create", ticket_id, "allow", f"{payload.type} ticket opened")
    return {"id": ticket_id}


@router.patch("/tickets/{ticket_id}")
def update_ticket(
    ticket_id: str,
    payload: TicketUpdateRequest,
    actor: Actor = Depends(require("tickets.write")),
    conn: sqlite3.Connection = Depends(get_db),
):
    row = conn.execute(
        """SELECT t.id, t.status, t.resolution, s.counselor_id
           FROM support_tickets t JOIN students s ON s.id = t.student_id
           WHERE t.id = ?""",
        (ticket_id,),
    ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Ticket not found")
    if actor.role == "counselor" and row["counselor_id"] != actor.id:
        record_denied(conn, actor, "tickets.update", ticket_id, "ticket belongs to another counselor's student")
        raise HTTPException(status_code=403, detail="This ticket is not for one of your students")

    resolution = payload.resolution.strip() or row["resolution"] or ""
    conn.execute(
        "UPDATE support_tickets SET status = ?, resolution = ?, updated_at = ? WHERE id = ?",
        (payload.status, resolution, now_iso(), ticket_id),
    )
    conn.commit()
    record(conn, actor, "tickets.update", ticket_id, "allow", f"{row['status']} -> {payload.status}")
    return {"ok": True, "status": payload.status}
