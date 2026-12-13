-- Google Books description lookups already made (scripts/import/descs.mjs), so the daily quota goes to books not tried yet.
-- Written only by the importer (service role); nobody else reads or writes it.
create table if not exists public.desc_lookups (
  work_id text primary key references public.works(id) on delete cascade,
  isbn text,
  found boolean not null default false,
  tried_at timestamptz not null default now()
);
alter table public.desc_lookups enable row level security;
revoke all on public.desc_lookups from anon, authenticated;
