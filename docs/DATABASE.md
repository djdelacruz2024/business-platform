# Database and migrations

How the Supabase database is set up and how its schema changes. The reasoning is in [DECISIONS.md](DECISIONS.md) (D-016).

## Setup

| Item | Value |
|---|---|
| Hosted project | `business-platform-dev` (ref `tjwnkuhpxgrhdxszfesp`), free plan |
| CLI | `supabase` 3.6.0, a root dev dependency. Run it with `pnpm exec supabase …` |
| Config and migrations | [`supabase/`](../supabase/) at the repository root (`config.jsonc`, later `migrations/`) |
| Local database | None. There's no Docker, so all commands target the hosted project |

The project ref isn't secret. The **database password and API keys are**: keep them in a password manager or git-ignored `.env` files, and never in the repository, PRs or chat.

Free projects pause after about a week without activity. To resume one, open the project in the Supabase dashboard and click **Restore**.

> **Windows PowerShell:** if `pnpm` fails with "running scripts is disabled", use `pnpm.cmd` instead, or run `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned` once.

## One-time setup on a new machine

Run from the repository root:

```bash
pnpm install
pnpm exec supabase login                                     # opens the browser
pnpm exec supabase link --project-ref tjwnkuhpxgrhdxszfesp   # asks for the database password
```

Linking saves the project in `supabase/.temp/`, which is git-ignored.

## Authentication settings

These are set in the Supabase dashboard (not in the repository), under **Authentication → URL Configuration**:

| Setting | Value |
|---|---|
| Site URL | `https://business-platform-mu.vercel.app` |
| Redirect URLs | `https://business-platform-mu.vercel.app/auth/confirm` and `http://localhost:3000/auth/confirm` |

The localhost redirect URL stays, so local sign-up keeps working.

- **Sign-in method:** email and password. "Confirm email" stays on, so new users must click a link before they can sign in.
- **Confirmation emails** use Supabase's built-in email service, which sends only a few emails per hour. That's enough for development, and a custom SMTP provider can be configured before real use.
- **The default email template** sends a `?code=` link that only works in the same browser that signed up. `/auth/confirm` also accepts the `token_hash` link style, which works in any browser. Switching to it means editing the "Confirm signup" template in the dashboard to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`.

## Changing the schema

Every schema change is a SQL migration file committed through a pull request. Don't change tables, policies or functions by hand in the dashboard, because the repository would then stop matching the database.

1. **Create** the migration file on a task branch:
   ```bash
   pnpm exec supabase migration new <short_name>   # e.g. create_businesses
   ```
   This creates `supabase/migrations/<timestamp>_<short_name>.sql`.
2. **Write** the SQL. Rules:
   - Turn on row-level security for every new table in an exposed schema (`public`): `alter table … enable row level security;`. Add policies in the same migration.
   - Every table that holds a business's data carries the owning business's ID (see "Security and tenant isolation" in [ARCHITECTURE.md](ARCHITECTURE.md)).
   - Write forward only. Never edit a migration that has already been applied. Add a new one instead.
3. **Review** it in the pull request, like any other change.
4. **Preview, then apply** to the hosted project, after the PR is approved for merge:
   ```bash
   pnpm exec supabase db push --remote --dry-run   # shows what would be applied
   pnpm exec supabase db push --remote             # applies it
   ```
   `db push` targets a *local* database unless `--remote` is given. Applying changes to the hosted database needs explicit approval, just like merging.
5. **Check:**
   ```bash
   pnpm exec supabase migration list --remote      # Local and Remote columns should match
   ```

CI doesn't run or apply migrations yet.
