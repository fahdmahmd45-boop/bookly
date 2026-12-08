-- Stage 5: Pro mark. A public flag on profiles that only an admin (or the service role / SQL editor) can change.
-- No payments or plans: "Pro" is a placeholder name.

alter table public.profiles add column if not exists is_pro boolean not null default false;

-- Who may change is_pro: an admin (private.admins), or a caller that is not a signed-in/anonymous app user
-- (service role, SQL editor). auth.role() reads the request's JWT, so a security-definer function called
-- by a normal user is still treated as that user.
create or replace function public.pro_writer()
 returns boolean
 language sql
 stable security invoker
 set search_path to 'public'
as $function$
  select coalesce(auth.role(), '') not in ('authenticated', 'anon') or public.is_admin()
$function$;
-- Security invoker: it reads only the caller's JWT role and is_admin() (itself security definer).
-- profiles_guard runs as the caller, so the signed-in caller must be able to run this check.
revoke all on function public.pro_writer() from public;
grant execute on function public.pro_writer() to anon, authenticated;

CREATE OR REPLACE FUNCTION public.profiles_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare nxt timestamptz;
begin
  if new.username is not null then
    new.username := lower(new.username::text);
    if not public.username_ok(new.username::text) then raise exception 'invalid_username' using errcode = '22023'; end if;
  end if;
  if tg_op = 'INSERT' then
    new.username_changed_at := null;
    if new.is_pro and not public.pro_writer() then new.is_pro := false; end if;
  end if;
  if tg_op = 'UPDATE' then
    new.id := old.id; new.created_at := old.created_at;
    -- a username can change once every 30 days; picking the first one is free. Only this trigger sets the date.
    new.username_changed_at := old.username_changed_at;
    if old.username is not null and new.username is distinct from old.username then
      nxt := old.username_changed_at + interval '30 days';
      if old.username_changed_at is not null and nxt > now() then
        raise exception 'username_cooldown:%', to_char(nxt at time zone 'Asia/Riyadh', 'YYYY-MM-DD') using errcode = '22023';
      end if;
      new.username_changed_at := now();
    end if;
    -- the Pro mark is set by an admin only
    if new.is_pro is distinct from old.is_pro and not public.pro_writer() then
      raise exception 'pro_admin_only' using errcode = '42501';
    end if;
  end if;
  if new.avatar_url is not null and new.avatar_url not like 'https://zreeujxmqdlelgqjgzhu.supabase.co/storage/v1/object/public/avatars/' || new.id::text || '/%' then
    raise exception 'invalid_avatar' using errcode = '22023';
  end if;
  -- cover: up to 8 book ids; a photo only from the reader's own folder, as written by /api/profile-cover;
  -- a position {x 0-100, y 0-100, z 1-3}
  if new.cover_books is not null and (cardinality(new.cover_books) > 8
      or exists (select 1 from unnest(new.cover_books) b where b is null or b !~ '^[A-Za-z0-9_-]{1,80}$')) then
    raise exception 'invalid_cover' using errcode = '22023';
  end if;
  if new.cover_url is not null and new.cover_url !~ ('^https://zreeujxmqdlelgqjgzhu\.supabase\.co/storage/v1/object/public/avatars/' || new.id::text || '/cover-[a-z0-9]{6,20}\.webp$') then
    raise exception 'invalid_cover' using errcode = '22023';
  end if;
  if new.cover_pos is not null and not (
      jsonb_typeof(new.cover_pos) = 'object' and (select count(*) from jsonb_object_keys(new.cover_pos)) = 3
      and jsonb_typeof(new.cover_pos->'x') = 'number' and (new.cover_pos->>'x')::numeric between 0 and 100
      and jsonb_typeof(new.cover_pos->'y') = 'number' and (new.cover_pos->>'y')::numeric between 0 and 100
      and jsonb_typeof(new.cover_pos->'z') = 'number' and (new.cover_pos->>'z')::numeric between 1 and 3) then
    raise exception 'invalid_cover' using errcode = '22023';
  end if;
  if (new.cover_kind = 'photo' and new.cover_url is null) or (new.cover_kind = 'books' and coalesce(cardinality(new.cover_books), 0) = 0) then
    raise exception 'invalid_cover' using errcode = '22023';
  end if;
  new.updated_at := now();
  return new;
end $function$;

