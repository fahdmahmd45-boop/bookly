-- Approving a book request by hand lost three things the reader or the admin had given: the reader's cover photo,
-- a 10-digit ISBN (only 13 digits were kept) and the number of pages (the form had no field for it).
-- New optional arguments at the end, so an app that still sends the old eleven keeps working.
drop function if exists public.admin_approve_request(uuid, text, text, text, text, text, text, text, text, text, text);
create or replace function public.admin_approve_request(p_id uuid, p_title text, p_author_ar text, p_author_en text, p_cat text, p_lang text, p_desc text, p_year text, p_publisher text, p_isbn text, p_existing_work text default null::text, p_pages text default null::text, p_use_photo boolean default false)
 returns text
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare wid text; ak text; t text := btrim(coalesce(p_title,'')); isbn text := nullif(upper(regexp_replace(coalesce(p_isbn,''),'[^0-9Xx]','','g')),'');
  pg int := nullif(regexp_replace(coalesce(p_pages,''),'[^0-9]','','g'),'')::int; photo text; base text; cov text;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.book_requests where id = p_id and status = 'pending') then raise exception 'not_pending'; end if;
  if nullif(p_existing_work,'') is not null then
    if not exists (select 1 from public.works where id = p_existing_work) then raise exception 'no_such_work'; end if;
    wid := p_existing_work;
  else
    if char_length(t) < 2 then raise exception 'title_required'; end if;
    if char_length(btrim(coalesce(p_author_ar,''))) < 2 then raise exception 'author_required'; end if;
    if p_cat is null or p_cat !~ '^[a-z]+:.+' or not exists (select 1 from public.categories c where c.key = split_part(p_cat, ':', 1)) then raise exception 'category_required'; end if;
    if pg is not null and (pg < 1 or pg > 20000) then pg := null; end if;
    -- the reader's photo becomes the cover when the admin says so and the file is still there
    if p_use_photo then
      select r.cover_path into photo from public.book_requests r where r.id = p_id
        and r.cover_path is not null and exists (select 1 from storage.objects o where o.bucket_id = 'requests' and o.name = r.cover_path);
      if photo is not null then
        select substring(cover_url from '^(https://[^/]+/storage/v1/object/public/)') into base
          from public.editions where cover_url ~ '^https://[^/]+/storage/v1/object/public/covers/' limit 1;
        if base is not null then cov := base || 'requests/' || photo; end if;
      end if;
    end if;
    select key into ak from public.authors where name_ar = btrim(p_author_ar) or (name_en is not null and nullif(btrim(coalesce(p_author_en,'')),'') is not null and lower(name_en) = lower(btrim(p_author_en))) limit 1;
    if ak is null then
      ak := 'r' || substr(md5(btrim(p_author_ar) || clock_timestamp()::text), 1, 8);
      insert into public.authors (key, name_ar, name_en) values (ak, btrim(p_author_ar), nullif(btrim(coalesce(p_author_en,'')),''));
    end if;
    wid := 'r' || substr(md5(t || clock_timestamp()::text), 1, 8);
    insert into public.works (id, author_key, cats, year, orig_lang, description, source, desc_source)
    values (wid, ak, array[p_cat], nullif(btrim(coalesce(p_year,'')),''), case when p_lang = 'en' then 'en' else 'ar' end, nullif(btrim(coalesce(p_desc,'')),''), 'request', case when nullif(btrim(coalesce(p_desc,'')),'') is null then null else 'admin' end);
    insert into public.editions (work_id, lang, title, publisher, isbn13, isbn, pages, cover_url, cover_check, cover_note, cover_checked_at, verified, source, needs_review)
    values (wid, case when p_lang = 'en' then 'en' else 'ar' end, t, nullif(btrim(coalesce(p_publisher,'')),''),
      case when isbn ~ '^[0-9]{13}$' then isbn else null end, case when isbn ~ '^[0-9]{9}[0-9X]$' then isbn else null end, pg,
      cov, case when cov is null then null else 'ok' end, case when cov is null then null else 'reader photo' end, case when cov is null then null else now() end,
      true, 'request', false);
  end if;
  update public.book_requests set status = 'approved', work_id = wid, decided_at = now() where id = p_id;
  return wid;
end $function$;
revoke execute on function public.admin_approve_request(uuid, text, text, text, text, text, text, text, text, text, text, text, boolean) from public, anon;
grant execute on function public.admin_approve_request(uuid, text, text, text, text, text, text, text, text, text, text, text, boolean) to authenticated;

-- a request photo that became a book's cover stays: its owner can no longer remove the file
drop policy if exists requests_delete on storage.objects;
create policy requests_delete on storage.objects for delete to authenticated
  using (bucket_id = 'requests' and (storage.foldername(name))[1] = (select auth.uid())::text
    and not exists (select 1 from public.editions e where e.cover_url like '%/storage/v1/object/public/requests/' || name));
