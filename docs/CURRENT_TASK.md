# Current Task

> Read this first. It says what is approved to work on right now. Update it whenever a task finishes or a new one is approved.

**Last updated:** 2026-12-16 (P5 live)

## Project status

- **Phase:** 1, Foundation
- **Frontend (`apps/web`):** a Next.js 16 app. Owners can sign up (email and password, with email confirmation), sign in, open a protected placeholder dashboard and sign out (Supabase Auth). Lint, typecheck and build pass.
- **Backend (`apps/api`):** a FastAPI app with `GET /health`, CORS for the frontend, and `GET /me`. `/me` requires a Supabase access token, which the backend verifies against the project's public keys. Tests (pytest) and Ruff pass.
- **Database:** a hosted Supabase project (`business-platform-dev`) linked to the repository, with migration tooling set up. No tables yet (see [DATABASE.md](DATABASE.md)).
- **CI:** GitHub Actions runs all of the checks above on every pull request and every push to `main` (`.github/workflows/ci.yml`).
- **Repository:** public on GitHub. `main` is protected for everyone, including admins, and changes reach it only through pull requests with passing CI (see [DEVELOPMENT_WORKFLOW.md](DEVELOPMENT_WORKFLOW.md)).
- **Connected:** the dashboard calls the backend's `/me` from the Next.js server with the user's token, and shows the backend's confirmation.
- **Live:** frontend at https://business-platform-mu.vercel.app (Vercel), backend at https://business-platform-api-t1k9.onrender.com (Render, free plan, sleeps when idle). Both redeploy automatically from `main`. See [DEPLOYMENT.md](DEPLOYMENT.md).
- **Not set up yet:** database tables, AI, frontend tests. See the summary at the end of [ARCHITECTURE.md](ARCHITECTURE.md#not-yet-implemented-summary).

## Completed tasks

| # | Task | Commits |
|---|---|---|
| 1 | Initialize the project monorepo | `7e02042` chore: initialize project monorepo · `6831bfd` chore: enforce LF line endings |
| 2 | Initialize the Next.js frontend | `0c5a9a6` feat(web): initialize Next.js frontend |
| — | Project documentation and AI assistant guide | `37c9dde` docs: add project documentation and AI assistant guide |
| 3 | Initialize the FastAPI backend | `4e05ee9` feat(api): initialize FastAPI backend |
| P4 | Testing and CI baseline | `a18e209` ci: add GitHub Actions workflow · `feb3f56` ci: pin setup-uv to an exact release · `022f9bb` ci: fix uv cache path |
| — | Public repository, branch protection, pull-request workflow | `b1b4c26` docs: switch to pull-request workflow (#1) |
| P1 | Supabase project and migration tooling | `af3e70d` chore: set up Supabase project and migrations (#2) |
| P2 | Owner sign-up and sign-in (frontend) | `45d7c2b` feat(web): add owner sign-up and sign-in (#3) |
| P3 | Backend token checks and the first authenticated API call | `133233b` feat(api): verify Supabase tokens and add /me (#4) |
| P5 | Deployment: Vercel and Render | `b463609` feat: deploy frontend to Vercel and backend to Render (#5) |

## Next task: not yet chosen

**No task is approved right now.** Don't start any new work until the next task is explicitly approved.

The next candidate from [ROADMAP.md](ROADMAP.md), still a proposal:
- **P6, first tables:** businesses and their owners, with row-level security. This is the first real data model and the first migration.

## Open items

- How the apps reach the database (Supabase client libraries or a direct connection): to be decided in P6 (see [ARCHITECTURE.md](ARCHITECTURE.md)).
- ESLint 10 peer warnings: expected, being monitored (see [DECISIONS.md](DECISIONS.md#eslint-10-peer-dependency-warnings)).
- Starlette's `httpx` deprecation warning in tests: switching to `httpx2` needs approval (see [DECISIONS.md](DECISIONS.md#starlette-test-client-prefers-httpx2)).
