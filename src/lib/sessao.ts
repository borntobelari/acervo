import "server-only";

import { cacheLife } from "next/cache";
import { redirect } from "next/navigation";
import { criarClienteServidor } from "./supabase/servidor";

/** O que o app precisa saber de quem está logada (sem e-mail nem token). */
export interface Perfil {
  id: string;
  nome: string;
}

/**
 * Perfil de quem está logada, ou null sem sessão.
 * `use cache: private`: lê cookies, roda na requisição (fora do shell estático)
 * e o resultado fica só no navegador, nunca num cache do servidor.
 */
export async function obterPerfil(): Promise<Perfil | null> {
  "use cache: private";
  cacheLife("minutes");

  const supabase = await criarClienteServidor();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) return null;

  const { data: perfil } = await supabase.from("perfis").select("id, nome").eq("id", id).maybeSingle();
  if (perfil) return perfil;

  // O gatilho do banco cria o perfil junto com a conta; isto é só um fallback.
  const email = typeof data.claims.email === "string" ? data.claims.email : "";
  return { id, nome: email.split("@")[0] || "sem nome" };
}

/** Para Server Components e Server Actions que só fazem sentido com sessão. */
export async function exigirPerfil(): Promise<Perfil> {
  const perfil = await obterPerfil();
  if (!perfil) redirect("/entrar");
  return perfil;
}
