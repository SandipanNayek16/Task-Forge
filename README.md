# TaskForge

TaskForge is a project and task tracker I built for the ARTH Full Stack Engineer assignment. I wanted the project and task screens to feel straightforward to use, while keeping access rules in the API instead of relying on the frontend.

**Stack:** React, TypeScript, FastAPI, SQLAlchemy, PostgreSQL, Alembic, and Docker Compose.

## What it does

- Create projects and manage their members.
- Create, assign, search, filter, and update tasks in list or Kanban views.
- See task counts and project summaries on the dashboard.
- Sign in with short-lived access tokens and rotating refresh sessions.
- Use the app in light or dark mode, including on smaller screens.

The public landing page has a separate illustrative workspace preview. After signing in, project and task data comes from the API.

## Access rules

TaskForge uses policy-based access control (PBAC). The rules live in `backend/app/policies.json` and are checked by the backend for each protected action. A project is visible to its members; project owners manage the project and membership. Unknown actions are denied.

The assignment checklist and implementation notes are in [docs/assignment-compliance.md](docs/assignment-compliance.md).

## Run it locally

You’ll need Docker Desktop with Docker Compose.

```powershell
Copy-Item .env.example .env
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000). The API docs are at [http://localhost:8000/docs](http://localhost:8000/docs).

Compose keeps PostgreSQL data in a named volume. Use `docker compose down` to stop the app; adding `-v` removes that volume and its data.

## Work on the frontend or API

For the frontend, install Node.js, then:

```sh
cd frontend
npm install
npm run dev
```

For the API, create a virtual environment and install the backend requirements:

```sh
cd backend
python -m venv .venv
# Activate the environment, then:
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload
```

The local environment uses SQLite by default. To run the backend tests:

```sh
cd backend
python -m pytest -v
```

To check the frontend formatting and production build:

```sh
cd frontend
npm run format:check
npm run build
```

## How the repository is organized

- `backend/app/` — API routes, database models, validation, authentication, and access policies.
- `backend/alembic/` — database migrations.
- `backend/tests/` — API and policy tests.
- `frontend/src/` — React pages, API client, and UI components.
- `docker-compose.yml` — local PostgreSQL, API, and frontend services.

## Hosted demo

- App: [frontend-task-forge.vercel.app](https://frontend-task-forge.vercel.app/)
- API documentation: [task-forge-0k5w.onrender.com/docs](https://task-forge-0k5w.onrender.com/docs)

The demo uses Vercel for the frontend and Render for the API, with PostgreSQL on Neon. Render may take a little while to wake up after inactivity. Register an account to try the app. The older workspace from an earlier ephemeral deployment was not migrated.

For a new deployment, set the production database URL and a strong JWT signing secret in the hosting provider’s secret settings. Do not commit production credentials. The API’s authentication rate limits are held in process memory, so a multi-instance deployment would need a shared rate limiter.

## Project notes

The design decisions and UI references are in [DESIGN_RESEARCH.md](DESIGN_RESEARCH.md) and [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md). Production verification notes are in [PRODUCTION_VERIFICATION.md](PRODUCTION_VERIFICATION.md).
