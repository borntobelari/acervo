"use server";

import { TAG_MEMORIAS } from "@/lib/dados/memorias";
import { exigirPerfil } from "@/lib/sessao";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { updateTag } from "next/cache";
import { z } from "zod";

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
}

type CampoComErro = "titulo" | "data" | "nota" | "musicaTitulo" | "musicaArtista" | "musicaUrl";
const CAMPOS_COM_ERRO: readonly PropertyKey[] = ["titulo", "data", "nota", "musicaTitulo", "musicaArtista", "musicaUrl"];

export type ResultadoMemoria =
  | { ok: true; tombo: string; nova: boolean; aviso: string }
  | { ok: false; erro: string; campo: CampoComErro | null };

const texto = (max: number, rotulo: string) =>
  z.string().trim().max(max, { error: `${rotulo} passou de ${max} caracteres. Que tal encurtar?` });

const esquemaNota = z.object({
  id: z.uuid({ error: "Peça não encontrada." }),
  nota: texto(4000, "A nota"),
});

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
}).refine((d) => d.musicaTitulo || (!d.musicaArtista && !d.musicaUrl), {
  error: "Dê o nome da música (artista e link são opcionais).",
  path: ["musicaTitulo"],
});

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

type Cliente = Awaited<ReturnType<typeof criarClienteServidor>>;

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
 * Registrar ou editar uma peça do Acervo (sem fotos: o envio chega na Fase 4).
 * Quem postou edita a peça; a outra só escreve a própria nota. O RLS garante as duas regras;
 * aqui só traduzimos o resultado em mensagens.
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
  const { id, titulo, data, categoria, local, nota, musicaTitulo, musicaArtista, musicaUrl } = dados.data;
  const campos = {
    titulo, data, categoria, local: local || null,
    // Sem título, a música inteira sai (não fica artista ou link solto).
    musica_titulo: musicaTitulo || null,
    musica_artista: (musicaTitulo && musicaArtista) || null,
    musica_url: (musicaTitulo && musicaUrl) || null,
  };

  if (id) {
    const { data: atualizada, error } = await supabase.from("memorias").update(campos).eq("id", id).select("tombo").maybeSingle();
    if (error) return ERRO_GERAL;
    // Nenhuma linha: a peça sumiu ou é da outra (o RLS não deixa editar).
    if (!atualizada) return { ok: false, erro: "Só quem registrou a peça pode editá-la.", campo: null };

    const notaOk = await gravarNota(supabase, id, perfil.id, nota);
    updateTag(TAG_MEMORIAS);
    return {
      ok: true,
      tombo: atualizada.tombo,
      nova: false,
      aviso: notaOk ? "Alterações salvas" : "Alterações salvas, mas a nota não. Tente de novo.",
    };
  }

  const { data: criada, error } = await supabase
    .from("memorias")
    .insert({ ...campos, criado_por: perfil.id })
    .select("id, tombo")
    .single();
  if (error || !criada) return ERRO_GERAL;

  const notaOk = !nota || (await gravarNota(supabase, criada.id, perfil.id, nota));
  updateTag(TAG_MEMORIAS);
  return {
    ok: true,
    tombo: criada.tombo,
    nova: true,
    aviso: notaOk ? `Guardado: ${criada.tombo}` : `Guardado: ${criada.tombo}, mas a nota não. Edite a peça para tentar de novo.`,
  };
}
