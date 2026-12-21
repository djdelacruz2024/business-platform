-- P6: the first tenant table. One business per owner, protected by row-level security.
-- See docs/DATABASE.md and docs/DECISIONS.md (D-022).

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  -- The signed-in user who owns this business. Defaults to the caller, so clients never send it.
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- One business per owner for now. Dropping this constraint later allows several.
  constraint businesses_owner_id_key unique (owner_id)
);

comment on table public.businesses is 'A business on the platform. Each row belongs to one owner (auth.users).';

-- Keep updated_at current on every update.
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger businesses_set_updated_at
before update on public.businesses
for each row execute function public.set_updated_at();

-- Row-level security: the database itself limits every request to the caller's own business.
alter table public.businesses enable row level security;

create policy "Owners can read their own business"
on public.businesses for select
to authenticated
using (owner_id = (select auth.uid()));

create policy "Owners can create their own business"
on public.businesses for insert
to authenticated
with check (owner_id = (select auth.uid()));

create policy "Owners can update their own business"
on public.businesses for update
to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

-- No delete policy: deleting a business isn't possible yet.

-- Explicit privileges, whatever the project's default exposure setting is.
-- Anonymous requests get nothing. Signed-in users may read rows (limited by the policies above)
-- and may only ever set `name`: id, owner_id and timestamps come from defaults and the trigger.
-- (Column-level grants are used because revoking columns can't narrow a table-wide grant.)
revoke all on table public.businesses from anon, authenticated;
grant select on table public.businesses to authenticated;
grant insert (name) on table public.businesses to authenticated;
grant update (name) on table public.businesses to authenticated;

-- The trigger function isn't meant to be called directly (e.g. through the Data API's /rpc).
revoke execute on function public.set_updated_at() from public, anon, authenticated;