-- Admin tool (no UI yet): set or clear the mark by username.
create or replace function public.admin_set_pro(p_username text, p_on boolean)
 returns boolean
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare n int;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.profiles set is_pro = coalesce(p_on, false) where username = lower(btrim(p_username, ' @'));
  get diagnostics n = row_count;
  return n = 1;
end $function$;
revoke all on function public.admin_set_pro(text, boolean) from public, anon;
grant execute on function public.admin_set_pro(text, boolean) to authenticated;

-- Return is_pro wherever a reader's name is shown.

CREATE OR REPLACE FUNCTION public.book_reviews(p_work text, p_limit integer DEFAULT 20, p_offset integer DEFAULT 0)
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(json_agg(x), '[]'::json) from (
    select r.id, r.rating, r.body, r.liked, r.disliked, r.for_whom, r.spoiler, r.likes, r.read_on, r.created_at, p.username, p.display_name, p.avatar_url, p.is_pro,
      exists (select 1 from public.review_likes l where l.review_id = r.id and l.user_id = auth.uid()) as liked_by_me,
      r.user_id = auth.uid() as mine
    from public.reviews r join public.profiles p on p.id = r.user_id
    where r.work_id = p_work and r.status = 'published' and (r.body is not null or r.liked is not null or r.disliked is not null) and r.on_book and not p.is_private and p.username is not null
      and not exists (select 1 from public.blocks b where (b.blocker = auth.uid() and b.blocked = r.user_id) or (b.blocker = r.user_id and b.blocked = auth.uid()))
    order by r.likes desc, r.created_at desc limit least(p_limit, 50) offset greatest(p_offset, 0)) x
$function$;

CREATE OR REPLACE FUNCTION public.dm_thread(p_username text, p_before bigint DEFAULT NULL::bigint)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); o public.profiles; msgs json;
begin
  if me is null then raise exception 'auth'; end if;
  select * into o from public.profiles where username = lower(btrim(p_username, ' @'));
  if o.id is null or o.id = me then return null; end if;
  if exists (select 1 from public.blocks where blocker = o.id and blocked = me) and not exists (select 1 from public.messages where (sender = me and recipient = o.id) or (sender = o.id and recipient = me)) then return null; end if;
  update public.messages set read_at = now() where sender = o.id and recipient = me and read_at is null;
  select coalesce(json_agg(x order by x.id), '[]'::json) into msgs from (
    select id, body, created_at, sender = me as mine, read_at from public.messages
    where ((sender = me and recipient = o.id) or (sender = o.id and recipient = me)) and (p_before is null or id < p_before)
    order by id desc limit 60) x;
  return json_build_object('user', json_build_object('id', o.id, 'username', o.username, 'display_name', o.display_name, 'avatar_url', o.avatar_url, 'is_pro', o.is_pro),
    'messages', msgs, 'can', public.dm_can_message(me, o.id),
    'i_blocked', exists (select 1 from public.blocks where blocker = me and blocked = o.id));
end $function$;

CREATE OR REPLACE FUNCTION public.dm_threads()
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with mine as (
    select case when sender = auth.uid() then recipient else sender end as other, id, body, created_at, sender = auth.uid() as from_me, read_at, recipient
    from public.messages where sender = auth.uid() or recipient = auth.uid()
  ), last as (
    select distinct on (other) other, id, body, created_at, from_me from mine order by other, id desc
  )
  select coalesce(json_agg(x order by x.last_id desc), '[]'::json) from (
    select l.id as last_id, l.body, l.created_at, l.from_me, p.username, p.display_name, p.avatar_url, p.is_pro,
      (select count(*) from mine m where m.other = l.other and m.recipient = auth.uid() and m.read_at is null) as unread,
      exists (select 1 from public.blocks where blocker = auth.uid() and blocked = l.other) as blocked
    from last l join public.profiles p on p.id = l.other) x
$function$;

