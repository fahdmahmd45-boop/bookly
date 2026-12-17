-- A reader's photo of the cover, for an edition the catalogue has no cover for. The reader sees it at once (their own
-- row); everyone else sees it only after an admin approves it, when it becomes the edition's cover.
-- The file lives in the reader's own folder of the public 'cover-suggestions' bucket. The reader can replace or remove
-- it while it waits; once approved the file stays (the catalogue points at it).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cover-suggestions', 'cover-suggestions', true, 2097152, array['image/jpeg'])
on conflict (id) do nothing;

create table if not exists public.cover_suggestions (
  id uuid primary key default gen_random_uuid(),
  work_id text not null references public.works(id) on delete cascade,
  lang text not null check (lang in ('ar', 'en')),
  user_id uuid not null references auth.users(id) on delete cascade,
  path text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'replaced')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  unique (work_id, lang, user_id),
  check (path ~ ('^' || user_id::text || '/[A-Za-z0-9_-]+\.jpg$'))
);
create index if not exists cover_suggestions_pending on public.cover_suggestions (created_at) where status = 'pending';
create index if not exists cover_suggestions_user on public.cover_suggestions (user_id);

alter table public.cover_suggestions enable row level security;
drop policy if exists cover_suggestions_read_own on public.cover_suggestions;
create policy cover_suggestions_read_own on public.cover_suggestions for select to authenticated using (user_id = (select auth.uid()));
grant select on public.cover_suggestions to authenticated;
revoke insert, update, delete on public.cover_suggestions from anon, authenticated;

drop policy if exists cover_sug_insert on storage.objects;
create policy cover_sug_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'cover-suggestions' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists cover_sug_select_own on storage.objects;
create policy cover_sug_select_own on storage.objects for select to authenticated
  using (bucket_id = 'cover-suggestions' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- an approved cover is the catalogue's now: its file can't be removed by the reader
drop policy if exists cover_sug_delete on storage.objects;
create policy cover_sug_delete on storage.objects for delete to authenticated
  using (bucket_id = 'cover-suggestions' and (storage.foldername(name))[1] = (select auth.uid())::text
    and not exists (select 1 from public.cover_suggestions c where c.path = name and c.status = 'approved'));

-- suggest (or replace) a cover for an edition that has none; it waits for review
create or replace function public.suggest_cover(p_work text, p_lang text, p_path text)
 returns text
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare u uuid := auth.uid(); has boolean;
begin
  if u is null then raise exception 'auth' using errcode = '42501'; end if;
  if p_path !~ ('^' || u::text || '/[A-Za-z0-9_-]+\.jpg$') then raise exception 'bad_path'; end if;
  select cover_url is not null into has from public.editions where work_id = p_work and lang = p_lang limit 1;
  if has is null then raise exception 'no_edition'; end if;
  if has then raise exception 'has_cover'; end if;
  if not exists (select 1 from storage.objects where bucket_id = 'cover-suggestions' and name = p_path) then raise exception 'no_file'; end if;
  insert into public.cover_suggestions (work_id, lang, user_id, path) values (p_work, p_lang, u, p_path)
  on conflict (work_id, lang, user_id) do update set path = excluded.path, status = 'pending', created_at = now(), reviewed_at = null
    where public.cover_suggestions.status <> 'approved';
  return 'pending';
end $function$;

-- take it back while it is not the catalogue's cover (the app removes the file after)
create or replace function public.unsuggest_cover(p_work text, p_lang text)
 returns boolean
 language sql
 security definer
 set search_path to 'public'
as $function$
  with d as (delete from public.cover_suggestions where user_id = auth.uid() and work_id = p_work and lang = p_lang and status <> 'approved' returning 1) select exists (select 1 from d)
$function$;

-- the admin's call. Approve: the photo becomes the edition's cover (only while the edition still has none).
create or replace function public.admin_cover(p_id uuid, p_action text)
 returns boolean
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare s public.cover_suggestions; base text; n int;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into s from public.cover_suggestions where id = p_id;
  if s.id is null then raise exception 'not_found'; end if;
  if s.status <> 'pending' then raise exception 'not_pending'; end if;
  if p_action = 'approve' then
    -- the storage address, read from a cover the catalogue already serves from this project
    select substring(cover_url from '^(https://[^/]+/storage/v1/object/public/)') into base
      from public.editions where cover_url ~ '^https://[^/]+/storage/v1/object/public/covers/' limit 1;
    if base is null then raise exception 'no_base'; end if;
    update public.editions set cover_url = base || 'cover-suggestions/' || s.path, cover_check = 'ok', cover_note = 'reader photo', cover_checked_at = now()
      where work_id = s.work_id and lang = s.lang and cover_url is null;
    get diagnostics n = row_count;
    if n = 0 then raise exception 'has_cover'; end if;
    update public.cover_suggestions set status = 'approved', reviewed_at = now() where id = p_id;
    update public.cover_suggestions set status = 'replaced', reviewed_at = now() where work_id = s.work_id and lang = s.lang and status = 'pending' and id <> p_id;
  elsif p_action = 'reject' then
    update public.cover_suggestions set status = 'rejected', reviewed_at = now() where id = p_id;
  else raise exception 'bad_action'; end if;
  return true;
end $function$;

revoke execute on function public.suggest_cover(text, text, text), public.unsuggest_cover(text, text), public.admin_cover(uuid, text) from public, anon;
grant execute on function public.suggest_cover(text, text, text), public.unsuggest_cover(text, text), public.admin_cover(uuid, text) to authenticated;

-- the admin queue gains the covers waiting for review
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
      from public.shared_spines s join public.profiles p on p.id = s.user_id where s.status = 'pending') x),
    'covers', (select coalesce(json_agg(x order by x.created_at), '[]'::json) from (
      select c.id, c.work_id, c.lang, c.path, c.created_at, p.username, e.title, e.publisher
      from public.cover_suggestions c join public.profiles p on p.id = c.user_id
        left join public.editions e on e.work_id = c.work_id and e.lang = c.lang where c.status = 'pending') x));
end $function$;
