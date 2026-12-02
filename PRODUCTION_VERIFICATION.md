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
| Current authenticated workspace data | Empty | After the Render instance was replaced, the signed-in dashboard returned 0 projects and 0 tasks. The local `backend/local.db` also has 0 users, projects, tasks, sessions, and memberships. No backup or export containing the earlier project was found in this workspace. |
| Render backend deployment | Blocked | The last successful Render revision is `2fda9ea`. Deploy `83670d3` failed because `ENVIRONMENT` was unset. After setting `ENVIRONMENT=production` and `COOKIE_SECURE=true`, a deploy failed because `DATABASE_URL` is unset. Neither failure reached Alembic, and no database was modified. |
| Neon database match | Not found | The connected Neon account has one project, `SanDY_CarDealer`; its 28 tables across `aether` and `public` contain no TaskForge table names or Alembic marker. Only project/schema metadata was inspected; no application rows were read or changed. Do not use this project as TaskForge's `DATABASE_URL`. |
| Direct Render health | Pass | Direct `GET /api/v1/health` returned HTTP 200 during this check. The separate deployment record still shows the older backend revision live. |
| Production refresh cookie | Not verified | The current live backend is still the older `2fda9ea` revision. A no-cookie refresh request returns HTTP 401; it cannot verify cookie issuance or rotation. Use a designated test account after deploying the hardened backend. |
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
- The authenticated production workspace currently returns zero projects and zero tasks. Render logs show the former instance shut down, a new instance started, and the later authenticated project list returned empty. The local `backend/local.db` is also empty. No export, local database copy, Render Postgres instance, or matching TaskForge Neon database is available in the checked sources. The earlier project data is therefore not recoverable from the sources checked so far. Do not point production at another database as if it contained the missing records; restore only from a separately verified user-owned backup or provider snapshot.
- The connected Neon account contains a project for a different app, not TaskForge. No Neon rows were read or changed. Render's Free filesystem is ephemeral; local SQLite files are lost when a Free service spins down, restarts, or redeploys. Shell access is unavailable on the Free plan, so the SQLite file cannot be retrieved through Render's shell.

## Dependency audit

`pip-audit` reported no known backend vulnerabilities after updating FastAPI, Starlette, PyJWT, and pytest. A fresh frontend audit on 2026-12-02 found four React Router advisories, including a high severity route matching ReDoS. `react-router-dom` is now pinned to 7.18.7, which includes the fixes; `npm audit` reports zero vulnerabilities. The Vite advisories remain resolved. The backend audit tool is not installed in this local environment, so its prior clean result is retained from the earlier audit and CI checks cover backend tests, migration, and startup validation.

## Post-deployment checks

After the Render environment is corrected and the production deployment is confirmed, verify:

1. The Vercel proxy health response includes `Cache-Control: no-store`.
2. Locate a separately held backup or provider snapshot of the earlier workspace before attempting recovery. The current authenticated workspace and checked local SQLite file are empty. For future persistence, provision an approved PostgreSQL database, verify it belongs to TaskForge, then set `DATABASE_URL`; the connected Neon project is for another app. The Docker startup runs `alembic upgrade head`.
3. A designated test account's login response sets `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth`.
4. Refresh rotates the cookie, rejects the prior token, and logout removes the session.
5. Existing production records remain intact. Do not run destructive migration or cleanup commands against Neon.
