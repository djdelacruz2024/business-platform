# Decisions

A log of architectural, technology and tooling decisions and why they were made. Add an entry whenever a decision is approved, and don't edit or delete old ones. If a decision changes, add a new entry that supersedes the old one.

Format: **ID · title**, then date, status, the decision and its reasoning. Dates come from the commit that recorded the decision. Where the reasoning was not written down at the time, the entry says so rather than guessing.

---

## D-001 · Incremental, task-by-task development

- **Date:** 2026-12-10 (start of project) · **Status:** Approved
- **Decision:** Build in small numbered tasks. Each is approved, implemented, reviewed and committed before the next begins. See [DEVELOPMENT_WORKFLOW.md](DEVELOPMENT_WORKFLOW.md).
- **Reasoning:**
  - Each step leaves the repository working and reviewable, so problems are caught while they are small and easy to trace.
  - The person approving can check every change, including dependency and lockfile changes, before it lands.
  - Decisions are made when they are needed and with real information, instead of being fixed upfront and changed later.
  - It allows different people or AI assistants to continue the work from the repository and these docs alone.

## D-002 · Approved technology stack

- **Date:** 2026-12-10 (`7e02042`) · **Status:** Approved
- **Decision:** Next.js + React + TypeScript + Tailwind CSS (frontend); Python + FastAPI (backend); PostgreSQL via Supabase; Supabase Auth; Supabase Storage; LangGraph; OpenAI and Anthropic models; Stripe (later phase); Vercel deployment.
- **Reasoning:** Not recorded in the repository. Implementation status is in [ARCHITECTURE.md](ARCHITECTURE.md).

## D-003 · Monorepo: pnpm workspace + independent uv Python project

- **Date:** 2026-12-10 (`7e02042`) · **Status:** Approved, implemented
- **Decision:** One repository. JS/TS code lives in a pnpm workspace (`apps/*`, `packages/*`) with one lockfile. The Python backend (`apps/api`) is managed separately by uv with its own lockfile and virtual environment. The two sides talk only over HTTP.
- **Reasoning:** Keeps the whole product in one place while each language uses its own standard tooling. Neither side's dependencies can affect the other.

## D-004 · Toolchain versions

- **Date:** 2026-12-10 (`7e02042`) · **Status:** Approved, implemented
- **Decision:** Node.js `>=24` (24 LTS); pnpm pinned exactly as `pnpm@12.28.0` in `packageManager`; Python 3.12 pinned in `apps/api/.python-version` (`requires-python = ">=3.12"`).
- **Reasoning:** Pinning the package manager and Python version means every machine resolves the same way. Why these particular versions was not recorded.

## D-005 · LF line endings everywhere

- **Date:** 2026-12-10 (`6831bfd`) · **Status:** Approved, implemented
- **Decision:** `.gitattributes` sets `* text=auto eol=lf`, and `.editorconfig` sets `end_of_line = lf`.
- **Reasoning:** Development happens on Windows, and deployment targets Linux. Fixing LF keeps diffs clean and avoids line-ending changes across platforms.

## D-006 · Frontend: Next.js 16 App Router with `src/` directory

- **Date:** 2026-12-13 (`0c5a9a6`) · **Status:** Approved, implemented
- **Decision:** `apps/web` is a Next.js 16 App Router app with code under `src/`, TypeScript `strict`, import alias `@/*` → `src/*`, ESLint flat config (`eslint-config-next`), and Turbopack as the bundler (the Next.js 16 default).
- **Reasoning:** Not recorded beyond following the current Next.js defaults.

## D-007 · Exact pins for framework packages

- **Date:** 2026-12-13 (`0c5a9a6`) · **Status:** Implemented
- **Decision:** `next` and `eslint-config-next` are pinned to `16.5.1`, `react` and `react-dom` to `19.3.1`, and `tailwindcss` and `@tailwindcss/turbopack` to `4.3.3`, with no `^`. Type packages, `eslint` and `typescript` use caret ranges.
- **Reasoning:** Not recorded. The likely aim is to keep framework upgrades deliberate, so treat changes to these pins as needing approval.

