"use server";

import { TAG_MEMORIAS } from "@/lib/dados/memorias";
import { exigirPerfil } from "@/lib/sessao";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { updateTag } from "next/cache";
import { z } from "zod";

/** Campos de cada foto que o formulário edita (técnica por foto). */
interface CamposFoto {
  legenda: string;
  tecnica: string;
  tecnicaObs: string;
  capa: boolean;
}

/** Foto que já está na peça: só legenda, técnica, ordem e capa mudam. */
export interface EntradaFotoExistente extends CamposFoto {
  id: string;
}

/** Foto nova, já enviada ao Storage pelo navegador (src/lib/imagens). */
export interface EntradaFotoNova extends CamposFoto {
  caminho: string;
  caminhoMiniatura: string;
  largura: number;
  altura: number;
  exifData: string | null;
}

export interface EntradaMemoria {
  /** Presente na edição. */
  id?: string;
  /** Edição de peça registrada pela outra: só a própria nota muda. */
  soNota: boolean;
  titulo: string;
  data: string;
  categoria: string;
  local: string;
  nota: string;
  musicaTitulo: string;
  musicaArtista: string;
  musicaUrl: string;
  /** Lista final de fotos, na ordem de exibição (as que saíram da lista são apagadas). */
  fotos: (EntradaFotoExistente | EntradaFotoNova)[];
}

type CampoComErro = "titulo" | "data" | "nota" | "musicaTitulo" | "musicaArtista" | "musicaUrl" | "fotos";
const CAMPOS_COM_ERRO: readonly PropertyKey[] = ["titulo", "data", "nota", "musicaTitulo", "musicaArtista", "musicaUrl", "fotos"];

export type ResultadoMemoria =
  | { ok: true; tombo: string; nova: boolean; aviso: string }
  | { ok: false; erro: string; campo: CampoComErro | null };

export type ResultadoApagar = { ok: true; tombo: string } | { ok: false; erro: string };

const texto = (max: number, rotulo: string) =>
  z.string().trim().max(max, { error: `${rotulo} passou de ${max} caracteres. Que tal encurtar?` });

const esquemaNota = z.object({
  id: z.uuid({ error: "Peça não encontrada." }),
  nota: texto(4000, "A nota"),
});

const camposFoto = {
  legenda: texto(300, "A legenda"),
  tecnica: z.enum(["celular", "analogica", "print", "outra"], { error: "Escolha a técnica da foto." }),
  tecnicaObs: texto(200, "A observação da técnica"),
  capa: z.boolean(),
};

const medida = z.int().positive().max(20000);

const esquemaFoto = z.union([
  z.object({ id: z.uuid({ error: "Foto não encontrada." }), ...camposFoto }),
  z.object({
    caminho: z.string().max(200),
    caminhoMiniatura: z.string().max(200),
    largura: medida,
    altura: medida,
    exifData: z.iso.datetime({ offset: true }).nullable(),
    ...camposFoto,
  }),
]);

const esquemaPeca = z.object({
  id: z.uuid({ error: "Peça não encontrada." }).optional(),
  titulo: texto(200, "O título").min(1, { error: "Dê um título à peça." }),
  data: z.iso.date({ error: "Confira a data." }),
  categoria: z.enum(["show", "museu", "restaurante", "viagem", "selfie", "outros"], { error: "Escolha uma categoria." }),
  local: texto(200, "O local"),
  nota: texto(4000, "A nota"),
  // Música tema (opcional): título obrigatório só se artista ou link vierem preenchidos.
  musicaTitulo: texto(200, "O nome da música"),
  musicaArtista: texto(200, "O nome da artista"),
  musicaUrl: z.union([
    z.literal(""),
    z
      .string()
      .trim()
      .max(2000, { error: "O link passou de 2000 caracteres." })
      .pipe(z.url({ protocol: /^https?$/, error: "Confira o link da música: ele precisa começar com https://." })),
  ]),
  fotos: z.array(esquemaFoto).max(30, { error: "Uma peça guarda até 30 fotos." }),
}).refine((d) => d.musicaTitulo || (!d.musicaArtista && !d.musicaUrl), {
  error: "Dê o nome da música (artista e link são opcionais).",
  path: ["musicaTitulo"],
});

type FotoValidada = z.infer<typeof esquemaFoto>;

function falha(erro: z.ZodError): ResultadoMemoria {
  const problema = erro.issues[0];
  const campo = problema?.path[0];
  return {
    ok: false,
    erro: problema?.message ?? "Confira os campos.",
    campo: campo !== undefined && CAMPOS_COM_ERRO.includes(campo) ? (campo as CampoComErro) : null,
  };
}

