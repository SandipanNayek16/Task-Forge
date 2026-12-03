# TaskForge

A project and workflow management workspace for the ARTH Full Stack Engineer assignment. React + TypeScript, FastAPI, SQLAlchemy, PostgreSQL, Alembic and Docker Compose. Centralized Policy-Based Access Control (PBAC) with no RBAC.

## Current design transformation

The current product design includes an original TaskForge identity, responsive light and dark surfaces, a lazy WebGL Forge Engine with a static fallback, an authorized command palette, and keyboard/pointer Kanban movement backed by the existing task API. The product preview uses clearly labeled illustrative data; authenticated pages continue to use the real API and existing PBAC. The landing page also supports a consistent light palette and pointer-reactive 3D motion.

Design rationale and tokens are in [DESIGN_RESEARCH.md](DESIGN_RESEARCH.md) and [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md); current check results and production verification are tracked in [PRODUCTION_VERIFICATION.md](PRODUCTION_VERIFICATION.md).

## Live Production URLs

- **Frontend (Vercel):** https://frontend-task-forge.vercel.app/
- **Backend API (Render):** https://task-forge-0k5w.onrender.com/ (Swagger: https://task-forge-0k5w.onrender.com/docs)
- **Repository (GitHub):** https://github.com/SandipanNayek16/Task-Forge

## Architecture

### Local Development (Docker Compose)
Browser → Nginx (`localhost:3000`, React SPA + same-origin `/api/` proxy) → FastAPI (`backend:8000`) → PBAC / Services → SQLAlchemy → PostgreSQL 16 (`db:5432`). If either default port is busy, set `TASKFORGE_WEB_PORT` or `TASKFORGE_API_PORT` before running Compose.

### Production (Vercel + Render + PostgreSQL)
Browser → Vercel (`https://<your-app>.vercel.app`, React SPA + `/api/:path*` rewrite proxy) → Render Docker Web Service (`https://<your-api>.onrender.com`, FastAPI + Uvicorn) → PostgreSQL.

Because Vercel rewrites `/api/:path*` to Render, the browser communicates exclusively with the Vercel origin. This preserves same-origin `HttpOnly; Secure; SameSite=Strict` refresh cookies without cross-origin CORS issues.

## Assignment Compliance

The primary Full Stack Engineer assignment is the acceptance checklist. The companion ARTH guide supplies implementation suggestions and examples; suggested folder names and optional bonus features are not additional mandatory requirements. See [docs/assignment-compliance.md](docs/assignment-compliance.md) for a requirement-by-requirement implementation map.

TaskForge uses the selected assignment stack: FastAPI, React with TypeScript, PostgreSQL, Alembic migrations, Docker, and Docker Compose. It implements JWT authentication, project and membership management, task CRUD/search/filtering/pagination, the seven required PBAC policies, dashboard statistics, responsive UI states, and OpenAPI documentation at `/docs`.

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
npm run build
npm test
```
Check formatting with `npm run format:check` or apply the project formatter with `npm run format`.

---

## Production Deployment (Current)

- **Frontend:** [frontend-task-forge.vercel.app](https://frontend-task-forge.vercel.app/)
- **Backend:** [task-forge-0k5w.onrender.com](https://task-forge-0k5w.onrender.com/), with Swagger at `/docs`.
- **Database:** a dedicated Neon project named `TaskForge Production` in Singapore, database `taskforge`. Its connection URL is stored only in the Render `DATABASE_URL` secret. The unrelated `SanDY_CarDealer` project is not used by TaskForge.
- **Live backend revision:** the security hardening was introduced in `532ffdc`; the final application audit commit `6b1941c` is deployed, and post-deploy authentication passed. The Docker entrypoint applied the Alembic migration and the expected tables are present.
- **Current data:** the earlier project data from Render's ephemeral SQLite instance was not recovered. The designated production verification account remains; its temporary project and task were deleted after testing. Register your own account to start using this database; the prior account and workspace were not recovered.
- **Plan limits:** this project is on Neon Free (currently 1 GB storage, 100 compute-hours per month, and a six-hour instant restore window). Monitor usage and move to an appropriate paid plan and backup policy before relying on TaskForge for critical production data.

Render's service environment contains `DATABASE_URL`, `JWT_SECRET`, `ENVIRONMENT=production`, and `COOKIE_SECURE=true`. Secret values must remain in the hosting provider and must never be committed. `render.yaml` documents the settings needed when creating a new Render service. On startup, `backend/Dockerfile` runs `alembic upgrade head` and starts Uvicorn.

The live Render and Vercel-proxied health endpoints return HTTP 200. Both return `Cache-Control: no-store`; the Vercel proxy also returns `Pragma: no-cache`.

---

## Production Deployment Checklist

- [x] Dedicated PostgreSQL database configured as a Render secret; migration applied and schema verified.
- [x] Strong `JWT_SECRET`, `ENVIRONMENT=production`, and `COOKIE_SECURE=true` configured in Render.
- [x] `frontend/vercel.json` targets the live Render HTTPS backend.
- [x] Health checks return HTTP 200 through Render and the Vercel proxy, with no-store response headers.
- [x] Exercise registration, login, protected profile access, refresh-token rotation and replay rejection, logout, and cookie clearing using a designated verification account. The account record remains because the app does not expose account deletion; temporary project/task data was deleted.
- [x] Save and display maximum-length project and task content at 375px and 320px viewport widths; neither viewport had horizontal overflow.
- [x] Confirm the verification account created before the final Render deployment remained accessible afterward.
- [ ] Review Neon Free usage and backup needs before production-critical use.
- [ ] If an external backup of the earlier workspace is found, validate and restore it separately; the current database contains no old records.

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

## Assumptions and Trade-offs

- A project creator is its owner and is also inserted as a project member so the visibility policy is consistent.
- Only the owner may edit/delete a project or add/remove members. A member can be removed only after their assigned tasks are reassigned.
- A task update is allowed only to a current project member who created the task or is assigned to it.
- A task may be deleted only while it is `todo` and only by the project owner. Completing a task requires a non-empty title and description, a priority, a due date, and an assignee.
- Project deletion explicitly removes task and membership rows before the project. Database foreign keys also protect dependent records.
- Refresh sessions are stored server-side as one-way hashes and rotated through an HttpOnly cookie. Access tokens are short-lived JWTs held in browser memory.
- Authentication rate limits are process-local. They protect a single instance but are not shared across multiple replicas; a distributed limiter is a follow-up if the service scales horizontally.
- The current low-cost hosting setup has cold starts and provider quotas. Neon Free can suspend compute at its usage limit; it is not a substitute for a production backup and availability plan.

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
