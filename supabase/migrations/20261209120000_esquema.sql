-- Acervo: esquema inicial (docs/ACERVO.md, seção 3).
-- Convenções: uuid como chave, criado_em/atualizado_em em todas as tabelas,
-- nomes em português, enums em minúsculas sem acento.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.categoria_memoria as enum ('show', 'museu', 'restaurante', 'viagem', 'selfie', 'outros');
create type public.precisao_data     as enum ('dia', 'mes', 'ano');
create type public.tecnica_foto      as enum ('celular', 'analogica', 'print', 'outra');
create type public.tipo_escrito      as enum ('poema', 'carta', 'letra', 'bilhete', 'texto');
create type public.status_escrito    as enum ('rascunho', 'publicado');
create type public.categoria_desejo  as enum ('objeto', 'experiencia');
create type public.status_desejo     as enum ('desejado', 'planejando', 'vivido');

-- ---------------------------------------------------------------------------
-- Utilitários
-- ---------------------------------------------------------------------------

-- Mantém atualizado_em em dia em qualquer update.
create function public.tocar_atualizado_em() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

-- Nº de tombo: SERIE-AAAA.NNN, por ordem de cadastro dentro do ano de registro.
create table public.tombo_contadores (
  serie  text not null check (serie in ('AC', 'ES', 'DE')),
  ano    int  not null,
  ultimo int  not null default 0,
  primary key (serie, ano)
);

create function public.proximo_tombo(p_serie text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_ano int := extract(year from now() at time zone 'America/Sao_Paulo');
  v_n   int;
begin
  insert into public.tombo_contadores (serie, ano, ultimo) values (p_serie, v_ano, 1)
  on conflict (serie, ano) do update set ultimo = public.tombo_contadores.ultimo + 1
  returning ultimo into v_n;
  return p_serie || '-' || v_ano || '.' || lpad(v_n::text, 3, '0');
end $$;

-- O tombo é sempre atribuído pelo banco, num gatilho (o cliente nunca escolhe o número).
-- Gatilhos não exigem EXECUTE de quem insere, então proximo_tombo fica fora da API.
create function public.definir_tombo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.tombo := public.proximo_tombo(tg_argv[0]);
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- perfis (uma linha por conta; só existem duas)
-- ---------------------------------------------------------------------------
create table public.perfis (
  id             uuid primary key references auth.users (id) on delete cascade,
  nome           text not null check (length(btrim(nome)) > 0),
  -- Uso interno. Nunca verde (regra do projeto, validada na aplicação).
  cor_assinatura text check (cor_assinatura ~ '^#[0-9A-Fa-f]{6}$'),
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now()
);

-- Cria o perfil quando a conta é cadastrada no painel do Supabase.
-- O nome vem de user_metadata.nome (ou da parte local do e-mail) e pode ser trocado depois.
create function public.criar_perfil_da_conta() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfis (id, nome)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'nome'), ''), split_part(new.email, '@', 1), 'sem nome')
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger ao_criar_conta
  after insert on auth.users
  for each row execute function public.criar_perfil_da_conta();

-- ---------------------------------------------------------------------------
-- desejos (tombo DE-)
-- Criada antes de memorias: a memória aponta para o desejo de origem,
-- e a "memória gerada" do desejo é derivada (sem chave circular).
-- ---------------------------------------------------------------------------
create table public.desejos (
  id             uuid primary key default gen_random_uuid(),
  tombo          text not null unique,
  titulo         text not null check (length(btrim(titulo)) > 0),
  -- nulo = das duas
  dono_id        uuid references public.perfis (id) on delete set null,
  categoria      public.categoria_desejo not null,
  tags           text[] not null default '{}',
  por_que        text,
  link_url       text,
  imagem_caminho text,
  quando         date,
  onde           text,
  status         public.status_desejo not null default 'desejado',
  vivido_em      timestamptz,
  criado_por     uuid not null default auth.uid() references public.perfis (id),
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  -- "vivido" só com data, e só pelo marcar_vivido (vivido_em não é editável pelo cliente).
  constraint desejos_vivido_com_data check ((status = 'vivido') = (vivido_em is not null))
);

