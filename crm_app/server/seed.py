"""Deterministic demo data.

Synthetic only: no real student records are involved. Seeded once, on an empty
database, so a fresh clone is usable immediately.
"""

from __future__ import annotations

import random
import sqlite3
from datetime import datetime, timedelta, timezone

from .security import hash_password, now_iso

STAFF = [
    ("u-dean", "dean@hogwarts.edu", "Dr. Kavita Rao", "dean", "Dean@2026"),
    ("u-verifier", "verifier@hogwarts.edu", "Sandeep Iyer", "verifier", "Verify@2026"),
    ("u-coun-1", "priya@hogwarts.edu", "Priya Sharma", "counselor", "Counsel@2026"),
    ("u-coun-2", "rajesh@hogwarts.edu", "Rajesh Kumar", "counselor", "Counsel@2026"),
    ("u-coun-3", "anita@hogwarts.edu", "Anita Desai", "counselor", "Counsel@2026"),
    ("u-coun-4", "vikram@hogwarts.edu", "Vikram Singh", "counselor", "Counsel@2026"),
]

FIRST = [
    "Aarav", "Ishita", "Rohan", "Sneha", "Kabir", "Ananya", "Devansh", "Meera",
    "Arjun", "Tanya", "Nikhil", "Riya", "Aditya", "Pooja", "Siddharth", "Neha",
    "Karan", "Divya", "Manish", "Shruti", "Varun", "Aditi", "Rahul", "Sakshi",
    "Yash", "Kritika", "Omkar", "Ira", "Harsh", "Nandini", "Vivek", "Anjali",
    "Saurabh", "Tanvi", "Raghav", "Preeti", "Aryan", "Kavya", "Mohit", "Bhavna",
    "Akhil", "Sonal", "Dhruv", "Richa", "Gaurav", "Shalini", "Naveen", "Payal",
]
LAST = [
    "Sharma", "Verma", "Gupta", "Nair", "Reddy", "Chopra", "Bansal", "Menon",
    "Joshi", "Kulkarni", "Bhatia", "Sethi", "Malhotra", "Rao", "Iyer", "Das",
    "Kaur", "Pillai", "Mehta", "Agarwal", "Sinha", "Ghosh", "Patel", "Yadav",
]
PROGRAMS = [
    "B.Tech CSE", "B.Tech ECE", "B.Tech ME", "B.Tech CE",
    "BBA", "MBA", "BCA", "MCA", "B.Com (Hons)", "BA (Hons) Psychology",
]
PROGRAM_FEE = {
    "B.Tech CSE": 420000, "B.Tech ECE": 360000, "B.Tech ME": 320000,
    "B.Tech CE": 340000, "BBA": 260000, "MBA": 480000, "BCA": 220000,
    "MCA": 240000, "B.Com (Hons)": 180000, "BA (Hons) Psychology": 160000,
}
STAGES = [
    ("Inquiry", 6), ("Contacted", 6), ("Campus Visit", 5), ("Counseling", 5),
    ("Applied", 6), ("Docs Submitted", 5), ("Docs Verified", 4), ("Offered", 5),
    ("Seat Confirmed", 8), ("Waitlisted", 2), ("Declined", 2), ("Cancelled", 1),
]
SOURCES = ["Website", "WhatsApp", "Shiksha", "Walk-in", "Referral", "College Fair", "Newspaper", "Social Media"]
QUOTAS = ["General", "General", "General", "OBC-NCL", "SC", "ST", "EWS", "PwD", "NRI", "Management"]
CITIES = [
    ("Noida", "Uttar Pradesh", "201301"), ("Delhi", "Delhi", "110017"),
    ("Gurugram", "Haryana", "122001"), ("Ghaziabad", "Uttar Pradesh", "201001"),
    ("Lucknow", "Uttar Pradesh", "226001"), ("Jaipur", "Rajasthan", "302001"),
    ("Patna", "Bihar", "800001"), ("Indore", "Madhya Pradesh", "452001"),
]
DOC_TYPES = [
    "10th Marksheet", "12th Marksheet", "ID Proof", "Category Certificate",
    "Transfer Certificate", "Migration Certificate", "Passport Photo", "Income Certificate",
]
INTERACTION_TYPES = ["Call", "WhatsApp", "Email", "Campus Visit", "Counseling Session", "Note"]
TICKET_TYPES = ["Hostel", "ID Card", "Fee Receipt", "Bonafide Certificate", "Scholarship", "Transport", "Other"]
TICKET_TITLES = {
    "Hostel": "Hostel room allocation pending",
    "ID Card": "ID card not issued yet",
    "Fee Receipt": "Fee receipt not received",
    "Bonafide Certificate": "Bonafide certificate required for loan",
    "Scholarship": "Scholarship form status",
    "Transport": "Bus route change request",
    "Other": "General query",
}


