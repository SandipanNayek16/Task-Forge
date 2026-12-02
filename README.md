# TaskForge

A lightweight project management workspace for the ARTH Full Stack Engineer assignment. React + TypeScript, FastAPI, SQLAlchemy, PostgreSQL, Alembic and Docker Compose. Centralized Policy-Based Access Control (PBAC) with no RBAC.

## Live Production URLs

- **Frontend (Vercel):** https://frontend-task-forge.vercel.app/
- **Backend API (Render):** https://task-forge-0k5w.onrender.com/ (Swagger: https://task-forge-0k5w.onrender.com/docs)
- **Repository (GitHub):** https://github.com/SandipanNayek16/Task-Forge

## Architecture

### Local Development (Docker Compose)
Browser → Nginx (`localhost:3000`, React SPA + same-origin `/api/` proxy) → FastAPI (`backend:8000`) → PBAC / Services → SQLAlchemy → PostgreSQL 16 (`db:5432`).

### Production (Vercel + Render + PostgreSQL)
Browser → Vercel (`https://<your-app>.vercel.app`, React SPA + `/api/:path*` rewrite proxy) → Render Docker Web Service (`https://<your-api>.onrender.com`, FastAPI + Uvicorn) → PostgreSQL.

Because Vercel rewrites `/api/:path*` to Render, the browser communicates exclusively with the Vercel origin. This preserves same-origin `HttpOnly; Secure; SameSite=Strict` refresh cookies without cross-origin CORS issues.

## Security and data invariants

- `backend/app/config.py` validates environment, database, signing key, cookie, and rate limit settings before the API starts. Cloud deployments must explicitly set `ENVIRONMENT`; production requires PostgreSQL, a strong `JWT_SECRET`, and `COOKIE_SECURE=true`.
- Authentication and API responses use `Cache-Control: no-store`. Refresh cookies are `HttpOnly`, `Secure` in production, `SameSite=Strict`, and scoped to `/api/v1/auth`.
- Login, registration, and refresh are rate limited. Limits use the direct socket peer and a one-way hash of the account or session identifier. Forwarded client IP headers are ignored because the deployment proxy chain has not been validated. Limits are process-local; multiple backend replicas do not share counters.
- Password input is stored exactly as entered. Names, task titles, and email addresses are normalized or validated separately.
- `policies.json` is validated at startup and denies unknown actions. No RBAC layer is used.
- Project, task-list, task-detail, and dashboard visibility share one membership rule: a user can see a project and its tasks only while a `project_members` row exists. Project creators are inserted as members. Removing a member requires their assigned tasks to be reassigned first.
- Task changes and membership changes serialize on the project row before reading task state. This keeps reassignment, member removal, completion checks, and deletion consistent on PostgreSQL. SQLite foreign keys are enabled for local development.
- Production data is not used by automated tests. CI provisions a disposable PostgreSQL service for migrations and API concurrency coverage.
- The dashboard export downloads JSON for the signed-in account's visible profile, projects, project members, and tasks. Password hashes, refresh sessions, access tokens, and database credentials are excluded; treat downloaded backups as sensitive files.

---

## Run Locally (Docker Compose)

1. Install and start Docker Desktop.
2. Copy the environment template:
   - **macOS / Linux:** `cp .env.example .env`
   - **Windows PowerShell:** `Copy-Item .env.example .env`
3. Build and start all services:
   ```sh
   docker compose up --build
   ```
4. Open `http://localhost:3000`. Register two accounts to test multi-user collaboration and PBAC rules.
   - Swagger UI: `http://localhost:8000/docs`
   - ReDoc: `http://localhost:8000/redoc`
   - Health check: `http://localhost:3000/api/v1/health`
5. Stop services with `docker compose down` (avoid `-v` unless you intend to wipe the PostgreSQL volume).

---

## Local Development & Tests (Without Docker)

### Backend
```sh
cd backend
python -m venv .venv
# Linux/macOS: source .venv/bin/activate
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload
```
Run the test suite:
```sh
cd backend
python -m pytest -v
```

### Frontend
```sh
cd frontend
npm install
npm run dev
```
Vite proxies `/api` requests to `http://localhost:8000`.
Run type-checking and production build:
```sh
cd frontend
npx tsc --noEmit && npm run build
```

---

## Production Deployment

### 1. Database (existing PostgreSQL)
1. Identify the database that currently contains the production workspace before changing the backend configuration. Preserve or export its records before deploying any database change.
2. The current Render revision has no `DATABASE_URL` and falls back to container-local SQLite; the live workspace currently has one project. Export and preserve this data before changing the service. Do not use a newly created database or an unrelated Neon project as `DATABASE_URL`. The connected Neon account was checked during this audit and its only project belongs to a different application.
3. Once the correct existing PostgreSQL database is confirmed, configure its connection string as a secret in Render (for Neon, use `sslmode=require`). `backend/app/db.py` normalizes `postgres://` and `postgresql://` URLs to `postgresql+psycopg://` for SQLAlchemy + psycopg v3, and enables `pool_pre_ping` + `pool_recycle=300` for connection stability.

### 2. Backend (Render using Docker)
1. Push this repository (`SandipanNayek16/Task-Forge`) to GitHub.
2. In Render, create a **New Blueprint** (or **New Web Service** → Docker) pointing to the repository:
   - `render.yaml` configures `taskforge-api` using `./backend/Dockerfile` with `healthCheckPath: /api/v1/health`.
   - Set `DATABASE_URL` in Render's Environment Variables to your Neon PostgreSQL connection string (marked `sync: false` in `render.yaml` so secrets are never committed).
   - `JWT_SECRET` is auto-generated by Render (`generateValue: true`, >= 32 characters).
   - `ENVIRONMENT=production` and `COOKIE_SECURE=true` are set automatically.
