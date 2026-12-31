# Current Task

> Read this first. It says what is approved to work on right now. Update it whenever a task finishes or a new one is approved.

**Last updated:** 2026-12-31 (P9)

## Project status

- **Phase:** 2, Businesses and websites (Phase 1 is complete)
- **Frontend (`apps/web`):** a Next.js 16 app. Owners can sign up (email and password, with email confirmation), sign in, open a protected dashboard and sign out (Supabase Auth). The dashboard lets an owner create their business, then edit its name and details (type, description, phone, contact email and address), and have AI write a private website draft and preview it. Lint, typecheck and build pass.
- **Backend (`apps/api`):** a FastAPI app with `GET /health`, CORS for the frontend, `GET /me`, `GET`/`POST`/`PATCH /business`, and `GET /business/website` and `POST /business/website/generate` (Claude writes the draft, D-026). These require a Supabase access token, which the backend verifies against the project's public keys. `/business` reads and writes the database through Supabase's Data API as the signed-in user (D-021). Tests (pytest) and Ruff pass.
- **Database:** a hosted Supabase project (`business-platform-dev`) linked to the repository, with migration tooling set up. Tables `businesses` (one per owner, with optional details), `websites` (the draft) and `website_generations` (for the daily limit), all protected by row-level security (D-022, D-025, D-026, [DATABASE.md](DATABASE.md)).
- **Browser tests:** Playwright runs the real frontend and backend against a fake Supabase, covering sign-in, the business forms, website generation (with a fake AI writer) and switching accounts (D-023).
- **CI:** GitHub Actions runs all of the checks above on every pull request and every push to `main` (`.github/workflows/ci.yml`).
- **Repository:** public on GitHub. `main` is protected for everyone, including admins, and changes reach it only through pull requests with all three CI jobs passing (see [DEVELOPMENT_WORKFLOW.md](DEVELOPMENT_WORKFLOW.md)).
- **Connected:** the dashboard calls the backend (`/me` and `/business`) from the Next.js server with the user's token. The backend passes that token on to the database, where row-level security applies.
- **Live:** frontend at https://business-platform-mu.vercel.app (Vercel), backend at https://business-platform-api-t1k9.onrender.com (Render, free plan, sleeps when idle). Both redeploy automatically from `main`. The live backend writes placeholder website text (`AI_PROVIDER=fake`, D-027), so it never spends money on AI. See [DEPLOYMENT.md](DEPLOYMENT.md).
- **Not set up yet:** editing and publishing the website, public sites, LangGraph, OpenAI. See the summary at the end of [ARCHITECTURE.md](ARCHITECTURE.md#not-yet-implemented-summary).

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
| P6 | First table: `businesses`, with row-level security | `bc0cb1c` feat: add businesses table and business profile (#7) |
| P7 | Browser tests | `1fea9d9` test: add browser tests (#8) |
| — | Browser tests required on `main`, job time limit | `2370265` chore: require browser tests (#9) |
| P8 | Business details | `54cec33` feat: add business details (#10) |
| P9 | AI website generation | feat: generate website drafts with AI (PR, see `git log`) |

## Next task: not yet chosen

**No task is approved right now.** Don't start any new work until the next task is explicitly approved.

The next Phase 2 step from [ROADMAP.md](ROADMAP.md) is likely editing the draft and publishing it as a public site. It needs a brief and approval first.

## Open items

- ESLint 10 peer warnings: expected, being monitored (see [DECISIONS.md](DECISIONS.md#eslint-10-peer-dependency-warnings)).
- Starlette's `httpx` deprecation warning in tests: gone since P9, because `anthropic` brings `httpx2`. Moving the backend's own code to `httpx2` still needs approval (see [DECISIONS.md](DECISIONS.md#starlette-test-client-prefers-httpx2)).
