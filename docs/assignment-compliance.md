# Assignment Compliance

## How to read the two documents

The 10-page **Full Stack Engineer Assignment** defines the requested evaluation criteria. The 65-page **ARTH Python Full Stack Developer Assignment Reference Material** is a step-by-step guide with examples, suggested folders, and optional recommendations. The primary assignment takes precedence where the guide is more prescriptive. TaskForge follows the approved stack: FastAPI, React, PostgreSQL, and Docker.

## Required features

| Assignment requirement | TaskForge implementation | Evidence |
| --- | --- | --- |
| User registration, login, logout, protected APIs, JWT validation, secure password hashing | Registration and login issue short-lived access JWTs; refresh sessions are stored as hashes and rotated through an HttpOnly cookie; protected routes validate identity; passwords use Argon2 hashing. | `backend/app/main.py`, `backend/app/security.py`, `backend/app/models.py` |
| Project create, view, update, delete | Project endpoints support create/list/detail/partial update/delete. Membership-scoped reads and owner-only changes are enforced server-side. | `backend/app/main.py`, `backend/app/services.py`, `backend/app/policies.json` |
| Add and remove project members | Owners can add registered members by email and remove them after their assigned tasks are reassigned. Project owners are automatically members. | `backend/app/main.py`, `backend/app/models.py` |
| Task CRUD, search, status/priority filters, pagination | Task endpoints support create/list/detail/partial update/delete, text search, combined filters, and bounded page/limit pagination. | `backend/app/main.py`, `backend/app/services.py` |
| Required task fields | Tasks store title, description, project, creator, optional assignee, priority, status, due date, and timestamps. Constraints and schemas validate status, priority, IDs, and assignment membership. | `backend/app/models.py`, `backend/app/schemas.py`, `backend/alembic/versions/0001_initial.py` |
| Centralized PBAC, with no RBAC | A JSON policy file and a single `authorize(user, action, resource)` decision layer implement project visibility/update/delete, member management, task visibility/create/update/delete/completion. | `backend/app/policies.json`, `backend/app/pbac.py` |
| Project visibility and update/delete policies | Members can view a project; only the owner can update or delete it. Private resources are concealed from non-members. | `backend/app/pbac.py`, `backend/app/services.py` |
| Task creation/update/delete/completion policies | Project members create tasks. Current members who created or are assigned a task can update it. Only the owner deletes a `todo` task. Completion requires an assignee and complete required fields. | `backend/app/pbac.py`, `backend/app/main.py`, `backend/app/policies.json` |
| Dashboard and task-management UI | The React application has registration, login, dashboard statistics, project listing/details, task details, personal tasks, loading/error/empty states, form validation, task status controls, search/filter/pagination, and a switchable Kanban view. | `frontend/src/main.tsx`, `frontend/src/api.ts`, `frontend/src/style.css` |
| Responsive, intuitive interface | The workspace has a persistent navigation shell, project/task views, analytics cards, responsive mobile breakpoints, and explicit long-text wrapping. The Kanban view uses Todo, In Progress, and Completed columns. | `frontend/src/style.css`, `frontend/src/main.tsx` |
| REST APIs, validation, status codes, consistent errors, documentation | FastAPI schemas validate inputs; shared exception handlers return consistent envelopes; create/delete operations use suitable HTTP statuses. Swagger UI and OpenAPI JSON are available at `/docs` and `/openapi.json`. | `backend/app/main.py`, `backend/app/schemas.py` |
| Relational schema and migrations | Users, projects, project memberships, tasks, and refresh sessions have relational keys, uniqueness/check constraints, indexes, and an Alembic migration. | `backend/app/models.py`, `backend/alembic/versions/0001_initial.py` |
| Tests | Pytest API and PBAC tests cover core behavior; CI runs backend checks with an isolated PostgreSQL service. | `backend/tests/`, `.github/workflows/ci.yml` |
| Docker and one-command local startup | Compose starts Postgres, the migrated FastAPI backend, and the React/Nginx frontend with health checks. Run `docker compose up --build`. | `docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile` |
| Submission materials | The repository includes the README, `.env.example`, migration files, Docker configuration, GitHub Actions CI, and generated Swagger/OpenAPI docs. Git history has multiple focused commits. | `README.md`, `.env.example`, `render.yaml`, `.github/workflows/ci.yml` |

## Policies and deliberate choices

- **Project owner:** the creator owns the project and receives a membership row, so owner visibility also follows the member visibility policy.
- **Membership management:** only the owner can add or remove members. A member with assigned tasks must have those tasks reassigned before removal.
- **Task updates:** authorization requires current project membership and either authorship or assignment.
- **Task deletion:** only the project owner may delete a task, and only while its status is `todo`.
- **Completion:** a task needs a non-blank title and description, a priority, a due date, and an assignee before it can be completed.
- **Project deletion:** dependent tasks and memberships are removed in the same transaction before the project row is deleted.
- **Authentication:** a stateful, hashed refresh session supports token rotation and revocation; access JWTs remain in browser memory.
- **Rate limiting:** counters are process-local. This avoids another service for the current single-instance deployment; a multi-instance deployment should use a shared limiter.

## Current production state

The hardened backend is live on Render and uses a dedicated TaskForge Neon Postgres project. Its migration was applied and the expected schema was verified. The designated verification account remains in the database; its temporary project and task were deleted, and the browser session was revoked. The earlier project from Render's ephemeral SQLite instance was not recovered, so the previous account cannot sign in against this new database; register your own account to start using it.

The Neon project is on the Free plan, with usage limits and a six-hour instant-restore window. Monitor its compute and storage. Move to a suitable paid plan and set a backup policy before treating the service as critical production infrastructure. Live health checks pass through Render and the Vercel proxy. Production registration, login, protected profile access, secure cookie issuance, refresh rotation/replay rejection, logout, and maximum-length content at 375px and 320px were verified on 2026-12-02. The verification account created before the final Render deployment remained accessible afterward. The account record remains because the application has no account-deletion flow; its project and task test data were removed.

## Review preparation

Before submitting, be ready to explain why PBAC is used instead of role groups, how policy facts are assembled, how project membership scopes task reads, how completion checks use the proposed task state, how refresh-token hashes are rotated, why Alembic is used, what happens on project/member deletion, and which trade-offs change if the application scales to multiple backend instances.
