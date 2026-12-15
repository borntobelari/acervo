-- Acervo: sala "À mesa" (restaurantes; CLAUDE.md, fase 8).
--
-- Resumo:
--   restaurantes            tombo RE-; sempre "das duas": as duas editam, só quem cadastrou apaga.
--                           "a_provar" → "visitado" pelo "Comemos aqui!" (status + visitado_em).
--   restaurante_avaliacoes  uma por autora (ambiente, comida, custo-benefício de 1 a 5,
--                           prato preferido e nota); cada uma mexe só na sua.
--   restaurante_fotos       mesmas colunas de memoria_fotos + enviada_por. As duas põem,
--                           ordenam e tiram fotos; cada arquivo fica na pasta de quem enviou.
--   fotos_descartadas       fila de arquivos que saíram de um restaurante: a política do
--                           Storage deixa qualquer uma das duas apagar o que está nela
--                           (a foto pode ter sido enviada pela outra).
--   memorias.restaurante_origem_id  "Levar para o Acervo" (opcional); apagar a peça não
--                           mexe no restaurante.

-- ---------------------------------------------------------------------------
-- Tombo RE-
-- ---------------------------------------------------------------------------
alter table public.tombo_contadores
  drop constraint tombo_contadores_serie_check,
  add constraint tombo_contadores_serie_check check (serie in ('AC', 'ES', 'DE', 'RE'));

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.status_restaurante as enum ('a_provar', 'visitado');
create type public.voltaria           as enum ('sim', 'talvez', 'nao');

-- ---------------------------------------------------------------------------
-- restaurantes (tombo RE-)
-- ---------------------------------------------------------------------------
create table public.restaurantes (
  id            uuid primary key default gen_random_uuid(),
  tombo         text not null unique,
  nome          text not null check (length(btrim(nome)) > 0),
  onde          text,
  link_url      text check (link_url ~* '^https?://'),
  -- Tipo de cozinha, em etiquetas livres ("japonesa", "café").
  cozinhas      text[] not null default '{}',
  por_que       text,
  -- $ a $$$$ (informativa; fora da nota geral). Nulo = não sabemos.
  faixa_preco   smallint check (faixa_preco between 1 and 4),
  -- Nulo = não sabemos.
  aceita_vr     boolean,
  status        public.status_restaurante not null default 'a_provar',
  -- Dia da visita (escolhido no "Comemos aqui!").
  visitado_em   date,
  voltariamos   public.voltaria,
  criado_por    uuid not null default auth.uid() references public.perfis (id),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint restaurantes_visitado_com_data check ((status = 'visitado') = (visitado_em is not null))
);

create index restaurantes_status_idx on public.restaurantes (status, criado_em);

-- ---------------------------------------------------------------------------
-- restaurante_avaliacoes (duas vozes: no máximo uma por autora)
-- ---------------------------------------------------------------------------
create table public.restaurante_avaliacoes (
  id              uuid primary key default gen_random_uuid(),
  restaurante_id  uuid not null references public.restaurantes (id) on delete cascade,
  autora_id       uuid not null default auth.uid() references public.perfis (id) on delete cascade,
  ambiente        smallint not null check (ambiente between 1 and 5),
  comida          smallint not null check (comida between 1 and 5),
  custo_beneficio smallint not null check (custo_beneficio between 1 and 5),
  prato_preferido text,
  nota            text,
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now(),
  unique (restaurante_id, autora_id)
);

-- ---------------------------------------------------------------------------
-- restaurante_fotos (0 a N; mesmas colunas de memoria_fotos)
-- ---------------------------------------------------------------------------
create table public.restaurante_fotos (
  id                uuid primary key default gen_random_uuid(),
  restaurante_id    uuid not null references public.restaurantes (id) on delete cascade,
  caminho           text not null,
  caminho_miniatura text not null,
  largura           int check (largura > 0),
  altura            int check (altura > 0),
  legenda           text,
  ordem             int not null default 0,
  capa              boolean not null default false,
  tecnica           public.tecnica_foto not null default 'celular',
  tecnica_obs       text,
  exif_data         timestamptz,
  -- Dona do arquivo no Storage ({enviada_por}/{ano}/{uuid}).
  enviada_por       uuid not null default auth.uid() references public.perfis (id),
  criado_em         timestamptz not null default now(),
  atualizado_em     timestamptz not null default now()
);

create index restaurante_fotos_restaurante_idx on public.restaurante_fotos (restaurante_id, ordem);
create unique index restaurante_fotos_capa_unica on public.restaurante_fotos (restaurante_id) where capa;

-- ---------------------------------------------------------------------------
-- fotos_descartadas: arquivos que saíram de um restaurante, à espera de sair do Storage
-- ---------------------------------------------------------------------------
create table public.fotos_descartadas (
  caminho        text primary key,
  descartada_em  timestamptz not null default now()
);