## D-008 · Tailwind CSS 4 via the Turbopack loader

- **Date:** 2026-12-13 (`0c5a9a6`) · **Status:** Implemented
- **Decision:** `next.config.ts` processes `*.css` with `@tailwindcss/turbopack`. `globals.css` uses `@import "tailwindcss"` and `@theme inline`.
- **Reasoning:** Not recorded.

## D-009 · Next.js `cacheComponents` and `partialPrefetching` enabled

- **Date:** 2026-12-13 (`0c5a9a6`) · **Status:** Implemented
- **Decision:** Both options are set to `true` in `apps/web/next.config.ts`.
- **Reasoning:** Not recorded. These change how Next.js caches and prefetches, so frontend code has to follow the Next.js 16 conventions that go with them.

## D-010 · Block install scripts for `sharp` and `unrs-resolver`

- **Date:** 2026-12-13 (`0c5a9a6`) · **Status:** Approved, implemented
- **Decision:** `pnpm-workspace.yaml` sets `allowBuilds: { sharp: false, unrs-resolver: false }`.
- **Reasoning:** Both packages ship prebuilt binaries, so their install scripts aren't needed. Blocking them is an explicit choice about what code runs during `pnpm install`. Any new package that wants to run install scripts needs its own decision.

## D-011 · Commit the generated `apps/web/AGENTS.md`

- **Date:** 2026-12-13 (`0c5a9a6`) · **Status:** Implemented
- **Decision:** `apps/web/AGENTS.md`, which `next dev` writes, is committed.
- **Reasoning:** `next dev` writes the file again if it is deleted, so committing it keeps the working tree clean. Its content warns AI assistants that Next.js 16 differs from older versions.

## D-012 · Backend hosting: container host

- **Date:** 2026-12-13 · **Status:** Approved, not implemented
- **Decision:** The FastAPI backend will run on a container host (Render, Railway or Fly.io) as an always-on server, not on Vercel serverless functions. Which provider is still open, and it will be chosen at deployment (roadmap P5).
- **Reasoning:** The AI workflows and agent planned for later (LangGraph) may run longer than serverless time limits allow. An always-on server avoids that limit and keeps the backend a standard Uvicorn app. The cost is managing a second service besides Vercel.

## D-013 · Backend structure and tooling

- **Date:** 2026-12-13 (Task 3) · **Status:** Approved, implemented
- **Decision:**
  - Runtime: `fastapi`, `uvicorn[standard]`, `pydantic-settings`.
  - Dev group: `pytest`, `httpx`, `ruff`. Ruff handles both linting and formatting, with rules E, W, F, I, B and UP, line length 100, aimed at Python 3.12.
  - Code lives in the `app/` package: `main.py` builds the app through `create_app()`, `config.py` holds settings, and `routers/` holds the endpoints. Tests live in `tests/`.
  - Settings come from environment variables or `apps/api/.env`, and `.env.example` lists the keys. CORS origins are a setting that defaults to `http://localhost:3000`.
  - Dependencies use the lower-bound ranges (`>=`) that `uv add` writes. Exact versions are locked in `uv.lock`.
- **Reasoning:** This is the smallest common FastAPI layout. A single tool for linting and formatting keeps setup simple. Building the app through a function and reading configuration from the environment means the same code runs locally, in tests and on any container host.

## D-014 · Continuous integration with GitHub Actions

- **Date:** 2026-12-14 (P4) · **Status:** Approved, implemented
- **Decision:** One workflow, `.github/workflows/ci.yml`, runs on pushes to `main` and on all pull requests. It has two parallel jobs on `ubuntu-latest`:
  - **Frontend:** install with a frozen lockfile, then lint, typecheck and build.
  - **Backend:** `uv sync --locked`, then pytest, `ruff check` and `ruff format --check`.
  - Only official actions are used, pinned to major versions: `actions/checkout@v7`, `actions/setup-node@v7`, `pnpm/action-setup@v6`. The exception is `astral-sh/setup-uv@v10.4.2`, pinned to an exact release, because setup-uv stopped publishing major tags after v7. Updating it means changing the version by hand.
  - The workflow token is read-only. A newer push cancels an older run of the same branch.
  - Toolchain versions come from the repository: Node 24, pnpm from `packageManager`, and Python from `apps/api/.python-version`.
