import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./banco.types";
import { envSupabase } from "./env";

/**
 * Cliente do Supabase para Server Components, Server Actions e Route Handlers.
 * A sessão vem dos cookies (@supabase/ssr). Criar um por requisição, nunca global.
 */
export async function criarClienteServidor() {
  const { url, chaveAnonima } = envSupabase();
  const loja = await cookies();

  return createServerClient<Database>(url, chaveAnonima, {
    cookies: {
      getAll: () => loja.getAll(),
      setAll(lista) {
        try {
          for (const { name, value, options } of lista) loja.set(name, value, options);
        } catch {
          // Server Components não podem gravar cookies. Sem problema: o proxy
          // (src/proxy.ts) renova a sessão a cada requisição.
        }
      },
    },
  });
}