CREATE OR REPLACE FUNCTION public.follow_list(p_username text, p_kind text)
 RETURNS json
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pr public.profiles;
begin
  select * into pr from public.profiles where username = lower(p_username);
  if pr.id is null or not public.can_view(pr.id) then return '[]'::json; end if;
  if pr.id is distinct from auth.uid() and ((p_kind = 'followers' and pr.followers_vis = 'nobody') or (p_kind <> 'followers' and pr.following_vis = 'nobody')) then return '[]'::json; end if;
  return (select coalesce(json_agg(x), '[]'::json) from (
    select p.id, p.username, p.display_name, p.avatar_url, p.is_pro from public.follows f
    join public.profiles p on p.id = case when p_kind = 'followers' then f.follower else f.following end
    where (case when p_kind = 'followers' then f.following else f.follower end) = pr.id and f.status = 'accepted' and p.username is not null
    order by f.created_at desc limit 200) x);
end $function$;

CREATE OR REPLACE FUNCTION public.get_profile(p_username text)
 RETURNS json
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare p public.profiles; me uuid := auth.uid(); fs text; ok boolean; own boolean;
begin
  select * into p from public.profiles where username = lower(p_username);
  if p.id is null then return null; end if;
  own := p.id is not distinct from me;
  if not own and me is not null and exists (select 1 from public.blocks where blocker = p.id and blocked = me) then return null; end if;
  select status into fs from public.follows where follower = me and following = p.id;
  ok := public.can_view(p.id);
  return json_build_object(
    'id', p.id, 'username', p.username, 'display_name', p.display_name, 'avatar_url', p.avatar_url, 'bio', p.bio,
    'is_private', p.is_private, 'is_pro', p.is_pro, 'me', own, 'follow', fs, 'can_view', ok,
    'follows_me', exists (select 1 from public.follows where follower = p.id and following = me and status = 'accepted'),
    'top4', case when ok then to_json(p.top4) else '[]'::json end,
    'cover', case when p.cover_kind = 'photo' then json_build_object('kind', 'photo', 'url', p.cover_url, 'pos', p.cover_pos)
                  when p.cover_kind = 'books' and ok then json_build_object('kind', 'books', 'books', to_json(p.cover_books))
                  else null end,
    'followers_hidden', not own and p.followers_vis = 'nobody',
    'following_hidden', not own and p.following_vis = 'nobody',
    'i_blocked', me is not null and exists (select 1 from public.blocks where blocker = me and blocked = p.id),
    'can_message', case when me is null or own then null else public.dm_can_message(me, p.id) end,
    'counts', json_build_object(
      'reviews', (select count(*) from public.reviews where user_id = p.id and status = 'published'),
      'followers', case when not own and p.followers_vis = 'nobody' then null else (select count(*) from public.follows where following = p.id and status = 'accepted') end,
      'following', case when not own and p.following_vis = 'nobody' then null else (select count(*) from public.follows where follower = p.id and status = 'accepted') end));
end $function$;

CREATE OR REPLACE FUNCTION public.my_notifications(p_limit integer DEFAULT 60)
 RETURNS json
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); seen timestamptz;
begin
  if me is null then return '[]'::json; end if;
  select notif_seen_at into seen from public.profiles where id = me;
  return coalesce((select json_agg(x order by x.at desc) from (
    select * from (
      select 'follow'::text as kind, f.created_at as at, null::text as work_id, null::uuid as review_id, f.follower as actor
        from public.follows f where f.following = me and f.status = 'accepted'
      union all
      select 'like', l.created_at, r.work_id, r.id, l.user_id
        from public.review_likes l join public.reviews r on r.id = l.review_id
        where r.user_id = me and l.user_id <> me
    ) e order by e.at desc limit greatest(1, least(p_limit, 100))
  ) e2 cross join lateral (
    select e2.kind, e2.at, e2.work_id, e2.review_id, e2.at > seen as new,
      p.id as user_id, p.username, p.display_name, p.avatar_url, p.is_pro,
      (select status from public.follows where follower = me and following = p.id) as my_follow,
      p.is_private
    from public.profiles p where p.id = e2.actor and not public.blocked_between(me, p.id)
  ) x), '[]'::json);
end $function$;

CREATE OR REPLACE FUNCTION public.search_users(q text)
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(json_agg(x), '[]'::json) from (
    select username, display_name, avatar_url, is_private, is_pro from public.profiles pr
    where username is not null and char_length(btrim(q)) >= 2
      and (username like lower(btrim(q, ' @')) || '%' or display_name ilike '%' || btrim(q) || '%')
      and not exists (select 1 from public.blocks b where b.blocker = pr.id and b.blocked = auth.uid())
    order by (username = lower(btrim(q, ' @'))) desc, username limit 20) x
$function$;