const ERRO_GERAL: ResultadoMemoria = {
  ok: false,
  erro: "Não foi possível guardar agora. Confira a conexão e tente de novo.",
  campo: null,
};

const erroFotos = (erro: string): ResultadoMemoria => ({ ok: false, erro, campo: "fotos" });

type Cliente = Awaited<ReturnType<typeof criarClienteServidor>>;

/**
 * Fotos novas só podem apontar para arquivos da própria pasta, no formato que o
 * navegador gera ({perfil}/{ano}/{uuid}.webp + _thumb). O RLS também confere a pasta.
 */
function caminhosValidos(fotos: FotoValidada[], perfilId: string) {
  const principal = new RegExp(`^${perfilId}/\\d{4}/([0-9a-f-]{36})\\.(webp|jpg)$`);
  const miniatura = new RegExp(`^${perfilId}/\\d{4}/([0-9a-f-]{36})_thumb\\.(webp|jpg)$`);
  return fotos.every((f) => {
    if ("id" in f) return true;
    const a = principal.exec(f.caminho);
    const b = miniatura.exec(f.caminhoMiniatura);
    return Boolean(a && b && a[1] === b[1]);
  });
}

/** Formato da função salvar_fotos_memoria (supabase/migrations/20261210120000_salvar_fotos.sql). */
const paraBanco = (f: FotoValidada) => {
  const comum = { legenda: f.legenda, tecnica: f.tecnica, tecnica_obs: f.tecnicaObs, capa: f.capa };
  return "id" in f
    ? { id: f.id, ...comum }
    : { caminho: f.caminho, caminho_miniatura: f.caminhoMiniatura, largura: f.largura, altura: f.altura, exif_data: f.exifData, ...comum };
};

/** Grava a lista final de fotos numa transação e tira do Storage as que saíram. */
async function gravarFotos(supabase: Cliente, memoriaId: string, fotos: FotoValidada[]) {
  const { data: removidas, error } = await supabase.rpc("salvar_fotos_memoria", {
    p_memoria_id: memoriaId,
    p_fotos: fotos.map(paraBanco),
  });
  if (error) return false;
  if (removidas && removidas.length > 0) {
    // Se falhar, sobra arquivo no bucket privado, mas fora de qualquer peça.
    await supabase.storage.from("fotos").remove(removidas);
  }
  return true;
}

/**
 * Grava a nota de quem está logada numa peça (uma por autora): cria, troca ou,
 * se vier vazia, apaga. Sem upsert: o ON CONFLICT do PostgREST tentaria atualizar
 * memoria_id/autora_id, colunas que o cliente não pode mudar.
 */
async function gravarNota(supabase: Cliente, memoriaId: string, autoraId: string, texto: string) {
  const { data: atual, error } = await supabase
    .from("memoria_notas")
    .select("id")
    .eq("memoria_id", memoriaId)
    .eq("autora_id", autoraId)
    .maybeSingle();
  if (error) return false;

  if (!texto) {
    if (!atual) return true;
    const { error: e } = await supabase.from("memoria_notas").delete().eq("id", atual.id);
    return !e;
  }
  if (atual) {
    const { error: e } = await supabase.from("memoria_notas").update({ texto }).eq("id", atual.id);
    return !e;
  }
  const { error: e } = await supabase.from("memoria_notas").insert({ memoria_id: memoriaId, autora_id: autoraId, texto });
  return !e;
}

/**
 * Registrar ou editar uma peça do Acervo, com as fotos.
 * As fotos novas chegam já enviadas ao Storage (o navegador comprime e envia); aqui
 * entram na peça. Quem postou edita a peça; a outra só escreve a própria nota.
 * O RLS garante as duas regras; aqui só traduzimos o resultado em mensagens.
 */
