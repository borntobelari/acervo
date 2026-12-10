-- Acervo: desejo "das duas" é editável pelas duas (Fase 6).
--
-- Regra de edição de desejos:
--   "meu" / "dela" (dono_id preenchido)  só quem cadastrou edita;
--   "das duas" (dono_id nulo)            as duas editam.
-- Apagar continua só com quem cadastrou (e só se ainda não vivido).
--
-- O with check vale para a linha depois do update: quem não cadastrou só salva se o
-- desejo continuar "das duas" (não consegue passá-lo para "meu"/"dela" e perder ou
-- tirar o acesso da outra). Quem cadastrou muda o "de quem" à vontade.

drop policy "desejos: editar o que é seu" on public.desejos;
create policy "desejos: editar o que é seu ou das duas" on public.desejos
  for update to authenticated
  using (criado_por = (select auth.uid()) or dono_id is null)
  with check (criado_por = (select auth.uid()) or dono_id is null);
