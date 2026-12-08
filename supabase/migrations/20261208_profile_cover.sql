-- Profile cover (stage 3, DESIGN_SYSTEM §4D): covers of books the reader has read, or a photo they uploaded
-- (re-encoded on the server, stored in their own avatars folder) with a saved position. Nothing else changes.
alter table public.profiles
  add column if not exists cover_kind text check (cover_kind in ('books', 'photo')),
  add column if not exists cover_books text[],
  add column if not exists cover_url text,
  add column if not exists cover_pos jsonb;

-- the photo is re-encoded to WebP (≤1600px) by /api/profile-cover; it can be a little larger than an avatar
update storage.buckets set file_size_limit = 1048576 where id = 'avatars';

create or replace function public.profiles_guard() returns trigger language plpgsql set search_path = public as $$
declare nxt timestamptz;
begin
  if new.username is not null then
    new.username := lower(new.username::text);
    if not public.username_ok(new.username::text) then raise exception 'invalid_username' using errcode = '22023'; end if;
  end if;
  if tg_op = 'INSERT' then new.username_changed_at := null; end if;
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
end $$;

-- others see the cover: the photo always (like the avatar), the books only when they may see the reader's shelves
create or replace function public.get_profile(p_username text) returns json language plpgsql stable security definer set search_path = public as $$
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
    'is_private', p.is_private, 'me', own, 'follow', fs, 'can_view', ok,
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
end $$;
