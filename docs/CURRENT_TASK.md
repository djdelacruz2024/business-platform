# Current Task

> Read this first. It says what is approved to work on right now. Update it whenever a task finishes or a new one is approved.

**Last updated:** 2026-12-14

## Project status

- **Phase:** 1, Foundation
- **Frontend (`apps/web`):** a Next.js 16 app with a placeholder homepage. Lint, typecheck and build pass.
- **Backend (`apps/api`):** a FastAPI app with `GET /health` and CORS for the frontend. Tests (pytest) and Ruff pass.
- **CI:** GitHub Actions runs all of the checks above on every push to `main` and on every pull request (`.github/workflows/ci.yml`).
- **Frontend and backend are not connected yet.** The frontend doesn't call the API.
- **Not set up yet:** Supabase, authentication, AI, deployment, frontend tests. See the summary at the end of [ARCHITECTURE.md](ARCHITECTURE.md#not-yet-implemented-summary).

## Completed tasks

| # | Task | Commits |
|---|---|---|
| 1 | Initialize the project monorepo | `7e02042` chore: initialize project monorepo · `6831bfd` chore: enforce LF line endings |
| 2 | Initialize the Next.js frontend | `0c5a9a6` feat(web): initialize Next.js frontend |
| — | Project documentation and AI assistant guide | `37c9dde` docs: add project documentation and AI assistant guide |
| 3 | Initialize the FastAPI backend | `4e05ee9` feat(api): initialize FastAPI backend |
| P4 | Testing and CI baseline | ci: add GitHub Actions workflow (see `git log`) |

## Next task: not yet chosen

**No task is approved right now.** Don't start any new work until the next task is explicitly approved.

The next candidate from [ROADMAP.md](ROADMAP.md), still a proposal:
- **P1, Supabase setup:** the project, plus how database migrations are handled. This needs the project owner to create a Supabase account.

## Open items

- Container-host provider for the backend (Render, Railway or Fly.io): to be chosen at deployment (see [DECISIONS.md](DECISIONS.md), D-012).
- Branch protection on `main` (require CI to pass before merging): a GitHub setting the repository owner can turn on. Not enabled as far as these docs record.
- ESLint 10 peer warnings: expected, being monitored (see [DECISIONS.md](DECISIONS.md#eslint-10-peer-dependency-warnings)).
- Starlette's `httpx` deprecation warning in tests: switching to `httpx2` needs approval (see [DECISIONS.md](DECISIONS.md#starlette-test-client-prefers-httpx2)).
