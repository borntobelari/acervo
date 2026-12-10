-- Acervo: Desejos e o vínculo desejo ↔ peça (docs/ACERVO.md, seções 2.4 e 2.5; Fase 6).
--
-- Regra do vínculo: um desejo "vivido" sempre tem a peça que nasceu dele
-- (memorias.desejo_origem_id, único). As três partes abaixo mantêm isso:
--   1. marcar_vivido cria a peça e marca o desejo numa transação (agora respeitando
--      a capa escolhida no formulário, como salvar_fotos_memoria);
--   2. apagar a peça devolve o desejo à lista (desfazer o "Vivemos isso!");
--   3. desejo vivido não se apaga: para desfazer, apaga-se a peça (e aí o desejo volta).

-- ---------------------------------------------------------------------------
-- 1. "Vivemos isso!" (mesma assinatura; substitui a versão da Fase 2)
-- ---------------------------------------------------------------------------
-- p_fotos: array JSON de fotos novas, já enviadas ao Storage, na ordem de exibição:
--   { caminho, caminho_miniatura, largura?, altura?, legenda?, tecnica?, tecnica_obs?, exif_data?, capa? }
-- Capa: a marcada (capa = true) ou, sem marcação, a primeira.
create or replace function public.marcar_vivido(
  p_desejo_id uuid,
  p_data      date,
  p_nota      text default null,
  p_fotos     jsonb default '[]'::jsonb,
  p_categoria public.categoria_memoria default null
) returns public.memorias
language plpgsql security definer set search_path = '' as $$
declare
  v_uid       uuid := auth.uid();
  v_fotos     jsonb := coalesce(p_fotos, '[]'::jsonb);
  v_desejo    public.desejos;
  v_categoria public.categoria_memoria;
  v_memoria   public.memorias;
  v_capa      int;
begin
  if v_uid is null then
    raise exception 'é preciso entrar para registrar' using errcode = '42501';
  end if;
  if p_data is null then
    raise exception 'informe a data' using errcode = '22023';
  end if;
  if jsonb_typeof(v_fotos) <> 'array' then
    raise exception 'fotos em formato inválido' using errcode = '22023';
  end if;
  if jsonb_array_length(v_fotos) > 30 then
    raise exception 'uma peça guarda até 30 fotos' using errcode = '22023';
  end if;

  -- Trava a linha: dois cliques (ou as duas ao mesmo tempo) não criam duas peças.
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

  select coalesce(min(e.ordem), 1)::int into v_capa
  from jsonb_array_elements(v_fotos) with ordinality as e (valor, ordem)
  where (e.valor ->> 'capa')::boolean;

  insert into public.memoria_fotos
    (memoria_id, caminho, caminho_miniatura, largura, altura, legenda, ordem, capa, tecnica, tecnica_obs, exif_data)
  select
    v_memoria.id,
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
  from jsonb_array_elements(v_fotos) with ordinality as e (valor, ordem);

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

-- ---------------------------------------------------------------------------
-- 2. Desfazer o "Vivemos isso!": apagar a peça devolve o desejo à lista
-- ---------------------------------------------------------------------------
-- security definer: quem apaga a peça pode não ser quem criou o desejo, e vivido_em
-- não tem grant de update. Roda na mesma transação do delete. O status volta sempre
-- para "desejado" (só desejos não vividos podem ser marcados); o tombo AC- não volta.
create function public.desfazer_vivido() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.desejo_origem_id is not null then
    update public.desejos
       set status = 'desejado', vivido_em = null
     where id = old.desejo_origem_id and status = 'vivido';
  end if;
  return old;
end $$;

revoke all on function public.desfazer_vivido() from public, anon, authenticated;

create trigger desfazer_vivido
  after delete on public.memorias
  for each row execute function public.desfazer_vivido();

-- ---------------------------------------------------------------------------
-- 3. Desejo vivido não se apaga (a peça perderia o carimbo e a origem)
-- ---------------------------------------------------------------------------
drop policy "desejos: apagar o que é seu" on public.desejos;
create policy "desejos: apagar o que é seu, se ainda não vivido" on public.desejos
  for delete to authenticated
  using (criado_por = (select auth.uid()) and status <> 'vivido');
