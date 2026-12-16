"use server";

import { avisarOutra } from "@/lib/avisos/enviar";
import { avisoAvaliou, avisoPecaNova, avisoRestaurante, avisoVisitado } from "@/lib/avisos/textos";
import { mediaAvaliacao } from "@/lib/categorias";
import { TAG_MEMORIAS } from "@/lib/dados/memorias";
import { TAG_RESTAURANTES } from "@/lib/dados/restaurantes";
import { exigirPerfil, type Perfil } from "@/lib/sessao";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { updateTag } from "next/cache";
import { z } from "zod";
import { ERRO_APAGAR, ERRO_CONEXAO, primeiroProblema, texto, type ResultadoApagar } from "./comum";
import {
  caminhosValidos, esquemaFoto, esquemaFotoNova, fotoParaBanco, MAX_FOTOS,
  type EntradaFotoExistente, type EntradaFotoNova, type FotoValidada,
} from "./fotos";

/*
  "À mesa" (CLAUDE.md, fase 8). Restaurantes são sempre das duas: as duas editam, só quem
  cadastrou apaga. Avaliação: uma por autora, cada uma mexe só na sua. Fotos: as duas põem
  e tiram; o arquivo fica na pasta de quem enviou e, ao sair, entra na fila
  fotos_descartadas (que qualquer uma das duas pode limpar do Storage).
*/

type Cliente = Awaited<ReturnType<typeof criarClienteServidor>>;

// ---------------------------------------------------------------------------
// Esquemas
// ---------------------------------------------------------------------------

