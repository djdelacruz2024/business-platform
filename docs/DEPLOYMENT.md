# Deployment

Where the app runs, how it gets there, and what to set. The reasoning is in [DECISIONS.md](DECISIONS.md) (D-012, D-020).

## Overview

| Part | Host | Plan | Deploys from | Config |
|---|---|---|---|---|
| Frontend (`apps/web`) | Vercel | Hobby (free, non-commercial) | `main`, automatically. PRs get preview deployments | Vercel dashboard |
| Backend (`apps/api`) | Render | Free web service | `main`, after CI passes (`autoDeployTrigger: checksPass`) | [`render.yaml`](../render.yaml) + [`apps/api/Dockerfile`](../apps/api/Dockerfile) |
| Database and auth | Supabase | Free | Migrations applied by hand ([DATABASE.md](DATABASE.md)) | Supabase dashboard |

Live URLs:

| Part | URL |
|---|---|
| Frontend | https://business-platform-mu.vercel.app |
| Backend | https://business-platform-api-t1k9.onrender.com (`/health`; API docs at `/docs`) |

First deployment verified on 2026-12-16:
- **Render:** the Docker image built on the first try. `/health` returned 200. `/me` returned 401 without a token, with a garbage token and with a forged ES256 token.
- **Vercel:** built with pnpm 12 and no extra settings (no `ENABLE_EXPERIMENTAL_COREPACK`). Pages returned 200, and `/dashboard` redirected to `/login` when signed out.
- **End to end:** live sign-up, email confirmation, the dashboard showing "Backend confirms", then sign-out and sign-in all worked.

```
Browser ──► Vercel (Next.js) ──server-to-server, Bearer token──► Render (FastAPI)
               │                                                   │
               └────────── Supabase Auth (sign-in) ◄───── public keys (JWKS) ─┤
                                                                                   │
                           Supabase Data API (database, RLS) ◄── user's token ──┘
```

## Settings

| Where | Name | Value | Secret? |
|---|---|---|---|
| Vercel | `NEXT_PUBLIC_SUPABASE_URL` | `https://tjwnkuhpxgrhdxszfesp.supabase.co` | No |
| Vercel | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The publishable key (`sb_publishable_…`) | No (public by design), but kept out of the repository |
| Vercel | `API_URL` | `https://business-platform-api-t1k9.onrender.com` | No |
| Render | `SUPABASE_URL` | `https://tjwnkuhpxgrhdxszfesp.supabase.co` | No |
| Render | `SUPABASE_PUBLISHABLE_KEY` (**no** `NEXT_PUBLIC_` prefix) | The same publishable key as Vercel's | No (public by design), but kept out of the repository |
| Render | `ENVIRONMENT` | `production` (set in `render.yaml`) | No |
| Render | `AI_PROVIDER` | `fake`: the live site writes placeholder text and never calls Claude (D-027). Set in the dashboard | No |
| Render | `ANTHROPIC_API_KEY` | **Not set** while `AI_PROVIDER=fake`. Only for a demo with real Claude (see below) | **Yes**. Only in the Render dashboard |
| Supabase | Site URL | `https://business-platform-mu.vercel.app` | — |
| Supabase | Redirect URLs | `https://business-platform-mu.vercel.app/auth/confirm` and `http://localhost:3000/auth/confirm` | — |

No secrets are set on the live services. For the database, the backend uses the publishable key plus each user's own token, so row-level security applies to every query (D-021).

### AI on the live site

The live backend runs with `AI_PROVIDER=fake` (D-027): **Generate website** writes fixed placeholder text from the business details, so anyone who signs up can try it without costing anything. Real Claude runs only locally, with a key in `apps/api/.env`.

To demo real Claude on the live site:
1. In the Render dashboard, open the service's **Environment** page.
2. Delete `AI_PROVIDER` (the default is `anthropic`) and add `ANTHROPIC_API_KEY` with a key from platform.claude.com. Save, and wait for the redeploy.
3. Afterwards, switch back: delete `ANTHROPIC_API_KEY` and add `AI_PROVIDER=fake` again.

While the key is set, every generation is billed to the Anthropic account. The database limits each business to five a day, but anyone can sign up, so keep the account on prepaid credit with auto-reload off. Without a key and without `AI_PROVIDER=fake`, generating fails with "The website couldn't be written this time", and the reason shows in Render's logs.

## First-time setup

1. **Render:**
   - Sign in with GitHub, then choose **New → Blueprint**, pick this repository, and confirm.
   - Render reads `render.yaml` and asks for `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`.
   - On a service created before P6, Render doesn't ask again: add `SUPABASE_PUBLISHABLE_KEY` under the service's **Environment** page. Without it, `/business` returns 503.
   - The name differs from Vercel's: on Render it has no `NEXT_PUBLIC_` prefix. If the dashboard says "SUPABASE_PUBLISHABLE_KEY is missing" after you added it, check the name first.
   - When the first build is live, `https://<service>.onrender.com/health` returns `{"status":"ok"}`.
2. **Vercel:**
   - Sign in with GitHub, then choose **Add New → Project** and import this repository.
   - Set **Root Directory** to `apps/web`. The framework is detected as Next.js.
   - Add the three Vercel settings above, then deploy.
3. **Supabase:** in **Authentication → URL Configuration**, set the Site URL and add the production redirect URL.
4. **Check:** sign up on the live site, confirm the email, and the dashboard should show "Backend confirms" and a "Create your business" form.

## Day to day

- **Deploying:** merge a PR into `main`. Vercel builds straight away, and Render builds once CI passes. Nothing is deployed by hand.
- **Previews:** every PR gets a Vercel preview URL. Previews call the production backend, and sign-in confirmation emails only redirect to URLs on Supabase's allow list.
- **Rolling back:**
  - **Vercel:** promote an earlier deployment from **Deployments**.
  - **Render:** redeploy an earlier commit from the service's **Events** page.
  - Then fix forward with a PR.
- **Logs:**
  - **Vercel:** Project → **Logs**.
  - **Render:** Service → **Logs**.

## Free-tier limits

- **Render:**
  - The backend **sleeps after 15 minutes without traffic** and takes about a minute to wake. The dashboard waits up to 60 seconds (`src/lib/api.ts`) and shows "Checking with the backend…" meanwhile.
  - There are 750 free instance hours a month, which is enough for one service.
- **Vercel Hobby:** personal, non-commercial use only. Revisit this if the project becomes a business.
- **Supabase:** the built-in email sends only a few emails per hour. The project pauses after about a week of inactivity (see [DATABASE.md](DATABASE.md)).
- **One Supabase project serves both local development and production,** so accounts are shared between them.

## Local equivalent

```bash
# Backend, as it runs in the container (needs Docker):
docker build -t business-platform-api apps/api
docker run --rm -p 8000:8000 -e SUPABASE_URL=https://tjwnkuhpxgrhdxszfesp.supabase.co business-platform-api
```

Without Docker, run the dev servers as described in the [README](../README.md).
