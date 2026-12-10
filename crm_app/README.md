# Hogwarts Admissions CRM — v2 (proper UI + server-enforced security)

A rebuild of the Hogwarts admissions dashboard as a real application: a FastAPI + SQLite
backend that owns the data and the rules, and a React + TypeScript console that only reflects
what the server allows.

Design language: black canvas, `#0a0a0a` cards,
`#1a1a1a` borders, blue primary with amber accents, Fira Sans for text and Fira Code for
labels and numbers, rounded-2xl panels.

## Run it

```bash
python3 -m venv .venv && source .venv/bin/activate
# Build the browser app and start the backend. Start from the repository root.
pip install -r crm_app/requirements.txt
(cd crm_app/web && npm ci && npm run build)
uvicorn crm_app.server.main:app --port 8000 --no-proxy-headers

# 2. open http://127.0.0.1:8000
```

`--no-proxy-headers` matters: uvicorn trusts `X-Forwarded-For` from localhost by default,
which would let a caller rotate that header and slip past the per-IP sign-in limit. Only
drop the flag (and set `CRM_TRUST_PROXY=1`) when the app really sits behind a reverse proxy
that overwrites the header itself.

The server serves the built UI from `crm_app/web/dist`.
For UI development with hot reload:

```bash
cd crm_app/web
npm ci
npm run dev        # http://127.0.0.1:5173, proxies /api to :8000
npm run build      # typecheck + production bundle into dist/
```

## Demo accounts

| Role | Email | Password | What it can do |
| --- | --- | --- | --- |
| Dean / Management | `dean@hogwarts.edu` | `Dean@2026` | Everything: unmasked PII, fees, users, audit trail |
| Verification Officer | `verifier@hogwarts.edu` | `Verify@2026` | Verify or reject documents; contact details stay masked; no fee or stage writes |
| Admissions Counselor | `priya@hogwarts.edu` | `Counsel@2026` | Only their own students; can log interactions, move stage, open tickets |

Counselors `rajesh@`, `anita@` and `vikram@hogwarts.edu` use `Counsel@2026`.

## Screens

- **Overview** — KPIs, admissions funnel, program seat matrix, counselor performance, lead-source ROI.
- **Students** — filterable, paginated records; click a row for the 360 drawer (timeline, documents,
  fees, support) with stage changes and interaction logging.
- **Documents** — verification queue with mandatory rejection reasons.
- **Fees** — billed / collected / outstanding, overdue heads, mark-paid for the Dean only.
- **Support** — ticket queue with status transitions.
- **Audit trail** — every allow and deny, newest first, filterable.
- **Security** — the controls that are enforced, live counts, the role capability matrix and the
  CSP that ships with every response.

## Security model

Deny by default, enforced on the server for every request:

| Control | How it works |
| --- | --- |
| Sessions | Random 256-bit token in an HttpOnly, SameSite=Strict cookie; only its SHA-256 fingerprint is stored; 8-hour expiry; logout deletes the row |
| Passwords | PBKDF2-HMAC-SHA256, 240,000 rounds, per-user salt, constant-time comparison |
| CSRF | Every POST/PATCH/DELETE must carry the per-session `X-CSRF-Token`; mismatches are denied and audited |
| Authorisation | Three roles mapped to explicit capabilities; an endpoint declares the capability it needs, anything not granted is refused (403) and audited |
| Row scoping | Counselors can only read or write students assigned to them, and the tickets of those students, enforced in SQL and re-checked on every write, not in the UI |
| PII masking | Phone and email masked unless the role holds `pii.unmask` (Dean) or the counselor owns the record |
| Audit | Append-only `audit_log`; one row per decision; free text scrubbed of emails and phone numbers before storage |
| Headers | Strict CSP (self-only scripts, `frame-ancestors none`), nosniff, no-referrer, no-store, COOP/CORP |
| Input validation | Pydantic models with length, pattern and enum constraints on every write |
| Rate limiting | 8 sign-in attempts per IP per 5 minutes, 240 API requests per IP per minute, 256 KB body cap. The client IP comes from the socket; `X-Forwarded-For` is ignored unless `CRM_TRUST_PROXY=1` |
| SQL | Parameterised queries only; no string-built SQL from user input |

## Project layout

```
crm_app/
├── server/
│   ├── main.py           # app factory, security middleware, static SPA serving
│   ├── security.py       # roles, capabilities, hashing, masking, rate limiter, headers
│   ├── deps.py           # session lookup, CSRF guard, capability dependencies
│   ├── db.py             # schema and connection handling
│   ├── seed.py           # deterministic synthetic data
│   ├── audit.py          # append-only audit writes
│   ├── schemas.py        # request models
│   └── routers/          # auth, students, operations, admin
├── web/                  # React + TS + Vite + Tailwind console
└── requirements.txt
```

## Limits (deliberate, for a demo)

- Synthetic data only. No real student records, and no file uploads for documents (status only).
- SQLite and an in-process rate limiter: fine for one process, not for a cluster.
- Serve over HTTPS in any real deployment; the session cookie sets `Secure` automatically when the
  request arrives over TLS, and HSTS is added then too.
- The demo logins above are intentionally shared. Use only synthetic data in this demo.
- `HOGWARTS_DASHBOARD/` is untouched; this app is additive and can replace it whenever you are ready.
