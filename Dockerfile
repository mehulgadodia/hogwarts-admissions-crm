# syntax=docker/dockerfile:1

# crm_app: FastAPI + SQLite backend, serving the built React console.
# Build from the repository root:  docker build -t crm_app .

# ---- stage 1: build the React console ----
FROM node:20-alpine AS web
WORKDIR /web
COPY crm_app/web/package.json crm_app/web/package-lock.json ./
RUN npm ci
COPY crm_app/web/ ./
RUN npm run build

# ---- stage 2: python runtime ----
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1
WORKDIR /app
COPY crm_app/requirements.txt crm_app/requirements.txt
RUN pip install --no-cache-dir -r crm_app/requirements.txt
COPY crm_app/ crm_app/
COPY --from=web /web/dist crm_app/web/dist
# Keep the SQLite file outside the app tree so a mounted volume can hold it.
ENV CRM_DB=/data/crm.sqlite3
RUN mkdir -p /data
EXPOSE 8000
CMD ["sh", "-c", "exec uvicorn crm_app.server.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
