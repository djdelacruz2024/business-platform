# Roadmap

The order in which the platform gets built. For the task in progress right now, see [CURRENT_TASK.md](CURRENT_TASK.md).

Each task is approved separately before it starts (see [DEVELOPMENT_WORKFLOW.md](DEVELOPMENT_WORKFLOW.md)). Only Tasks 1–3 below are defined. Everything after Task 3 is a **proposed** order and may change when those tasks are planned.

## Phase 1: Foundation

Goal: a working skeleton of every layer, with no product features yet.

| # | Task | Status | Commit |
|---|---|---|---|
| 1 | Initialize the monorepo (pnpm workspace, uv backend project, editor and Git config, root README) | **Done** | `7e02042`, plus `6831bfd` (LF line endings) |
| 2 | Initialize the Next.js frontend in `apps/web` | **Done** | `0c5a9a6` |
| 3 | Initialize the FastAPI backend in `apps/api` | **Done** | `4e05ee9` |
| P4 | Testing and CI baseline (GitHub Actions runs the checks for both apps) | **Done** | `a18e209`, `feb3f56`, `022f9bb` |
| P1 | Supabase project and database migration tooling | **Done** | `af3e70d` (#2) |
| P2 | Owner sign-up and sign-in (frontend, Supabase Auth) | **Done** | `45d7c2b` (#3) |
| P3 | Backend token checks (JWKS) and the first authenticated API call | **Done** | `133233b` (#4) |
| P5 | Deploy: frontend on Vercel, backend on Render (Docker) | **Done** | `b463609` (#5) |
| P6 | First table: `businesses` (one per owner) with row-level security, the backend's `/business` endpoints, and create/rename on the dashboard | **Done** | `bc0cb1c` (#7) |
| P7 | Browser tests with Playwright, in CI | **Done** | `1fea9d9` (#8) |

Phase 1 is complete.

## Phase 2: Businesses and websites

| # | Task | Status | Commit |
|---|---|---|---|
| P8 | Business details: type, description, phone, contact email and address, edited on the dashboard | **Done** | `54cec33` (#10) |
| P9 | AI website generation: a private draft written by Claude from the details, with a preview and a daily limit | **Done** | `feat: generate website drafts with AI` (PR) |

Later Phase 2 tasks (editing the draft, publishing, public sites, image uploads) will each get their own brief.

## Future product phases

These are the main capabilities in [PRODUCT_SPEC.md](PRODUCT_SPEC.md), in their intended order. None are designed or approved in detail yet.

| Phase | Theme | Main capabilities | Depends on |
|---|---|---|---|
| 2 | Businesses and websites | Business profile, AI website generation (LangGraph + OpenAI/Anthropic), review/edit, publish, public site serving, image uploads (Supabase Storage) | Phase 1 |
| 3 | Bookings and customers | Services and availability, customer booking on public sites, automatic-confirmation and approval-required booking models, customer records, notifications | Phase 2 (public sites), Phase 1 auth |
| 4 | AI agent | Agent tasks for owners, a permission model, action log | Phases 2–3 (needs data and actions to work with) |
| 5 | Payments | Stripe integration | Phase 3 (bookings to charge for) |

## Dependencies

```
Task 1 (monorepo) ─┬─► Task 2 (frontend) ─┐
                   └─► Task 3 (backend)  ─┴─► Supabase + Auth ─► API integration ─► Deployment
                                                                        │
                                                                        ▼
                                         Phase 2 (websites) ─► Phase 3 (bookings) ─► Phase 4 (AI agent)
                                                                        │
                                                                        └─────────► Phase 5 (payments)
```

Key points:
- Nothing that needs the backend can start before Task 3.
- Anything with tenant data (websites, bookings, customers) needs authentication and tenant isolation in place first.
- The AI agent comes after websites and bookings, because it acts on them.
