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

## Tables

All tables live in the `public` schema. The apps reach them only through the backend, which calls Supabase's Data API as the signed-in user, so row-level security always applies (D-021).

### `businesses`

One row per owner (D-022). Created by [`20261219191910_create_businesses.sql`](../supabase/migrations/20261219191910_create_businesses.sql). The details columns come from [`20261229003100_add_business_details.sql`](../supabase/migrations/20261229003100_add_business_details.sql) (D-025).

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` | Primary key, `gen_random_uuid()` |
| `owner_id` | `uuid` | Defaults to `auth.uid()`. References `auth.users`, deleted with the user. **Unique**: one business per owner |
| `name` | `text` | 1 to 100 characters after trimming (check constraint) |
| `business_type` | `text`, optional | 1 to 60 characters after trimming, e.g. "Hair salon" |
| `description` | `text`, optional | 1 to 500 characters after trimming |
| `phone` | `text`, optional | Up to 30 characters: digits, spaces and `+ ( ) . -`, with at least 7 digits. Public |
| `contact_email` | `text`, optional | Up to 254 characters, shaped like `name@domain.tld`. Public, and not the owner's sign-in email |
| `address` | `text`, optional | One line, 1 to 200 characters after trimming |
| `created_at` | `timestamptz` | `now()` |
| `updated_at` | `timestamptz` | `now()`, kept current by the `businesses_set_updated_at` trigger |

Row-level security is on. The policies apply to the `authenticated` role only:

| Operation | Allowed when | Policy |
|---|---|---|
| select | `owner_id = (select auth.uid())` | using |
| insert | `owner_id = (select auth.uid())` | with check |
| update | `owner_id = (select auth.uid())` | using and with check |
| delete | never (no policy) | — |

Privileges, on top of the policies:
- `anon` has none.
- `authenticated` can select. It can insert **only `name`**, and update only `name` and the five details columns. `id`, `owner_id` and the timestamps come from defaults and the trigger.
- Optional columns hold null when empty, never an empty string: the backend turns blank text into null, and the check constraints refuse blank strings.
- The trigger function `public.set_updated_at()` isn't executable by `anon` or `authenticated`.

Checked on the hosted project with only the publishable key (no user token): select and insert both return "permission denied for table businesses".

### `websites`

One row per business, holding the AI-written draft (D-026). Created by [`20261231021148_add_websites.sql`](../supabase/migrations/20261231021148_add_websites.sql).

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` | Primary key, `gen_random_uuid()` |
| `business_id` | `uuid` | References `businesses`, deleted with it. **Unique**: one website per business |
| `draft` | `jsonb` | The generated text: `headline`, `tagline`, `about` (list), `highlights` (three `title`/`text` pairs), `call_to_action`. Must be an object of at most 20,000 bytes; the backend checks the shape |
| `draft_model` | `text` | The model that wrote it, 1 to 100 characters |
| `created_at` | `timestamptz` | `now()` |
| `updated_at` | `timestamptz` | `now()`, kept current by the `websites_set_updated_at` trigger. For now, when the draft was last generated |

Row-level security is on. Select, insert and update are allowed only when `business_id` is one of the caller's own businesses (checked against `businesses.owner_id`). No delete policy.

Privileges: `anon` has none. `authenticated` can select, insert `business_id`, `draft` and `draft_model`, and update only `draft` and `draft_model`, so a website can't be moved to another business.

### `website_generations`

One row per generation request, for the daily limit (D-026). Same migration.

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` | Primary key |
| `business_id` | `uuid` | References `businesses`, deleted with it |
| `created_at` | `timestamptz` | `now()`. Not writable by users |

Row-level security as for `websites`, with select and insert only. `authenticated` can select and insert `business_id`; nobody can update or delete rows, so the limit can't be reset.

The `website_generations_limit` trigger refuses a sixth insert for the same business within 24 hours with SQLSTATE `PT429`, which the Data API turns into HTTP 429. An advisory lock per business makes parallel inserts wait for each other, so they can't all pass the count. The trigger function isn't executable by `anon` or `authenticated`.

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
4. **Preview, then apply** to the hosted project, with explicit approval: either once the PR is approved for merge, or earlier if the change has to be tested locally first (local development uses the hosted database). Only apply early when the migration is safe for the code already deployed, such as adding nullable columns:
   ```bash
   pnpm exec supabase db push --remote --dry-run   # shows what would be applied
   pnpm exec supabase db push --remote             # applies it
   ```
   `db push` targets a *local* database unless `--remote` is given. Applying changes to the hosted database needs explicit approval, just like merging.
   If it stops at "Initialising login role..." with a connection timeout, nothing was applied. The database was slow to answer; wait a few minutes and run it again.
5. **Check:**
   ```bash
   pnpm exec supabase migration list --remote      # Local and Remote columns should match
   ```

CI doesn't run or apply migrations yet.