- **Reasoning:** Every change gets the same checks no matter who made it or whether they ran the checks locally. That supports D-001 and working across different AI assistants. The build step catches errors that lint and typecheck miss. Frozen and locked installs catch lockfiles that weren't committed. A frontend test framework is left out until there is frontend behaviour worth testing.

## D-015 · Public repository, branch protection and pull-request workflow

- **Date:** 2026-12-14 · **Status:** Approved, implemented
- **Decision:**
  - The GitHub repository is **public**.
  - `main` is protected. Both CI jobs must pass and the branch must be up to date before merging. Force pushes and deleting `main` are blocked. The rules don't yet apply to administrators ("include administrators" is off).
  - All changes go through pull requests: task branch → PR → green CI → squash merge. Committing, pushing, opening a PR and merging each need their own approval.
- **Reasoning:**
  - For now this is a portfolio project, and a public repository lets reviewers see the code, the docs and the history.
  - Public repositories get branch protection and unlimited GitHub Actions minutes on the free plan.
  - Pull requests make CI a gate rather than an after-the-fact report.
  - Squash merging leaves one clean commit per task on `main`, and each PR keeps that task's full report.
  - Admin enforcement stays off until the PR workflow has been used successfully, so the owner isn't locked out by a misconfigured check. Turning it on is a follow-up.
- **Before the repository went public:** every commit was scanned for secrets and none were found. Commit author emails are visible publicly.

## D-016 · Supabase project and migrations with the Supabase CLI

- **Date:** 2026-12-15 (P1) · **Status:** Approved, implemented
- **Decision:**
  - One hosted Supabase project, `business-platform-dev` (ref `tjwnkuhpxgrhdxszfesp`, free plan), linked to the repository.
  - The Supabase CLI (`supabase` 3.6.0, pinned exactly as a root dev dependency) manages schema changes as plain SQL migrations in `supabase/migrations/`. Configuration lives in `supabase/config.jsonc`.
  - No local database: the machine has no Docker, so commands target the hosted project with `--remote`.
  - Migrations are applied by hand with `db push --remote` after review, and need explicit approval. Supabase's GitHub integration isn't connected, and CI doesn't apply migrations.
  - The project's Data API is enabled (the Supabase default), and every table in `public` must have row-level security turned on.
  - Process: [DATABASE.md](DATABASE.md).
- **Reasoning:**
  - The Supabase CLI is the native tool for Supabase. It handles row-level security policies, functions and Auth-related SQL directly, and it needs no Python ORM or extra library.
  - The CLI installs through prebuilt platform packages with no install scripts, so the `allowBuilds` policy (D-010) is unchanged.
  - Keeping the Data API on leaves open whether the apps use Supabase's client libraries or a direct database connection. That question is still open in ARCHITECTURE.md, and the API can be turned off later.
  - Applying migrations by hand keeps database changes deliberate while the project is small. Automation can come later.

## D-017 · Branch protection applies to administrators

- **Date:** 2026-12-14 · **Status:** Approved, implemented · **Supersedes:** the admin-enforcement part of D-015
- **Decision:** "Include administrators" is on for `main`. Nobody, including the repository owner, can push to `main` directly or merge without both CI jobs passing.
- **Reasoning:** The PR workflow worked end to end in PR #1, so the safety exception was no longer needed.

## D-018 · Owner sign-in with Supabase Auth in the frontend

