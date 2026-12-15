-- Spine photos for a reader's own shelf (client/social.js spineCam, AuthBridge uploadSpine/removeSpine).
-- Public read like covers (the file name has the owner's id and a time, nothing to guess from); only the owner
-- can add, replace, list or delete files in their own folder. JPEG only, 1 MB at most (they are ~30-80 KB).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('spines', 'spines', true, 1048576, array['image/jpeg'])
on conflict (id) do nothing;
create policy spines_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'spines' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy spines_update on storage.objects for update to authenticated
  using (bucket_id = 'spines' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy spines_delete on storage.objects for delete to authenticated
  using (bucket_id = 'spines' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy spines_select_own on storage.objects for select to authenticated
  using (bucket_id = 'spines' and (storage.foldername(name))[1] = (select auth.uid())::text);
