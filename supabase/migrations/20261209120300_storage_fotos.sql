-- Acervo: bucket privado de fotos (docs/ACERVO.md, seção 4.4).
-- Caminho: {perfil}/{ano}/{uuid}.webp (+ _thumb). Leitura por URL assinada de curta duração.
-- Usado a partir da Fase 4 (upload); criado agora para o banco nascer completo.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 10485760, array['image/webp', 'image/jpeg'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- As duas veem todas as fotos.
create policy "fotos: leitura das duas" on storage.objects
  for select to authenticated
  using (bucket_id = 'fotos');

-- Cada uma envia, troca e apaga só na própria pasta.
create policy "fotos: enviar na própria pasta" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "fotos: trocar na própria pasta" on storage.objects
  for update to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "fotos: apagar na própria pasta" on storage.objects
  for delete to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);
