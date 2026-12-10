import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./banco.types";
import { envSupabase } from "./env";

/**
 * Cliente do Supabase para o navegador (upload de fotos no Storage, na Fase 4).
 * Mutações de dados passam por server actions; este cliente é só para o que precisa
 * acontecer no aparelho. @supabase/ssr reaproveita a mesma instância entre chamadas.
 */
export function criarClienteNavegador() {
  const { url, chaveAnonima } = envSupabase();
  return createBrowserClient<Database>(url, chaveAnonima);
}
