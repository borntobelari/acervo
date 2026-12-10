-- Acervo: permissões e Row Level Security (docs/ACERVO.md, seção 3.2).
--
-- Resumo:
--   leitura   qualquer usuária autenticada lê tudo, exceto escritos em rascunho de outra autora;
--   escrita   cada uma insere só em nome próprio; atualiza e apaga só o que é seu;
--   notas     cada uma insere e edita só a própria nota, mesmo em peça da outra;
--   anon      nenhum acesso (o app inteiro exige login).
--
-- Além do RLS (quais linhas), privilégios por coluna definem o que pode mudar:
-- tombo, autoria, datas de sistema, desejo_origem_id e vivido_em nunca vêm do cliente.

-- ---------------------------------------------------------------------------
-- Privilégios
-- ---------------------------------------------------------------------------
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;

-- perfis: as contas são criadas no painel; cada uma só ajusta o próprio nome/cor.
grant select on public.perfis to authenticated;
grant update (nome, cor_assinatura) on public.perfis to authenticated;

-- desejos: status "vivido" só pelo marcar_vivido (vivido_em não é editável).
grant select, delete on public.desejos to authenticated;
grant insert (id, titulo, dono_id, categoria, tags, por_que, link_url, imagem_caminho, quando, onde, status, criado_por)
  on public.desejos to authenticated;
grant update (titulo, dono_id, categoria, tags, por_que, link_url, imagem_caminho, quando, onde, status)
  on public.desejos to authenticated;

-- memorias: desejo_origem_id só pelo marcar_vivido.
grant select, delete on public.memorias to authenticated;
grant insert (id, titulo, data, data_precisao, categoria, local, musica_titulo, musica_artista, musica_url, criado_por)
  on public.memorias to authenticated;
grant update (titulo, data, data_precisao, categoria, local, musica_titulo, musica_artista, musica_url)
  on public.memorias to authenticated;

-- memoria_fotos
grant select, delete on public.memoria_fotos to authenticated;
grant insert (id, memoria_id, caminho, caminho_miniatura, largura, altura, legenda, ordem, capa, tecnica, tecnica_obs, exif_data)
  on public.memoria_fotos to authenticated;
grant update (legenda, ordem, capa, tecnica, tecnica_obs) on public.memoria_fotos to authenticated;

-- memoria_notas
grant select, delete on public.memoria_notas to authenticated;
grant insert (id, memoria_id, autora_id, texto) on public.memoria_notas to authenticated;
grant update (texto) on public.memoria_notas to authenticated;

-- escritos
grant select, delete on public.escritos to authenticated;
grant insert (id, titulo, tipo, corpo, epigrafe, data_escrita, autora_id, status, memoria_id)
  on public.escritos to authenticated;
grant update (titulo, tipo, corpo, epigrafe, data_escrita, status, memoria_id) on public.escritos to authenticated;

-- tombo_contadores: só as funções do banco mexem (nenhum grant).

-- ---------------------------------------------------------------------------
-- Row Level Security (ligado em todas as tabelas)
-- ---------------------------------------------------------------------------
alter table public.perfis           enable row level security;
alter table public.tombo_contadores enable row level security;
alter table public.desejos          enable row level security;
alter table public.memorias         enable row level security;
alter table public.memoria_fotos    enable row level security;
alter table public.memoria_notas    enable row level security;
alter table public.escritos         enable row level security;

-- perfis
create policy "perfis: leitura" on public.perfis
  for select to authenticated using (true);
create policy "perfis: cada uma edita o seu" on public.perfis
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- desejos
create policy "desejos: leitura" on public.desejos
  for select to authenticated using (true);
create policy "desejos: inserir em nome próprio" on public.desejos
  for insert to authenticated with check (criado_por = (select auth.uid()));
create policy "desejos: editar o que é seu" on public.desejos
  for update to authenticated
  using (criado_por = (select auth.uid())) with check (criado_por = (select auth.uid()));
create policy "desejos: apagar o que é seu" on public.desejos
  for delete to authenticated using (criado_por = (select auth.uid()));

-- memorias
create policy "memorias: leitura" on public.memorias
  for select to authenticated using (true);
create policy "memorias: inserir em nome próprio" on public.memorias
  for insert to authenticated with check (criado_por = (select auth.uid()));
create policy "memorias: editar o que é seu" on public.memorias
  for update to authenticated
  using (criado_por = (select auth.uid())) with check (criado_por = (select auth.uid()));
create policy "memorias: apagar o que é seu" on public.memorias
  for delete to authenticated using (criado_por = (select auth.uid()));

-- memoria_fotos: só quem postou a peça mexe nas fotos, e só com arquivos da própria pasta.
create policy "fotos: leitura" on public.memoria_fotos
  for select to authenticated using (true);
create policy "fotos: inserir na própria peça" on public.memoria_fotos
  for insert to authenticated with check (
    exists (select 1 from public.memorias m where m.id = memoria_id and m.criado_por = (select auth.uid()))
    and caminho like (select auth.uid())::text || '/%'
    and caminho_miniatura like (select auth.uid())::text || '/%'
  );
create policy "fotos: editar na própria peça" on public.memoria_fotos
  for update to authenticated
  using (exists (select 1 from public.memorias m where m.id = memoria_id and m.criado_por = (select auth.uid())))
  with check (exists (select 1 from public.memorias m where m.id = memoria_id and m.criado_por = (select auth.uid())));
create policy "fotos: apagar na própria peça" on public.memoria_fotos
  for delete to authenticated
  using (exists (select 1 from public.memorias m where m.id = memoria_id and m.criado_por = (select auth.uid())));

-- memoria_notas: uma voz por autora, em qualquer peça.
create policy "notas: leitura" on public.memoria_notas
  for select to authenticated using (true);
create policy "notas: inserir a própria" on public.memoria_notas
  for insert to authenticated with check (autora_id = (select auth.uid()));
create policy "notas: editar a própria" on public.memoria_notas
  for update to authenticated
  using (autora_id = (select auth.uid())) with check (autora_id = (select auth.uid()));
create policy "notas: apagar a própria" on public.memoria_notas
  for delete to authenticated using (autora_id = (select auth.uid()));

-- escritos: rascunho só a autora vê (protege a surpresa até a entrega).
create policy "escritos: publicados ou da própria autora" on public.escritos
  for select to authenticated using (status = 'publicado' or autora_id = (select auth.uid()));
create policy "escritos: inserir em nome próprio" on public.escritos
  for insert to authenticated with check (autora_id = (select auth.uid()));
create policy "escritos: editar o que é seu" on public.escritos
  for update to authenticated
  using (autora_id = (select auth.uid())) with check (autora_id = (select auth.uid()));
create policy "escritos: apagar o que é seu" on public.escritos
  for delete to authenticated using (autora_id = (select auth.uid()));