export async function salvarMemoria(entrada: EntradaMemoria): Promise<ResultadoMemoria> {
  const perfil = await exigirPerfil();
  const supabase = await criarClienteServidor();

  // Peça da outra: só a nota.
  if (entrada.soNota) {
    const dados = esquemaNota.safeParse(entrada);
    if (!dados.success) return falha(dados.error);

    const { data: peca } = await supabase.from("memorias").select("tombo").eq("id", dados.data.id).maybeSingle();
    if (!peca) return { ok: false, erro: "Esta peça não está mais no acervo.", campo: null };
    if (!(await gravarNota(supabase, dados.data.id, perfil.id, dados.data.nota))) return ERRO_GERAL;

    updateTag(TAG_MEMORIAS);
    return { ok: true, tombo: peca.tombo, nova: false, aviso: dados.data.nota ? "Nota guardada" : "Nota apagada" };
  }

  const dados = esquemaPeca.safeParse(entrada);
  if (!dados.success) return falha(dados.error);
  const { id, titulo, data, categoria, local, nota, musicaTitulo, musicaArtista, musicaUrl, fotos } = dados.data;
  if (!caminhosValidos(fotos, perfil.id)) return erroFotos("Uma das fotos não veio do seu envio. Escolha as fotos de novo.");

  const campos = {
    titulo, data, categoria, local: local || null,
    // Sem título, a música inteira sai (não fica artista ou link solto).
    musica_titulo: musicaTitulo || null,
    musica_artista: (musicaTitulo && musicaArtista) || null,
    musica_url: (musicaTitulo && musicaUrl) || null,
  };

  if (id) {
    // Peças registradas antes do envio de fotos podem seguir sem foto; as outras guardam ao menos uma.
    if (fotos.length === 0) {
      const { count } = await supabase.from("memoria_fotos").select("id", { count: "exact", head: true }).eq("memoria_id", id);
      if (count) return erroFotos("A peça precisa de pelo menos uma foto. Escolha outra antes de tirar a última.");
    }

    const { data: atualizada, error } = await supabase.from("memorias").update(campos).eq("id", id).select("tombo").maybeSingle();
    if (error) return ERRO_GERAL;
    // Nenhuma linha: a peça sumiu ou é da outra (o RLS não deixa editar).
    if (!atualizada) return { ok: false, erro: "Só quem registrou a peça pode editá-la.", campo: null };

    if (!(await gravarFotos(supabase, id, fotos))) {
      updateTag(TAG_MEMORIAS);
      return erroFotos("Os dados da peça foram salvos, mas as fotos não. Tente salvar de novo.");
    }

    const notaOk = await gravarNota(supabase, id, perfil.id, nota);
    updateTag(TAG_MEMORIAS);
    return {
      ok: true,
      tombo: atualizada.tombo,
      nova: false,
      aviso: notaOk ? "Alterações salvas" : "Alterações salvas, mas a nota não. Tente de novo.",
    };
  }

  if (fotos.length === 0) return erroFotos("Escolha pelo menos uma foto para a peça.");

  const { data: criada, error } = await supabase
    .from("memorias")
    .insert({ ...campos, criado_por: perfil.id })
    .select("id, tombo")
    .single();
  if (error || !criada) return ERRO_GERAL;

  if (!(await gravarFotos(supabase, criada.id, fotos))) {
    // Sem as fotos a peça não entra: desfaz. O tombo já usado não volta (o contador só avança).
    // Os arquivos continuam no bucket e o formulário pode tentar de novo com eles.
    await supabase.from("memorias").delete().eq("id", criada.id);
    return erroFotos("Não foi possível guardar as fotos agora. Confira a conexão e tente de novo.");
  }

  const notaOk = !nota || (await gravarNota(supabase, criada.id, perfil.id, nota));
  updateTag(TAG_MEMORIAS);
  return {
    ok: true,
    tombo: criada.tombo,
    nova: true,
    aviso: notaOk ? `Guardado: ${criada.tombo}` : `Guardado: ${criada.tombo}, mas a nota não. Edite a peça para tentar de novo.`,
  };
}

/**
 * Apagar uma peça (só quem postou; o RLS garante). As fotos saem junto: as linhas
 * de memoria_fotos e notas caem em cascata, e os arquivos (principal e _thumb)
 * são removidos do Storage. O nº de tombo não é reaproveitado.
 */
export async function apagarMemoria(id: string): Promise<ResultadoApagar> {
  await exigirPerfil();
  const valido = z.uuid().safeParse(id);
  if (!valido.success) return { ok: false, erro: "Peça não encontrada." };
  const supabase = await criarClienteServidor();

  const { data: fotos, error: erroFotos } = await supabase
    .from("memoria_fotos")
    .select("caminho, caminho_miniatura")
    .eq("memoria_id", valido.data);
  if (erroFotos) return { ok: false, erro: "Não foi possível apagar agora. Confira a conexão e tente de novo." };

  const { data: apagada, error } = await supabase.from("memorias").delete().eq("id", valido.data).select("tombo").maybeSingle();
  if (error) return { ok: false, erro: "Não foi possível apagar agora. Confira a conexão e tente de novo." };
  // Nenhuma linha: a peça já tinha saído ou é da outra (o RLS não deixa apagar).
  if (!apagada) return { ok: false, erro: "Só quem registrou a peça pode apagá-la." };

  const caminhos = (fotos ?? []).flatMap((f) => [f.caminho, f.caminho_miniatura]);
  if (caminhos.length > 0) await supabase.storage.from("fotos").remove(caminhos);

  updateTag(TAG_MEMORIAS);
  return { ok: true, tombo: apagada.tombo };
}
