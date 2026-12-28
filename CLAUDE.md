# Business Platform: instructions for AI assistants

An AI-powered website creation and business management platform for small business owners. This is a pnpm workspace (`apps/web`, Next.js) with an independent uv-managed Python backend (`apps/api`, FastAPI).

## Read before doing anything

1. [docs/CURRENT_TASK.md](docs/CURRENT_TASK.md): what is approved to work on right now. **Do not start a task unless it says it is approved, or the user explicitly says to start it.**
2. [docs/DEVELOPMENT_WORKFLOW.md](docs/DEVELOPMENT_WORKFLOW.md): how tasks are done, checked and reported.
3. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/DECISIONS.md](docs/DECISIONS.md): constraints and why they exist.

Others as needed: [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md), [docs/ROADMAP.md](docs/ROADMAP.md), [docs/DATABASE.md](docs/DATABASE.md) (Supabase and migrations), [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) (Vercel and Render), [README.md](README.md) (setup and commands).

## Rules that always apply

- Work one numbered task at a time, and stay inside its scope.
- Every change goes through a pull request: task branch → PR → green CI → squash merge. Never push to `main`. See "Branches, pull requests and approval" in DEVELOPMENT_WORKFLOW.md.
- **Never commit, push, open a PR or merge without explicit approval** for that specific step. Approving a PR doesn't approve merging it.
- Never add, remove or upgrade dependencies, or change architecture, without approval. See the list in DEVELOPMENT_WORKFLOW.md.
- Don't invent requirements or implementation details. Ask, or state the assumption.
- If the repository and the docs disagree, stop and report it.
- Keep `docs/CURRENT_TASK.md`, `docs/ROADMAP.md` and `docs/DECISIONS.md` up to date as part of each task.
- Never commit `.env` files or secrets.

## Checks (run from the repository root)

```bash
git diff --check
pnpm --filter @business-platform/web lint
pnpm --filter @business-platform/web typecheck
pnpm --filter @business-platform/web build
pnpm --filter @business-platform/web test:e2e   # browser tests; also builds

# from apps/api
uv run pytest
uv run ruff check .
uv run ruff format --check .
```

## Version notes

- Next.js 16 differs from older versions. Read `apps/web/AGENTS.md` and the docs in `node_modules/next/dist/docs/` before writing frontend code.
- ESLint 10 prints known peer-dependency warnings. They are expected (see DECISIONS.md).
- The development machine is Windows. Line endings are LF (`.gitattributes`).
