-- First-run tour (design spec §4G): shown once per account, to new accounts only.
-- Every account that exists today counts as having seen it; new profiles start with false.
alter table public.profiles add column if not exists tour_seen boolean not null default false;
update public.profiles set tour_seen = true where tour_seen = false;

-- The reader marks the tour as seen (finished, skipped, or «أتعرّف عليه بنفسي»).
create or replace function public.tour_done()
returns void language sql security definer set search_path to 'public' as $$
  update public.profiles set tour_seen = true where id = auth.uid() and not tour_seen
$$;
revoke all on function public.tour_done() from public, anon;
grant execute on function public.tour_done() to authenticated;
