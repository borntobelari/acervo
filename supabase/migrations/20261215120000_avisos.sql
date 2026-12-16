-- Acervo: avisos no aparelho (push; CLAUDE.md, fase 9).
--
-- Resumo:
--   avisos_inscricoes   uma linha por aparelho em que alguém ligou os avisos (endpoint e
--                       chaves da Push API). Cada uma vê e apaga só as suas.
--   inscrever_aviso     liga os avisos deste aparelho em nome de quem está logada (troca a
--                       dona se o aparelho já estava inscrito em outra conta).
--   destinos_aviso      inscrições da outra: quem cria algo avisa a outra (nunca a si mesma).
--   descartar_inscricao tira uma inscrição que o serviço de push deu como encerrada (404/410).
--
-- O envio sai das server actions (src/lib/avisos/enviar.ts), com as chaves VAPID do servidor.

create table public.avisos_inscricoes (
  id         uuid primary key default gen_random_uuid(),
  perfil_id  uuid not null default auth.uid() references public.perfis (id) on delete cascade,
  endpoint   text not null unique check (endpoint ~* '^https://'),
  chave_p256dh text not null,
  chave_auth   text not null,
  criado_em  timestamptz not null default now()
);

create index avisos_inscricoes_perfil_idx on public.avisos_inscricoes (perfil_id);

-- ---------------------------------------------------------------------------
-- Privilégios e RLS: cada uma lê e apaga só as suas; inserir, só pela função.
-- ---------------------------------------------------------------------------
grant select, delete on public.avisos_inscricoes to authenticated;

alter table public.avisos_inscricoes enable row level security;

create policy "avisos: ver as próprias" on public.avisos_inscricoes
  for select to authenticated using (perfil_id = (select auth.uid()));
create policy "avisos: apagar as próprias" on public.avisos_inscricoes
  for delete to authenticated using (perfil_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- inscrever_aviso: upsert pelo endpoint em nome de quem está logada.
-- security definer: o mesmo aparelho pode ter estado inscrito na outra conta (trocou de
-- conta no mesmo celular); a linha passa para quem ligou agora.
-- ---------------------------------------------------------------------------
create function public.inscrever_aviso(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_eu uuid := (select auth.uid());
begin
  if v_eu is null then
    raise exception 'sem sessão' using errcode = '42501';
  end if;
  insert into public.avisos_inscricoes (perfil_id, endpoint, chave_p256dh, chave_auth)
  values (v_eu, p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update
    set perfil_id = excluded.perfil_id, chave_p256dh = excluded.chave_p256dh, chave_auth = excluded.chave_auth;
end $$;

revoke all on function public.inscrever_aviso(text, text, text) from public, anon;
grant execute on function public.inscrever_aviso(text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- destinos_aviso: aparelhos da outra (para quem a novidade vai).
-- ---------------------------------------------------------------------------
create function public.destinos_aviso()
returns table (endpoint text, chave_p256dh text, chave_auth text)
language sql stable security definer set search_path = '' as $$
  select i.endpoint, i.chave_p256dh, i.chave_auth
  from public.avisos_inscricoes i
  where (select auth.uid()) is not null
    and i.perfil_id <> (select auth.uid());
$$;

revoke all on function public.destinos_aviso() from public, anon;
grant execute on function public.destinos_aviso() to authenticated;

-- ---------------------------------------------------------------------------
-- descartar_inscricao: o serviço de push respondeu que o aparelho não existe mais
-- (app desinstalado, permissão retirada). Quem enviou limpa, mesmo sendo da outra.
-- ---------------------------------------------------------------------------
create function public.descartar_inscricao(p_endpoint text) returns void
language sql security definer set search_path = '' as $$
  delete from public.avisos_inscricoes
  where endpoint = p_endpoint and (select auth.uid()) is not null;
$$;

revoke all on function public.descartar_inscricao(text) from public, anon;
grant execute on function public.descartar_inscricao(text) to authenticated;
