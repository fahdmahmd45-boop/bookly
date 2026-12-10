-- Book requests handled automatically (scripts/import/requests.mjs, run by .github/workflows/requests.yml).
-- A request is looked up in the catalogue, then Open Library and Google Books; a cover and a category are found
-- without AI where possible; a request that is verified, has a clean cover and a category is added at once.
-- Everything else stays 'pending' for the admin page, with the reason in auto_note. The admin page keeps working
-- exactly as before: admin_approve_request / admin_reject_request are untouched.

alter table public.book_requests
  add column if not exists auto_state text not null default 'new',
  add column if not exists auto_note text,
  add column if not exists auto_tries integer not null default 0,
  add column if not exists auto_next timestamptz,
  add column if not exists auto_data jsonb;
alter table public.book_requests drop constraint if exists book_requests_auto_state_check;
alter table public.book_requests add constraint book_requests_auto_state_check check (auto_state in ('new', 'retry', 'queued', 'done'));
alter table public.book_requests drop constraint if exists book_requests_auto_note_check;
alter table public.book_requests add constraint book_requests_auto_note_check check (auto_note is null or char_length(auto_note) <= 500);
-- requests decided before this migration are not looked at again
update public.book_requests set auto_state = 'done' where status <> 'pending' and auto_state = 'new';
create index if not exists book_requests_auto_idx on public.book_requests (auto_state, created_at) where status = 'pending';
create index if not exists book_requests_user_idx on public.book_requests (user_id, created_at);

