import "server-only";

import { GRADIENTES, notaGeral } from "@/lib/categorias";
import { obterPerfil } from "@/lib/sessao";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import type { Autora, Avaliacao, FotoMemoria, Restaurante } from "@/lib/tipos";
import { cacheLife, cacheTag } from "next/cache";

/** Tag de "À mesa": as ações que mudam restaurantes, avaliações ou fotos chamam updateTag com ela. */
export const TAG_RESTAURANTES = "restaurantes";

/** Validade das URLs assinadas das fotos (bucket privado), como nas peças. */
const VALIDADE_FOTO_S = 60 * 60;

const COLUNAS = `
  id, tombo, nome, onde, link_url, cozinhas, por_que, faixa_preco, aceita_vr, status, visitado_em, voltariamos, criado_por,
  restaurante_avaliacoes ( autora_id, ambiente, comida, custo_beneficio, prato_preferido, nota, criado_em ),
  restaurante_fotos ( id, caminho, caminho_miniatura, largura, altura, legenda, capa, ordem, tecnica, tecnica_obs )
`;

/**
 * Restaurantes de "À mesa" na ordem de cadastro, no formato da interface: autoria relativa a
 * quem está logada, avaliações (a minha primeiro), nota geral calculada e fotos com URLs
 * assinadas. `use cache: private`, como as outras salas.
 */
export async function listarRestaurantes(): Promise<Restaurante[]> {
  "use cache: private";
  cacheTag(TAG_RESTAURANTES);
  cacheLife("minutes");

  const perfil = await obterPerfil();
  if (!perfil) return [];

  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.from("restaurantes").select(COLUNAS).order("criado_em", { ascending: true });

  if (error) throw new Error("Não foi possível abrir “À mesa” agora.", { cause: error });

  const voz = (id: string): Autora => (id === perfil.id ? "eu" : "ela");

  const caminhos = data.flatMap((r) => r.restaurante_fotos.flatMap((f) => [f.caminho, f.caminho_miniatura]));
  const urls = new Map<string, string>();
  if (caminhos.length > 0) {
    const { data: assinadas } = await supabase.storage.from("fotos").createSignedUrls(caminhos, VALIDADE_FOTO_S);
    for (const a of assinadas ?? []) if (a.path && a.signedUrl) urls.set(a.path, a.signedUrl);
  }

  return data.map((r) => {
    const fotos: FotoMemoria[] = [...r.restaurante_fotos]
      .sort((a, b) => a.ordem - b.ordem)
      .map((f) => ({
        id: f.id,
        imagem: urls.get(f.caminho) ?? null,
        miniatura: urls.get(f.caminho_miniatura) ?? null,
        largura: f.largura,
        altura: f.altura,
        legenda: f.legenda,
        tecnica: f.tecnica,
        tecnicaObs: f.tecnica_obs,
        capa: f.capa,
      }));
    const avaliacoes: Avaliacao[] = [...r.restaurante_avaliacoes]
      .map((a) => ({
        autora: voz(a.autora_id),
        ambiente: a.ambiente,
        comida: a.comida,
        custoBeneficio: a.custo_beneficio,
        pratoPreferido: a.prato_preferido,
        nota: a.nota,
      }))
      .sort((a, b) => (a.autora === b.autora ? 0 : a.autora === "eu" ? -1 : 1));
    const n = Number(r.tombo.slice(-3)) || 1;
    return {
      id: r.id,
      tombo: r.tombo,
      nome: r.nome,
      onde: r.onde,
      // Só links web: nada de javascript: ou outros esquemas vindos do banco.
      link: r.link_url && /^https?:\/\//i.test(r.link_url) ? r.link_url : null,
      cozinhas: r.cozinhas ?? [],
      porQue: r.por_que,
      faixaPreco: r.faixa_preco,
      aceitaVr: r.aceita_vr,
      status: r.status,
      visitadoEm: r.visitado_em,
      voltariamos: r.voltariamos,
      criadoPor: voz(r.criado_por),
      avaliacoes,
      notaGeral: notaGeral(avaliacoes),
      fotos,
      gradiente: GRADIENTES[(n - 1) % GRADIENTES.length],
    };
  });
}
