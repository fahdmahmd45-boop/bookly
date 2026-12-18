-- The site reads the whole catalogue in pages ordered by (created_at, id) (lib/catalog.ts). Without an index every page
-- sorted all the works again, on disk; when the database was busy a page passed anon's 3s limit and a deploy failed.
create index if not exists works_created_id_idx on public.works (created_at, id);