-- security definer: o cliente não tem insert na fila; só o gatilho põe arquivos nela.
create function public.descartar_foto_restaurante() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.fotos_descartadas (caminho)
  values (old.caminho), (old.caminho_miniatura)
  on conflict (caminho) do nothing;
  return old;
end $$;

revoke all on function public.descartar_foto_restaurante() from public, anon, authenticated;

create trigger descartar_foto
  after delete on public.restaurante_fotos
  for each row execute function public.descartar_foto_restaurante();

-- Qualquer uma das duas apaga do bucket o que está na fila (além da própria pasta).
create policy "fotos: apagar descartadas" on storage.objects
  for delete to authenticated
  using (bucket_id = 'fotos' and exists (select 1 from public.fotos_descartadas d where d.caminho = name));

-- ---------------------------------------------------------------------------
-- memorias.restaurante_origem_id ("Levar para o Acervo")
-- ---------------------------------------------------------------------------
alter table public.memorias
  add column restaurante_origem_id uuid references public.restaurantes (id) on delete set null;

create index memorias_restaurante_origem_idx on public.memorias (restaurante_origem_id) where restaurante_origem_id is not null;

-- ---------------------------------------------------------------------------
-- tombo e atualizado_em automáticos
-- ---------------------------------------------------------------------------
create trigger definir_tombo before insert on public.restaurantes for each row execute function public.definir_tombo('RE');

create trigger tocar before update on public.restaurantes           for each row execute function public.tocar_atualizado_em();
create trigger tocar before update on public.restaurante_avaliacoes for each row execute function public.tocar_atualizado_em();
create trigger tocar before update on public.restaurante_fotos      for each row execute function public.tocar_atualizado_em();

-- ---------------------------------------------------------------------------
-- Privilégios
-- ---------------------------------------------------------------------------
grant select, delete on public.restaurantes to authenticated;
grant insert (id, nome, onde, link_url, cozinhas, por_que, faixa_preco, aceita_vr, criado_por)
  on public.restaurantes to authenticated;
grant update (nome, onde, link_url, cozinhas, por_que, faixa_preco, aceita_vr, status, visitado_em, voltariamos)
  on public.restaurantes to authenticated;

grant select, delete on public.restaurante_avaliacoes to authenticated;
grant insert (id, restaurante_id, autora_id, ambiente, comida, custo_beneficio, prato_preferido, nota)
  on public.restaurante_avaliacoes to authenticated;
grant update (ambiente, comida, custo_beneficio, prato_preferido, nota) on public.restaurante_avaliacoes to authenticated;

grant select, delete on public.restaurante_fotos to authenticated;
grant insert (id, restaurante_id, caminho, caminho_miniatura, largura, altura, legenda, ordem, capa, tecnica, tecnica_obs, exif_data, enviada_por)
  on public.restaurante_fotos to authenticated;
grant update (legenda, ordem, capa, tecnica, tecnica_obs) on public.restaurante_fotos to authenticated;

grant select, delete on public.fotos_descartadas to authenticated;

-- Só na criação da peça (Levar para o Acervo); depois não muda.
grant insert (restaurante_origem_id) on public.memorias to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.restaurantes           enable row level security;
alter table public.restaurante_avaliacoes enable row level security;
alter table public.restaurante_fotos      enable row level security;
alter table public.fotos_descartadas      enable row level security;

-- restaurantes: sempre das duas.
create policy "restaurantes: leitura" on public.restaurantes
  for select to authenticated using (true);
create policy "restaurantes: inserir em nome próprio" on public.restaurantes
  for insert to authenticated with check (criado_por = (select auth.uid()));
create policy "restaurantes: as duas editam" on public.restaurantes
  for update to authenticated using (true) with check (true);
create policy "restaurantes: apagar o que é seu" on public.restaurantes
  for delete to authenticated using (criado_por = (select auth.uid()));

-- restaurante_avaliacoes: uma voz por autora.
create policy "avaliações: leitura" on public.restaurante_avaliacoes
  for select to authenticated using (true);
create policy "avaliações: inserir a própria" on public.restaurante_avaliacoes
  for insert to authenticated with check (autora_id = (select auth.uid()));
create policy "avaliações: editar a própria" on public.restaurante_avaliacoes
  for update to authenticated
  using (autora_id = (select auth.uid())) with check (autora_id = (select auth.uid()));
create policy "avaliações: apagar a própria" on public.restaurante_avaliacoes
  for delete to authenticated using (autora_id = (select auth.uid()));

-- restaurante_fotos: as duas mexem; cada uma só insere arquivos da própria pasta.
create policy "fotos de restaurante: leitura" on public.restaurante_fotos
  for select to authenticated using (true);
