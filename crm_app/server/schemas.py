"""Request models. Every field is validated before it reaches the database."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, field_validator

STAGES = [
    "Inquiry", "Contacted", "Campus Visit", "Counseling", "Applied",
    "Docs Submitted", "Docs Verified", "Offered", "Seat Confirmed",
    "Waitlisted", "Declined", "Cancelled",
]
DOC_STATUSES = ["Pending", "Submitted", "Verified", "Rejected", "Missing"]
FEE_STATUSES = ["Pending", "Partial", "Paid", "Refunded", "Waived"]
TICKET_STATUSES = ["Open", "In Progress", "Resolved", "Closed"]
TICKET_TYPES = ["Hostel", "ID Card", "Fee Receipt", "Bonafide Certificate", "Scholarship", "Transport", "Other"]
INTERACTION_TYPES = ["Call", "WhatsApp", "Email", "Campus Visit", "Counseling Session", "Note"]
PROGRAMS = [
    "B.Tech CSE", "B.Tech ECE", "B.Tech ME", "B.Tech CE",
    "BBA", "MBA", "BCA", "MCA", "B.Com (Hons)", "BA (Hons) Psychology",
]
CYCLES = ["2025-26", "2026-27", "2027-28"]
SOURCES = ["Website", "WhatsApp", "Shiksha", "Walk-in", "Referral", "College Fair", "Newspaper", "Social Media"]
QUOTAS = ["General", "OBC-NCL", "SC", "ST", "EWS", "PwD", "NRI", "Management"]


class LoginRequest(BaseModel):
    email: str = Field(min_length=5, max_length=120)
    password: str = Field(min_length=8, max_length=128)


class NewStudentRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    phone: str = Field(pattern=r"^\+?[0-9][0-9\s-]{7,17}$")
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$")
    program: Literal[tuple(PROGRAMS)]  # type: ignore[valid-type]
    intake_cycle: Literal[tuple(CYCLES)]  # type: ignore[valid-type]
    lead_source: Literal[tuple(SOURCES)]  # type: ignore[valid-type]
    quota_category: Literal[tuple(QUOTAS)]  # type: ignore[valid-type]
    father_name: str = Field(default="", max_length=80)
    mother_name: str = Field(default="", max_length=80)
    date_of_birth: str = Field(default="", max_length=10)
    gender: Literal["Male", "Female", "Other"] = "Other"
    city: str = Field(default="", max_length=60)
    state: str = Field(default="", max_length=60)

    @field_validator("name", "father_name", "mother_name", "city", "state")
    @classmethod
    def strip_text(cls, value: str) -> str:
        return value.strip()


class StageUpdateRequest(BaseModel):
    stage: Literal[tuple(STAGES)]  # type: ignore[valid-type]


class InteractionRequest(BaseModel):
    type: Literal[tuple(INTERACTION_TYPES)]  # type: ignore[valid-type]
    notes: str = Field(min_length=1, max_length=1000)


class DocumentUpdateRequest(BaseModel):
    status: Literal[tuple(DOC_STATUSES)]  # type: ignore[valid-type]
    reason: str = Field(default="", max_length=300)


class FeeUpdateRequest(BaseModel):
    status: Literal[tuple(FEE_STATUSES)]  # type: ignore[valid-type]


class TicketCreateRequest(BaseModel):
    student_id: str = Field(min_length=3, max_length=40)
    type: Literal[tuple(TICKET_TYPES)]  # type: ignore[valid-type]
    title: str = Field(min_length=3, max_length=120)
    description: str = Field(min_length=3, max_length=1000)


class TicketUpdateRequest(BaseModel):
    status: Literal[tuple(TICKET_STATUSES)]  # type: ignore[valid-type]
    resolution: str = Field(default="", max_length=500)


class UserUpdateRequest(BaseModel):
    role: Literal["dean", "verifier", "counselor"] | None = None
    is_active: bool | None = None
