-- «جلسة قراءة» in my library (design §4G): today's minutes and pages, the run of days in a row with a session,
-- and this week (Saturday–Friday, Riyadh time) day by day. Reads only the caller's own rows (security invoker + RLS).
create or replace function public.reading_summary() returns json
 language plpgsql stable security invoker set search_path to 'public'
as $f$
declare me uuid := auth.uid(); today date := (now() at time zone 'Asia/Riyadh')::date; w0 date; st int := 0; want date; d date;
begin
  if me is null then raise exception 'auth' using errcode = '42501'; end if;
  w0 := today - ((extract(isodow from today)::int + 1) % 7);
  -- days in a row: ends today, or yesterday when nothing is logged yet today
  want := today;
  for d in select distinct (started_at at time zone 'Asia/Riyadh')::date from public.reading_sessions
           where user_id = me and started_at >= ((today - 400)::timestamp at time zone 'Asia/Riyadh') order by 1 desc loop
    if d = want then st := st + 1; want := want - 1;
    elsif st = 0 and d = today - 1 then st := 1; want := today - 2;
    else exit; end if;
  end loop;
  return (
    with s as (
      select (started_at at time zone 'Asia/Riyadh')::date d, minutes, pages from public.reading_sessions
      where user_id = me and started_at >= (w0::timestamp at time zone 'Asia/Riyadh'))
    select json_build_object('today', today, 'streak', st,
      'today_m', coalesce((select sum(minutes) from s where s.d = today), 0),
      'today_p', coalesce((select sum(pages) from s where s.d = today), 0),
      'week_m', coalesce((select sum(minutes) from s), 0), 'week_p', coalesce((select sum(pages) from s), 0),
      'week_s', (select count(*) from s),
      'days', (select json_agg(json_build_object('d', g::date, 'm', coalesce((select sum(minutes) from s where s.d = g::date), 0)) order by g)
               from generate_series(w0, w0 + 6, interval '1 day') g)));
end $f$;
revoke all on function public.reading_summary() from public, anon;
grant execute on function public.reading_summary() to authenticated;