-- A new request always starts clean (a browser can't pre-fill the automation fields), and a reader may send
-- 5 requests a day (was 10).
create or replace function public.book_requests_guard()
 returns trigger language plpgsql security definer set search_path to 'public'
as $function$
begin
  new.status := 'pending'; new.work_id := null; new.admin_note := null; new.decided_at := null; new.created_at := now();
  new.auto_state := 'new'; new.auto_note := null; new.auto_tries := 0; new.auto_next := null; new.auto_data := null;
  new.title := btrim(new.title); new.author := nullif(btrim(coalesce(new.author,'')),''); new.isbn := nullif(regexp_replace(coalesce(new.isbn,''),'[^0-9Xx]','','g'),''); new.note := nullif(btrim(coalesce(new.note,'')),'');
  -- a cover photo may only point at the requester's own folder in the «requests» bucket
  if new.cover_path is not null and new.cover_path !~ ('^' || new.user_id::text || '/[A-Za-z0-9._-]{1,80}$') then new.cover_path := null; end if;
  if not public.is_admin() and (select count(*) from public.book_requests where user_id = new.user_id and created_at > now() - interval '1 day') >= 5 then
    raise exception 'too_many_requests' using errcode = '22023';
  end if;
  return new;
end $function$;

-- Every decision the automation takes (one row per step). Only the server reads or writes it.
create table if not exists public.book_request_log (
  id bigint generated always as identity primary key,
  request_id uuid references public.book_requests(id) on delete cascade,
  at timestamptz not null default now(),
  step text not null,
  ok boolean,
  detail jsonb
);
create index if not exists book_request_log_req_idx on public.book_request_log (request_id, id);
alter table public.book_request_log enable row level security;
revoke all on public.book_request_log from anon, authenticated;

-- A small picture fingerprint of every cover, so one picture is never attached to two different books.
create table if not exists public.cover_hashes (
  edition_id bigint primary key references public.editions(id) on delete cascade,
  hash text not null,
  at timestamptz not null default now()
);
create index if not exists cover_hashes_hash_idx on public.cover_hashes (hash);
alter table public.cover_hashes enable row level security;
revoke all on public.cover_hashes from anon, authenticated;

-- Is this book already in the catalogue? ISBN first, then the same title (any spelling) by the same author.
-- 'title' alone is a weak hit: it is reported, never acted on.
create or replace function public.request_find_work(p_isbn text, p_titles text[], p_authors text[])
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
declare wid text; t text[]; a text[];
begin
  if p_isbn ~ '^97[89][0-9]{10}$' then
    select work_id into wid from public.editions where isbn13 = p_isbn limit 1;
    if wid is not null then return jsonb_build_object('work', wid, 'how', 'isbn'); end if;
  end if;
  select array_agg(distinct x) into t from (select public.norm_title(u) x from unnest(coalesce(p_titles, '{}')) u) s where char_length(x) >= 2;
  select array_agg(distinct x) into a from (select public.norm_title(u) x from unnest(coalesce(p_authors, '{}')) u) s where char_length(x) >= 3;
  if t is null then return null; end if;
  if a is not null then
    -- an edition's own title counts before a work's «also known as» list (those lists hold a few wrong entries)
    select w.id into wid from public.works w join public.authors au on au.key = w.author_key
     where (public.norm_title(au.name_ar) = any (a) or public.norm_title(au.name_en) = any (a))
       and (exists (select 1 from public.editions e where e.work_id = w.id and public.norm_title(e.title) = any (t))
            or exists (select 1 from unnest(w.alt_titles) x where public.norm_title(x) = any (t)))
     order by exists (select 1 from public.editions e where e.work_id = w.id and public.norm_title(e.title) = any (t)) desc, w.created_at limit 1;
    if wid is not null then return jsonb_build_object('work', wid, 'how', 'title+author'); end if;
  end if;
  select e.work_id into wid from public.editions e where public.norm_title(e.title) = any (t) order by e.id limit 1;
  if wid is not null then return jsonb_build_object('work', wid, 'how', 'title'); end if;
  return null;
end $function$;
revoke all on function public.request_find_work(text, text[], text[]) from public, anon, authenticated;
grant execute on function public.request_find_work(text, text[], text[]) to service_role;

-- Adds a request to the catalogue without a person (same writes as admin_approve_request, plus pages and cover).
-- p: existing_work | title, author_ar, author_en, cat, lang, desc, desc_source, year, publisher, isbn, pages,
--    cover_url, alt_titles[], note. If the database's duplicate rule finds the same book, the request is linked to it.
create or replace function public.auto_approve_request(p_id uuid, p jsonb)
 returns text language plpgsql security definer set search_path to 'public'
as $function$
declare wid text; ak text; t text := btrim(coalesce(p->>'title', '')); aar text := btrim(coalesce(p->>'author_ar', '')); aen text := nullif(btrim(coalesce(p->>'author_en', '')), '');
  cat text := p->>'cat'; lg text := case when p->>'lang' = 'en' then 'en' else 'ar' end;
  v_isbn text := nullif(regexp_replace(coalesce(p->>'isbn', ''), '[^0-9]', '', 'g'), ''); d text := nullif(btrim(coalesce(p->>'desc', '')), '');
  pg integer := case when (p->>'pages') ~ '^[0-9]{1,5}$' then (p->>'pages')::integer else null end; dup text;
begin
  if not exists (select 1 from public.book_requests where id = p_id and status = 'pending') then raise exception 'not_pending'; end if;
  if nullif(p->>'existing_work', '') is not null then
    wid := p->>'existing_work';
    if not exists (select 1 from public.works where id = wid) then raise exception 'no_such_work'; end if;
  else
    if char_length(t) < 2 then raise exception 'title_required'; end if;
    if char_length(aar) < 2 then raise exception 'author_required'; end if;
    if cat is null or cat !~ '^[a-z]+:.+' or not exists (select 1 from public.categories c where c.key = split_part(cat, ':', 1) and split_part(cat, ':', 2) = any (c.subs)) then raise exception 'category_required'; end if;
    if v_isbn is not null and (v_isbn !~ '^97[89][0-9]{10}$' or exists (select 1 from public.editions e where e.isbn13 = v_isbn)) then v_isbn := null; end if;
    begin
      select key into ak from public.authors
       where public.norm_title(name_ar) = public.norm_title(aar) or (aen is not null and name_en is not null and public.norm_title(name_en) = public.norm_title(aen)) limit 1;
      if ak is null then
        ak := 'r' || substr(md5(aar || clock_timestamp()::text), 1, 8);
        insert into public.authors (key, name_ar, name_en) values (ak, aar, aen);
      end if;
      wid := 'r' || substr(md5(t || clock_timestamp()::text), 1, 8);
      insert into public.works (id, author_key, cats, year, orig_lang, description, source, desc_source, alt_titles)
      values (wid, ak, array[cat], nullif(btrim(coalesce(p->>'year', '')), ''), nullif(p->>'orig_lang', ''), left(d, 1200), 'request',
              case when d is null then null else coalesce(nullif(p->>'desc_source', ''), 'source') end,
              coalesce((select array_agg(distinct x) from jsonb_array_elements_text(coalesce(p->'alt_titles', '[]'::jsonb)) x where btrim(x) <> ''), '{}'));
      insert into public.editions (work_id, lang, title, publisher, pages, isbn13, isbn, cover_url, verified, source, needs_review)
      values (wid, lg, t, nullif(btrim(coalesce(p->>'publisher', '')), ''), pg, v_isbn, v_isbn, nullif(p->>'cover_url', ''), v_isbn is not null, 'request', false);
    exception when unique_violation then
      -- the same book by the same author is already there (editions_dup_guard): everything above is undone, link to it
      dup := substring(sqlerrm from 'duplicate_book:([A-Za-z0-9_-]+)');
      if dup is null then raise; end if;
      wid := dup;
    end;
  end if;
  update public.book_requests set status = 'approved', work_id = wid, decided_at = now(), auto_state = 'done', auto_note = left(nullif(p->>'note', ''), 500) where id = p_id;
  return wid;
end $function$;
revoke all on function public.auto_approve_request(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.auto_approve_request(uuid, jsonb) to service_role;

-- The admin page's queue, with the automation's reason and what it found (new fields only; the old ones are unchanged).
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
      where r.status in ('pending','hidden') or exists (select 1 from public.review_reports rr where rr.review_id = r.id)) x));
end $function$;
