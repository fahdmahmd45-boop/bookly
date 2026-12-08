-- Reading sessions + stats (stage 4, DESIGN_SYSTEM §4A/4B). A session is stored as timestamps (start, end, paused
-- seconds), never as a running counter. Private to the reader; `visibility` is there so sharing can come later.
create table if not exists public.reading_sessions (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  work_id text not null check (work_id ~ '^[A-Za-z0-9_-]{1,80}$'),
  started_at timestamptz not null,
  ended_at timestamptz not null,
  paused_s integer not null default 0 check (paused_s >= 0),
  minutes integer not null check (minutes between 1 and 1440),
  from_page integer check (from_page between 0 and 100000),
  to_page integer check (to_page between 0 and 100000),
  pages integer not null default 0 check (pages between 0 and 2000),   -- pages read in the session
  source text not null check (source in ('timer', 'manual')),
  visibility text not null default 'private' check (visibility in ('private')),
  created_at timestamptz not null default now(),
  check (ended_at > started_at),
  check (to_page is null or from_page is null or to_page >= from_page)
);
create index if not exists reading_sessions_user_time on public.reading_sessions (user_id, started_at desc);
alter table public.reading_sessions enable row level security;
revoke all on public.reading_sessions from anon, authenticated;
grant select, delete on public.reading_sessions to authenticated;   -- rows are added only by session_add, which checks them
drop policy if exists reading_sessions_own_select on public.reading_sessions;
create policy reading_sessions_own_select on public.reading_sessions for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists reading_sessions_own_delete on public.reading_sessions;
create policy reading_sessions_own_delete on public.reading_sessions for delete to authenticated using (user_id = (select auth.uid()));

-- save one session for the signed-in reader. Timer: started/ended (+ paused seconds). Manual: a day, minutes, pages.
create or replace function public.session_add(p_work text, p_started timestamptz, p_ended timestamptz, p_paused_s integer,
  p_from integer, p_to integer, p_pages integer, p_source text) returns public.reading_sessions
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); mins integer; maxp integer; pg integer; r public.reading_sessions;
begin
  if me is null then raise exception 'auth' using errcode = '42501'; end if;
  if p_source not in ('timer', 'manual') then raise exception 'bad_source' using errcode = '22023'; end if;
  if p_started is null or p_ended is null or p_ended <= p_started then raise exception 'bad_time' using errcode = '22023'; end if;
  if p_ended > now() + interval '10 minutes' or p_started < now() - interval '2 years' then raise exception 'bad_time' using errcode = '22023'; end if;
  mins := round(greatest(0, extract(epoch from (p_ended - p_started)) - coalesce(p_paused_s, 0)) / 60.0);
  if mins < 1 or mins > 1440 then raise exception 'bad_minutes' using errcode = '22023'; end if;
  if (p_from is not null and p_from < 0) or (p_to is not null and p_to < 0) or (p_from is not null and p_to is not null and p_to < p_from) then
    raise exception 'bad_pages' using errcode = '22023'; end if;
  select max(pages) into maxp from public.editions where work_id = p_work;
  if maxp is not null and coalesce(p_to, p_from, 0) > maxp + 50 then raise exception 'bad_pages' using errcode = '22023'; end if;
  -- pages read: «to − from» for a timed session, the number given for a past one; never more than 2000 at once
  pg := case when p_from is not null and p_to is not null then p_to - p_from else coalesce(p_pages, 0) end;
  if pg < 0 or pg > 2000 then raise exception 'bad_pages' using errcode = '22023'; end if;
  -- at most 200 sessions a day: a guard against a broken page, not a reading limit
  if (select count(*) from public.reading_sessions where user_id = me and created_at > now() - interval '1 day') >= 200 then
    raise exception 'rate' using errcode = 'P0001'; end if;
  insert into public.reading_sessions (user_id, work_id, started_at, ended_at, paused_s, minutes, from_page, to_page, pages, source)
  values (me, p_work, p_started, p_ended, coalesce(p_paused_s, 0), mins, p_from, p_to, pg, p_source) returning * into r;
  return r;
end $$;
revoke execute on function public.session_add(text, timestamptz, timestamptz, integer, integer, integer, integer, text) from public, anon;
grant execute on function public.session_add(text, timestamptz, timestamptz, integer, integer, integer, integer, text) to authenticated;

-- week (Saturday to Friday) or month, in Riyadh time, `p_back` periods ago: totals and one value per day
create or replace function public.reading_stats(p_period text, p_back integer default 0) returns json
language plpgsql stable security invoker set search_path = public as $$
declare me uuid := auth.uid(); d0 date; d1 date; today date := (now() at time zone 'Asia/Riyadh')::date;
begin
  if me is null then raise exception 'auth' using errcode = '42501'; end if;
  if p_period = 'week' then d0 := today - ((extract(isodow from today)::int + 1) % 7) - 7 * greatest(0, least(coalesce(p_back, 0), 520)); d1 := d0 + 6;
  elsif p_period = 'month' then d0 := (date_trunc('month', today) - make_interval(months => greatest(0, least(coalesce(p_back, 0), 120))))::date; d1 := (d0 + interval '1 month')::date - 1;
  else raise exception 'bad_period' using errcode = '22023'; end if;
  return (
    with s as (
      select (started_at at time zone 'Asia/Riyadh')::date d, minutes, pages, work_id
      from public.reading_sessions where user_id = me
        and started_at >= (d0::timestamp at time zone 'Asia/Riyadh') and started_at < ((d1 + 1)::timestamp at time zone 'Asia/Riyadh'))
    select json_build_object('from', d0, 'to', d1, 'today', today,
      'minutes', coalesce((select sum(minutes) from s), 0), 'pages', coalesce((select sum(pages) from s), 0),
      'sessions', (select count(*) from s), 'books', (select count(distinct work_id) from s),
      'days', (select json_agg(json_build_object('d', g::date, 'm', coalesce((select sum(minutes) from s where s.d = g::date), 0)) order by g)
               from generate_series(d0, d1, interval '1 day') g)));
end $$;
revoke execute on function public.reading_stats(text, integer) from public, anon;
grant execute on function public.reading_stats(text, integer) to authenticated;
