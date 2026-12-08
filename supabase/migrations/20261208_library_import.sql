-- Library import (stage 2): fuzzy title matching with pg_trgm, and a per-reader limit on import sessions.
create extension if not exists pg_trgm with schema extensions;

-- one spelling for comparing titles and names: lower case, no diacritics or tatweel, أ/إ/آ/ٱ→ا, ة→ه, ى/ئ→ي, ؤ→و,
-- Arabic digits → 0-9, Latin accents dropped, punctuation → space
create or replace function public.imp_norm(t text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select btrim(regexp_replace(regexp_replace(regexp_replace(
    translate(lower(coalesce(t, '')),
      'أإآٱةىؤئ٠١٢٣٤٥٦٧٨٩àáâãäåèéêëìíîïòóôõöùúûüýÿçñ',
      'ااااهيوي0123456789aaaaaaeeeeiiiiooooouuuuyycn'),
    '[ً-ٰٟـ]', '', 'g'),                         -- diacritics and tatweel: dropped
    '[[:punct:]«»“”‘’،؛؟]+', ' ', 'g'),           -- punctuation: a space
    '\s+', ' ', 'g'))
$$;

create index if not exists editions_title_trgm on public.editions using gin (public.imp_norm(title) extensions.gin_trgm_ops);

-- up to 3 catalogue books per unmatched import row, best first. s = title similarity (0.75) + author similarity
-- (0.25), or the title alone when the row has no author. Read-only; anyone who can read the catalogue may call it.
create or replace function public.import_candidates(p_items jsonb) returns jsonb
language plpgsql stable security invoker set search_path = public, extensions set statement_timeout = '8s' as $$
declare out jsonb := '[]'::jsonb; it jsonb; t text; a text; res jsonb;
begin
  if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'bad_input' using errcode = '22023'; end if;
  if jsonb_array_length(p_items) > 300 then raise exception 'too_many' using errcode = '22023'; end if;
  for it in select value from jsonb_array_elements(p_items) loop
    t := public.imp_norm(left(it->>'t', 300)); a := public.imp_norm(left(it->>'a', 200));
    if length(t) < 2 then continue; end if;
    select coalesce(jsonb_agg(jsonb_build_object('w', z.work_id, 'l', z.lang, 's', round(z.s::numeric, 3)) order by z.s desc), '[]'::jsonb) into res
    from (
      select c.work_id, c.lang, c.s from (
        select distinct on (e.work_id) e.work_id, e.lang,
          case when a = '' then similarity(public.imp_norm(e.title), t)
               else 0.75 * similarity(public.imp_norm(e.title), t)
                  + 0.25 * greatest(similarity(public.imp_norm(au.name_ar), a), similarity(public.imp_norm(coalesce(au.name_en, '')), a)) end as s
        from public.editions e join public.works w on w.id = e.work_id left join public.authors au on au.key = w.author_key
        where public.imp_norm(e.title) % t
        order by e.work_id, s desc
      ) c order by c.s desc limit 3
    ) z;
    if jsonb_array_length(res) > 0 then out := out || jsonb_build_array(jsonb_build_object('i', it->'i', 'c', res)); end if;
  end loop;
  return out;
end $$;
grant execute on function public.import_candidates(jsonb) to anon, authenticated;

-- at most 3 import sessions (one file each) per reader per hour; only the server (with the review secret) records them
create table if not exists public.import_sessions (user_id uuid not null, sid text not null, at timestamptz not null default now(), primary key (user_id, sid));
alter table public.import_sessions enable row level security;
revoke all on public.import_sessions from anon, authenticated;
create or replace function public.import_touch(p_secret text, p_user uuid, p_sid text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_secret is null or p_secret <> (select v from private.secrets where k = 'review') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_user is null or p_sid is null or p_sid !~ '^[A-Za-z0-9_-]{8,64}$' then raise exception 'bad_sid' using errcode = '22023'; end if;
  if exists (select 1 from public.import_sessions where user_id = p_user and sid = p_sid) then return; end if;
  if (select count(*) from public.import_sessions where user_id = p_user and at > now() - interval '1 hour') >= 3 then
    raise exception 'rate' using errcode = 'P0001'; end if;
  insert into public.import_sessions (user_id, sid) values (p_user, p_sid);
  delete from public.import_sessions where at < now() - interval '1 day';
end $$;
revoke execute on function public.import_touch(text, uuid, text) from public;
grant execute on function public.import_touch(text, uuid, text) to anon, authenticated, service_role;
