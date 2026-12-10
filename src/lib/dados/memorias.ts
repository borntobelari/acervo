import "server-only";

import { GRADIENTES, TECNICAS_FOTO } from "@/lib/categorias";
import { obterPerfil } from "@/lib/sessao";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import type { Memoria, Voz } from "@/lib/tipos";
import { cacheLife, cacheTag } from "next/cache";

/** Tag das peças do Acervo: as ações que mudam memórias, notas ou fotos chamam updateTag com ela. */
export const TAG_MEMORIAS = "memorias";

/** Validade das URLs assinadas das fotos (bucket privado, seção 4.4). */
const VALIDADE_FOTO_S = 60 * 60;

const COLUNAS = `
  id, tombo, titulo, data, data_precisao, categoria, local, desejo_origem_id, criado_por,
  musica_titulo, musica_artista, musica_url,
  memoria_notas ( autora_id, texto, criado_em ),
  memoria_fotos ( caminho, caminho_miniatura, capa, ordem, tecnica, tecnica_obs )
`;

/**
 * Todas as peças do Acervo, da mais recente para a mais antiga, já no formato da interface:
 * autoria relativa a quem está logada ("eu" / "ela") e foto de capa com URL assinada.
 *
 * `use cache: private`: lê a sessão (cookies), roda na requisição e o resultado fica só no
 * navegador. O RLS garante que só contas autenticadas leiam.
 */
export async function listarMemorias(): Promise<Memoria[]> {
  "use cache: private";
  cacheTag(TAG_MEMORIAS);
  cacheLife("minutes");

  const perfil = await obterPerfil();
  if (!perfil) return [];

  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("memorias")
    .select(COLUNAS)
    .order("data", { ascending: false })
    .order("criado_em", { ascending: false });

  if (error) throw new Error("Não foi possível carregar o acervo agora.", { cause: error });

  const voz = (id: string): Voz => (id === perfil.id ? "eu" : "ela");

  // Capa: a marcada como capa ou, sem marcação, a primeira na ordem.
  const capas = data.map((m) => m.memoria_fotos.find((f) => f.capa) ?? [...m.memoria_fotos].sort((a, b) => a.ordem - b.ordem)[0] ?? null);

  const caminhos = capas.flatMap((f) => (f ? [f.caminho, f.caminho_miniatura] : []));
  const urls = new Map<string, string>();
  if (caminhos.length > 0) {
    const { data: assinadas } = await supabase.storage.from("fotos").createSignedUrls(caminhos, VALIDADE_FOTO_S);
    for (const a of assinadas ?? []) if (a.path && a.signedUrl) urls.set(a.path, a.signedUrl);
  }

  return data.map((m, i) => {
    const capa = capas[i];
    const n = Number(m.tombo.slice(-3)) || 1;
    return {
      id: m.id,
      tombo: m.tombo,
      titulo: m.titulo,
      data: m.data,
      precisao: m.data_precisao,
      categoria: m.categoria,
      local: m.local,
      tecnica: capa ? [TECNICAS_FOTO[capa.tecnica], capa.tecnica_obs].filter(Boolean).join(", ") : null,
      notas: [...m.memoria_notas]
        .sort((a, b) => a.criado_em.localeCompare(b.criado_em))
        .map((nota) => ({ autora: voz(nota.autora_id), texto: nota.texto })),
      musica: m.musica_titulo
        ? {
            titulo: m.musica_titulo,
            artista: m.musica_artista,
            // Só links web: nada de javascript: ou outros esquemas vindos do banco.
            url: m.musica_url && /^https?:\/\//i.test(m.musica_url) ? m.musica_url : null,
          }
        : null,
      criadoPor: voz(m.criado_por),
      desejoOrigemId: m.desejo_origem_id,
      gradiente: GRADIENTES[(n - 1) % GRADIENTES.length],
      imagem: capa ? (urls.get(capa.caminho) ?? null) : null,
      miniatura: capa ? (urls.get(capa.caminho_miniatura) ?? null) : null,
    };
  });
}
