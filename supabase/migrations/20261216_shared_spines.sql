-- Spine photos a reader chooses to share with everyone. Nothing is shared unless the reader ticks it; every photo
-- waits for an admin before anyone else sees it; the reader can take it back at any time (the row and its file go).
-- The shared copy lives in the reader's own folder of the public 'spines' bucket, under shared/, separate from the
-- photo on their own shelf, so changing or removing that one never touches what others see.
create table if not exists public.shared_spines (
  id uuid primary key default gen_random_uuid(),
  work_id text not null references public.works(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  path text not null,
  aspect real not null check (aspect > 0 and aspect < 1),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'replaced')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  unique (work_id, user_id),
  check (path ~ ('^' || user_id::text || '/shared/[A-Za-z0-9_-]+\.jpg$'))
);
-- one spine per book on everyone's shelves
create unique index if not exists shared_spines_one_approved on public.shared_spines (work_id) where status = 'approved';
create index if not exists shared_spines_pending on public.shared_spines (created_at) where status = 'pending';

alter table public.shared_spines enable row level security;
drop policy if exists shared_spines_read on public.shared_spines;
create policy shared_spines_read on public.shared_spines for select to anon, authenticated
  using (status = 'approved' or user_id = auth.uid());
-- every write goes through the functions below
grant select on public.shared_spines to anon, authenticated;
revoke insert, update, delete on public.shared_spines from anon, authenticated;

-- share (or replace) your photo of a book's spine; it waits for review again
create or replace function public.share_spine(p_work text, p_path text, p_aspect real)
 returns text
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'auth' using errcode = '42501'; end if;
  if p_path !~ ('^' || u::text || '/shared/[A-Za-z0-9_-]+\.jpg$') then raise exception 'bad_path'; end if;
  if not exists (select 1 from storage.objects where bucket_id = 'spines' and name = p_path) then raise exception 'no_file'; end if;
  insert into public.shared_spines (work_id, user_id, path, aspect) values (p_work, u, p_path, p_aspect)
  on conflict (work_id, user_id) do update set path = excluded.path, aspect = excluded.aspect, status = 'pending', created_at = now(), reviewed_at = null;
  return 'pending';
end $function$;

-- take it back: it leaves everyone's shelves (the app removes the file after)
create or replace function public.unshare_spine(p_work text)
 returns boolean
 language sql
 security definer
 set search_path to 'public'
as $function$
  with d as (delete from public.shared_spines where user_id = auth.uid() and work_id = p_work returning 1) select exists (select 1 from d)
$function$;

-- the admin's call: approve (it replaces the book's current spine) or reject
create or replace function public.admin_spine(p_id uuid, p_action text)
 returns boolean
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare w text;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select work_id into w from public.shared_spines where id = p_id;
  if w is null then raise exception 'not_found'; end if;
  if p_action = 'approve' then
    update public.shared_spines set status = 'replaced', reviewed_at = now() where work_id = w and status = 'approved' and id <> p_id;
    update public.shared_spines set status = 'approved', reviewed_at = now() where id = p_id;
  elsif p_action = 'reject' then
    update public.shared_spines set status = 'rejected', reviewed_at = now() where id = p_id;
  else raise exception 'bad_action'; end if;
  return true;
end $function$;

revoke execute on function public.share_spine(text, text, real), public.unshare_spine(text), public.admin_spine(uuid, text) from public, anon;
grant execute on function public.share_spine(text, text, real), public.unshare_spine(text), public.admin_spine(uuid, text) to authenticated;

-- the admin queue gains the spines waiting for review, each with the book's current spine to compare
create or replace function public.admin_queue()
 returns json
 language plpgsql
 stable security definer
 set search_path to 'public'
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
      where mr.status = 'open') x),
    'spines', (select coalesce(json_agg(x order by x.created_at), '[]'::json) from (
      select s.id, s.work_id, s.path, s.aspect, s.created_at, p.username,
        (select c.path from public.shared_spines c where c.work_id = s.work_id and c.status = 'approved') as current_path
      from public.shared_spines s join public.profiles p on p.id = s.user_id where s.status = 'pending') x));
end $function$;