- **Date:** 2026-12-15 (P2) · **Status:** Approved, implemented
- **Decision:**
  - Business owners sign up and sign in with **email and password**, and must confirm their email. Google sign-in, magic links and password reset can come later.
  - `@supabase/supabase-js` 2.120.0 and `@supabase/ssr` 0.12.7 are dependencies of `apps/web`, pinned exactly.
  - The session lives in cookies via `@supabase/ssr`.
  - `src/proxy.ts` refreshes the session and handles redirects. Pages and Server Actions check it again with `getClaims()`, which verifies the token locally against the project's public ES256 keys.
  - Pages that read the signed-in user do so inside `<Suspense>`, following the Next.js 16 guide for `cacheComponents` (`node_modules/next/dist/docs/app/guides/authentication-with-cache-components.md`). They call `await io()` (from `next/cache`) before `getClaims()`, because `getClaims()` reads `Date.now()` to check expiry. Without it, Partial Prefetching's prerender with cookies fails with "encountered the unstable value `Date.now()`".
  - Settings: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, both public by design and read only when needed. `next build` and CI don't need them.
  - The task was split: P2 is frontend sign-in only. Backend token checks are P3. The first tables are a separate task (P6).
- **Reasoning:**
  - Email and password is the simplest flow to build and demonstrate, and other methods can be added without rework.
  - `@supabase/ssr` is Supabase's supported way to share a session between server and browser in Next.js.
  - `getClaims()` is the method the library recommends for checking identity on the server, and with asymmetric keys it needs no network call per request.
  - Python's `supabase` package needs `httpx<0.29`, which conflicts with the backend's `httpx` 0.29. The backend will verify tokens with a JWT library in P3 instead.
- **Version note:** the brief approved `supabase-js` 2.120.1. That version was published the same day, so pnpm's minimum-release-age supply-chain check would only allow it by adding an exception to `pnpm-workspace.yaml`. 2.120.0 (two weeks older) was used instead, so the policy stays unchanged.

## D-019 · Backend verifies Supabase tokens with PyJWT and the public keys

- **Date:** 2026-12-15 (P3) · **Status:** Approved, implemented
- **Decision:**
  - `apps/api` verifies Supabase access tokens itself with `pyjwt[crypto]` (>=2.15.1, locked at 2.15.1, which brings in `cryptography` 51.0.1).
  - Public keys come from `<SUPABASE_URL>/auth/v1/.well-known/jwks.json` through `PyJWKClient`, cached for 10 minutes.
  - Each token is checked for its signature, `exp`, `iss` (`<SUPABASE_URL>/auth/v1`) and `aud` (`authenticated`). The claims `exp`, `iat`, `sub`, `aud` and `iss` are required.
  - Only **ES256 and RS256** are accepted. **HS256 is always refused**, even though the project lists it as supported.
  - Protected endpoints declare `user: Annotated[CurrentUser, Depends(current_user)]` (from `app/auth.py`). The first is `GET /me`.
  - Responses:
    - 401 with `WWW-Authenticate: Bearer` when the token is missing or invalid.
    - 503 when `SUPABASE_URL` isn't set or the keys can't be fetched.
  - The dashboard calls the backend **from the Next.js server** (`src/lib/api.ts`, marked `server-only`), passing the session's access token. `API_URL` is a server-only setting, defaulting to `http://localhost:8000`.
  - Tests sign tokens with a key generated per run, replacing the key client through FastAPI's dependency overrides. No network is needed.
- **Reasoning:**
  - Checking against the public keys needs no Supabase secret in the backend, and works offline after the first fetch.
  - Refusing HS256 prevents "algorithm confusion" forgeries, where a token signed with a public key used as an HMAC secret would otherwise pass.
  - Python's `supabase` package was ruled out because it needs `httpx<0.29` (see D-018).
  - Server-to-server calls keep the token out of browser code and avoid CORS.
- **Note:** Next.js handles `import "server-only"` internally (per its data-security guide), so the npm package isn't installed.

## D-020 · Deployment: Vercel for the frontend, Render (Docker) for the backend