/** "Japonesa, #café,, japonesa" → ["japonesa", "café"]. */
const etiquetas = z
  .string()
  .max(400, { error: "As cozinhas passaram de 400 caracteres. Que tal encurtar?" })
  .transform((s) => [...new Set(s.split(",").map((t) => t.trim().replace(/^#+/, "").trim().toLowerCase()).filter(Boolean))])
  .refine((ts) => ts.length <= 8, { error: "Use até 8 tipos de cozinha." })
  .refine((ts) => ts.every((t) => t.length <= 40), { error: "Cada tipo de cozinha vai até 40 caracteres." });

const link = z.union([
  z.literal(""),
  z
    .string()
    .trim()
    .max(2000, { error: "O link passou de 2000 caracteres." })
    .pipe(z.url({ protocol: /^https?$/, error: "Confira o link: ele precisa começar com https://." })),
]);

/** 0 = sem nota escolhida. */
const nota05 = z.int().min(0).max(5);

const esquemaVisita = z
  .object({
    data: z.iso.date({ error: "Confira a data da visita." }),
    voltariamos: z.enum(["", "sim", "talvez", "nao"]),
    ambiente: nota05,
    comida: nota05,
    custoBeneficio: nota05,
    pratoPreferido: texto(200, "O prato preferido"),
    nota: texto(4000, "A nota"),
  })
  .refine(
    (v) => {
      const notas = [v.ambiente, v.comida, v.custoBeneficio];
      const algo = notas.some(Boolean) || v.pratoPreferido !== "" || v.nota !== "";
      return !algo || notas.every(Boolean);
    },
    { error: "Para avaliar, dê nota a Ambiente, Comida e Custo-benefício.", path: ["avaliacao"] },
  );

export type EntradaVisitaCampos = z.input<typeof esquemaVisita>;

const CAMPOS = ["nome", "onde", "link", "cozinhas", "porQue", "data", "avaliacao", "pratoPreferido", "nota", "fotos"] as const;
type CampoRestaurante = (typeof CAMPOS)[number];

export type ResultadoRestaurante =
  | { ok: true; tombo: string; nova: boolean; aviso: string }
  | { ok: false; erro: string; campo: CampoRestaurante | null };

const falha = (erro: string, campo: CampoRestaurante | null = null): ResultadoRestaurante => ({ ok: false, erro, campo });

// ---------------------------------------------------------------------------
// Ajudantes
// ---------------------------------------------------------------------------

/** Tira do Storage os arquivos da fila e limpa a fila (o que falhar fica para a próxima). */
async function limparDescartadas(supabase: Cliente, caminhos?: string[]) {
  let lista = caminhos;
  if (!lista) {
    const { data } = await supabase.from("fotos_descartadas").select("caminho").limit(200);
    lista = (data ?? []).map((d) => d.caminho);
  }
  if (lista.length === 0) return;
  // Arquivo que já não existe não dá erro; com erro, a fila fica como está para a próxima vez.
  const { error } = await supabase.storage.from("fotos").remove(lista);
  if (!error) await supabase.from("fotos_descartadas").delete().in("caminho", lista);
}

/** Grava a lista final de fotos numa transação e tira do Storage as que saíram. */
async function gravarFotos(supabase: Cliente, restauranteId: string, fotos: FotoValidada[]) {
  const { data: removidas, error } = await supabase.rpc("salvar_fotos_restaurante", {
    p_restaurante_id: restauranteId,
    p_fotos: fotos.map(fotoParaBanco),
  });
  if (error) return false;
  if (removidas && removidas.length > 0) await limparDescartadas(supabase, removidas);
  return true;
}

/**
 * Avaliação de quem está logada (uma por restaurante): cria, troca ou, se vier toda vazia,
 * apaga ("criada" quando não havia: a outra recebe aviso). Sem upsert, pelo mesmo motivo
 * das notas das peças (colunas que não mudam).
 */
async function gravarAvaliacao(
  supabase: Cliente,
  restauranteId: string,
  autoraId: string,
  v: z.output<typeof esquemaVisita>,
): Promise<"criada" | "ok" | false> {
  const { data: atual, error } = await supabase
    .from("restaurante_avaliacoes")
    .select("id")
    .eq("restaurante_id", restauranteId)
    .eq("autora_id", autoraId)
    .maybeSingle();
  if (error) return false;

  if (!v.ambiente) {
    if (!atual) return "ok";
    const { error: e } = await supabase.from("restaurante_avaliacoes").delete().eq("id", atual.id);
    return !e && "ok";
  }
  const campos = {
    ambiente: v.ambiente, comida: v.comida, custo_beneficio: v.custoBeneficio,
    prato_preferido: v.pratoPreferido || null, nota: v.nota || null,
  };
  if (atual) {
    const { error: e } = await supabase.from("restaurante_avaliacoes").update(campos).eq("id", atual.id);
    return !e && "ok";
  }
  const { error: e } = await supabase.from("restaurante_avaliacoes").insert({ ...campos, restaurante_id: restauranteId, autora_id: autoraId });
  return !e && "criada";
}

/**
 * Aviso da avaliação nova: a média de quem avaliou e, se a outra já tinha avaliado,
 * a nota geral com as duas (mesma conta de notaGeral).
 */
async function avisarAvaliacao(supabase: Cliente, perfil: Perfil, restauranteId: string, nome: string, v: z.output<typeof esquemaVisita>) {
  const { data: outra } = await supabase
    .from("restaurante_avaliacoes")
    .select("ambiente, comida, custo_beneficio")
    .eq("restaurante_id", restauranteId)
    .neq("autora_id", perfil.id)
    .maybeSingle();
  const media = mediaAvaliacao(v);
  const geral = outra
    ? (media + mediaAvaliacao({ ambiente: outra.ambiente, comida: outra.comida, custoBeneficio: outra.custo_beneficio })) / 2
    : null;
  avisarOutra(avisoAvaliou(perfil.nome, nome, restauranteId, media, geral));
}

/** Visita: data e "voltaríamos" no restaurante, avaliação de quem salva e fotos. */
async function gravarVisita(
  supabase: Cliente,
  perfilId: string,
  restauranteId: string,
  v: z.output<typeof esquemaVisita>,
  fotos: FotoValidada[],
): Promise<
  { ok: true; tombo: string; nome: string; avaliacao: Awaited<ReturnType<typeof gravarAvaliacao>> } | { ok: false; falha: ResultadoRestaurante }
> {
  const { data: salvo, error } = await supabase
    .from("restaurantes")
    .update({ status: "visitado", visitado_em: v.data, voltariamos: v.voltariamos || null })
    .eq("id", restauranteId)
    .select("tombo, nome")
    .maybeSingle();
  if (error) return { ok: false, falha: falha(ERRO_CONEXAO) };
  if (!salvo) return { ok: false, falha: falha("Este restaurante não está mais em “À mesa”.") };

  if (!(await gravarFotos(supabase, restauranteId, fotos))) {
    return { ok: false, falha: falha("A visita foi salva, mas as fotos não. Tente salvar de novo.", "fotos") };
  }
  const avaliacao = await gravarAvaliacao(supabase, restauranteId, perfilId, v);
  return { ok: true, tombo: salvo.tombo, nome: salvo.nome, avaliacao };
}

// ---------------------------------------------------------------------------
// Cadastrar e editar
// ---------------------------------------------------------------------------

export interface EntradaRestaurante {
  /** Presente na edição. */
  id?: string;
  nome: string;
  onde: string;
  link: string;
  /** Separadas por vírgula ("japonesa, ramen"). */
  cozinhas: string;
  porQue: string;
  /** "" (não sabemos) ou "1" a "4". */
  faixaPreco: string;
  /** "" (não sabemos), "sim" ou "nao". */
  aceitaVr: string;
  /** Só na edição de um restaurante já visitado. */
  visita?: EntradaVisitaCampos & { fotos: (EntradaFotoExistente | EntradaFotoNova)[] };
}

const esquemaRestaurante = z.object({
  id: z.uuid({ error: "Restaurante não encontrado." }).optional(),
  nome: texto(200, "O nome").min(1, { error: "Dê o nome do restaurante." }),
  onde: texto(200, "O lugar"),
  link,
  cozinhas: etiquetas,
  porQue: texto(600, "O porquê"),
  faixaPreco: z.enum(["", "1", "2", "3", "4"]),
  aceitaVr: z.enum(["", "sim", "nao"]),
});

/**
 * Cadastrar ou editar um restaurante (as duas editam qualquer um). Na edição de um
 * restaurante visitado, a visita (data, voltaríamos, fotos e a minha avaliação) vem junto.
 */
export async function salvarRestaurante(entrada: EntradaRestaurante): Promise<ResultadoRestaurante> {
  const perfil = await exigirPerfil();
  const dados = esquemaRestaurante.safeParse(entrada);
  if (!dados.success) {
    const p = primeiroProblema(dados.error, CAMPOS);
    return falha(p.erro, p.campo);
  }
  const { id, nome, onde, link, cozinhas, porQue, faixaPreco, aceitaVr } = dados.data;
  const campos = {
    nome, onde: onde || null, link_url: link || null, cozinhas, por_que: porQue || null,
    faixa_preco: faixaPreco ? Number(faixaPreco) : null,
    aceita_vr: aceitaVr === "" ? null : aceitaVr === "sim",
  };
  const supabase = await criarClienteServidor();

  if (!id) {
    const { data: criado, error } = await supabase
      .from("restaurantes")
      .insert({ ...campos, criado_por: perfil.id })
      .select("id, tombo")
      .single();
    if (error || !criado) return falha(ERRO_CONEXAO);
    updateTag(TAG_RESTAURANTES);
    avisarOutra(avisoRestaurante(perfil.nome, nome, campos.onde, criado.id));
    return { ok: true, tombo: criado.tombo, nova: true, aviso: `Na lista: ${criado.tombo}` };
  }

  // Visita (só em restaurante visitado): valida antes de gravar qualquer coisa.
  let visita: { v: z.output<typeof esquemaVisita>; fotos: FotoValidada[] } | null = null;
  if (entrada.visita) {
    const v = esquemaVisita.safeParse(entrada.visita);
    if (!v.success) {
      const p = primeiroProblema(v.error, CAMPOS);
      return falha(p.erro, p.campo);
    }
    const f = z.array(esquemaFoto).max(MAX_FOTOS, { error: `Um restaurante guarda até ${MAX_FOTOS} fotos.` }).safeParse(entrada.visita.fotos);
    if (!f.success) return falha(f.error.issues[0]?.message ?? "Confira as fotos.", "fotos");
    if (!caminhosValidos(f.data, perfil.id)) return falha("Uma das fotos não veio do seu envio. Escolha as fotos de novo.", "fotos");
    visita = { v: v.data, fotos: f.data };
  }

  const { data: salvo, error } = await supabase.from("restaurantes").update(campos).eq("id", id).select("tombo").maybeSingle();
  if (error) return falha(ERRO_CONEXAO);
  if (!salvo) return falha("Este restaurante não está mais em “À mesa”.");

  let aviso = "Alterações salvas";
  if (visita) {
    const r = await gravarVisita(supabase, perfil.id, id, visita.v, visita.fotos);
    if (!r.ok) {
      updateTag(TAG_RESTAURANTES);
      return r.falha;
    }
    if (!r.avaliacao) aviso = "Alterações salvas, mas a avaliação não. Tente de novo.";
    // A segunda voz costuma chegar por aqui, pelo lápis.
    if (r.avaliacao === "criada") await avisarAvaliacao(supabase, perfil, id, r.nome, visita.v);
  }

  updateTag(TAG_RESTAURANTES);
  return { ok: true, tombo: salvo.tombo, nova: false, aviso };
}

// ---------------------------------------------------------------------------
// "Comemos aqui!"
// ---------------------------------------------------------------------------

export interface EntradaComemos extends EntradaVisitaCampos {
  restauranteId: string;
  /** Fotos novas (opcionais), já enviadas ao Storage, na ordem de exibição. */
  fotos: EntradaFotoNova[];
}

/**
 * "Comemos aqui!": marca o restaurante como visitado (data e voltaríamos), guarda a avaliação
 * de quem marcou e acrescenta as fotos às que já estiverem lá (a outra pode ter posto fotos
 * nesse meio-tempo; elas ficam como estão).
 */
export async function comemosAqui(entrada: EntradaComemos): Promise<ResultadoRestaurante> {
  const perfil = await exigirPerfil();
  const id = z.uuid().safeParse(entrada.restauranteId);
  if (!id.success) return falha("Restaurante não encontrado.");
  const v = esquemaVisita.safeParse(entrada);
  if (!v.success) {
    const p = primeiroProblema(v.error, CAMPOS);
    return falha(p.erro, p.campo);
  }
  const novas = z.array(esquemaFotoNova).max(MAX_FOTOS, { error: `Um restaurante guarda até ${MAX_FOTOS} fotos.` }).safeParse(entrada.fotos);
  if (!novas.success) return falha(novas.error.issues[0]?.message ?? "Confira as fotos.", "fotos");
  if (!caminhosValidos(novas.data, perfil.id)) return falha("Uma das fotos não veio do seu envio. Escolha as fotos de novo.", "fotos");

  const supabase = await criarClienteServidor();
  const { data: atuais, error } = await supabase
    .from("restaurante_fotos")
    .select("id, legenda, tecnica, tecnica_obs, capa")
    .eq("restaurante_id", id.data)
    .order("ordem");
  if (error) return falha(ERRO_CONEXAO);
  if (atuais.length + novas.data.length > MAX_FOTOS) return falha(`Um restaurante guarda até ${MAX_FOTOS} fotos.`, "fotos");

  // Já havia capa? Ela continua; senão vale a escolhida na folha.
  const temCapa = atuais.some((f) => f.capa);
  const lista: FotoValidada[] = [
    ...atuais.map((f) => ({ id: f.id, legenda: f.legenda ?? "", tecnica: f.tecnica, tecnicaObs: f.tecnica_obs ?? "", capa: f.capa })),
    ...novas.data.map((f) => ({ ...f, capa: temCapa ? false : f.capa })),
  ];

  const r = await gravarVisita(supabase, perfil.id, id.data, v.data, lista);
  updateTag(TAG_RESTAURANTES);
  if (!r.ok) return r.falha;
  if (r.avaliacao === "criada") await avisarAvaliacao(supabase, perfil, id.data, r.nome, v.data);
  else avisarOutra(avisoVisitado(perfil.nome, r.nome, id.data));
  return {
    ok: true,
    tombo: r.tombo,
    nova: false,
    aviso: r.avaliacao ? `${r.tombo} em “Visitados”` : `${r.tombo} em “Visitados”, mas a avaliação não. Edite para tentar de novo.`,
  };
}

// ---------------------------------------------------------------------------
// Apagar
// ---------------------------------------------------------------------------

/**
 * Apagar um restaurante (só quem cadastrou; o RLS garante). Avaliações e fotos saem junto
 * (cascata); os arquivos entram na fila e saem do Storage aqui, mesmo os enviados pela outra.
 * Peças levadas ao Acervo ficam (perdem só o vínculo). O nº de tombo não é reaproveitado.
 */
export async function apagarRestaurante(id: string): Promise<ResultadoApagar> {
  const perfil = await exigirPerfil();
  const valido = z.uuid().safeParse(id);
  if (!valido.success) return { ok: false, erro: "Restaurante não encontrado." };
  const supabase = await criarClienteServidor();

  const { data: atual, error: erroLeitura } = await supabase.from("restaurantes").select("criado_por").eq("id", valido.data).maybeSingle();
  if (erroLeitura) return { ok: false, erro: ERRO_APAGAR };
  if (!atual) return { ok: false, erro: "Este restaurante já tinha saído da lista." };
  if (atual.criado_por !== perfil.id) return { ok: false, erro: "Só quem cadastrou o restaurante pode apagá-lo." };

  const { data: apagado, error } = await supabase.from("restaurantes").delete().eq("id", valido.data).select("tombo").maybeSingle();
  if (error) return { ok: false, erro: ERRO_APAGAR };
  if (!apagado) return { ok: false, erro: "Não foi possível apagar este restaurante. Atualize a página e tente de novo." };

  await limparDescartadas(supabase);
  updateTag(TAG_RESTAURANTES);
  updateTag(TAG_MEMORIAS);
  return { ok: true, tombo: apagado.tombo };
}

// ---------------------------------------------------------------------------
// Levar para o Acervo
// ---------------------------------------------------------------------------

export interface EntradaLevar {
  restauranteId: string;
  titulo: string;
  data: string;
  nota: string;
  /** Fotos do restaurante escolhidas para ir junto (copiadas para a pasta de quem leva). */
  fotoIds: string[];
  /** Outras fotos, já enviadas ao Storage. */
  novas: EntradaFotoNova[];
  /** Capa: "r:{id}" (do restaurante) ou "n:{índice}" (nova). */
  capa: string;
}

const CAMPOS_LEVAR = ["titulo", "data", "nota", "fotos"] as const;
type CampoLevar = (typeof CAMPOS_LEVAR)[number];

export type ResultadoLevar = { ok: true; tombo: string; aviso: string } | { ok: false; erro: string; campo: CampoLevar | null };

const esquemaLevar = z.object({
  restauranteId: z.uuid({ error: "Restaurante não encontrado." }),
  titulo: texto(200, "O título").min(1, { error: "Dê um título à peça." }),
  data: z.iso.date({ error: "Confira a data." }),
  nota: texto(4000, "A nota"),
  fotoIds: z.array(z.uuid()).max(MAX_FOTOS),
  novas: z.array(esquemaFotoNova).max(MAX_FOTOS),
  capa: z.string().max(60),
});

/**
 * "Levar para o Acervo" (opcional): cria uma peça (categoria restaurante, vinculada pelo
 * restaurante_origem_id) com as fotos escolhidas. As do restaurante são copiadas no Storage
 * para a pasta de quem leva: peça e restaurante ficam com arquivos independentes (apagar um
 * não mexe no outro). A peça fica em nome de quem levou.
 */
export async function levarParaAcervo(entrada: EntradaLevar): Promise<ResultadoLevar> {
  const perfil = await exigirPerfil();
  const dados = esquemaLevar.safeParse(entrada);
  if (!dados.success) {
    const p = primeiroProblema(dados.error, CAMPOS_LEVAR);
    return { ok: false, erro: p.erro, campo: p.campo };
  }
  const { restauranteId, titulo, data, nota, fotoIds, novas, capa } = dados.data;
  if (fotoIds.length + novas.length === 0) return { ok: false, erro: "Escolha pelo menos uma foto para a peça.", campo: "fotos" };
  if (fotoIds.length + novas.length > MAX_FOTOS) return { ok: false, erro: `Uma peça guarda até ${MAX_FOTOS} fotos.`, campo: "fotos" };
  if (!caminhosValidos(novas, perfil.id)) return { ok: false, erro: "Uma das fotos não veio do seu envio. Escolha as fotos de novo.", campo: "fotos" };

  const supabase = await criarClienteServidor();
  const { data: restaurante, error: erroR } = await supabase.from("restaurantes").select("onde").eq("id", restauranteId).maybeSingle();
  if (erroR) return { ok: false, erro: ERRO_CONEXAO, campo: null };
  if (!restaurante) return { ok: false, erro: "Este restaurante não está mais em “À mesa”.", campo: null };

  const { data: origem, error: erroF } = fotoIds.length
    ? await supabase
        .from("restaurante_fotos")
        .select("id, caminho, caminho_miniatura, largura, altura, legenda, tecnica, tecnica_obs, exif_data")
        .eq("restaurante_id", restauranteId)
        .in("id", fotoIds)
    : { data: [], error: null };
  if (erroF) return { ok: false, erro: ERRO_CONEXAO, campo: null };
  if (origem.length !== fotoIds.length) return { ok: false, erro: "Uma das fotos saiu do restaurante. Escolha de novo.", campo: "fotos" };

  // Cópias na pasta de quem leva, no formato que o navegador gera ({perfil}/{ano}/{uuid}).
  const ano = new Date().getFullYear();
  const copiadas: string[] = [];
  const desfazerCopias = async () => {
    if (copiadas.length > 0) await supabase.storage.from("fotos").remove(copiadas);
  };
  const porId = new Map(origem.map((f) => [f.id, f]));
  const fotos: FotoValidada[] = [];
  for (const id of fotoIds) {
    const f = porId.get(id)!;
    const ext = f.caminho.endsWith(".jpg") ? "jpg" : "webp";
    const uuid = crypto.randomUUID();
    const caminho = `${perfil.id}/${ano}/${uuid}.${ext}`;
    const caminhoMiniatura = `${perfil.id}/${ano}/${uuid}_thumb.${ext}`;
    const a = await supabase.storage.from("fotos").copy(f.caminho, caminho);
    if (a.error) {
      await desfazerCopias();
      return { ok: false, erro: "Não foi possível copiar as fotos agora. Confira a conexão e tente de novo.", campo: "fotos" };
    }
    copiadas.push(caminho);
    const b = await supabase.storage.from("fotos").copy(f.caminho_miniatura, caminhoMiniatura);
    if (b.error) {
      await desfazerCopias();
      return { ok: false, erro: "Não foi possível copiar as fotos agora. Confira a conexão e tente de novo.", campo: "fotos" };
    }
    copiadas.push(caminhoMiniatura);
    fotos.push({
      caminho, caminhoMiniatura, largura: f.largura ?? 1, altura: f.altura ?? 1, exifData: f.exif_data,
      legenda: f.legenda ?? "", tecnica: f.tecnica, tecnicaObs: f.tecnica_obs ?? "", capa: capa === `r:${id}`,
    });
  }
  novas.forEach((f, i) => fotos.push({ ...f, capa: capa === `n:${i}` }));

  const { data: peca, error } = await supabase
    .from("memorias")
    .insert({ titulo, data, categoria: "restaurante", local: restaurante.onde, restaurante_origem_id: restauranteId, criado_por: perfil.id })
    .select("id, tombo")
    .single();
  if (error || !peca) {
    await desfazerCopias();
    return { ok: false, erro: ERRO_CONEXAO, campo: null };
  }

  const { error: erroFotos } = await supabase.rpc("salvar_fotos_memoria", { p_memoria_id: peca.id, p_fotos: fotos.map(fotoParaBanco) });
  if (erroFotos) {
    // Sem as fotos a peça não entra: desfaz (o tombo usado não volta).
    await supabase.from("memorias").delete().eq("id", peca.id);
    await desfazerCopias();
    return { ok: false, erro: "Não foi possível guardar as fotos agora. Confira a conexão e tente de novo.", campo: "fotos" };
  }

  let aviso = `Levado ao acervo: ${peca.tombo}`;
  if (nota) {
    const { error: e } = await supabase.from("memoria_notas").insert({ memoria_id: peca.id, autora_id: perfil.id, texto: nota });
    if (e) aviso = `Levado ao acervo: ${peca.tombo}, mas a nota não. Edite a peça para tentar de novo.`;
  }

  updateTag(TAG_MEMORIAS);
  updateTag(TAG_RESTAURANTES);
  avisarOutra(avisoPecaNova(perfil.nome, titulo, peca.tombo));
  return { ok: true, tombo: peca.tombo, aviso };
}
