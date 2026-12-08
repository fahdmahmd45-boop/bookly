-- Reading partner daily limit: 10 messages for everyone, 25 for Pro readers (profiles.is_pro).
-- The limit lives here, not in the request, so a reader can't ask for more. The site-wide stop (300 a day)
-- and the admin's unlimited use stay as they were.
create or replace function public.advisor_take(max_per_day integer default 10)
returns boolean language plpgsql security definer set search_path to 'public' as $function$
declare uid uuid := auth.uid(); cnt int; total int; d date := (now() at time zone 'Asia/Riyadh')::date; adm boolean := public.is_admin(); lim int;
begin
  if uid is null then return false; end if;
  if not adm then
    select coalesce(sum(n), 0) into total from public.advisor_usage where day = d;
    if total >= 300 then return false; end if;
  end if;
  lim := case when exists (select 1 from public.profiles where id = uid and is_pro) then 25 else 10 end;
  insert into public.advisor_usage as u (user_id, day, n) values (uid, d, 1)
  on conflict (user_id, day) do update set n = u.n + 1
  returning n into cnt;
  if not adm and cnt > lim then
    update public.advisor_usage set n = lim where user_id = uid and day = d;   -- a refused message doesn't count
    return false;
  end if;
  return true;
end $function$;

-- What the reading partner shows under the chat: messages used today, today's limit, and whether the reader is Pro.
-- limit is null for the admin (no limit).
create or replace function public.advisor_left()
returns jsonb language sql stable security definer set search_path to 'public' as $function$
  select case when auth.uid() is null then null else jsonb_build_object(
    'used', coalesce((select n from public.advisor_usage where user_id = auth.uid() and day = (now() at time zone 'Asia/Riyadh')::date), 0),
    'limit', case when public.is_admin() then null when coalesce((select is_pro from public.profiles where id = auth.uid()), false) then 25 else 10 end,
    'pro', coalesce((select is_pro from public.profiles where id = auth.uid()), false)) end
$function$;
revoke all on function public.advisor_left() from public, anon;
grant execute on function public.advisor_left() to authenticated;