- **Date:** 2026-12-15 (P5) · **Status:** Approved, implemented · **Completes:** D-012 (container-host provider)
- **Decision:**
  - **Frontend:** Vercel Hobby, Root Directory `apps/web`, deployed from `main`, with a preview deployment for each PR. Settings are entered in the Vercel dashboard.
  - **Backend:** a Render free web service built from `apps/api/Dockerfile`, defined in the repository's `render.yaml` Blueprint:
    - region `virginia`, near Vercel's default function region
    - health check `/health`
    - `autoDeployTrigger: checksPass`, so `main` only deploys after CI passes
    - `SUPABASE_URL` entered in the dashboard (`sync: false`)
  - **The Dockerfile:**
    - uses `python:3.12-slim`, with uv pinned to 0.13.13 from its official image
    - installs with `uv sync --locked --no-dev`, so the build fails if `uv.lock` is out of date and dev tools are left out
    - copies only `pyproject.toml`, `uv.lock`, `.python-version` and `app/`
    - runs as a non-root user and listens on `$PORT`, with 8000 as the fallback
    - `.dockerignore` keeps `.env` files out of the image
  - The dashboard's backend timeout is 60 seconds, to cover Render's wake-up after sleeping.
  - Production sign-up stays open, since it's a demo. One Supabase project serves development and production.
- **Reasoning:**
  - Render's free plan is the only option among Render, Railway and Fly.io that is $0 without a card. Railway is about $5 a month, and Fly.io is pay-as-you-go at about $2 a month with a card.
  - The cost is sleeping after 15 minutes of inactivity, which is acceptable for a portfolio demo.
  - A Dockerfile keeps the backend portable across container hosts. Moving to Fly.io or a paid plan would only change hosting settings, not app code.
  - Keeping the backend's hosting settings in `render.yaml` makes them reviewable in PRs.
  - `checksPass` keeps a red build from reaching production, which lines up with branch protection.
- **Verification without Docker:**
  - `render.yaml` validated against Render's published schema (`https://render.com/schema/render.yaml.json`). A deliberately broken copy was rejected, as a control.
  - The Dockerfile's steps were simulated in a scratch folder: only its four inputs, `uv sync --locked --no-dev`, and the exact start command with `PORT=10000`. `/health` returned 200 and `/me` returned 401.
  - The actual image build is first exercised by Render.

## D-021 · The backend reaches the database through Supabase's Data API, as the signed-in user

- **Date:** 2026-12-19 (P6) · **Status:** Approved, implemented · **Closes:** the open question in ARCHITECTURE.md on how the apps reach the database
- **Decision:**
  - `apps/api` reads and writes tables through Supabase's Data API (PostgREST, `<SUPABASE_URL>/rest/v1`) using `httpx`, which moves from a dev dependency to a runtime dependency (`>=0.29.0`, locked at 0.29.0).
  - Every request carries two headers:
    - `apikey`: the project's **publishable** key (`SUPABASE_PUBLISHABLE_KEY`)
    - `Authorization: Bearer <the user's access token>`, the same token the backend has just verified (D-019)
  - Postgres therefore runs each query **as that user** (`auth.uid()`), and row-level security decides what they can see and change.
  - The backend holds **no service-role key and no database password**. It uses `app/supabase_rest.py` (one shared `httpx.Client` with a 10-second timeout, wrapped in a `DataApi` dependency).
  - Responses: 503 when `SUPABASE_PUBLISHABLE_KEY` isn't set or the Data API can't be reached. 502 for an unexpected Data API error.
  - The frontend still never talks to the database. It calls the backend, which calls the Data API.
- **Reasoning:**
  - RLS stays the real boundary. A bug in backend code can't leak another owner's rows, because the database itself refuses them. Endpoints also filter by `owner_id` as a second layer (ARCHITECTURE.md, principle 3).
  - No secret capable of bypassing RLS exists anywhere in the deployed system.
  - A direct Postgres connection (with `psycopg` or SQLAlchemy) was rejected for now. It needs a database password in the backend, connects as a role that bypasses RLS unless every query sets the user's claims by hand, and adds dependencies and connection pooling on a free host that sleeps.
  - Python's `supabase` package is still ruled out (needs `httpx<0.29`, see D-019). PostgREST is plain HTTP, and `httpx` was already locked.
- **Tests:** `httpx.MockTransport` stands in for the Data API and imitates RLS by token, so tests need no network.

## D-022 · The `businesses` table: one business per owner

