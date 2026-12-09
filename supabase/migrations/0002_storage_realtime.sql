-- Foto dei gadget (Supabase Storage) e avvisi in tempo reale delle nuove richieste.

-- Bucket pubblico in lettura: le foto compaiono nel catalogo. Solo JPEG fino a 2 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('foto', 'foto', true, 2097152, array['image/jpeg'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy foto_admin_inserimento on storage.objects for insert to authenticated
  with check (bucket_id = 'foto' and public.is_admin());
create policy foto_admin_modifica on storage.objects for update to authenticated
  using (bucket_id = 'foto' and public.is_admin()) with check (bucket_id = 'foto' and public.is_admin());
create policy foto_admin_eliminazione on storage.objects for delete to authenticated
  using (bucket_id = 'foto' and public.is_admin());

-- Le nuove richieste arrivano subito al pannello admin aperto (le RLS limitano gli eventi agli amministratori).
alter publication supabase_realtime add table public.richieste;

-- Primo amministratore (gli altri si abilitano dall'app: Impostazioni → Amministratori).
insert into public.admin_email (email) values ('itdetf35eglinafb@gmail.com') on conflict do nothing;
