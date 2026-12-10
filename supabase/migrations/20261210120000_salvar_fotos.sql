-- Acervo: fotos de uma peça numa só transação (docs/ACERVO.md, seção 4.4; Fase 4).
--
-- O formulário manda a lista final de fotos, na ordem de exibição:
--   fotos que já existem  { id, legenda?, tecnica?, tecnica_obs?, capa? }
--   fotos novas           { caminho, caminho_miniatura, largura?, altura?, exif_data?,
--                           legenda?, tecnica?, tecnica_obs?, capa? }
-- A função apaga as que saíram da lista, reordena, troca a capa (uma por peça) e insere
-- as novas. Devolve os caminhos no Storage das fotos apagadas (principal e _thumb), para
-- a server action removê-los do bucket.
--
-- security invoker: RLS e privilégios por coluna continuam valendo (só quem registrou
-- a peça mexe nas fotos, e só com arquivos da própria pasta).

create function public.salvar_fotos_memoria(p_memoria_id uuid, p_fotos jsonb)
returns setof text
language plpgsql security invoker set search_path = '' as $$
declare
  v_capa int;
begin
  if jsonb_typeof(coalesce(p_fotos, 'null'::jsonb)) <> 'array' then
    raise exception 'fotos em formato inválido' using errcode = '22023';
  end if;

  -- O RLS já barraria; a checagem explícita deixa o erro claro (e evita "sucesso" sem efeito).
  if not exists (
    select 1 from public.memorias where id = p_memoria_id and criado_por = (select auth.uid())
  ) then
    raise exception 'só quem registrou a peça mexe nas fotos' using errcode = '42501';
  end if;

  -- Capa: a marcada na lista ou, sem marcação, a primeira.
  select coalesce(min(e.ordem), 1)::int into v_capa
  from jsonb_array_elements(p_fotos) with ordinality as e (valor, ordem)
  where (e.valor ->> 'capa')::boolean;

  -- 1. fotos que saíram da lista
  return query
    with apagadas as (
      delete from public.memoria_fotos f
      where f.memoria_id = p_memoria_id
        and f.id <> all (
          select (e.valor ->> 'id')::uuid
          from jsonb_array_elements(p_fotos) as e (valor)
          where e.valor ->> 'id' is not null
        )
      returning f.caminho, f.caminho_miniatura
    )
    select unnest(array[a.caminho, a.caminho_miniatura]) from apagadas a;

  -- 2. ninguém é capa por um instante (índice único parcial: uma capa por peça)
  update public.memoria_fotos set capa = false where memoria_id = p_memoria_id and capa;

  -- 3. as que ficaram: ordem, capa, legenda e técnica
  update public.memoria_fotos f set
    ordem       = (e.ordem - 1)::int,
    capa        = e.ordem = v_capa,
    legenda     = nullif(btrim(e.valor ->> 'legenda'), ''),
    tecnica     = coalesce((e.valor ->> 'tecnica')::public.tecnica_foto, 'celular'),
    tecnica_obs = nullif(btrim(e.valor ->> 'tecnica_obs'), '')
  from jsonb_array_elements(p_fotos) with ordinality as e (valor, ordem)
  where f.memoria_id = p_memoria_id
    and e.valor ->> 'id' is not null
    and f.id = (e.valor ->> 'id')::uuid;

  -- 4. as novas (já enviadas ao Storage pelo navegador)
  insert into public.memoria_fotos
    (memoria_id, caminho, caminho_miniatura, largura, altura, legenda, ordem, capa, tecnica, tecnica_obs, exif_data)
  select
    p_memoria_id,
    e.valor ->> 'caminho',
    e.valor ->> 'caminho_miniatura',
    (e.valor ->> 'largura')::int,
    (e.valor ->> 'altura')::int,
    nullif(btrim(e.valor ->> 'legenda'), ''),
    (e.ordem - 1)::int,
    e.ordem = v_capa,
    coalesce((e.valor ->> 'tecnica')::public.tecnica_foto, 'celular'),
    nullif(btrim(e.valor ->> 'tecnica_obs'), ''),
    (e.valor ->> 'exif_data')::timestamptz
  from jsonb_array_elements(p_fotos) with ordinality as e (valor, ordem)
  where e.valor ->> 'id' is null;

  return;
end $$;

revoke all on function public.salvar_fotos_memoria(uuid, jsonb) from public, anon;
grant execute on function public.salvar_fotos_memoria(uuid, jsonb) to authenticated;
