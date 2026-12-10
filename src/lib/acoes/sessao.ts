"use server";

import { destinoSeguro } from "@/lib/rotas";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { redirect } from "next/navigation";
import { z } from "zod";

export interface EstadoEntrada {
  erro: string | null;
  /** Campo com problema, para o aria-invalid. */
  campo: "email" | "senha" | null;
  /** Devolvido para o campo não esvaziar depois de um erro. */
  email: string;
}

const esquema = z.object({
  email: z.string().trim().pipe(z.email({ error: "Confira o e-mail: parece incompleto." })),
  senha: z.string().min(1, { error: "Digite a senha." }),
  de: z.string().optional(),
});

export async function entrar(_anterior: EstadoEntrada, formData: FormData): Promise<EstadoEntrada> {
  const email = String(formData.get("email") ?? "").trim();
  const dados = esquema.safeParse({
    email,
    senha: String(formData.get("senha") ?? ""),
    de: formData.get("de") ?? undefined,
  });

  if (!dados.success) {
    const problema = dados.error.issues[0];
    const campo = problema?.path[0] === "senha" ? "senha" : "email";
    return { erro: problema?.message ?? "Confira os campos.", campo, email };
  }

  const supabase = await criarClienteServidor();
  const { error } = await supabase.auth.signInWithPassword({ email: dados.data.email, password: dados.data.senha });

  if (error) {
    if (error.code === "over_request_rate_limit" || error.status === 429)
      return { erro: "Muitas tentativas seguidas. Espere um pouco e tente de novo.", campo: null, email };
    if (error.code === "invalid_credentials" || error.status === 400)
      return { erro: "E-mail ou senha não conferem. Tente de novo.", campo: "senha", email };
    return { erro: "Não foi possível entrar agora. Confira a conexão e tente de novo.", campo: null, email };
  }

  // Fora de try/catch: redirect interrompe a ação lançando um erro de controle.
  redirect(destinoSeguro(dados.data.de));
}

export async function sair() {
  const supabase = await criarClienteServidor();
  await supabase.auth.signOut();
  redirect("/entrar");
}
