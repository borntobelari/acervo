import "server-only";

import { obterPerfil } from "@/lib/sessao";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import type { Escrito } from "@/lib/tipos";
import { cacheLife, cacheTag } from "next/cache";

/** Tag dos Escritos: as ações que criam, editam ou apagam textos chamam updateTag com ela. */
export const TAG_ESCRITOS = "escritos";

/**
 * Textos da biblioteca, do mais recente para o mais antigo, no formato da interface:
 * autoria relativa a quem está logada ("eu" / "ela") e o nome de cada autora.
 * Rascunhos da outra nunca chegam aqui: o RLS só entrega publicados ou os da própria autora.
 *
 * `use cache: private`: lê a sessão (cookies), roda na requisição e o resultado fica só no
 * navegador. Erros não entram no cache: "Tentar de novo" busca outra vez.
 */
export async function listarEscritos(): Promise<Escrito[]> {
  "use cache: private";
  cacheTag(TAG_ESCRITOS);
  cacheLife("minutes");

  const perfil = await obterPerfil();
  if (!perfil) return [];

  const supabase = await criarClienteServidor();
  const [escritos, perfis] = await Promise.all([
    supabase
      .from("escritos")
      .select("id, tombo, titulo, tipo, corpo, epigrafe, data_escrita, autora_id, status, criado_em")
      .order("data_escrita", { ascending: false, nullsFirst: false })
      .order("criado_em", { ascending: false }),
    supabase.from("perfis").select("id, nome"),
  ]);

  if (escritos.error) throw new Error("Não foi possível abrir a biblioteca agora.", { cause: escritos.error });
  const nomes = new Map((perfis.data ?? []).map((p) => [p.id, p.nome]));

  return escritos.data.map((e) => ({
    id: e.id,
    tombo: e.tombo,
    titulo: e.titulo,
    tipo: e.tipo,
    corpo: e.corpo,
    epigrafe: e.epigrafe,
    // Sem data de escrita, vale o dia do registro.
    dataEscrita: e.data_escrita ?? e.criado_em.slice(0, 10),
    autora: e.autora_id === perfil.id ? "eu" : "ela",
    autoraNome: nomes.get(e.autora_id) ?? "",
    status: e.status,
  }));
}
