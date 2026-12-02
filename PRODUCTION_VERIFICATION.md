# TaskForge Production Verification

## Awwwards design branch — local only

The current UI transformation is on `codex/taskforge-awwwards-transformation` and has not been deployed to the production URLs below. Public production endpoint checks describe the previously deployed revision only. Do not treat them as verification of this branch.

Current implementation adds the public landing experience and sample-workspace preview, original brand mark, self-hosted variable fonts, responsive theme controls, command palette, keyboard-accessible Kanban drag-and-drop using server-authoritative updates, and a lazy R3F Forge Engine with a CSS fallback. It preserves the existing authentication/session and API flow. The 3D chunk is intentionally deferred; its measured bundle is about 891 kB minified (238 kB gzip), so a real-device mobile performance review remains a deployment gate.

The latest local-only feature pass adds task quick view, list/board/calendar/activity views, project progress summaries, task status feedback, and a stored reduced-motion option. The project summary API is membership-scoped. These source changes have not been deployed.

Local checks for the transformation are recorded below after the latest run. No production credential, account, database, or deployment was used.

| Check | Result | Evidence |
|---|---|---|
| Frontend format, tests, build, and dependency audit | Pass with one bundle warning | Prettier check passes; Vitest reports 4/4 passing; TypeScript and Vite production build pass; full `npm audit` reports 0 vulnerabilities. The deferred Forge Engine chunk is 890.58 kB minified / 237.91 kB gzip and triggers Vite's 500 kB advisory. |
| Workspace views and motion preference | Pass | Authenticated local dashboard and task controls reviewed in the browser. Four task views and persistent reduced-motion control render with keyboard-accessible labels; the motion preference was toggled and restored. No demo records were written to the signed-in workspace. |
| Project summary API scope | Pass | Backend workflow verifies empty and populated counts, owner/member visibility, and no records for an unrelated account. |
| Backend regression suite | Pass | 29 tests passed against the disposable PostgreSQL 16 Compose database; no production database was used. |
| Isolated full-stack Compose build | Pass with one bundle warning | Frontend, backend and Postgres start healthy. The QA build reproduces the same deferred Forge Engine size advisory; npm reports 0 vulnerabilities. |
| Responsive app layouts | Pass | Mobile drawer verified as a vertical full-height navigation; task filters fit at 360, 390 and 430 px. Document/body widths matched viewport at 360, 390, 430, 768, 1024 and 1366 px. At 808 px, dashboard decorative labels are hidden to prevent clipping. |
| Dark theme visual review | Pass | Landing hero, illustrative workspace preview, and sign-in screen were reviewed in dark mode. The preview now uses dark surfaces, readable metadata, and toned status colors instead of retaining a bright white mock dashboard. |
| Workspace motion review | Pass | Local authenticated dashboard, projects, and task views were reviewed in light and dark themes. Hero orbit, stat entrance, route transitions, empty states, task filters, and navigation render without clipping. Theme was restored to the user's original light setting; no production data or deployment was changed. |
| Local workspace workflow | Pass | In isolated QA only: sign-in, project creation/search, task search through the command palette, and pointer drag from Todo to In progress all completed through the API. QA records remain only in the disposable Compose database and are removed during cleanup. |
| Browser console | Pass with development warning | No browser errors were observed. Two `THREE.Clock` deprecation warnings were captured from an older Vite development preview (port 5173), not the static QA build. |
| Production verification | Not applicable to this branch | Deployment has not been requested or approved. |

**Last checked:** 2026-12-02
**Frontend:** https://frontend-task-forge.vercel.app/
**Backend:** https://task-forge-0k5w.onrender.com/
**Repository:** https://github.com/SandipanNayek16/Task-Forge

## Current verification

