-- P8: basic business details, used later to generate the business's website.
-- All optional. Blank values are stored as null, never as empty strings.
-- See docs/DATABASE.md and docs/DECISIONS.md (D-025).

alter table public.businesses
  add column business_type text
    check (char_length(btrim(business_type)) between 1 and 60),
  add column description text
    check (char_length(btrim(description)) between 1 and 500),
  -- Loose on purpose: digits, spaces and + ( ) . - only, with at least 7 digits.
  add column phone text
    check (
      char_length(phone) <= 30
      and phone ~ '^[0-9+(). -]+$'
      and char_length(regexp_replace(phone, '[^0-9]', '', 'g')) >= 7
    ),
  add column contact_email text
    check (
      char_length(contact_email) <= 254
      and contact_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
    ),
  add column address text
    check (char_length(btrim(address)) between 1 and 200);

comment on column public.businesses.business_type is 'What kind of business it is, e.g. "Hair salon".';
comment on column public.businesses.description is 'A short description of the business.';
comment on column public.businesses.phone is 'Public contact phone, shown on the business''s website.';
comment on column public.businesses.contact_email is
  'Public contact email, shown on the business''s website. Not the owner''s sign-in email.';
comment on column public.businesses.address is 'Street address on one line.';

-- Owners may update these columns on their own row (the existing update policy limits rows).
-- Creating a business still sets only the name.
grant update (business_type, description, phone, contact_email, address)
  on table public.businesses to authenticated;
