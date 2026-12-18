-- Messages: reply to a message, delete a whole conversation (for yourself), and new messages arrive at once.
--
-- reply_to: the message this one answers. If that message is deleted the reply stays, without its quote.
-- dm_cleared: «احذف المحادثة» hides everything up to a message id for the reader who asked; the other reader keeps
--   their copy. When both have cleared, the messages up to the lower mark are deleted for good. A report already
--   holds its own copy of the reported text (message_reports.body_enc), so clearing does not remove evidence.
-- Realtime: public.messages joins the supabase_realtime publication. A reader only receives rows the existing
--   policy messages_own_select lets them read, and the text in them is still encrypted (body_enc).

alter table public.messages add column if not exists reply_to bigint references public.messages(id) on delete set null;
create index if not exists messages_reply_idx on public.messages (reply_to) where reply_to is not null;

create table if not exists public.dm_cleared (
  user_id uuid not null references public.profiles(id) on delete cascade,
  other uuid not null references public.profiles(id) on delete cascade,
  upto bigint not null,
  cleared_at timestamptz not null default now(),
  primary key (user_id, other)
);
alter table public.dm_cleared enable row level security;
revoke all on public.dm_cleared from anon, authenticated;

-- the last message id p_me cleared in the conversation with p_other (0: nothing cleared)
create or replace function private.dm_upto(p_me uuid, p_other uuid) returns bigint language sql stable security definer set search_path = '' as
$$ select coalesce((select c.upto from public.dm_cleared c where c.user_id = p_me and c.other = p_other), 0) $$;
-- the quote shown above a reply: nothing if the quoted message is gone or was cleared by this reader
create or replace function private.dm_reply(p_id bigint, p_me uuid, p_k text, p_upto bigint) returns json language sql stable security definer set search_path = '' as
$$ select json_build_object('id', m.id, 'body', left(private.dm_text(m.body, m.body_enc, p_k), 300), 'mine', m.sender = p_me)
   from public.messages m where m.id = p_id and m.id > p_upto $$;
revoke all on function private.dm_upto(uuid, uuid) from public, anon, authenticated;
revoke all on function private.dm_reply(bigint, uuid, text, bigint) from public, anon, authenticated;

-- one function, with the reply optional: a page still open on the old app calls it with two arguments
drop function if exists public.send_message(text, text);
create or replace function public.send_message(p_username text, p_body text, p_reply bigint default null)
 returns json language plpgsql security definer set search_path to 'public'
as $function$
declare me uuid := auth.uid(); other uuid; why text; m public.messages; b text := btrim(coalesce(p_body,'')); adm boolean := public.is_admin(); k text; up bigint;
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
  up := private.dm_upto(me, other);
  -- a reply only to a message of this same conversation that this reader still has
  if p_reply is not null and not exists (select 1 from public.messages x where x.id = p_reply and x.id > up
      and ((x.sender = me and x.recipient = other) or (x.sender = other and x.recipient = me))) then p_reply := null; end if;
  k := private.dm_key();
  insert into public.messages (sender, recipient, body_enc, reply_to) values (me, other, private.dm_enc(b, k), p_reply) returning * into m;
  return json_build_object('id', m.id, 'body', b, 'created_at', m.created_at, 'mine', true,
    'reply', case when m.reply_to is not null then private.dm_reply(m.reply_to, me, k, up) end);
end $function$;
revoke all on function public.send_message(text, text, bigint) from public, anon;
grant execute on function public.send_message(text, text, bigint) to authenticated;

create or replace function public.dm_thread(p_username text, p_before bigint default null::bigint)
 returns json language plpgsql security definer set search_path to 'public'
as $function$
declare me uuid := auth.uid(); o public.profiles; msgs json; k text; up bigint;
begin
  if me is null then raise exception 'auth'; end if;
  select * into o from public.profiles where username = lower(btrim(p_username, ' @'));
  if o.id is null or o.id = me then return null; end if;
  if exists (select 1 from public.blocks where blocker = o.id and blocked = me) and not exists (select 1 from public.messages where (sender = me and recipient = o.id) or (sender = o.id and recipient = me)) then return null; end if;
  update public.messages set read_at = now() where sender = o.id and recipient = me and read_at is null;
  k := private.dm_key(); up := private.dm_upto(me, o.id);
  select coalesce(json_agg(x order by x.id), '[]'::json) into msgs from (
    select id, private.dm_text(body, body_enc, k) as body, created_at, sender = me as mine, read_at,
      case when reply_to is not null then private.dm_reply(reply_to, me, k, up) end as reply
    from public.messages
    where ((sender = me and recipient = o.id) or (sender = o.id and recipient = me)) and id > up and (p_before is null or id < p_before)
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
  ), kept as (
    -- a conversation this reader deleted comes back only with messages newer than the deletion
    select m.* from mine m where m.id > coalesce((select c.upto from public.dm_cleared c where c.user_id = auth.uid() and c.other = m.other), 0)
  ), last as (
    select distinct on (other) other, id, body, body_enc, created_at, from_me from kept order by other, id desc
  )
  -- only each conversation's last message is decrypted
  select coalesce(json_agg(x order by x.last_id desc), '[]'::json) from (
    select l.id as last_id, private.dm_text(l.body, l.body_enc, (select private.dm_key())) as body, l.created_at, l.from_me, p.username, p.display_name, p.avatar_url, p.is_pro,
      (select count(*) from kept m where m.other = l.other and m.recipient = auth.uid() and m.read_at is null) as unread,
      exists (select 1 from public.blocks where blocker = auth.uid() and blocked = l.other) as blocked
    from last l join public.profiles p on p.id = l.other) x
$function$;

-- «احذف المحادثة»: for the reader who asks only
create or replace function public.clear_thread(p_username text)
 returns boolean language plpgsql security definer set search_path to 'public'
as $function$
declare me uuid := auth.uid(); o uuid; mx bigint; theirs bigint;
begin
  if me is null then raise exception 'auth' using errcode = '42501'; end if;
  select id into o from public.profiles where username = lower(btrim(p_username, ' @'));
  if o is null or o = me then return false; end if;
  select max(id) into mx from public.messages where (sender = me and recipient = o) or (sender = o and recipient = me);
  if mx is null then return true; end if;
  update public.messages set read_at = now() where sender = o and recipient = me and read_at is null;
  insert into public.dm_cleared (user_id, other, upto) values (me, o, mx)
    on conflict (user_id, other) do update set upto = greatest(public.dm_cleared.upto, excluded.upto), cleared_at = now();
  -- both readers deleted it: nobody can see these messages any more, so they go for good
  select c.upto into theirs from public.dm_cleared c where c.user_id = o and c.other = me;
  if theirs is not null then
    delete from public.messages where ((sender = me and recipient = o) or (sender = o and recipient = me)) and id <= least(mx, theirs);
  end if;
  return true;
end $function$;
revoke all on function public.clear_thread(text) from public, anon;
grant execute on function public.clear_thread(text) to authenticated;

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages') then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;
