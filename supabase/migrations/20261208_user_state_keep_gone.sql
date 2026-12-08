-- Books removed from a library are listed in state.gone (id → time), so every device drops them on its next sync.
-- An app from before that list sends its whole state without it: keep the account's list, and don't let that older copy
-- put back books the account removed. A new app sends `gone` itself and this trigger leaves its state alone.
create or replace function public.user_state_keep_gone() returns trigger language plpgsql set search_path to 'public' as $f$
declare g jsonb := old.state->'gone';
begin
  if jsonb_typeof(g) = 'object' and g <> '{}'::jsonb and not (new.state ? 'gone') and jsonb_typeof(new.state->'lib') = 'object' then
    new.state := jsonb_set(new.state, '{lib}', (select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) from jsonb_each(new.state->'lib') e(k, v)
                   where not (g ? k) or (old.state->'lib') ? k)) || jsonb_build_object('gone', g);
  end if;
  return new;
end $f$;
drop trigger if exists user_state_keep_gone on public.user_state;
create trigger user_state_keep_gone before update on public.user_state for each row execute function public.user_state_keep_gone();
