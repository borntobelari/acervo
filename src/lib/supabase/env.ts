import { z } from "zod";

/*
  Variáveis públicas do Supabase (docs/ACERVO.md, seção 4.1).
  Lidas sob demanda (não no carregamento do módulo) para o build não depender delas.
  As NEXT_PUBLIC_* precisam ser acessadas literalmente para o Next embuti-las no cliente.
  A SUPABASE_SERVICE_ROLE_KEY nunca passa por aqui: é só de servidor e o app não a usa no navegador.
*/
const esquema = z.object({
  url: z.url({ error: "NEXT_PUBLIC_SUPABASE_URL ausente ou inválida (confira o .env.local)" }),
  chaveAnonima: z.string({ error: "NEXT_PUBLIC_SUPABASE_ANON_KEY ausente (confira o .env.local)" }).min(1),
});

export function envSupabase() {
  return esquema.parse({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    chaveAnonima: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
}
