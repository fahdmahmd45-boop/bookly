-- Book requests start their own automation.
-- GitHub's schedule for .github/workflows/requests.yml («three times an hour») in fact fired about every 6.5 hours, so a
-- request waited for hours. Now a new request asks GitHub to run the workflow at once (the «Create a workflow dispatch
-- event» API), and a timer here asks again every 10 minutes while something is still waiting (a retry that came due, or
-- a request that arrived while a run was already going).
-- It needs a GitHub token that may run Actions on the repository (fine-grained, «Actions: read and write»), kept in
-- private.secrets under 'gh_actions'. The owner puts it there himself; without it nothing here does anything and
-- GitHub's own schedule stays the only start. 'requests_kick_at' is the time of the last call: one call is enough for
-- everything waiting, so there is at most one every 3 minutes.
create or replace function private.requests_kick() returns boolean language plpgsql security definer set search_path = '' as $fn$
declare tok text; last timestamptz;
begin
  select v into tok from private.secrets where k = 'gh_actions';
  if tok is null or btrim(tok) = '' then return false; end if;
  select v::timestamptz into last from private.secrets where k = 'requests_kick_at';
  if last is not null and last > now() - interval '3 minutes' then return false; end if;
  insert into private.secrets (k, v) values ('requests_kick_at', now()::text) on conflict (k) do update set v = excluded.v;
  perform net.http_post(
    url := 'https://api.github.com/repos/fahdmahmd45-boop/bookly/actions/workflows/requests.yml/dispatches',
    body := jsonb_build_object('ref', 'main'),
    headers := jsonb_build_object('content-type', 'application/json', 'accept', 'application/vnd.github+json', 'authorization', 'Bearer ' || btrim(tok), 'x-github-api-version', '2022-11-28', 'user-agent', 'booksle-requests'),
    timeout_milliseconds := 5000);
  return true;
exception when others then
  raise warning 'requests_kick skipped: %', sqlerrm;
  return false;
end $fn$;
create or replace function private.requests_kick_waiting() returns boolean language sql security definer set search_path = '' as $fn$
  select case when exists (select 1 from public.book_requests where status = 'pending' and auto_state in ('new', 'retry') and (auto_next is null or auto_next <= now()))
    then private.requests_kick() else false end
$fn$;
create or replace function private.requests_kick_trg() returns trigger language plpgsql security definer set search_path = '' as $fn$
begin perform private.requests_kick(); return null; end $fn$;
revoke all on function private.requests_kick() from public, anon, authenticated;
revoke all on function private.requests_kick_waiting() from public, anon, authenticated;
revoke all on function private.requests_kick_trg() from public, anon, authenticated;
drop trigger if exists requests_kick on public.book_requests;
create trigger requests_kick after insert on public.book_requests for each row execute function private.requests_kick_trg();
select cron.schedule('requests-kick', '*/10 * * * *', 'select private.requests_kick_waiting()');
