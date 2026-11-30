-- Temporary one-time seeding function (dropped after the initial import).
create schema if not exists private;
create table if not exists private.app_secrets (name text primary key, value text not null);

create or replace function public.seed_catalog(payload jsonb, secret text)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare
  n_w int; n_e int;
begin
  if not exists (select 1 from private.app_secrets where name = 'seed' and value = secret) then
    raise exception 'forbidden';
  end if;

  insert into public.works (id, author_key, co_authors, cats, moods, topics, year, year_note, orig_lang, difficulty, length, description, featured_rank)
  select w->>'id', w->>'ak', w->>'co',
         coalesce(array(select jsonb_array_elements_text(w->'s')), '{}'),
         coalesce(array(select jsonb_array_elements_text(w->'m')), '{}'),
         coalesce(array(select jsonb_array_elements_text(w->'th')), '{}'),
         w->>'y', w->>'yNote', w->>'ol', w->>'dif', w->>'len', w->>'d',
         nullif((w->>'rank'), '')::int
  from jsonb_array_elements(payload->'works') w
  on conflict (id) do nothing;
  get diagnostics n_w = row_count;

  insert into public.editions (work_id, lang, title, translator, publisher, pages, binding, edition, isbn, isbn13, isbn_note, verified, cover_url)
  select e->>'work', e->>'lang', e->>'t', e->>'tr', e->>'pub', nullif(e->>'pages','')::int, e->>'bind', e->>'ed',
         e->>'isbn', e->>'isbn13', e->>'isbnNote', coalesce((e->>'v')::boolean, false), e->>'img'
  from jsonb_array_elements(payload->'editions') e
  on conflict (work_id, lang) do nothing;
  get diagnostics n_e = row_count;

  return jsonb_build_object('works', n_w, 'editions', n_e);
end $$;

revoke all on function public.seed_catalog(jsonb, text) from public;
grant execute on function public.seed_catalog(jsonb, text) to anon;
