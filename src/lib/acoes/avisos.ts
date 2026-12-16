"use server";

import { exigirPerfil } from "@/lib/sessao";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { z } from "zod";

/*
  Ligar e desligar os avisos deste aparelho (CLAUDE.md, fase 9). A inscrição vem da Push API
  do navegador (PushSubscription.toJSON()); cada aparelho é uma linha em avisos_inscricoes.
*/

const esquema = z.object({
  endpoint: z.url({ protocol: /^https$/ }).max(2000),
  keys: z.object({
    p256dh: z.string().min(1).max(200),
    auth: z.string().min(1).max(100),
  }),
});

export type ResultadoAvisos = { ok: true } | { ok: false; erro: string };

const ERRO = "Não foi possível mudar os avisos agora. Confira a conexão e tente de novo.";

/** Liga (ou confirma) os avisos deste aparelho em nome de quem está logada. */
export async function ligarAvisos(inscricao: unknown): Promise<ResultadoAvisos> {
  await exigirPerfil();
  const dados = esquema.safeParse(inscricao);
  if (!dados.success) return { ok: false, erro: "Este aparelho não aceitou os avisos. Tente de novo." };

  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("inscrever_aviso", {
    p_endpoint: dados.data.endpoint,
    p_p256dh: dados.data.keys.p256dh,
    p_auth: dados.data.keys.auth,
  });
  return error ? { ok: false, erro: ERRO } : { ok: true };
}

/** Desliga os avisos deste aparelho (só a própria inscrição; o RLS garante). */
export async function desligarAvisos(endpoint: string): Promise<ResultadoAvisos> {
  await exigirPerfil();
  const valido = z.string().min(1).max(2000).safeParse(endpoint);
  if (!valido.success) return { ok: true };

  const supabase = await criarClienteServidor();
  const { error } = await supabase.from("avisos_inscricoes").delete().eq("endpoint", valido.data);
  return error ? { ok: false, erro: ERRO } : { ok: true };
}
