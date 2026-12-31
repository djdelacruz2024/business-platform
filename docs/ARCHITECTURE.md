# Architecture

How the platform is built. Setup commands and the full stack table are in the [root README](../README.md), so this document covers structure, responsibilities and principles. The reasoning behind each decision is in [DECISIONS.md](DECISIONS.md).

## Status labels

Every section below is marked with one of these:

| Label | Meaning |
|---|---|
| **Implemented** | Approved and present in the repository |
| **Approved, not implemented** | Agreed, but no code or configuration exists yet |
| **Proposed** | A suggested design. It needs approval before it is built |
| **Open** | Not decided |

## Technology stack

| Area | Choice | Status |
|---|---|---|
| Monorepo | pnpm workspace (JS/TS) + uv (Python) | Implemented |
| Frontend | Next.js 16, React 19, TypeScript (strict) | Implemented (sign-in and the owner dashboard) |
| Styling | Tailwind CSS 4 | Implemented |
| Backend | Python 3.12, FastAPI, Uvicorn | Implemented (`/health`, plus `/me` and `/business` behind sign-in) |
| Database | PostgreSQL via Supabase | Implemented: `businesses`, `websites` and `website_generations` tables with row-level security, reached through the Data API (D-021, D-022, D-026, [DATABASE.md](DATABASE.md)) |
| Authentication | Supabase Auth (email and password) | Implemented: frontend sign-in, plus backend token checks (D-018, D-019) |
| File storage | Supabase Storage | Approved, not implemented |
| AI orchestration | LangGraph | Approved, not used yet: website drafts are a single model call (D-026) |
| AI models | OpenAI and Anthropic | Anthropic implemented (Claude writes website drafts, D-026); OpenAI approved, not used |
| Payments | Stripe | Approved for a later phase |
| Frontend deployment | Vercel (Hobby) | Configured. See [DEPLOYMENT.md](DEPLOYMENT.md) |
| Backend deployment | Render free web service, Docker (`render.yaml`) | Configured. See [DEPLOYMENT.md](DEPLOYMENT.md) (D-020) |

## Monorepo structure

**Implemented.**

```
business-platform/
├── apps/
│   ├── web/        # Next.js frontend (@business-platform/web)
│   └── api/        # FastAPI backend (uv)
├── packages/       # Shared JS/TS packages. Empty for now
└── docs/           # Project documentation (this folder)
```

- The JavaScript side (`apps/web`, `packages/*`) is one pnpm workspace with one lockfile, `pnpm-lock.yaml`.
- The Python side (`apps/api`) is independent. It has its own `pyproject.toml`, `uv.lock`, `.python-version` and `.venv`. It has no `package.json`, so pnpm ignores it.
- The frontend and backend share no code or dependencies, and talk to each other only over HTTP.

## Frontend and backend responsibilities

