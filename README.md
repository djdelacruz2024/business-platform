# Business Platform

[![CI](https://github.com/djdelacruz2024/business-platform/actions/workflows/ci.yml/badge.svg)](https://github.com/djdelacruz2024/business-platform/actions/workflows/ci.yml)

An AI-powered website creation and business management platform for small business owners. Owners will be able to generate and publish a website, manage appointments and customers, and eventually hand day-to-day tasks to an AI agent.

> **Live demo:** [business-platform-mu.vercel.app](https://business-platform-mu.vercel.app). Sign up, confirm your email, and create your business from the dashboard. The backend verifies your account and stores the business in Postgres behind row-level security. The free backend sleeps when idle, so the first check can take about a minute.
>
> **Status:** Phase 2, businesses and websites. Owners can sign up, sign in, and create their business and edit its details from a protected dashboard. The dashboard calls the FastAPI backend, which reads and writes the database as the signed-in user. Websites come next.
>
> Project documentation is in [`docs/`](docs/). Start with [`docs/CURRENT_TASK.md`](docs/CURRENT_TASK.md).

## Repository structure

```
business-platform/
├── apps/
│   ├── web/              # Next.js frontend: public websites + business dashboard (@business-platform/web)
│   └── api/              # FastAPI backend: business logic and API endpoints (Python, managed by uv)
├── packages/             # Shared JavaScript/TypeScript code, added as needed
├── supabase/             # Supabase CLI config and database migrations
├── docs/                 # Project documentation
├── render.yaml           # Render Blueprint: how the backend is deployed (see docs/DEPLOYMENT.md)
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

## Frontend (`apps/web`)

Workspace package: `@business-platform/web`

| Area | Choice |
|---|---|
| Framework | Next.js 16 (App Router, `src/` directory) |
| UI library | React 19 |
| Language | TypeScript (strict), import alias `@/*` → `src/*` |
| Styling | Tailwind CSS 4 |
| Linting | ESLint (flat config, `eslint-config-next`) |
| Bundler | Turbopack (default for `next dev` and `next build`) |

Configuration: copy `apps/web/.env.example` to `apps/web/.env.local` and fill in the Supabase project URL and publishable key. Sign-in needs these; `build` doesn't. `API_URL` (the backend address, default `http://localhost:8000`) is optional locally.

The dashboard calls the backend, so run both servers in two terminals: `uv run uvicorn app.main:app --reload` from `apps/api`, and `pnpm --filter @business-platform/web dev` from the root.

Run these from the repository root:

```bash
pnpm --filter @business-platform/web dev        # dev server at http://localhost:3000
pnpm --filter @business-platform/web build      # production build
pnpm --filter @business-platform/web start      # serve the production build
pnpm --filter @business-platform/web lint       # ESLint
pnpm --filter @business-platform/web typecheck  # generate route types, then tsc --noEmit
pnpm --filter @business-platform/web test:e2e   # browser tests (Playwright)
```

The browser tests start the real frontend and backend against a fake, in-memory Supabase, so they need no keys and never touch the real database. They need the backend's setup (`uv sync`, below) and, once per machine, a test browser:

```bash
pnpm --filter @business-platform/web exec playwright install chromium
```

They leave behind a production build that points at the fake Supabase, so run `build` again before `start`.

Key files:

```
apps/web/
├── src/
│   ├── app/
│   │   ├── layout.tsx        # Root layout: <html>, fonts, global CSS, default metadata
│   │   ├── page.tsx          # Homepage (/)
│   │   ├── globals.css       # Tailwind import + theme variables
│   │   ├── auth/             # Sign-up/sign-in form, Server Actions, email confirmation route
│   │   ├── login/, signup/   # Sign-in and sign-up pages
│   │   └── dashboard/        # Protected owner dashboard: create your business and edit its details
│   ├── lib/api.ts            # Calls the backend from the Next.js server with the user's token
│   ├── lib/supabase/         # Supabase server client, settings and verified session
│   └── proxy.ts              # Refreshes the session and guards /dashboard (Next.js 16's renamed middleware)
├── e2e/                # Browser tests and the fake Supabase they use
├── playwright.config.ts # Browser test configuration
├── .env.example        # Supabase settings to copy into .env.local
├── public/             # Static files served from /
├── next.config.ts      # Next.js configuration
├── eslint.config.mjs   # ESLint configuration
└── tsconfig.json       # TypeScript configuration
```

## Backend (`apps/api`)

Python project: `business-platform-api`, managed by uv.

| Area | Choice |
|---|---|
| Framework | FastAPI |
| Server | Uvicorn |
| Configuration | pydantic-settings (environment variables or `apps/api/.env`) |
| HTTP client | httpx (calls Supabase's Data API; also used by FastAPI's test client) |
| AI | `anthropic` SDK: Claude writes website drafts |
| Tests | pytest |
| Linting and formatting | Ruff |

Configuration: copy `apps/api/.env.example` to `apps/api/.env`. It sets `SUPABASE_URL`, so the backend can verify sign-in tokens, and `SUPABASE_PUBLISHABLE_KEY` (the same key as the frontend's), so it can reach the database as the signed-in user. Neither is a secret. `/health` and the tests work without them.

Generating a website calls Claude, which needs Anthropic credentials and costs money per generation: either sign in once with the `ant` CLI (`ant auth login`), or put an API key in `ANTHROPIC_API_KEY` in `.env` (a secret: never commit it). To try the app without either, set `AI_PROVIDER=fake`, which writes fixed text.

Run these from `apps/api`:

```bash
uv sync                                # install dependencies into apps/api/.venv
uv run uvicorn app.main:app --reload   # dev server at http://localhost:8000 (API docs at /docs)
uv run pytest                          # tests
uv run ruff check .                    # lint
uv run ruff format .                   # format (add --check to only verify)
```

Key files:

```
apps/api/
├── app/
│   ├── main.py           # Creates the FastAPI app, CORS, routers
│   ├── config.py         # Settings from environment variables
│   ├── auth.py           # Verifies Supabase sign-in tokens (current_user dependency)
│   ├── supabase_rest.py  # Calls Supabase's Data API with the user's token
│   ├── website_writer.py # Writes website text with Claude (or a fake, for tests)
│   └── routers/
│       ├── health.py     # GET /health
│       ├── me.py         # GET /me (requires sign-in)
│       ├── business.py   # GET, POST, PATCH /business (requires sign-in)
│       └── website.py    # GET /business/website, POST /business/website/generate
├── tests/                # pytest tests
├── .env.example          # Configuration keys (copy to .env)
└── pyproject.toml        # Dependencies, Ruff and pytest configuration
```

## Database (`supabase/`)

The database is a hosted Supabase project, and schema changes are SQL migrations managed with the Supabase CLI (a root dev dependency). Setup, linking and the migration workflow are in [`docs/DATABASE.md`](docs/DATABASE.md).

```bash
pnpm exec supabase migration new <name>          # create a migration file
pnpm exec supabase db push --remote --dry-run    # preview what would be applied to the hosted project
pnpm exec supabase migration list --remote       # compare local and applied migrations
```

## Environment variables

Secrets live in `.env` files, which Git ignores. Never commit them. When an app needs configuration, it will ship a `.env.example` showing the required keys without values.