create policy "fotos de restaurante: inserir da própria pasta" on public.restaurante_fotos
  for insert to authenticated with check (
    enviada_por = (select auth.uid())
    and caminho like (select auth.uid())::text || '/%'
    and caminho_miniatura like (select auth.uid())::text || '/%'
  );
create policy "fotos de restaurante: as duas editam" on public.restaurante_fotos
  for update to authenticated using (true) with check (true);
create policy "fotos de restaurante: as duas tiram" on public.restaurante_fotos
  for delete to authenticated using (true);

-- fotos_descartadas: as duas leem e limpam a fila.
create policy "descartadas: leitura" on public.fotos_descartadas
  for select to authenticated using (true);
create policy "descartadas: limpar" on public.fotos_descartadas
  for delete to authenticated using (true);

-- ---------------------------------------------------------------------------
-- Fotos de um restaurante numa só transação (como salvar_fotos_memoria)
-- ---------------------------------------------------------------------------
-- Devolve os caminhos no Storage das fotos que saíram (já na fila fotos_descartadas),
-- para a server action removê-los do bucket e limpar a fila.
create function public.salvar_fotos_restaurante(p_restaurante_id uuid, p_fotos jsonb)
returns setof text
language plpgsql security invoker set search_path = '' as $$
declare
  v_capa int;
begin
  if jsonb_typeof(coalesce(p_fotos, 'null'::jsonb)) <> 'array' then
    raise exception 'fotos em formato inválido' using errcode = '22023';
  end if;
  if jsonb_array_length(p_fotos) > 30 then
    raise exception 'um restaurante guarda até 30 fotos' using errcode = '22023';
  end if;
  if not exists (select 1 from public.restaurantes where id = p_restaurante_id) then
    raise exception 'restaurante não encontrado' using errcode = 'P0002';
  end if;

  select coalesce(min(e.ordem), 1)::int into v_capa
  from jsonb_array_elements(p_fotos) with ordinality as e (valor, ordem)
  where (e.valor ->> 'capa')::boolean;

  -- 1. fotos que saíram da lista (o gatilho põe os arquivos na fila)
  return query
    with apagadas as (
      delete from public.restaurante_fotos f
      where f.restaurante_id = p_restaurante_id
        and f.id <> all (
          select (e.valor ->> 'id')::uuid
          from jsonb_array_elements(p_fotos) as e (valor)
          where e.valor ->> 'id' is not null
        )
      returning f.caminho, f.caminho_miniatura
    )
    select unnest(array[a.caminho, a.caminho_miniatura]) from apagadas a;

  -- 2. ninguém é capa por um instante (índice único parcial)
  update public.restaurante_fotos set capa = false where restaurante_id = p_restaurante_id and capa;

  -- 3. as que ficaram
  update public.restaurante_fotos f set
    ordem       = (e.ordem - 1)::int,
    capa        = e.ordem = v_capa,
    legenda     = nullif(btrim(e.valor ->> 'legenda'), ''),
    tecnica     = coalesce((e.valor ->> 'tecnica')::public.tecnica_foto, 'celular'),
    tecnica_obs = nullif(btrim(e.valor ->> 'tecnica_obs'), '')
  from jsonb_array_elements(p_fotos) with ordinality as e (valor, ordem)
  where f.restaurante_id = p_restaurante_id
    and e.valor ->> 'id' is not null
    and f.id = (e.valor ->> 'id')::uuid;

  -- 4. as novas (já enviadas ao Storage, na pasta de quem salva)
  insert into public.restaurante_fotos
    (restaurante_id, caminho, caminho_miniatura, largura, altura, legenda, ordem, capa, tecnica, tecnica_obs, exif_data, enviada_por)
  select
    p_restaurante_id,
    e.valor ->> 'caminho',
    e.valor ->> 'caminho_miniatura',
    (e.valor ->> 'largura')::int,
    (e.valor ->> 'altura')::int,
    nullif(btrim(e.valor ->> 'legenda'), ''),
    (e.ordem - 1)::int,
    e.ordem = v_capa,
    coalesce((e.valor ->> 'tecnica')::public.tecnica_foto, 'celular'),
    nullif(btrim(e.valor ->> 'tecnica_obs'), ''),
    (e.valor ->> 'exif_data')::timestamptz,
    (select auth.uid())
  from jsonb_array_elements(p_fotos) with ordinality as e (valor, ordem)
  where e.valor ->> 'id' is null;

  return;
end $$;

revoke all on function public.salvar_fotos_restaurante(uuid, jsonb) from public, anon;
grant execute on function public.salvar_fotos_restaurante(uuid, jsonb) to authenticated;