| | Frontend (`apps/web`) | Backend (`apps/api`) |
|---|---|---|
| Status | Implemented (sign-in, and a dashboard to create your business and edit its details) | Implemented (`/health`, plus `/me` and `/business` behind sign-in) |
| Owns | Public business websites, the owner dashboard, all UI | Business logic, the API, AI workflows, server-side integrations |
| Talks to | The backend API over HTTP; Supabase Auth for sign-in | The database (through Supabase's Data API, as the signed-in user, D-021), later Supabase Storage, AI model providers and Stripe |
| Secrets | None beyond public keys | Holds server-side secrets (AI provider keys, database service credentials) |

**Proposed**, to be confirmed during Tasks 3 and onward:
- Business logic and AI calls live in the backend, not in Next.js server code. The frontend renders pages and calls the API.
- AI provider API keys are only ever used by the backend.
- The API is versioned under a prefix such as `/api/v1`.

## Database and authentication

**Partly implemented.** A hosted Supabase project (`business-platform-dev`) exists and is linked to the repository. Migrations are managed with the Supabase CLI ([DATABASE.md](DATABASE.md), D-016). Owners can sign up and sign in through the frontend (D-018), the backend verifies their tokens (D-019), and the first table, `businesses`, is protected by row-level security (D-022).

- **Database:** PostgreSQL hosted by Supabase.
- **Authentication:** Supabase Auth handles sign-up, sign-in and sessions for business owners.
- **Storage:** Supabase Storage holds uploaded files, such as images for generated websites.

How sign-in works (**implemented in the frontend, D-018**):
- The frontend signs users in with Supabase Auth through `@supabase/ssr`. The session lives in cookies, so server code can read it.
- `src/proxy.ts` refreshes the session on each request and redirects visitors who aren't signed in away from `/dashboard`. Pages and Server Actions check the session again with `getClaims()`. The proxy is a convenience, not the security boundary.
- `getClaims()` checks the token's signature against the project's public ES256 keys (JWKS), so no server secret is involved.

How the backend checks sign-ins (**implemented, D-019**):
- The Next.js server sends the user's access token (a JWT) to the backend as `Authorization: Bearer <token>` (`src/lib/api.ts`). Browser code never handles the token, and no CORS is involved.
- The backend (`app/auth.py`, the `current_user` dependency) verifies the token against the same public keys (JWKS, cached) on every request:
  - the signature, accepting only ES256 and RS256, never HS256
  - the expiry, issuer and audience (`authenticated`)
- A missing or invalid token gets 401 with `WWW-Authenticate: Bearer`.
- The backend needs no Supabase secret, only `SUPABASE_URL`.
- Schema changes are managed through versioned SQL migration files in `supabase/migrations/`, using the Supabase CLI. **Approved (D-016).**

How the apps reach the database (**implemented, D-021**):
- Browser → Next.js server → backend → Supabase Data API (`/rest/v1`). The frontend never queries the database.
- The backend forwards the user's verified access token, with the publishable key as `apikey`, so each query runs as that user and row-level security applies. The backend has no service-role key and no database password.
- Endpoints also filter by the user's ID, as a second layer on top of RLS.

**Open:**
- Whether the frontend should ever read the database directly through Supabase. For now it always goes through the backend (D-021).
- Whether customers who book appointments have accounts.

## Security and tenant isolation

The platform is multi-tenant: many businesses share one system. Each business is a **tenant**. These principles are **approved as principles**. How they are enforced is still to be built.

1. **Every tenant-owned record belongs to exactly one business.** Tables holding business data carry the owning business's identifier.
2. **Access is checked on the server.** The backend works out which business a request may act on from the verified user, never from an ID sent by the client alone.
3. **Defence in depth.** Isolation is enforced in application code and, where Supabase is used, by PostgreSQL Row Level Security (RLS) policies. **Implemented for `businesses`** (D-021, D-022): owner-only policies and column-limited grants, plus `owner_id` filters in the backend.
4. **Least privilege for secrets.** Service-role keys and AI provider keys stay server-side and never reach the browser. `.env` files are git-ignored, and each app ships a `.env.example` with keys but no values.
5. **AI is tenant-scoped.** Any AI workflow or agent receives only the data of the business it works for. One business's data is never used in another business's prompts.
6. **Public vs private.** Published website content is public by design. Everything else (customers, bookings, drafts) is private to its business.

## AI architecture principles

**Partly implemented** (D-026): the backend writes website drafts with Claude through the `anthropic` SDK, behind a small `WebsiteWriter` interface (`apps/api/app/website_writer.py`), with a fake writer for tests.

- **Orchestration:** LangGraph, running in the Python backend, once there's a multi-step workflow. Not used yet: website drafts are a single call.
- **Models:** OpenAI and Anthropic are both approved. Website drafts use Claude (`claude-opus-5-6`). Models for later tasks are still **open**.

Principles (approved direction; details to be designed):
- **The backend makes all model calls.** The frontend never calls AI providers directly.
- **Swappable providers.** Model choice sits behind a small internal interface, so a workflow can change provider or model without being rewritten.
- **A human approves consequential actions.** Generated websites need explicit publishing, and agent actions with real-world effects need approval unless the owner has delegated them. See [PRODUCT_SPEC.md](PRODUCT_SPEC.md).
- **Auditability.** Agent actions are logged where the owner can review them.
- **Tenant scoping.** See principle 5 under security.

## Deployment

Details: [DEPLOYMENT.md](DEPLOYMENT.md).

- **Frontend:** Vercel, deployed from `main`, with a preview deployment for each PR.
- **Backend:** Render free web service (the container host from D-012), built from `apps/api/Dockerfile` via the `render.yaml` Blueprint. It deploys from `main` after CI passes (D-020).
- **Environments:** one production environment, plus Vercel previews. A separate staging environment and a separate production Supabase project are **Open**, and not needed yet.

## Not yet implemented: summary

All of the following are approved or planned but have **no code or configuration** in the repository:

- Database tables for customers, bookings and published websites
- Supabase Storage usage
- LangGraph and any OpenAI integration
- Tenant isolation for tables not yet created
- Stripe
