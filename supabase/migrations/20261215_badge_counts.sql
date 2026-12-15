-- The «حسابي» badges (follow requests, unread messages, notifications) in one call instead of three.
-- Same counts as follow_requests() (its length), dm_unread() and notif_unread(); those stay for the pages that use them.
create or replace function public.badge_counts() returns json language sql stable security definer set search_path to 'public' as $$
  select json_build_object(
    'req', (select count(*) from public.follows f where f.following = auth.uid() and f.status = 'pending')::int,
    'dm', public.dm_unread(),
    'nt', public.notif_unread())
$$;
revoke all on function public.badge_counts() from public, anon;
grant execute on function public.badge_counts() to authenticated;