-- ---------------------------------------------------------------------------
-- memorias (peças do Acervo, tombo AC-)
-- ---------------------------------------------------------------------------
create table public.memorias (
  id               uuid primary key default gen_random_uuid(),
  tombo            text not null unique,
  titulo           text not null check (length(btrim(titulo)) > 0),
  data             date not null,
  data_precisao    public.precisao_data not null default 'dia',
  categoria        public.categoria_memoria not null,
  local            text,
  musica_titulo    text,
  musica_artista   text,
  musica_url       text,
  desejo_origem_id uuid unique references public.desejos (id) on delete set null,
  criado_por       uuid not null default auth.uid() references public.perfis (id),
  criado_em        timestamptz not null default now(),
  atualizado_em    timestamptz not null default now()
);

create index memorias_data_idx on public.memorias (data desc, criado_em desc);

-- ---------------------------------------------------------------------------
-- memoria_fotos (1 a N por memória)
-- ---------------------------------------------------------------------------
create table public.memoria_fotos (
  id                uuid primary key default gen_random_uuid(),
  memoria_id        uuid not null references public.memorias (id) on delete cascade,
  caminho           text not null,
  caminho_miniatura text not null,
  largura           int check (largura > 0),
  altura            int check (altura > 0),
  legenda           text,
  ordem             int not null default 0,
  capa              boolean not null default false,
  tecnica           public.tecnica_foto not null default 'celular',
  tecnica_obs       text,
  -- Data lida do EXIF, só para sugerir a data da memória.
  exif_data         timestamptz,
  criado_em         timestamptz not null default now(),
  atualizado_em     timestamptz not null default now()
);

create index memoria_fotos_memoria_idx on public.memoria_fotos (memoria_id, ordem);
-- Uma capa por memória.
create unique index memoria_fotos_capa_unica on public.memoria_fotos (memoria_id) where capa;

-- ---------------------------------------------------------------------------
-- memoria_notas (duas vozes: no máximo uma nota por autora em cada peça)
-- ---------------------------------------------------------------------------
create table public.memoria_notas (
  id            uuid primary key default gen_random_uuid(),
  memoria_id    uuid not null references public.memorias (id) on delete cascade,
  autora_id     uuid not null default auth.uid() references public.perfis (id) on delete cascade,
  texto         text not null check (length(btrim(texto)) > 0),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (memoria_id, autora_id)
);

-- ---------------------------------------------------------------------------
-- escritos (tombo ES-)
-- ---------------------------------------------------------------------------
create table public.escritos (
  id            uuid primary key default gen_random_uuid(),
  tombo         text not null unique,
  titulo        text not null check (length(btrim(titulo)) > 0),
  tipo          public.tipo_escrito not null,
  -- Preserva quebras e estrofes; renderizar com white-space: pre-wrap.
  corpo         text not null check (length(btrim(corpo)) > 0),
  epigrafe      text,
  data_escrita  date default (now() at time zone 'America/Sao_Paulo')::date,
  autora_id     uuid not null default auth.uid() references public.perfis (id),
  status        public.status_escrito not null default 'rascunho',
  memoria_id    uuid references public.memorias (id) on delete set null,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index escritos_autora_idx on public.escritos (autora_id, status);

-- ---------------------------------------------------------------------------
-- tombo automático (AC-, ES-, DE-)
-- ---------------------------------------------------------------------------
create trigger definir_tombo before insert on public.memorias for each row execute function public.definir_tombo('AC');
create trigger definir_tombo before insert on public.escritos for each row execute function public.definir_tombo('ES');
create trigger definir_tombo before insert on public.desejos  for each row execute function public.definir_tombo('DE');

-- ---------------------------------------------------------------------------
-- atualizado_em automático
-- ---------------------------------------------------------------------------
create trigger tocar before update on public.perfis        for each row execute function public.tocar_atualizado_em();
create trigger tocar before update on public.desejos       for each row execute function public.tocar_atualizado_em();
create trigger tocar before update on public.memorias      for each row execute function public.tocar_atualizado_em();
create trigger tocar before update on public.memoria_fotos for each row execute function public.tocar_atualizado_em();
create trigger tocar before update on public.memoria_notas for each row execute function public.tocar_atualizado_em();
create trigger tocar before update on public.escritos      for each row execute function public.tocar_atualizado_em();
