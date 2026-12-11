-- Reporting a private message. A reader can report a message they RECEIVED; the report keeps its own encrypted copy
-- of the text, so it can still be reviewed if the sender deletes the message afterwards. The admin page lists open
-- reports (decrypted there only) and can delete the message or dismiss the report. Needed for the App Store (1.2).
create table if not exists public.message_reports (
  id bigint generated always as identity primary key,
  message_id bigint not null,
  sender uuid not null references public.profiles(id) on delete cascade,
  reporter uuid not null references public.profiles(id) on delete cascade,
  body_enc bytea not null,
  status text not null default 'open' check (status in ('open', 'dismissed', 'removed')),
  created_at timestamptz not null default now(),
  unique (message_id, reporter)
);
create index if not exists message_reports_open_idx on public.message_reports (created_at) where status = 'open';
create index if not exists message_reports_sender_idx on public.message_reports (sender);
create index if not exists message_reports_reporter_idx on public.message_reports (reporter, created_at);
alter table public.message_reports enable row level security;
revoke all on public.message_reports from anon, authenticated;

create or replace function public.report_message(p_id bigint)
 returns boolean language plpgsql security definer set search_path to 'public'
as $function$
declare me uuid := auth.uid(); m public.messages;
begin
  if me is null then raise exception 'auth' using errcode = '42501'; end if;
  select * into m from public.messages where id = p_id and recipient = me;
  if not found then return false; end if;
  if (select count(*) from public.message_reports where reporter = me and created_at > now() - interval '1 day') >= 20 then raise exception 'slow_down' using errcode = '22023'; end if;
  insert into public.message_reports (message_id, sender, reporter, body_enc) values (m.id, m.sender, me, m.body_enc) on conflict (message_id, reporter) do nothing;
  return true;
end $function$;
revoke all on function public.report_message(bigint) from public, anon;
grant execute on function public.report_message(bigint) to authenticated;

-- remove: the message goes for both readers and every report on it is closed; dismiss: only this report is closed
create or replace function public.admin_message_report(p_id bigint, p_action text)
 returns boolean language plpgsql security definer set search_path to 'public'
as $function$
declare mid bigint;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select message_id into mid from public.message_reports where id = p_id and status = 'open';
  if not found then return false; end if;
  if p_action = 'remove' then
    delete from public.messages where id = mid;
    update public.message_reports set status = 'removed' where message_id = mid and status = 'open';
  elsif p_action = 'dismiss' then
    update public.message_reports set status = 'dismissed' where id = p_id;
  else raise exception 'bad_action' using errcode = '22023'; end if;
  return true;
end $function$;
revoke all on function public.admin_message_report(bigint, text) from public, anon;
grant execute on function public.admin_message_report(bigint, text) to authenticated;

-- the admin queue, now with reported messages (the other two lists are unchanged)
create or replace function public.admin_queue()
 returns json language plpgsql stable security definer set search_path to 'public'
as $function$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return json_build_object(
    'requests', (select coalesce(json_agg(x order by x.created_at), '[]'::json) from (
      select r.id, r.title, r.author, r.isbn, r.note, r.cover_path, r.created_at, p.username, r.auto_state, r.auto_note, r.auto_data
      from public.book_requests r join public.profiles p on p.id = r.user_id where r.status = 'pending') x),
    'reviews', (select coalesce(json_agg(x order by x.updated_at), '[]'::json) from (
      select r.id, r.work_id, r.rating, r.body, r.liked, r.disliked, r.for_whom, r.status, r.mod_note, r.updated_at, p.username,
        (select coalesce(json_agg(rr.reason) filter (where rr.reason is not null), '[]'::json) from public.review_reports rr where rr.review_id = r.id) as reports,
        (select count(*) from public.review_reports rr where rr.review_id = r.id) as report_count
      from public.reviews r join public.profiles p on p.id = r.user_id
      where r.status in ('pending','hidden') or exists (select 1 from public.review_reports rr where rr.review_id = r.id)) x),
    'messages', (select coalesce(json_agg(x order by x.created_at), '[]'::json) from (
      select mr.id, private.dm_text(null, mr.body_enc, (select private.dm_key())) as body, mr.created_at, s.username as sender, rp.username as reporter,
        (select count(*) from public.message_reports o where o.message_id = mr.message_id) as report_count,
        exists (select 1 from public.messages m where m.id = mr.message_id) as still_there
      from public.message_reports mr join public.profiles s on s.id = mr.sender join public.profiles rp on rp.id = mr.reporter
      where mr.status = 'open') x));
end $function$;
