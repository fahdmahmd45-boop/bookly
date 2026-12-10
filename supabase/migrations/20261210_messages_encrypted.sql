-- Private messages are stored encrypted (AES-256 through pgcrypto). The key lives in Supabase Vault: it is not in
-- the tables, so a leaked dump or backup of the database shows no message text. This is NOT end-to-end encryption:
-- the server still decrypts a message for the two people in the conversation and for the push notification.
-- The app is unchanged: send_message, dm_thread, dm_threads and push_payload take and return the same things.

do $$ begin
  if not exists (select 1 from vault.secrets where name = 'dm_key') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'dm_key', 'Encrypts private messages (public.messages.body_enc)');
  end if;
end $$;

create or replace function private.dm_key() returns text language sql stable security definer set search_path = '' as
$$ select decrypted_secret from vault.decrypted_secrets where name = 'dm_key' $$;
create or replace function private.dm_enc(t text, k text) returns bytea language sql set search_path = '' as
$$ select extensions.pgp_sym_encrypt(t, k, 'cipher-algo=aes256, s2k-count=1024, compress-algo=0') $$;
-- a row written before this migration still has its text in «body»; every reader goes through here
create or replace function private.dm_text(body text, body_enc bytea, k text) returns text language sql stable set search_path = '' as
$$ select case when body_enc is not null then extensions.pgp_sym_decrypt(body_enc, k) else body end $$;
revoke all on function private.dm_key() from public, anon, authenticated;
revoke all on function private.dm_enc(text, text) from public, anon, authenticated;
revoke all on function private.dm_text(text, bytea, text) from public, anon, authenticated;

alter table public.messages add column if not exists body_enc bytea;
alter table public.messages alter column body drop not null;
alter table public.messages drop constraint if exists messages_body_check;

create or replace function public.send_message(p_username text, p_body text)
 returns json language plpgsql security definer set search_path to 'public'
as $function$
declare me uuid := auth.uid(); other uuid; why text; m public.messages; b text := btrim(coalesce(p_body,'')); adm boolean := public.is_admin();
begin
  select id into other from public.profiles where username = lower(btrim(p_username, ' @'));
  why := public.dm_can_message(me, other);
  if why <> 'ok' then raise exception '%', why using errcode = '22023'; end if;
  if char_length(b) < 1 or char_length(b) > 2000 then raise exception 'bad_body' using errcode = '22023'; end if;
  if not adm and (select count(*) from public.messages where sender = me and created_at > now() - interval '1 minute') >= 20 then raise exception 'slow_down' using errcode = '22023'; end if;
  if not adm and not exists (select 1 from public.messages where (sender = me and recipient = other) or (sender = other and recipient = me))
     and (select count(distinct recipient) from public.messages where sender = me and created_at > now() - interval '1 day') >= 30 then
    raise exception 'slow_down' using errcode = '22023';
  end if;
  insert into public.messages (sender, recipient, body_enc) values (me, other, private.dm_enc(b, private.dm_key())) returning * into m;
  return json_build_object('id', m.id, 'body', b, 'created_at', m.created_at, 'mine', true);
end $function$;

create or replace function public.dm_thread(p_username text, p_before bigint default null::bigint)
 returns json language plpgsql security definer set search_path to 'public'
as $function$
declare me uuid := auth.uid(); o public.profiles; msgs json; k text;
begin
  if me is null then raise exception 'auth'; end if;
  select * into o from public.profiles where username = lower(btrim(p_username, ' @'));
  if o.id is null or o.id = me then return null; end if;
  if exists (select 1 from public.blocks where blocker = o.id and blocked = me) and not exists (select 1 from public.messages where (sender = me and recipient = o.id) or (sender = o.id and recipient = me)) then return null; end if;
  update public.messages set read_at = now() where sender = o.id and recipient = me and read_at is null;
  k := private.dm_key();
  select coalesce(json_agg(x order by x.id), '[]'::json) into msgs from (
    select id, private.dm_text(body, body_enc, k) as body, created_at, sender = me as mine, read_at from public.messages
    where ((sender = me and recipient = o.id) or (sender = o.id and recipient = me)) and (p_before is null or id < p_before)
    order by id desc limit 60) x;
  return json_build_object('user', json_build_object('id', o.id, 'username', o.username, 'display_name', o.display_name, 'avatar_url', o.avatar_url, 'is_pro', o.is_pro),
    'messages', msgs, 'can', public.dm_can_message(me, o.id),
    'i_blocked', exists (select 1 from public.blocks where blocker = me and blocked = o.id));
