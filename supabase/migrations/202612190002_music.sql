create policy active_music on storage.objects for select to anon, authenticated using (
bucket_id='studio' and name ~ '^music/[0-9a-f-]+\.(mp3|wav|ogg)$'
and exists(select 1 from public.settings where k='track' and v=name)
and exists(select 1 from public.settings where k='audio' and v='on')
);
