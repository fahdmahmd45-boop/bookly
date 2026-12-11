-- «Good news: your request was approved»: when a book request is approved, the reader who asked sees it in their
-- notifications (#notifs) and, if they turned notifications on, gets a push on their phone.
-- Approvals made together (an import's list approved in one go) arrive as one push that counts them.

-- 1) the push: the same ping the messages and follow requests use, now also for an approved request
create or replace function private.push_ping()
returns trigger language plpgsql security definer set search_path = public as $$
declare ref jsonb; kind text; who uuid;
begin
  begin
    if tg_table_name = 'messages' then
      kind := 'dm'; who := (to_jsonb(new)->>'recipient')::uuid; ref := jsonb_build_object('id', to_jsonb(new)->'id');
    elsif tg_table_name = 'follows' then
      if (to_jsonb(new)->>'status') is distinct from 'pending' then return new; end if;
      kind := 'follow'; who := (to_jsonb(new)->>'following')::uuid;
      ref := jsonb_build_object('follower', to_jsonb(new)->'follower', 'following', to_jsonb(new)->'following');
    elsif tg_table_name = 'book_requests' then
      if (to_jsonb(new)->>'status') is distinct from 'approved' or (to_jsonb(old)->>'status') = 'approved' then return new; end if;
      kind := 'request'; who := (to_jsonb(new)->>'user_id')::uuid; ref := jsonb_build_object('id', to_jsonb(new)->'id');
    else return new; end if;
    if not exists (select 1 from public.push_subs where user_id = who) then return new; end if;
    perform net.http_post(
      url := 'https://booksle.vercel.app/api/push',
      body := jsonb_build_object('kind', kind, 'ref', ref),
      headers := jsonb_build_object('content-type', 'application/json', 'x-push-secret', (select v from private.secrets where k = 'review')),
      timeout_milliseconds := 5000);
  exception when others then
    raise warning 'push_ping skipped: %', sqlerrm;
  end;
  return new;
end $$;

drop trigger if exists push_on_request on public.book_requests;
create trigger push_on_request after update of status on public.book_requests
  for each row execute function private.push_ping();

-- 2) what the push says
create or replace function public.push_payload(p_secret text, p_kind text, p_ref jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare m record; who uuid; frm uuid; nm text; t text; b text; u text; n int; txt text;
begin
  if p_secret is null or p_secret <> (select v from private.secrets where k = 'review') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_kind = 'dm' then
    select * into m from public.messages where id = (p_ref->>'id')::bigint;
    if not found or m.created_at < now() - interval '10 minutes' then return null; end if;
    -- messages are stored encrypted (20261210_messages_encrypted.sql): the text is read through private.dm_text
    who := m.recipient; frm := m.sender; txt := private.dm_text(m.body, m.body_enc, private.dm_key());
    if txt ~ '^\[\[book:[A-Za-z0-9_-]{1,64}\]\]$' then b := 'أرسل لك كتاب 📚';
    else b := left(regexp_replace(txt, '\s+', ' ', 'g'), 90); end if;
  elsif p_kind = 'follow' then
    frm := (p_ref->>'follower')::uuid; who := (p_ref->>'following')::uuid;
    if not exists (select 1 from public.follows where follower = frm and following = who and status = 'pending') then return null; end if;
  elsif p_kind = 'request' then
    select * into m from public.book_requests where id = (p_ref->>'id')::uuid;
    if not found or m.status <> 'approved' or m.decided_at < now() - interval '10 minutes' then return null; end if;
    who := m.user_id;
    -- the requests approved with it (within a minute) share one push: the same tag replaces the earlier one on the phone
    select count(*) into n from public.book_requests where user_id = who and status = 'approved' and decided_at > m.decided_at - interval '1 minute';
    t := 'نبشرك 🎉';
    if n > 1 then b := 'انقبلت ' || n || ' من طلباتك للكتب، وصارت في Booksle'; u := '/#notifs';
    else
      -- the book's title as Booksle shows it (the request keeps whatever the reader or their file typed)
      select coalesce((select e.title from public.editions e where e.work_id = m.work_id
        order by (e.lang = case when m.title ~ '[\u0600-\u06FF]' then 'ar' else 'en' end) desc limit 1), m.title) into nm;
      b := 'انقبل طلبك «' || left(nm, 60) || '» وصار في Booksle'; u := '/#book-' || coalesce(m.work_id, ''); end if;
    return jsonb_build_object('title', t, 'body', b, 'url', u, 'tag', 'request:' || who::text,
      'subs', coalesce((select jsonb_agg(jsonb_build_object('endpoint', endpoint, 'keys', jsonb_build_object('p256dh', p256dh, 'auth', auth))) from public.push_subs where user_id = who), '[]'::jsonb));
  else return null; end if;
  if exists (select 1 from public.blocks where blocker = who and blocked = frm) then return null; end if;
  select coalesce(nullif(display_name, ''), username::text, 'قارئ') , username::text into nm, u from public.profiles where id = frm;
  if p_kind = 'dm' then t := coalesce(nm, 'رسالة جديدة'); u := '/#dm-' || coalesce(u, '');
  else t := 'طلب متابعة'; b := coalesce(nm, 'قارئ') || ' يبي يتابعك'; u := '/#notifs'; end if;
  return jsonb_build_object('title', t, 'body', b, 'url', u, 'tag', p_kind || ':' || frm::text,
    'subs', coalesce((select jsonb_agg(jsonb_build_object('endpoint', endpoint, 'keys', jsonb_build_object('p256dh', p256dh, 'auth', auth))) from public.push_subs where user_id = who), '[]'::jsonb));
end $$;

-- 3) the notifications page: approved requests sit with follows and likes. They have no other reader behind them,
--    so the reader's profile is joined only where there is one (actor), and the request's title comes along.
create or replace function public.my_notifications(p_limit integer default 60)
returns json language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); seen timestamptz;
begin
  if me is null then return '[]'::json; end if;
  select notif_seen_at into seen from public.profiles where id = me;
  return coalesce((select json_agg(x order by x.at desc) from (
    select * from (
      select 'follow'::text as kind, f.created_at as at, null::text as work_id, null::uuid as review_id, f.follower as actor, null::text as title
        from public.follows f where f.following = me and f.status = 'accepted'
      union all
      select 'like', l.created_at, r.work_id, r.id, l.user_id, null
        from public.review_likes l join public.reviews r on r.id = l.review_id
        where r.user_id = me and l.user_id <> me
      union all
      select 'request', q.decided_at, q.work_id, null, null, q.title
        from public.book_requests q where q.user_id = me and q.status = 'approved' and q.decided_at is not null
    ) e order by e.at desc limit greatest(1, least(p_limit, 100))
  ) e2 left join lateral (
    select p.id as user_id, p.username, p.display_name, p.avatar_url, p.is_pro,
      (select status from public.follows where follower = me and following = p.id) as my_follow, p.is_private
    from public.profiles p where p.id = e2.actor
  ) pr on true
  cross join lateral (
    select e2.kind, e2.at, e2.work_id, e2.review_id, e2.title, e2.at > seen as new,
      pr.user_id, pr.username, pr.display_name, pr.avatar_url, pr.is_pro, pr.my_follow, pr.is_private
  ) x
  where e2.actor is null or (pr.user_id is not null and not public.blocked_between(me, pr.user_id))), '[]'::json);
end $$;

create or replace function public.notif_unread()
returns integer language sql stable security definer set search_path = public as $$
  select case when auth.uid() is null then 0 else (
    (select count(*) from public.follows f where f.following = auth.uid() and f.status = 'accepted'
       and f.created_at > (select notif_seen_at from public.profiles where id = auth.uid()))
  + (select count(*) from public.review_likes l join public.reviews r on r.id = l.review_id
       where r.user_id = auth.uid() and l.user_id <> auth.uid()
       and l.created_at > (select notif_seen_at from public.profiles where id = auth.uid()))
  + (select count(*) from public.book_requests q where q.user_id = auth.uid() and q.status = 'approved'
       and q.decided_at > (select notif_seen_at from public.profiles where id = auth.uid()))
  )::int end
$$;