- **Date:** 2026-12-19 (P6) · **Status:** Approved, implemented
- **Decision:**
  - Migration `supabase/migrations/20261219191910_create_businesses.sql` creates `public.businesses`:
    - `id` (uuid), `owner_id`, `name`, `created_at` and `updated_at`
    - `owner_id` defaults to `auth.uid()`, references `auth.users` with `on delete cascade`, and is **unique**, so each owner has at most one business for now
    - `name` must be 1 to 100 characters after trimming
    - a trigger (`set_updated_at()`) keeps `updated_at` current
  - Row-level security is on, with policies for `authenticated` users only, all on `owner_id = (select auth.uid())`:
    - select, insert and update: your own row only
    - **no delete policy**, so nobody can delete a business through the API yet
  - Privileges are narrowed too:
    - `anon` gets nothing
    - `authenticated` can select, and can insert or update only the `name` column, so `id`, `owner_id` and the timestamps can't be set by a client
    - nobody but the owner role can call the trigger function
  - Backend endpoints, all requiring sign-in: `GET /business` (404 when you have none), `POST /business` (201; 409 if you already have one) and `PATCH /business` (rename). Names are trimmed and validated (1 to 100 characters, otherwise 422).
  - The dashboard shows a "Create your business" form when you have none, and otherwise your business name with a rename form. Both are Server Actions that call the backend.
  - The dashboard's signed-in content is keyed by user ID. With `cacheComponents`, Next.js keeps hidden pages and their typed input across navigations, including sign-out, so without the key a second account in the same tab could see the first account's text. New pages with signed-in content need the same treatment.
- **Reasoning:**
  - One business per owner matches the product spec's single small-business owner, and the unique constraint can be dropped later if multi-business accounts are needed.
  - Owner-only, column-limited grants mean RLS and privileges agree: even a request that skips the backend can't touch someone else's row or forge ownership.
  - Deleting a business will cascade to its future data, so it waits until there's a confirmed flow for it.
- **Applying:** the migration was applied to the hosted project during the task, with the user's approval, so the end-to-end checks could run before the PR. (DATABASE.md describes applying after the PR is approved for merge.)
- **Verified on the hosted project:** with only the publishable key (no user token), selecting or inserting returns "permission denied for table businesses", and the trigger function isn't callable through the API.

## D-023 · Browser tests with Playwright against a fake Supabase

- **Date:** 2026-12-20 (P7) · **Status:** Approved, implemented
- **Decision:**
  - `@playwright/test` 1.66.0 (exact, dev only) runs the tests in `apps/web/e2e`, in Chromium.
  - The tests run a production build of the frontend and the real backend. Only Supabase is replaced, by `e2e/fake-supabase.mts`: an in-memory server that signs real ES256 tokens and imitates the `businesses` table.
  - They use their own ports (3100, 8100, 9100), and each test creates its own accounts.
  - CI runs them in a "Browser tests" job.
- **Reasoning:**
  - Next.js recommends end-to-end tests for `async` Server Components, which Vitest doesn't support yet. The dashboard is made of them.
  - A fake keeps keys out of CI and test data out of the real database, which production also uses.
- **Limits:** the fake only imitates row-level security, so these tests don't prove the real policies work. Sign-up emails, other browsers and phone layouts aren't covered.
- **Account switching:** these tests pause 1.5 seconds between signing out and in. In a production build without the user-ID key (D-022), text carried over reliably with that pause, but usually not at full speed. With the pause, the tests failed 12 of 12 runs without the fix and passed 12 of 12 with it.
- **Bug found and fixed:** `/login` sent two copies of its form, a Suspense fallback and then the real one, which wiped anything typed before the swap. Now only the expired-link notice streams in. Don't use a form as a Suspense fallback for itself.

## D-024 · Browser tests are a required check, with a time limit

- **Date:** 2026-12-28 · **Status:** Approved, implemented · **Extends:** D-015 and D-017 (required checks)
- **Decision:**
  - Branch protection on `main` requires "Browser tests" as well as the frontend and backend jobs. The other settings are unchanged:
    - the branch must be up to date with `main`
    - the rules apply to administrators
    - force pushes and deleting `main` are blocked
  - The "Browser tests" job has a 15-minute time limit (`timeout-minutes`).
