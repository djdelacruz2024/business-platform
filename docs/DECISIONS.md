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
