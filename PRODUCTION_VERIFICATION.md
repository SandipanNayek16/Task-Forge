# TaskForge Production Verification

**Last checked:** 2026-12-02
**Frontend:** https://frontend-task-forge.vercel.app/
**Backend:** https://task-forge-0k5w.onrender.com/
**Repository:** https://github.com/SandipanNayek16/Task-Forge

## Current verification

| Check | Result | Evidence |
|---|---|---|
| Local backend regression suite | Pass | 28 passed; PostgreSQL-only case skips without `TEST_POSTGRES_URL` |
| Full backend suite with PostgreSQL | Pass | 29 passed in a disposable Docker test container using the Compose PostgreSQL service; CI runs the same test against its isolated PostgreSQL service |
| Frontend TypeScript and production build | Pass | `npm run build` completed successfully with Vite 6.4.6 and React Router 7.18.7; `npm audit` reports zero vulnerabilities |
| Alembic migrations | Pass | Completed against a unique temporary SQLite database and the Compose PostgreSQL service; no production database was used |
| Production-data isolation | Pass | Local tests use isolated in-memory SQLite. CI PostgreSQL tests use its disposable PostgreSQL service, not Neon. |
| Frontend root | Pass | Vercel returned HTTP 200 |
| Backend health through Vercel | Pass | HTTP 200 with `Cache-Control: no-store` and `Pragma: no-cache` after adding explicit Vercel response-header rules for `/api/*` |
| Current production database | Pass, empty | A new TaskForge-specific Neon Postgres project is connected to Render. Alembic created the expected tables; read-only counts show 0 users, projects, tasks, sessions, and memberships. The earlier workspace records remain unrecovered. |
| Render backend deployment | Pass | Commit `532ffdc` is live. The first attempt stopped because `JWT_SECRET` was not configured; after setting a new strong secret and the dedicated `DATABASE_URL`, the deployment succeeded and Alembic migrated the new database. Existing auth sessions were invalidated by the secret change. |
| Neon database | Created | A new project named `TaskForge Production` and database `taskforge` were created in the existing Free Neon organization, in Singapore. It is separate from `SanDY_CarDealer`. The Free plan has usage limits; see operational notes below. |
| Direct Render health | Pass | Direct `GET /api/v1/health` returned HTTP 200 with `Cache-Control: no-store` after the hardened backend deployed. |
| Production refresh cookie | Not verified | The hardened backend is live. A no-cookie refresh request returns HTTP 401, which does not verify cookie issuance or rotation. A user login flow was not exercised. |
| Docker Compose health | Pass | `db`, `backend`, and `frontend` all reported healthy. |
| GitHub Actions | Pass | Run [46850783243](https://github.com/SandipanNayek16/Task-Forge/actions/runs/46850783243) completed successfully for `2c8d561`, including the API no-store configuration check. |
| Vercel deployment record | Not verified | The Vercel connector requires reauthentication. Public checks confirm the frontend and new API cache headers are live. |
| Maximum-length mobile layout | Partial | The login page fits a 375px viewport. The authenticated workspace has no tasks, so maximum-length project/task content was not available to check. |

## Security decisions and operational limits

- Production startup requires an explicit production environment, PostgreSQL `DATABASE_URL`, strong `JWT_SECRET`, and secure refresh cookies. Cloud deployments that omit `ENVIRONMENT` fail startup.
- API responses are marked `Cache-Control: no-store`. Refresh tokens stay in an HttpOnly cookie; access tokens remain in browser memory.
- Login, registration, and refresh limits use a one-way hash of the account or session identifier and the direct socket peer. Forwarded client IP headers are ignored until the proxy chain is verified. Counters live in process memory, so they reset on restart and are not shared across backend replicas.
- Project and task visibility follows membership rows. Owners are members on project creation; task list, task detail, and dashboard paths apply the same membership boundary. An assigned member cannot be removed until their tasks are reassigned.
- Project locking precedes task locking and task lookup is repeated after lock acquisition. SQLite foreign-key checks are active. No schema change was required, so no new migration was added.
- Automated tests never connect to the production Neon URL. The CI PostgreSQL URL points only to the job's temporary service.
- The earlier report listed temporary audit users in Neon. They were intentionally left untouched; no production user or data was deleted during this work.
- Render now uses a dedicated TaskForge Neon Postgres database; Alembic created the expected schema and read-only row counts are zero. The prior Render instance was replaced before the earlier project could be exported. The checked local SQLite file and project ZIP contain no records, and the old Neon project belongs to another app. The earlier project data remains unrecovered; restore it only from a separately verified user-owned backup or provider snapshot.
- The existing Neon project for another app was not changed. TaskForge has its own new Neon Free project in Singapore. The current Neon Free plan includes 1 GB database storage, 100 compute-hours per project per month, and a 6-hour instant restore window; it can suspend compute when the allowance is exhausted. Monitor usage and upgrade if this becomes a production-critical workload. Render's Free filesystem is ephemeral; local SQLite files are lost when a Free service spins down, restarts, or redeploys.

## Dependency audit

`pip-audit` reported no known backend vulnerabilities after updating FastAPI, Starlette, PyJWT, and pytest. A fresh frontend audit on 2026-12-02 found four React Router advisories, including a high severity route matching ReDoS. `react-router-dom` is now pinned to 7.18.7, which includes the fixes; `npm audit` reports zero vulnerabilities. The Vite advisories remain resolved. The backend audit tool is not installed in this local environment, so its prior clean result is retained from the earlier audit and CI checks cover backend tests, migration, and startup validation.

## Post-deployment checks

Remaining post-deployment checks:

1. The Vercel proxy health response includes `Cache-Control: no-store`.
2. If a separately held backup or provider snapshot of the earlier workspace is found, verify it before restoring into a separate branch or database. The new TaskForge database is empty. The Docker startup runs `alembic upgrade head`.
3. A designated test account's login response sets `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth`.
4. Refresh rotates the cookie, rejects the prior token, and logout removes the session.
5. Confirm new records persist after a Render restart and review Neon Free usage before relying on the service long term. Do not run destructive migration or cleanup commands against Neon.
