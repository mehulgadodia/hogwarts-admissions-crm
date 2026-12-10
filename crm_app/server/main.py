"""CRM Console - FastAPI application.

Run:  uvicorn crm_app.server.main:app --reload --port 8000
UI:   http://127.0.0.1:8000

The API is same-origin with the UI, cookie-authenticated, CSRF-protected and
served with a strict Content-Security-Policy. Nothing here trusts the client.
"""

from __future__ import annotations

import secrets
import time
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.base import BaseHTTPMiddleware

from .db import connect, init_db
from .deps import client_ip
from .routers import admin, auth, ops, students
from .security import SECURITY_HEADERS, api_limiter
from .seed import seed_if_empty

WEB_DIST = Path(__file__).resolve().parents[1] / "web" / "dist"
MAX_BODY_BYTES = 256 * 1024


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    conn = connect()
    try:
        seed_if_empty(conn)
    finally:
        conn.close()
    yield


app = FastAPI(
    title="Hogwarts Admissions CRM",
    version="2.0.0",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
    lifespan=lifespan,
)


class SecurityMiddleware(BaseHTTPMiddleware):
    """Security headers, request-size cap, per-IP rate limit, request id."""

    async def dispatch(self, request: Request, call_next):
        started = time.perf_counter()
        request_id = secrets.token_hex(8)
        content_length = request.headers.get("content-length")
        if content_length and content_length.isdigit() and int(content_length) > MAX_BODY_BYTES:
            return JSONResponse({"detail": "Request body too large"}, status_code=413)

        ip = client_ip(request)
        if not api_limiter.allow(f"{ip}:{request.method}:{request.url.path}", 240, 60):
            return JSONResponse({"detail": "Too many requests"}, status_code=429)

        response = await call_next(request)
        for header, value in SECURITY_HEADERS.items():
            response.headers.setdefault(header, value)
        if request.url.scheme == "https":
            response.headers.setdefault(
                "Strict-Transport-Security", "max-age=31536000; includeSubDomains"
            )
        response.headers["X-Request-Id"] = request_id
        response.headers["X-Response-Time"] = f"{(time.perf_counter() - started) * 1000:.1f}ms"
        return response


app.add_middleware(SecurityMiddleware)

app.include_router(auth.router, prefix="/api")
app.include_router(students.router, prefix="/api")
app.include_router(ops.router, prefix="/api")
app.include_router(admin.router, prefix="/api")


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}


if WEB_DIST.exists():
    app.mount("/assets", StaticFiles(directory=WEB_DIST / "assets"), name="assets")


@app.get("/{full_path:path}")
def spa(full_path: str):
    """Serve the built single-page app, with path containment."""
    if full_path.startswith("api"):
        return JSONResponse({"detail": "Not found"}, status_code=404)

    if WEB_DIST.exists():
        candidate = (WEB_DIST / full_path).resolve()
        try:
            candidate.relative_to(WEB_DIST.resolve())
        except ValueError:
            return JSONResponse({"detail": "Not found"}, status_code=404)
        if candidate.is_file():
            return FileResponse(candidate)
        index = WEB_DIST / "index.html"
        if index.is_file():
            return FileResponse(index)

    return JSONResponse(
        {
            "detail": "UI bundle not built. Run: cd crm_app/web && npm install && npm run build",
        },
        status_code=503,
    )