- **Reasoning:**
  - Without the requirement, a PR could merge with failing browser tests.
  - The job usually takes about a minute. On PR #8 it took about 7, because Ubuntu's package mirror served Chromium's system libraries at 62 kB/s instead of the usual tens of MB/s. The browser itself downloads in seconds.
  - Caching the browser was considered and rejected, because it wouldn't speed up the slow part.
  - The limit stops a stuck job holding up a PR for GitHub's default of 6 hours.

## D-025 · Business details: five optional fields, edited with the name

- **Date:** 2026-12-29 (P8) · **Status:** Approved, implemented
- **Decision:**
  - `businesses` gains five optional text columns, from the product spec's "describe the business" step:
    - `business_type`
    - `description`
    - `phone`
    - `contact_email`
    - `address` (one line)
  - Their limits are enforced in the backend (pydantic) and again by database check constraints. DATABASE.md has the details.
  - Blank means "no value" and is stored as null. In `PATCH /business`, a field left out stays as it is, and a blank field is cleared. An empty request or a null name gets 422.
  - Owners can update the new columns on their own row through a column grant. Creating a business still sets only the name.
  - The dashboard's rename box becomes one "Business details" form, with the name and the five fields and a single Save button. After a refused save, the form keeps what was typed and shows a message under each refused field. The rules stay in the backend; the frontend only maps the refused field names to friendly messages.
- **Reasoning:**
  - **Services and hours are left for Phase 3.** Bookings need them structured, with prices, durations and weekly schedules, so plain text now would have to be redone.
  - **Logos and photos** wait for image uploads.
  - **One address line** is enough to show on a website. Splitting it can come with maps or search.
  - **Phone and email are checked loosely.** A strict check would refuse real-world formats, and a library for it (such as `email-validator`) would be a new dependency.
  - **Phone and email are public contact details**, shown on the website later, and the form says so. They're separate from the owner's sign-in email.
- **Applying:** the migration only adds nullable columns, so it's safe to apply before the new code is deployed. It was applied to `business-platform-dev` with `db push` on 2026-12-30, before the PR, with approval, so the new form could be tested locally against the hosted database (there's no separate local database). Checked afterwards: the columns exist and signed-out visitors are still refused.

---

## D-026 · AI website drafts: one structured Claude call, a fake for tests, a daily limit

- **Date:** 2026-12-31 (P9) · **Status:** Approved, implemented
- **Decision:**
  - An owner generates a private website draft from their business details. The backend asks Claude (`claude-opus-5-6`, low effort) for the text of a one-page site as **structured output**: headline, tagline, one to three "about" paragraphs, exactly three highlights and a call to action. Never HTML.
  - The model gets only the business name, type and description. Phone, email and address are left out and shown on the page straight from the saved details.
  - The prompt forbids invented specifics (prices, years, awards, staff names and so on), and treats the owner's text as data, not instructions.
  - Anthropic's server-side fallback is on (`fallbacks: "default"`): if the model declines, the API retries on the model Anthropic recommends.
  - New dependency: the `anthropic` Python SDK (backend only). It brings `httpx2` with it; the backend's own code still uses `httpx`.
  - Providers sit behind `WebsiteWriter` (`app/website_writer.py`): `AnthropicWriter`, and `FakeWriter`, which returns fixed text. `AI_PROVIDER=fake` selects it. Backend tests and browser tests use it, so CI makes no model calls and needs no key.
  - New tables: `websites` (one per business, holding the draft) and `website_generations` (one row per request). Both are owner-only through row-level security. DATABASE.md has the details.
  - **Daily limit:** five generations per business in any 24 hours, enforced by a database trigger. Attempts are logged before the model runs, so failed ones count too.
  - The dashboard gets a "Your website" area with Generate / Regenerate, and a preview page at `/dashboard/website`, marked as visible only to the owner.