| Check | Result | Evidence |
|---|---|---|
| Local backend regression suite | Pass | 28 passed; PostgreSQL-only case skips without `TEST_POSTGRES_URL` |
| Full backend suite with PostgreSQL | Pass | 29 passed against a disposable PostgreSQL 16 Docker container; Alembic migration was applied first. The temporary container was removed after the run. |
| Frontend TypeScript and production build | Pass | `npm run format:check`, `npx tsc --noEmit`, and `npm run build` pass. The React Router client-only directive warning is filtered narrowly; other Rollup warnings remain visible. `npm audit` reports zero vulnerabilities. |
| Backend test dependency warning | Pass | Replaced deprecated `httpx` test-client dependency with `httpx2`; all 29 PostgreSQL-backed tests pass without the dependency deprecation warning. |
| Alembic migrations | Pass | Completed against a unique temporary SQLite database and the Compose PostgreSQL service; no production database was used |
| Production-data isolation | Pass | Local tests use isolated in-memory SQLite. CI PostgreSQL tests use its disposable PostgreSQL service, not Neon. |
| Frontend root | Pass | Vercel returned HTTP 200 |
| Backend health through Vercel | Pass | HTTP 200 with `Cache-Control: no-store` and `Pragma: no-cache` after adding explicit Vercel response-header rules for `/api/*` |
| Current production database | Pass | A new TaskForge-specific Neon Postgres project is connected to Render. Alembic created the expected tables. The designated verification account remains; temporary project/task data was removed. The earlier workspace records remain unrecovered. |
| Render backend deployment | Pass | Security hardening from `532ffdc` and application audit commit `6b1941c` are live. Post-deploy login and protected profile access passed for the verification account created before deployment, confirming the account record remained available after the deploy. |
| Neon database | Created | A new project named `TaskForge Production` and database `taskforge` were created in the existing Free Neon organization, in Singapore. It is separate from `SanDY_CarDealer`. The Free plan has usage limits; see operational notes below. |
| Direct Render health | Pass | Direct `GET /api/v1/health` returned HTTP 200 with `Cache-Control: no-store` after the hardened backend deployed. |
| Production auth and refresh cookie | Pass | Production registration/login, `/auth/me`, refresh rotation, replay rejection, and logout passed. The cookie was `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth`; logout revoked the session and cleared the cookie. |
| Post-hardening production refresh-cookie recheck | Partial | After deploy `f230a13`, the unauthenticated refresh endpoint returned HTTP 401 and its clearing cookie included `Secure`, `HttpOnly`, `SameSite=Strict`, and `Path=/api/v1/auth`, with `Cache-Control: no-store`. A new successful sign-in was not replayed because the designated account credentials were not available in this session. |
| Docker Compose startup smoke test | Pass | In an isolated temporary Compose project, Postgres, backend, and frontend all became healthy. Frontend root and `/api/v1/health` through the frontend proxy both returned HTTP 200; the temporary project and volume were removed. |
| Backend formatting and static checks | Pass | Ruff formatting check and selected correctness lint rules (`E4`, `E7`, `E9`, `F`) pass. |
| GitHub Actions | Pass | Run [46882229704](https://github.com/SandipanNayek16/Task-Forge/actions/runs/46882229704) completed successfully for application commit `6b1941c`; backend, frontend, and Docker jobs all passed. |
| Vercel deployment record | Not verified | The Vercel connector requires reauthentication. Public checks confirm the frontend and new API cache headers are live. |
| Maximum-length mobile layout | Pass | A 150-character project name and 10,000-character project description, plus a 200-character task title and 10,000-character task description, saved and rendered at 375px and 320px widths with no horizontal overflow. Temporary project/task data was deleted. |

## Security decisions and operational limits

- Production startup requires an explicit production environment, PostgreSQL `DATABASE_URL`, strong `JWT_SECRET`, and secure refresh cookies. Cloud deployments that omit `ENVIRONMENT` fail startup.
- API responses are marked `Cache-Control: no-store`. Refresh tokens stay in an HttpOnly cookie; access tokens remain in browser memory.
- Login, registration, and refresh limits use a one-way hash of the account or session identifier and the direct socket peer. Forwarded client IP headers are ignored until the proxy chain is verified. Counters live in process memory, so they reset on restart and are not shared across backend replicas.
- Project and task visibility follows membership rows. Owners are members on project creation; task list, task detail, and dashboard paths apply the same membership boundary. An assigned member cannot be removed until their tasks are reassigned.
- Project locking precedes task locking and task lookup is repeated after lock acquisition. SQLite foreign-key checks are active. No schema change was required, so no new migration was added.
- Automated tests never connect to the production Neon URL. The CI PostgreSQL URL points only to the job's temporary service.
- No existing production user or workspace record was deleted. This audit created one designated verification account and left that account record in place because the app has no account-deletion flow; its temporary project and task were deleted and its session was revoked.
- Render now uses a dedicated TaskForge Neon Postgres database; Alembic created the expected schema. The prior Render instance was replaced before the earlier project could be exported. The checked local SQLite file and project ZIP contain no records, and the old Neon project belongs to another app. The earlier project data remains unrecovered; restore it only from a separately verified user-owned backup or provider snapshot.
- The existing Neon project for another app was not changed. TaskForge has its own new Neon Free project in Singapore. The current Neon Free plan includes 1 GB database storage, 100 compute-hours per project per month, and a 6-hour instant restore window; it can suspend compute when the allowance is exhausted. Monitor usage and upgrade if this becomes a production-critical workload. Render's Free filesystem is ephemeral; local SQLite files are lost when a Free service spins down, restarts, or redeploys.

## Dependency audit

`pip-audit` reported no known backend vulnerabilities after updating FastAPI, Starlette, PyJWT, and pytest. A fresh frontend audit on 2026-12-02 found four React Router advisories, including a high severity route matching ReDoS. `react-router-dom` is now pinned to 7.18.7, which includes the fixes; `npm audit` reports zero vulnerabilities. The Vite advisories remain resolved. The backend audit tool is not installed in this local environment, so its prior clean result is retained from the earlier audit and CI checks cover backend tests, migration, and startup validation.

## Remaining operational checks

- Review Neon Free usage and establish an appropriate backup plan before relying on the service for critical production data.
- If a separately held backup or provider snapshot of the earlier workspace is found, validate it before restoring into a separate branch or database. The earlier workspace data remains unrecovered.
- The Vercel connector still requires reauthentication to inspect deployment metadata; public endpoint and browser behavior checks pass.
