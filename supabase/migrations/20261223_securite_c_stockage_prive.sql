-- LOT C : bucket PRIVE "private-uploads" pour les documents sensibles (preuves de paiement, pieces de verification).
-- A executer APRES validation. Idempotent. Le bucket public "uploads" reste en place pour les photos publiques
-- (services, profils, portfolios) et pour les anciens documents deja enregistres.
--
-- Convention : chaque fichier est range dans un dossier portant l'identifiant de son proprietaire
--   private-uploads/<auth.uid()>/<uuid>.<ext>
-- Lecture : le proprietaire et l'administrateur uniquement, via des liens signes temporaires (1 h).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('private-uploads', 'private-uploads', false, 62914560,
        array['image/jpeg','image/png','image/webp','image/gif','application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists private_uploads_insert_own on storage.objects;
create policy private_uploads_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'private-uploads' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists private_uploads_select_own_or_admin on storage.objects;
create policy private_uploads_select_own_or_admin on storage.objects for select to authenticated
  using (bucket_id = 'private-uploads'
         and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
