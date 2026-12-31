-- P9: AI-generated website drafts. See docs/DATABASE.md and docs/DECISIONS.md (D-026).
-- Two tables, both reached only through the caller's own business (row-level security).

-- One website per business. For now it holds only the private draft; publishing comes later.
create table public.websites (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  -- The generated content (headline, tagline, about, highlights, call to action). The backend
  -- checks its shape; the database only keeps it an object of a sensible size.
  draft jsonb not null check (jsonb_typeof(draft) = 'object' and pg_column_size(draft) <= 20000),
  -- The AI model that wrote the draft, e.g. claude-opus-5-6.
  draft_model text not null check (char_length(draft_model) between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint websites_business_id_key unique (business_id)
);

comment on table public.websites is 'A business''s website. Holds the private draft written by AI.';

create trigger websites_set_updated_at
before update on public.websites
for each row execute function public.set_updated_at();

alter table public.websites enable row level security;

create policy "Owners can read their own website"
on public.websites for select
to authenticated
using (exists (
  select 1 from public.businesses b
  where b.id = business_id and b.owner_id = (select auth.uid())
));

create policy "Owners can create their own website"
on public.websites for insert
to authenticated
with check (exists (
  select 1 from public.businesses b
  where b.id = business_id and b.owner_id = (select auth.uid())
));

create policy "Owners can update their own website"
on public.websites for update
to authenticated
using (exists (
  select 1 from public.businesses b
  where b.id = business_id and b.owner_id = (select auth.uid())
))
with check (exists (
  select 1 from public.businesses b
  where b.id = business_id and b.owner_id = (select auth.uid())
));

-- No delete policy. business_id can be set when creating, never changed.
revoke all on table public.websites from anon, authenticated;
grant select on table public.websites to authenticated;
grant insert (business_id, draft, draft_model) on table public.websites to authenticated;
grant update (draft, draft_model) on table public.websites to authenticated;


-- One row per generation request, to enforce the daily limit. Owners can add rows but never
-- change or delete them, so the limit can't be reset by calling the Data API directly.
create table public.website_generations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  created_at timestamptz not null default now()
);

comment on table public.website_generations is 'Log of AI website generations, for the daily limit.';

create index website_generations_business_id_created_at_idx
on public.website_generations (business_id, created_at);

alter table public.website_generations enable row level security;

create policy "Owners can read their own generations"
on public.website_generations for select
to authenticated
using (exists (
  select 1 from public.businesses b
  where b.id = business_id and b.owner_id = (select auth.uid())
));

create policy "Owners can log their own generations"
on public.website_generations for insert
to authenticated
with check (exists (
  select 1 from public.businesses b
  where b.id = business_id and b.owner_id = (select auth.uid())
));

revoke all on table public.website_generations from anon, authenticated;
grant select on table public.website_generations to authenticated;
grant insert (business_id) on table public.website_generations to authenticated;

-- The limit: at most 5 generations per business in any 24 hours. Enforced here, not only in
-- the backend, so parallel requests can't slip past it: the advisory lock makes inserts for one
-- business wait for each other. SQLSTATE PT429 makes the Data API answer HTTP 429.
create function public.limit_website_generations()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.business_id::text, 0));
  if (
    select count(*) from public.website_generations g
    where g.business_id = new.business_id and g.created_at > now() - interval '24 hours'
  ) >= 5 then
    raise exception 'Daily website generation limit reached.' using errcode = 'PT429';
  end if;
  return new;
end;
$$;

create trigger website_generations_limit
before insert on public.website_generations
for each row execute function public.limit_website_generations();

revoke execute on function public.limit_website_generations() from public, anon, authenticated;
