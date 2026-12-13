# Current Task

> Read this first. It says what is approved to work on right now. Update it whenever a task finishes or a new one is approved.

**Last updated:** 2026-12-13

## Project status

- **Phase:** 1, Foundation
- **Frontend (`apps/web`):** a Next.js 16 app with a placeholder homepage. Lint and typecheck pass.
- **Backend (`apps/api`):** an empty Python 3.12 uv project with no dependencies and no application code.
- **Not set up yet:** Supabase, authentication, AI, deployment, tests, CI. See the summary at the end of [ARCHITECTURE.md](ARCHITECTURE.md#not-yet-implemented-summary).

## Completed tasks

| # | Task | Commits |
|---|---|---|
| 1 | Initialize the project monorepo | `7e02042` chore: initialize project monorepo · `6831bfd` chore: enforce LF line endings |
| 2 | Initialize the Next.js frontend | `0c5a9a6` feat(web): initialize Next.js frontend |

## Next task: Task 3, FastAPI backend initialization

**Status: NOT STARTED. NOT YET APPROVED TO BEGIN.**

> **Do not begin Task 3 until you are separately and explicitly told to start it.** Reading this document is not that instruction. Make no changes to `apps/api`, add no Python dependencies and create no backend code until then.

When Task 3 is approved, its own instructions will set the scope. Until then, these points are background only and not a specification:
- The backend lives in `apps/api` and is managed with uv. Python 3.12 is already pinned.
- The scope of Task 3 is backend *initialization*. It is not Supabase, auth or AI integration, which are later tasks in [ROADMAP.md](ROADMAP.md).
- Follow [DEVELOPMENT_WORKFLOW.md](DEVELOPMENT_WORKFLOW.md). Any dependency added needs approval and has to be listed in the report.

## Open items

- Backend hosting target: not chosen (see [ARCHITECTURE.md](ARCHITECTURE.md#deployment)).
- ESLint 10 peer warnings: expected, being monitored (see [DECISIONS.md](DECISIONS.md#eslint-10-peer-dependency-warnings)).