- **Reasoning:**
  - **LangGraph is left out for now,** though it's in the approved stack (D-002). This is one model call, so LangGraph would add a dependency and indirection for nothing. It comes in when there's a real multi-step workflow, such as the Phase 4 agent. This changes the AI architecture.
  - **Anthropic only, for now.** OpenAI stays approved; the `WebsiteWriter` interface lets it be added without touching the endpoints.
  - **Structured output, not HTML,** so model output can't add scripts or links, and the layout stays the app's.
  - **The limit lives in the database** so neither parallel requests (an advisory lock serializes them) nor direct Data API calls (owners can add log rows but not change or delete them) get past it. The site is public and every generation costs money.
  - **Low effort** suits short, well-specified writing: quicker and cheaper. Roughly $0.05–0.10 per generation.
  - **Data retention:** Anthropic keeps requests to this model for 30 days, which is acceptable for business descriptions.
- **Applying:** the migration only adds tables, so it's safe to apply before the new code is deployed. It was applied to `business-platform-dev` on 2026-12-31, before the PR, with approval, for local testing. Checked afterwards: both tables exist, and signed-out visitors are refused for reading `websites` and `website_generations` and for adding generations.

---

## D-027 · The live site uses the fake AI writer

- **Date:** 2026-12-31 (after P9) · **Status:** Approved, in effect
- **Decision:** the live backend on Render runs with `AI_PROVIDER=fake` and no `ANTHROPIC_API_KEY`. **Generate website** there writes the fixed placeholder text from `FakeWriter`. Real Claude runs locally, and on the live site only temporarily, for a demo (DEPLOYMENT.md has the steps).
- **Reasoning:**
  - **Cost control.** The site is public and anyone can sign up. The daily limit is per business, so many accounts could still spend real money. With the fake writer, the live site costs nothing.
  - **The feature still works end to end** on the live site (the button, the database limit, the draft, the preview), so it can be shown without a key.
  - **It's a setting, not code.** Switching to real Claude needs no deploy of new code, just a change on Render's Environment page.

---

## Known compatibility considerations

### ESLint 10 peer dependency warnings

- **Installed:** `eslint` 10.16.0 (`^10.16.0` in `apps/web/package.json`) with `eslint-config-next` 16.5.1.
- **The mismatch:** `eslint-config-next` accepts `eslint >=9.0.0`, but three of the plugins it uses declare peer ranges that stop at ESLint 9, according to `pnpm-lock.yaml`:

  | Package | Declared `eslint` peer range |
  |---|---|
  | `eslint-plugin-import` 2.32.0 | `^2 \|\| … \|\| ^8 \|\| ^9` |
  | `eslint-plugin-jsx-a11y` 6.10.2 | `^3 \|\| … \|\| ^8 \|\| ^9` |
  | `eslint-plugin-react` 7.37.5 | `^3 \|\| … \|\| ^8 \|\| ^9.7` |

  `typescript-eslint` 8.75.0 and `eslint-plugin-react-hooks` 7.1.1 do accept ESLint 10.
- **Effect:** pnpm prints unmet-peer warnings for these packages. As of 2026-12-13, `lint` and `typecheck` both pass with no errors.
- **Guidance:** Treat these warnings as expected for now. Don't downgrade ESLint or add peer-dependency overrides without approval. If lint starts failing inside one of these plugins, that is the first thing to suspect. Check again when `eslint-config-next` or the plugins are upgraded.

### Starlette test client prefers `httpx2`

- **Installed:** `fastapi` 0.168.0, `starlette` 1.10.0, `httpx` 0.29.0.
- **The warning:** `uv run pytest` prints `StarletteDeprecationWarning: Using httpx with starlette.testclient is deprecated; install httpx2 instead.`
- **Effect:** none for now. Tests pass, and the warning comes from FastAPI's `TestClient` import, not from our code.
- **Guidance:** Switching to `httpx2` is a dependency change and needs approval. Do it before a Starlette release removes `httpx` support. Don't silence the warning in the pytest configuration without approval.
- **Since P9 (D-026):** `httpx2` is installed as a dependency of the `anthropic` SDK, so `TestClient` uses it and the warning no longer appears. The backend's own code and its tests' Data API fakes still use `httpx`; moving them to `httpx2` is still a separate change that needs approval.