def _iso(dt: datetime) -> str:
    return dt.isoformat(timespec="seconds")


def seed_if_empty(conn: sqlite3.Connection) -> None:
    if conn.execute("SELECT COUNT(*) AS n FROM users").fetchone()["n"]:
        return

    rng = random.Random(7)
    now = datetime.now(timezone.utc)
    counselors = [s for s in STAFF if s[3] == "counselor"]

    for uid, email, name, role, password in STAFF:
        digest, salt = hash_password(password)
        conn.execute(
            "INSERT INTO users (id, email, name, role, password_hash, salt, is_active, created_at)"
            " VALUES (?, ?, ?, ?, ?, ?, 1, ?)",
            (uid, email, name, role, digest, salt, _iso(now - timedelta(days=120))),
        )

    stage_pool: list[str] = []
    for stage, count in STAGES:
        stage_pool.extend([stage] * count)

    index = 0
    for stage in stage_pool:
        index += 1
        sid = f"s-{index:04d}"
        first = FIRST[(index * 3) % len(FIRST)]
        last = LAST[(index * 5) % len(LAST)]
        name = f"{first} {last}"
        city, state, pincode = CITIES[index % len(CITIES)]
        program = PROGRAMS[index % len(PROGRAMS)]
        counselor = counselors[index % len(counselors)]
        created = now - timedelta(days=rng.randint(3, 110))
        last_contact = min(created + timedelta(days=rng.randint(0, 6)), now - timedelta(hours=2))
        follow_up = None
        if stage not in ("Seat Confirmed", "Declined", "Cancelled"):
            follow_up = now + timedelta(days=rng.randint(-6, 9))

        applicant = stage in ("Applied", "Docs Submitted", "Docs Verified", "Offered",
                              "Seat Confirmed", "Waitlisted")
        total_fee = PROGRAM_FEE[program] if applicant else 0
        deposit_paid = 1 if stage in ("Docs Verified", "Offered", "Seat Confirmed", "Waitlisted") else 0
        email = f"{first.lower()}.{last.lower()}{index}@example.com"
        rng.randint(100000000, 899999999)  # Keep the existing demo sequence stable.
        phone = f"+1 202-555-{100 + index:04d}"

        conn.execute(
            """INSERT INTO students (
                id, application_id, name, phone, email, date_of_birth, gender,
                father_name, mother_name, address, city, state, pincode, intake_cycle,
                program, quota_category, lead_source, stage, counselor_id, total_fee,
                seat_deposit, seat_deposit_paid, next_follow_up_at, last_contact_at,
                notes, created_at, updated_at
            ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (
                sid,
                f"HGW-2026-{index:04d}",
                name,
                phone,
                email,
                f"200{6 + index % 3}-0{1 + index % 9}-1{index % 9}",
                "Male" if index % 2 else "Female",
                f"Mr. {last}",
                f"Mrs. {last}",
                f"Sample address {index}",
                city,
                state,
                pincode,
                "2026-27",
                program,
                QUOTAS[index % len(QUOTAS)],
                SOURCES[index % len(SOURCES)],
                stage,
                counselor[0],
                total_fee,
                50000,
                deposit_paid,
                _iso(follow_up) if follow_up else None,
                _iso(last_contact),
                "Imported from the 2026-27 admissions drive." if index % 7 == 0 else "",
                _iso(created),
                _iso(last_contact),
            ),
        )

        # Documents
        doc_count = 2 if stage in ("Inquiry", "Contacted") else 4
        for d in range(doc_count):
            dtype = DOC_TYPES[(index + d) % len(DOC_TYPES)]
            if stage in ("Inquiry", "Contacted", "Campus Visit"):
                dstatus = "Pending"
            elif stage in ("Docs Submitted",):
                dstatus = "Submitted"
            elif stage in ("Docs Verified", "Offered", "Seat Confirmed", "Waitlisted"):
                dstatus = "Verified"
            else:
                dstatus = "Submitted" if d % 2 else "Verified"
            submitted_dt = min(created + timedelta(days=d + 1), now - timedelta(hours=6))
            verified_dt = min(created + timedelta(days=d + 3), now - timedelta(hours=2))
            submitted = _iso(submitted_dt) if dstatus != "Pending" else None
            verified = _iso(verified_dt) if dstatus == "Verified" else None
            conn.execute(
                "INSERT INTO documents (id, student_id, type, status, submitted_at, verified_at)"
                " VALUES (?,?,?,?,?,?)",
                (f"doc-{index:04d}-{d}", sid, dtype, dstatus, submitted, verified),
            )

        # Interactions
        for i in range(rng.randint(1, 3)):
            when = min(created + timedelta(days=i * 2 + 1, hours=rng.randint(0, 8)),
                       now - timedelta(hours=3 + i))
            conn.execute(
                "INSERT INTO interactions (id, student_id, type, occurred_at, counselor_id, notes)"
                " VALUES (?,?,?,?,?,?)",
                (
                    f"int-{index:04d}-{i}", sid,
                    INTERACTION_TYPES[(index + i) % len(INTERACTION_TYPES)],
                    _iso(when), counselor[0],
                    rng.choice([
                        "Explained the fee structure and scholarship options.",
                        "Shared campus tour details, family interested in hostel.",
                        "Followed up on 12th marksheet upload.",
                        "Discussed placement record and eligibility.",
                        "Requested category certificate for quota seat.",
                    ]),
                ),
            )

        # Fee payments (only for applicants who have a fee on record)
        paid = 0
        if total_fee and deposit_paid:
            conn.execute(
                "INSERT INTO fee_payments (id, student_id, type, amount, status, due_date, paid_at, transaction_id)"
                " VALUES (?,?,?,?,?,?,?,?)",
                (f"fee-{index:04d}-0", sid, "Seat Deposit", 50000, "Paid",
                 _iso(created + timedelta(days=10)), _iso(created + timedelta(days=9)),
                 f"TXN{100000 + index}"),
            )
            paid += 50000

        sem1_amount = total_fee // 2
        if not total_fee:
            sem1_status, sem1_paid = "Pending", 0
        elif stage == "Seat Confirmed":
            sem1_status, sem1_paid = "Paid", sem1_amount
        elif stage == "Offered":
            sem1_status, sem1_paid = "Partial", sem1_amount // 3
        elif stage in ("Docs Verified", "Waitlisted"):
            sem1_status, sem1_paid = "Partial", sem1_amount // 4
        else:
            sem1_status, sem1_paid = "Pending", 0
        if total_fee:
            conn.execute(
                "INSERT INTO fee_payments (id, student_id, type, amount, status, due_date, paid_at, transaction_id)"
                " VALUES (?,?,?,?,?,?,?,?)",
                (f"fee-{index:04d}-1", sid, "Tuition - Sem 1", sem1_amount, sem1_status,
                 _iso(created + timedelta(days=30)),
                 _iso(created + timedelta(days=28)) if sem1_paid else None,
                 f"TXN{200000 + index}" if sem1_paid else None),
            )
            conn.execute(
                "INSERT INTO fee_payments (id, student_id, type, amount, status, due_date)"
                " VALUES (?,?,?,?,?,?)",
                (f"fee-{index:04d}-2", sid, "Tuition - Sem 2", sem1_amount, "Pending",
                 _iso(now + timedelta(days=rng.randint(15, 90)))),
            )
        paid += sem1_paid

        # Support tickets for confirmed students
        if stage == "Seat Confirmed" and index % 3 == 0:
            ttype = TICKET_TYPES[index % len(TICKET_TYPES)]
            created_ticket = now - timedelta(days=rng.randint(1, 25))
            conn.execute(
                "INSERT INTO support_tickets (id, student_id, type, status, title, description, created_at, updated_at)"
                " VALUES (?,?,?,?,?,?,?,?)",
                (
                    f"tkt-{index:04d}", sid, ttype,
                    rng.choice(["Open", "In Progress", "Resolved"]),
                    TICKET_TITLES[ttype],
                    "Raised by the student over WhatsApp, forwarded to the admissions desk.",
                    _iso(created_ticket), _iso(created_ticket),
                ),
            )

    conn.execute(
        "INSERT INTO audit_log (ts, actor_id, actor_role, action, target, decision, detail)"
        " VALUES (?,?,?,?,?,?,?)",
        (_iso(now), None, None, "system.seed", "database", "allow", "Seeded synthetic admissions data"),
    )
    conn.commit()