3. On container startup, `backend/Dockerfile` runs `alembic upgrade head` against Neon and starts Uvicorn on `0.0.0.0:${PORT:-8000}`.
4. Copy your live Render service URL (e.g. `https://taskforge-api.onrender.com`).

### 3. Frontend (Vercel)
1. Update `frontend/vercel.json` if your Render URL differs from `https://taskforge-api.onrender.com`:
   ```json
   {
     "rewrites": [
       { "source": "/api/:path*", "destination": "https://<your-render-service>.onrender.com/api/:path*" },
       { "source": "/(.*)", "destination": "/index.html" }
     ]
   }
   ```
2. In Vercel, import `SandipanNayek16/TaskForge` and set:
   - **Root Directory:** `frontend`
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Deploy and verify `https://<your-app>.vercel.app/api/v1/health` returns `{"success":true,"data":{"status":"healthy"}}`.

---

## Production Deployment Checklist

- [ ] Existing production database identified, its records preserved, and `DATABASE_URL` set in Render to that database (never committed to Git). Do not use the unrelated connected Neon project.
- [ ] `JWT_SECRET` in Render is a strong random string of at least 32 characters (`ENVIRONMENT=production` enforces this on startup).
- [ ] `COOKIE_SECURE=true` is set in Render so the `refresh_token` cookie is `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth`.
- [ ] `frontend/vercel.json` points `/api/:path*` to the exact live Render HTTPS backend URL.
- [ ] Alembic migrations (`alembic upgrade head`) ran cleanly against Neon PostgreSQL.
- [ ] `/api/v1/health` returns HTTP 200 through both Render and Vercel proxy.
- [ ] Registration, login, `/auth/refresh` rotation, `/auth/logout`, and SPA deep-link refreshes (e.g. `/dashboard`, `/projects/:id`) work on the live Vercel URL.
- [ ] All PBAC policies (`project.view`, `project.update`, `project.delete`, `member.manage`, `task.view`, `task.create`, `task.update`, `task.delete`, `task.complete`) remain enforced server-side.

---

## Troubleshooting Guide

- **Session does not persist across page reloads in production (401 on `/api/v1/auth/refresh`)**
  - Ensure `frontend/vercel.json` rewrites `/api/:path*` to your Render backend so the frontend calls `/api/v1/...` on the same Vercel origin.
  - Ensure `COOKIE_SECURE=true` on Render (HTTPS is required for `Secure` cookies; `false` on HTTP localhost).
  - Verify `frontend/src/api.ts` uses relative `/api/v1` paths (not a hardcoded cross-origin Render URL).
- **Render health check fails or container times out**
  - Verify `backend/Dockerfile` binds to `--port ${PORT:-8000}` (Render injects `PORT`, typically `10000`).
  - Check Render logs for `alembic upgrade head` errors (usually an invalid `DATABASE_URL` or missing `?sslmode=require`).
- **`ModuleNotFoundError: No module named 'psycopg2'` with Neon**
  - Ensure `backend/app/db.py` includes `normalize_database_url` (rewrites `postgresql://` and `postgres://` to `postgresql+psycopg://`).
- **Backend crashes on startup with `RuntimeError: Set a strong JWT_SECRET`**
  - When `ENVIRONMENT=production`, `JWT_SECRET` must be at least 32 characters and must not start with `local-development`.
- **Render free-tier cold start**
  - Free-tier Render services spin down after inactivity; the first request after idle may take 30–50 seconds while the container wakes up.

---

## Authorization (PBAC)

`backend/app/pbac.py` is the centralized decision engine driven by `backend/app/policies.json`. Unknown actions are denied.
- Project visibility is scoped to members (`visible_projects`), including task search and dashboard stats. Project owners are automatically added as members.
- Only owners manage membership, edit projects, or delete projects.
- Members can create tasks; only current members who are the task creator or assignee can update tasks.
- Only the project owner can delete a `todo` task.
- Completing a task (`task.complete`) requires a non-blank title, non-blank description, priority, due date, and an assignee (checked against the proposed state).
- Private resources return `404`; denied actions on visible resources return `403`.

## Environment Variables

| Variable | Purpose | Local Default | Production |
|---|---|---|---|
| `POSTGRES_PASSWORD` | Docker Compose Postgres password | `localdevpassword` | N/A (Neon manages DB) |
| `DATABASE_URL` | SQLAlchemy connection URL | `sqlite:///./local.db` (Compose sets `db:5432`) | Neon `postgresql://...?sslmode=require` |
| `JWT_SECRET` | HS256 JWT signing secret | `local-development-only-change-this-secret` | Auto-generated >= 32 chars in Render |
| `ENVIRONMENT` | `development`, `test`, or `production` | `development` | `production` |
| `COOKIE_SECURE` | Sets `Secure` flag on refresh cookie | `false` | `true` |
| `AUTH_RATE_LIMIT_WINDOW_SECONDS` | Authentication rate-limit window | `60` | `60` |
| `AUTH_LOGIN_LIMIT` | Per-account login limit per window | `10` | `10` |
| `AUTH_REGISTER_LIMIT` | Per-email registration limit per window | `5` | `5` |
| `AUTH_REFRESH_LIMIT` | Per-session refresh limit per window | `30` | `30` |
