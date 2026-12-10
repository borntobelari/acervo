-- Acervo: "Vivemos isso!" (docs/ACERVO.md, seções 2.5 e 3.2).
--
-- Numa única transação: cria a memória (AC- novo) vinculada ao desejo pelo
-- desejo_origem_id, guarda a nota de quem confirmou e as fotos já enviadas ao
-- Storage, e marca o desejo como vivido. Qualquer uma das duas pode chamar.
--
-- p_fotos: array JSON de objetos
--   { caminho, caminho_miniatura, largura?, altura?, legenda?, tecnica?, tecnica_obs?, exif_data? }
-- na ordem de exibição; a primeira vira capa.
-- p_categoria: quando a primeira tag não mapeia (show/museu/viagem/restaurante),
-- a interface pergunta e envia aqui. Sem ela, cai em "outros".

create function public.marcar_vivido(
  p_desejo_id uuid,
  p_data      date,
  p_nota      text default null,
  p_fotos     jsonb default '[]'::jsonb,
  p_categoria public.categoria_memoria default null
) returns public.memorias
language plpgsql security definer set search_path = '' as $$
declare
  v_uid       uuid := auth.uid();
  v_desejo    public.desejos;
  v_categoria public.categoria_memoria;
  v_memoria   public.memorias;
begin
  if v_uid is null then
    raise exception 'é preciso entrar para registrar' using errcode = '42501';
  end if;
  if p_data is null then
    raise exception 'informe a data' using errcode = '22023';
  end if;
  if jsonb_typeof(coalesce(p_fotos, '[]'::jsonb)) <> 'array' then
    raise exception 'fotos em formato inválido' using errcode = '22023';
  end if;

  select * into v_desejo from public.desejos where id = p_desejo_id for update;
  if not found then
    raise exception 'desejo não encontrado' using errcode = 'P0002';
  end if;
  if v_desejo.status = 'vivido' then
    raise exception 'este desejo já foi vivido' using errcode = '23505';
  end if;

  v_categoria := coalesce(
    p_categoria,
    case lower(v_desejo.tags[1])
      when 'show'        then 'show'::public.categoria_memoria
      when 'museu'       then 'museu'::public.categoria_memoria
      when 'viagem'      then 'viagem'::public.categoria_memoria
      when 'restaurante' then 'restaurante'::public.categoria_memoria
      else 'outros'::public.categoria_memoria
    end
  );

  insert into public.memorias (titulo, data, categoria, local, desejo_origem_id, criado_por)
  values (v_desejo.titulo, p_data, v_categoria, v_desejo.onde, v_desejo.id, v_uid)
  returning * into v_memoria;

  if nullif(btrim(p_nota), '') is not null then
    insert into public.memoria_notas (memoria_id, autora_id, texto)
    values (v_memoria.id, v_uid, btrim(p_nota));
  end if;

  insert into public.memoria_fotos
    (memoria_id, caminho, caminho_miniatura, largura, altura, legenda, ordem, capa, tecnica, tecnica_obs, exif_data)
  select
    v_memoria.id,
    f.valor ->> 'caminho',
    f.valor ->> 'caminho_miniatura',
    (f.valor ->> 'largura')::int,
    (f.valor ->> 'altura')::int,
    nullif(btrim(f.valor ->> 'legenda'), ''),
    (f.ordem - 1)::int,
    f.ordem = 1,
    coalesce((f.valor ->> 'tecnica')::public.tecnica_foto, 'celular'),
    nullif(btrim(f.valor ->> 'tecnica_obs'), ''),
    (f.valor ->> 'exif_data')::timestamptz
  from jsonb_array_elements(coalesce(p_fotos, '[]'::jsonb)) with ordinality as f (valor, ordem);

  -- Só arquivos da própria pasta no Storage (mesma regra do RLS de memoria_fotos).
  if exists (
    select 1 from public.memoria_fotos
    where memoria_id = v_memoria.id
      and (caminho not like v_uid::text || '/%' or caminho_miniatura not like v_uid::text || '/%')
  ) then
    raise exception 'foto fora da pasta de quem registrou' using errcode = '42501';
  end if;

  update public.desejos set status = 'vivido', vivido_em = now() where id = v_desejo.id;

  return v_memoria;
end $$;

revoke all on function public.marcar_vivido(uuid, date, text, jsonb, public.categoria_memoria) from public, anon;
grant execute on function public.marcar_vivido(uuid, date, text, jsonb, public.categoria_memoria) to authenticated;
