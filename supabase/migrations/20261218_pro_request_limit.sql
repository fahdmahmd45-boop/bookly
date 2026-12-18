-- Book requests a day: 5 for everyone, 20 for a Pro reader (it was 5 for both). Admins stay unlimited.
create or replace function public.book_requests_guard()
 returns trigger language plpgsql security definer set search_path to 'public'
as $function$
declare lim int;
begin
  new.status := 'pending'; new.work_id := null; new.admin_note := null; new.decided_at := null; new.created_at := now();
  new.auto_state := 'new'; new.auto_note := null; new.auto_tries := 0; new.auto_next := null; new.auto_data := null;
  new.title := btrim(new.title); new.author := nullif(btrim(coalesce(new.author,'')),''); new.isbn := nullif(regexp_replace(coalesce(new.isbn,''),'[^0-9Xx]','','g'),''); new.note := nullif(btrim(coalesce(new.note,'')),'');
  -- a cover photo may only point at the requester's own folder in the «requests» bucket
  if new.cover_path is not null and new.cover_path !~ ('^' || new.user_id::text || '/[A-Za-z0-9._-]{1,80}$') then new.cover_path := null; end if;
  -- requests a day: 5, and 20 for a Pro reader
  lim := case when exists (select 1 from public.profiles where id = new.user_id and is_pro) then 20 else 5 end;
  if not public.is_admin() and (select count(*) from public.book_requests where user_id = new.user_id and created_at > now() - interval '1 day') >= lim then
    raise exception 'too_many_requests' using errcode = '22023';
  end if;
  return new;
end $function$;
