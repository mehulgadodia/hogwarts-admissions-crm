# Hogwarts Admissions CRM

A FastAPI + SQLite backend with a React + TypeScript console for a college admissions desk: students,
fees, documents, tickets and an audit log, with roles (dean, verifier, counselor) enforced server-side.
The application lives in [`crm_app/`](crm_app/README.md).

## Run it

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r crm_app/requirements.txt
(cd crm_app/web && npm ci && npm run build)
uvicorn crm_app.server.main:app --port 8000 --no-proxy-headers
```

Open http://127.0.0.1:8000. Demo accounts are seeded on first boot (`dean@hogwarts.edu` / `Dean@2026`).
These logins are intentionally shared for a recruiter demo. Use synthetic data only. More detail in [`crm_app/README.md`](crm_app/README.md).

## Deploy it

The repo ships a multi-stage `Dockerfile`: it builds the React console with Node, then runs the API on
uvicorn at `0.0.0.0:$PORT`.

```bash
docker build -t crm_app . && docker run -p 8000:8000 crm_app
```

For persistent demo state, point `CRM_DB` at a writable directory on a mounted volume. Do not put real student data in this demo.
