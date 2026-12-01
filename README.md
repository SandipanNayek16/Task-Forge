# TaskForge

A lightweight project management workspace for the ARTH Full Stack Engineer assignment. React + TypeScript, FastAPI, SQLAlchemy, PostgreSQL, Alembic and Docker Compose. No RBAC.

## Run locally

Install Docker Desktop, start it, then run from this directory:

```sh
cp .env.example .env
docker compose up --build
```

On Windows PowerShell use `Copy-Item .env.example .env`. Open http://localhost:3000. Register two accounts to test collaboration. Swagger: http://localhost:8000/docs; ReDoc: http://localhost:8000/redoc. Stop with `docker compose down`; avoid `-v` unless you intend to erase data. The defaults are for local development only.

## Architecture

Browser → Nginx (React SPA and same-origin API proxy) → FastAPI routers → authentication / service helpers / PBAC → SQLAlchemy → PostgreSQL. Alembic applies migrations before the API starts. The database has a persistent Docker volume. The backend is a modular monolith, not distributed microservices. The API entrypoint currently groups route handlers in one module; shared query and authorization logic live separately.

## Authorization

`app/pbac.py` is the centralized decision engine. `policies.json` specifies required and alternative named facts. Unknown actions are denied. Project visibility is scoped through the membership query helper, including task search and dashboard aggregates. Project owners are automatically members. Only owners manage membership, edit or delete projects. Members create tasks. Only current members who are creators or assignees can update tasks. Only the project owner can delete a Todo task. Completion additionally requires a nonblank title and description, priority, due date and an assignee. Completion is checked on the proposed state, after update permission is checked against the original state. Private resources return 404; denied actions on visible resources return 403. The frontend is not an authorization boundary.

## Data model

Users have unique normalized emails and Argon2 password hashes. Projects reference owners. Project members have a composite primary key (project_id, user_id). Tasks reference project, creator and optional assignee; a composite foreign key ensures assignees belong to the project. Status and priority are constrained. Composite indexes support project-scoped filters. Auth sessions hold a hashed refresh secret and expiry. Project deletion removes tasks and memberships in a transaction. Member removal is blocked while any task remains assigned to that member; owners cannot be removed. Project mutations lock the project row in PostgreSQL to serialize membership and task changes.

## Authentication

15-minute signed JWT access tokens are held in browser memory. Seven-day refresh secrets are stored in HttpOnly SameSite=Strict cookies and rotated on refresh; only their hashes are stored in the database. Logout deletes the session, invalidating its access tokens immediately. Production requires HTTPS, COOKIE_SECURE=true and a strong JWT_SECRET. Refresh sessions have a fixed server-side expiry. Concurrent refreshes across browser tabs may require signing in again. No email verification, password reset or rate limiting is implemented; add these before public production deployment.

## API

Prefix `/api/v1`. Interactive OpenAPI documentation is available at `/docs` on the backend. Register/login/logout/refresh/me under `/auth`; project CRUD under `/projects`; member list/add/remove under `/projects/{id}/members`; project task list/create under `/projects/{id}/tasks`; task details/update/delete under `/tasks/{id}`; global task listing under `/tasks`; statistics under `/dashboard/stats`. Task listings accept `search`, `status`, `priority`, `page`, `limit`, and `mine`. Status values: todo, in_progress, completed. Priority: low, medium, high. Responses use success/data or success/error; deletions return 204. Dashboard active projects have at least one unfinished task; pending tasks are Todo or In Progress. Project PATCH currently accepts the complete editable project form. Task PATCH accepts partial updates.

## Environment

| Variable | Purpose |
|---|---|
| POSTGRES_PASSWORD | Database password (use URL-safe characters for Compose URL) |
| JWT_SECRET | JWT signing secret |
| ENVIRONMENT | development or production |
| COOKIE_SECURE | true for HTTPS |
| DATABASE_URL | Backend SQLAlchemy URL; Compose supplies this automatically |

## Development and tests

Backend: `cd backend`, create a Python virtual environment, install `pip install -r requirements.txt`, set DATABASE_URL if desired, run `alembic upgrade head`, then `uvicorn app.main:app --reload`. Frontend: `cd frontend`, `npm install`, `npm run dev`; Vite proxies API requests to localhost:8000. SQLite is supported for local development and tests; PostgreSQL is the intended deployment database.

Run `python -m pytest -q` from backend. Tests cover policy allow/deny cases and a multi-user API workflow. GitHub Actions runs tests, frontend build and Docker build on push/PR. The supplied environment verified 19 Python tests; Docker and frontend build could not be executed there because Docker and cached npm dependencies were unavailable. Run both locally before submission. No live deployment is claimed.

## Trade-offs and scope

The board is paginated and status changes use the task edit dropdown rather than drag-and-drop. Configurable PBAC, refresh rotation, and CI are included; activity timeline, audit logs, email, Redis and WebSockets are deferred. UI uses custom CSS rather than a component framework to reduce dependencies. The app is a production-oriented assignment baseline, not a hardened public SaaS. Review the source and tests before presenting it. Do not represent generated commits as personal work you performed; AI assistance is allowed by the assignment.
