# Business Platform

An AI-powered website creation and business management platform for small business owners. Owners will be able to generate and publish a website, manage appointments and customers, and eventually hand day-to-day tasks to an AI agent.

> **Status:** Foundation only. No application code yet.

## Repository structure

```
business-platform/
├── apps/
│   ├── web/              # Next.js frontend: public websites + business dashboard (not yet initialized)
│   └── api/              # FastAPI backend: business logic and API endpoints (Python, managed by uv)
├── packages/             # Shared JavaScript/TypeScript code, added as needed
├── package.json          # Root of the pnpm workspace (private, holds no app code)
├── pnpm-workspace.yaml   # Tells pnpm which folders are workspace packages
├── .editorconfig         # Shared formatting rules for all editors
└── .gitignore
```

## How the monorepo works

There are two separate dependency systems:

| Side | Tool | Where it applies | Config |
|---|---|---|---|
| JavaScript / TypeScript | pnpm workspace | `apps/web`, `packages/*` | `package.json`, `pnpm-workspace.yaml` |
| Python | uv | `apps/api` only | `apps/api/pyproject.toml`, `apps/api/.python-version`, `apps/api/uv.lock` |

- pnpm treats every folder in `apps/*` and `packages/*` that contains a `package.json` as a workspace package. Run `pnpm install` once at the root to install dependencies for all of them, with one shared lockfile.
- `apps/api` has no `package.json`, so pnpm ignores it. It is its own Python project with its own virtual environment (`apps/api/.venv`) and lockfile.
- The two sides talk to each other only over HTTP, never through shared dependencies.

## Technology stack

| Area | Choice |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Styling | Tailwind CSS |
| Backend | Python, FastAPI |
| Database | PostgreSQL (Supabase) |
| Authentication | Supabase Auth |
| File storage | Supabase Storage |
| AI orchestration | LangGraph |
| AI models | OpenAI / Anthropic |
| Payments | Stripe (future phase) |
| Frontend hosting | Vercel |
| Version control | Git + GitHub |

## Development environment

| Tool | Version |
|---|---|
| Node.js | 24 LTS (`>=24`) |
| pnpm | 12.x (pinned in `package.json` → `packageManager`) |
| Python | 3.12 (pinned in `apps/api/.python-version`) |
| uv | latest |

### Setup

```bash
# JavaScript workspace (from the repo root)
pnpm install

# Python backend
cd apps/api
uv sync          # creates apps/api/.venv using Python 3.12
```

uv downloads Python 3.12 automatically if it isn't installed.

## Environment variables

Secrets live in `.env` files, which Git ignores. Never commit them. When an app needs configuration, it will ship a `.env.example` showing the required keys without values.