end $function$;

create or replace function public.dm_threads()
 returns json language sql stable security definer set search_path to 'public'
as $function$
  with mine as (
    select case when sender = auth.uid() then recipient else sender end as other, id, body, body_enc, created_at, sender = auth.uid() as from_me, read_at, recipient
    from public.messages where sender = auth.uid() or recipient = auth.uid()
  ), last as (
    select distinct on (other) other, id, body, body_enc, created_at, from_me from mine order by other, id desc
  )
  -- only each conversation's last message is decrypted
  select coalesce(json_agg(x order by x.last_id desc), '[]'::json) from (
    select l.id as last_id, private.dm_text(l.body, l.body_enc, (select private.dm_key())) as body, l.created_at, l.from_me, p.username, p.display_name, p.avatar_url, p.is_pro,
      (select count(*) from mine m where m.other = l.other and m.recipient = auth.uid() and m.read_at is null) as unread,
      exists (select 1 from public.blocks where blocker = auth.uid() and blocked = l.other) as blocked
    from last l join public.profiles p on p.id = l.other) x
$function$;

create or replace function public.push_payload(p_secret text, p_kind text, p_ref jsonb)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare m record; who uuid; frm uuid; nm text; t text; b text; u text; txt text;
begin
  if p_secret is null or p_secret <> (select v from private.secrets where k = 'review') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_kind = 'dm' then
    select * into m from public.messages where id = (p_ref->>'id')::bigint;
    if not found or m.created_at < now() - interval '10 minutes' then return null; end if;
    who := m.recipient; frm := m.sender; txt := private.dm_text(m.body, m.body_enc, private.dm_key());
    if txt ~ '^\[\[book:[A-Za-z0-9_-]{1,64}\]\]$' then b := 'أرسل لك كتاب 📚';
    else b := left(regexp_replace(txt, '\s+', ' ', 'g'), 90); end if;
  elsif p_kind = 'follow' then
    frm := (p_ref->>'follower')::uuid; who := (p_ref->>'following')::uuid;
    if not exists (select 1 from public.follows where follower = frm and following = who and status = 'pending') then return null; end if;
  else return null; end if;
  if exists (select 1 from public.blocks where blocker = who and blocked = frm) then return null; end if;
  select coalesce(nullif(display_name, ''), username::text, 'قارئ') , username::text into nm, u from public.profiles where id = frm;
  if p_kind = 'dm' then t := coalesce(nm, 'رسالة جديدة'); u := '/#dm-' || coalesce(u, '');
  else t := 'طلب متابعة'; b := coalesce(nm, 'قارئ') || ' يبي يتابعك'; u := '/#notifs'; end if;
  return jsonb_build_object('title', t, 'body', b, 'url', u, 'tag', p_kind || ':' || frm::text,
    'subs', coalesce((select jsonb_agg(jsonb_build_object('endpoint', endpoint, 'keys', jsonb_build_object('p256dh', p256dh, 'auth', auth))) from public.push_subs where user_id = who), '[]'::jsonb));
end $function$;

-- the messages already there: encrypt, then drop the readable copy; from here on a row always has body_enc
update public.messages set body_enc = private.dm_enc(body, private.dm_key()) where body_enc is null and body is not null;
update public.messages set body = null where body_enc is not null and body is not null;
alter table public.messages add constraint messages_body_check check (body is null and body_enc is not null);
