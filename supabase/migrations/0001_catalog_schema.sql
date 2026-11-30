-- Catalogue: authors, categories, works (one per book), editions (one per language/edition), per-user state.
create table public.authors (key text primary key, name_ar text not null, name_en text, country text, bio text, created_at timestamptz not null default now());
create table public.categories (key text primary key, name_ar text not null, subs text[] not null default '{}', sort int not null default 0);
create table public.works (
  id text primary key, author_key text references public.authors(key) on update cascade,
  cats text[] not null default '{}', moods text[] not null default '{}', topics text[] not null default '{}',
  year text, year_note text, orig_lang text, difficulty text, length text, description text, featured_rank int,
  source text not null default 'seed', created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index works_cats_idx on public.works using gin (cats);
create index works_topics_idx on public.works using gin (topics);
create table public.editions (
  id bigint generated always as identity primary key,
  work_id text not null references public.works(id) on delete cascade,
  lang text not null check (lang in ('ar','en')), title text not null, translator text, publisher text, pages int,
  binding text, edition text, isbn text, isbn13 text, isbn_note text, verified boolean not null default false, cover_url text,
  source text not null default 'seed', needs_review boolean not null default false, created_at timestamptz not null default now(),
  unique (work_id, lang)
);
create index editions_isbn13_idx on public.editions (isbn13);
create index editions_work_idx on public.editions (work_id);
create table public.user_state (user_id uuid primary key references auth.users(id) on delete cascade, state jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now());

alter table public.authors enable row level security;
alter table public.categories enable row level security;
alter table public.works enable row level security;
alter table public.editions enable row level security;
alter table public.user_state enable row level security;
create policy "catalog read" on public.authors for select to anon, authenticated using (true);
create policy "catalog read" on public.categories for select to anon, authenticated using (true);
create policy "catalog read" on public.works for select to anon, authenticated using (true);
create policy "catalog read" on public.editions for select to anon, authenticated using (true);
create policy "own state read" on public.user_state for select to authenticated using ((select auth.uid()) = user_id);
create policy "own state insert" on public.user_state for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own state update" on public.user_state for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
