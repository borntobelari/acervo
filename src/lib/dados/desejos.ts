import "server-only";

import { obterPerfil } from "@/lib/sessao";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import type { Autora, Desejo } from "@/lib/tipos";
import { cacheLife, cacheTag } from "next/cache";

/**
 * Tag dos Desejos: as ações que criam, editam, apagam ou marcam desejos como vividos
 * chamam updateTag com ela (e apagar uma peça nascida de um desejo também).
 */
export const TAG_DESEJOS = "desejos";

/**
 * Lista de desejos na ordem de cadastro (o tombo DE- acompanha), no formato da interface:
 * dono e autoria relativos a quem está logada ("eu" / "ela"; dono nulo = das duas).
 * A peça nascida de um desejo vivido é derivada no cliente (memorias.desejo_origem_id).
 *
 * `use cache: private`: lê a sessão (cookies), roda na requisição e o resultado fica só no
 * navegador. Erros não entram no cache: "Tentar de novo" busca outra vez.
 */
export async function listarDesejos(): Promise<Desejo[]> {
  "use cache: private";
  cacheTag(TAG_DESEJOS);
  cacheLife("minutes");

  const perfil = await obterPerfil();
  if (!perfil) return [];

  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("desejos")
    .select("id, tombo, titulo, dono_id, categoria, tags, por_que, onde, status, criado_por")
    .order("criado_em", { ascending: true });

  if (error) throw new Error("Não foi possível abrir a lista de desejos agora.", { cause: error });

  const voz = (id: string): Autora => (id === perfil.id ? "eu" : "ela");

  return data.map((d) => ({
    id: d.id,
    tombo: d.tombo,
    titulo: d.titulo,
    dono: d.dono_id ? voz(d.dono_id) : null,
    categoria: d.categoria,
    tags: d.tags ?? [],
    porQue: d.por_que,
    onde: d.onde,
    status: d.status,
    criadoPor: voz(d.criado_por),
  }));
}
