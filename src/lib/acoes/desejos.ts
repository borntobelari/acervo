"use server";

import { avisarOutra } from "@/lib/avisos/enviar";
import { avisoDesejo, avisoVivido, type DonoDesejo } from "@/lib/avisos/textos";
import { TAG_DESEJOS } from "@/lib/dados/desejos";
import { TAG_MEMORIAS } from "@/lib/dados/memorias";
import { exigirPerfil } from "@/lib/sessao";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { updateTag } from "next/cache";
import { z } from "zod";
import { ERRO_APAGAR, ERRO_CONEXAO, primeiroProblema, texto, type ResultadoApagar } from "./comum";
import { caminhosValidos, esquemaFotoNova, fotoParaBanco, MAX_FOTOS, type EntradaFotoNova } from "./fotos";

// ---------------------------------------------------------------------------
// Cadastrar e editar
// ---------------------------------------------------------------------------

export interface EntradaDesejo {
  /** Presente na edição. */
  id?: string;
  titulo: string;
  /** Relativo a quem está logada. */
  dono: string;
  categoria: string;
  /** Separadas por vírgula ("show, são paulo"). */
  tags: string;
  porQue: string;
  onde: string;
}

const CAMPOS_DESEJO = ["titulo", "tags", "porQue", "onde"] as const;
type CampoDesejo = (typeof CAMPOS_DESEJO)[number];

export type ResultadoDesejo =
  | { ok: true; tombo: string; nova: boolean; aviso: string }
  | { ok: false; erro: string; campo: CampoDesejo | null };

/** "Show, #Museu,, show" → ["show", "museu"]: minúsculas, sem #, sem repetidas. */
const tags = z
  .string()
  .max(400, { error: "As etiquetas passaram de 400 caracteres. Que tal encurtar?" })
  .transform((s) => [...new Set(s.split(",").map((t) => t.trim().replace(/^#+/, "").trim().toLowerCase()).filter(Boolean))])
  .refine((ts) => ts.length <= 8, { error: "Use até 8 etiquetas." })
  .refine((ts) => ts.every((t) => t.length <= 40), { error: "Cada etiqueta vai até 40 caracteres." });

const esquemaDesejo = z.object({
  id: z.uuid({ error: "Desejo não encontrado." }).optional(),
  titulo: texto(200, "O título").min(1, { error: "Dê um título ao desejo." }),
  dono: z.enum(["eu", "ela", "duas"], { error: "Escolha de quem é o desejo." }),
  categoria: z.enum(["objeto", "experiencia"], { error: "Escolha a categoria do desejo." }),
  tags,
  porQue: texto(600, "O porquê"),
  onde: texto(200, "O lugar"),
});

const falhaDesejo = (erro: string, campo: CampoDesejo | null = null): ResultadoDesejo => ({ ok: false, erro, campo });

/** "De quem", visto por quem recebe o aviso: o "dela" de quem anotou é um desejo de quem recebe. */
const DONO_NO_AVISO = { duas: "duas", eu: "quem-anotou", ela: "quem-recebe" } as const satisfies Record<string, DonoDesejo>;

/**
 * Cadastrar ou editar um desejo. "De quem" é relativo a quem está logada: "dela" aponta
 * para a outra conta, "das duas" fica sem dono.
 * Quem edita: "meu"/"dela", só quem cadastrou; "das duas", as duas, mas só quem cadastrou
 * muda o "de quem" (o RLS garante as duas regras; aqui só traduzimos em mensagens).
 */
export async function salvarDesejo(entrada: EntradaDesejo): Promise<ResultadoDesejo> {
  const perfil = await exigirPerfil();
  const dados = esquemaDesejo.safeParse(entrada);
  if (!dados.success) {
    const p = primeiroProblema(dados.error, CAMPOS_DESEJO);
    return falhaDesejo(p.erro, p.campo);
  }
  const { id, titulo, dono, categoria, tags, porQue, onde } = dados.data;
  const supabase = await criarClienteServidor();

  const resolverDono = async (): Promise<{ ok: true; donoId: string | null } | { ok: false; falha: ResultadoDesejo }> => {
    if (dono === "duas") return { ok: true, donoId: null };
    if (dono === "eu") return { ok: true, donoId: perfil.id };
    const { data: outra, error } = await supabase.from("perfis").select("id").neq("id", perfil.id).limit(1).maybeSingle();
    if (error) return { ok: false, falha: falhaDesejo(ERRO_CONEXAO) };
    if (!outra) return { ok: false, falha: falhaDesejo("A outra conta ainda não existe. Escolha “Meu” ou “Das duas”.") };
    return { ok: true, donoId: outra.id };
  };

  const campos = { titulo, categoria, tags, por_que: porQue || null, onde: onde || null };

  if (id) {
    // Lê antes para separar "sumiu" de "não é seu" e saber se é das duas.
    const { data: atual, error: erroLeitura } = await supabase.from("desejos").select("criado_por, dono_id").eq("id", id).maybeSingle();
    if (erroLeitura) return falhaDesejo(ERRO_CONEXAO);
    if (!atual) return falhaDesejo("Este desejo não está mais na lista.");

    const cadastrou = atual.criado_por === perfil.id;
    if (!cadastrou && atual.dono_id !== null) return falhaDesejo("Só quem cadastrou o desejo pode editá-lo.");

    // Quem não cadastrou edita o desejo das duas, mas ele continua das duas.
    let mudancas: typeof campos & { dono_id?: string | null } = campos;
    if (cadastrou) {
      const r = await resolverDono();
      if (!r.ok) return r.falha;
      mudancas = { ...campos, dono_id: r.donoId };
    }

    const { data: salvo, error } = await supabase.from("desejos").update(mudancas).eq("id", id).select("tombo").maybeSingle();
    if (error) return falhaDesejo(ERRO_CONEXAO);
    if (!salvo) return falhaDesejo("Só quem cadastrou o desejo pode editá-lo.");

    updateTag(TAG_DESEJOS);
    return { ok: true, tombo: salvo.tombo, nova: false, aviso: "Alterações salvas" };
  }

  const r = await resolverDono();
  if (!r.ok) return r.falha;

  const { data: criado, error } = await supabase
    .from("desejos")
    .insert({ ...campos, dono_id: r.donoId, criado_por: perfil.id })
    .select("tombo")
    .single();
  if (error || !criado) return falhaDesejo(ERRO_CONEXAO);

  updateTag(TAG_DESEJOS);
  avisarOutra(avisoDesejo(perfil.nome, titulo, DONO_NO_AVISO[dono]));
  return { ok: true, tombo: criado.tombo, nova: true, aviso: `Desejo guardado: ${criado.tombo}` };
}

// ---------------------------------------------------------------------------
// Apagar
// ---------------------------------------------------------------------------

/**
 * Apagar um desejo (só quem cadastrou, e só se ainda não foi vivido: o RLS garante).
 * Um desejo vivido tem uma peça no Acervo; para desfazer, apaga-se a peça e ele volta.
 * O nº de tombo não é reaproveitado.
 */
export async function apagarDesejo(id: string): Promise<ResultadoApagar> {
  const perfil = await exigirPerfil();
  const valido = z.uuid().safeParse(id);
  if (!valido.success) return { ok: false, erro: "Desejo não encontrado." };
  const supabase = await criarClienteServidor();

  // Lê antes para dizer por que não deu (o RLS só devolve "nenhuma linha").
  const { data: atual, error: erroLeitura } = await supabase.from("desejos").select("criado_por, status").eq("id", valido.data).maybeSingle();
  if (erroLeitura) return { ok: false, erro: ERRO_APAGAR };
  if (!atual) return { ok: false, erro: "Este desejo já tinha saído da lista." };
  if (atual.criado_por !== perfil.id) return { ok: false, erro: "Só quem cadastrou o desejo pode apagá-lo." };
  if (atual.status === "vivido") {
    return { ok: false, erro: "Este desejo já virou peça. Para desfazer, apague a peça no Acervo: ele volta para a lista." };
  }

  const { data: apagado, error } = await supabase.from("desejos").delete().eq("id", valido.data).select("tombo").maybeSingle();
  if (error) return { ok: false, erro: ERRO_APAGAR };
  if (!apagado) return { ok: false, erro: "Não foi possível apagar este desejo. Atualize a página e tente de novo." };

  updateTag(TAG_DESEJOS);
  return { ok: true, tombo: apagado.tombo };
}

// ---------------------------------------------------------------------------
// "Vivemos isso!"
// ---------------------------------------------------------------------------

export interface EntradaVivido {
  desejoId: string;
  data: string;
  categoria: string;
  nota: string;
  /** Fotos novas (opcionais), já enviadas ao Storage, na ordem de exibição. */
  fotos: EntradaFotoNova[];
}

const CAMPOS_VIVIDO = ["data", "categoria", "nota", "fotos"] as const;
type CampoVivido = (typeof CAMPOS_VIVIDO)[number];

export type ResultadoVivido =
  | { ok: true; tombo: string; aviso: string }
  | { ok: false; erro: string; campo: CampoVivido | null };

const esquemaVivido = z.object({
  desejoId: z.uuid({ error: "Desejo não encontrado." }),
  data: z.iso.date({ error: "Confira a data." }),
  categoria: z.enum(["show", "museu", "restaurante", "viagem", "selfie", "outros"], { error: "Escolha uma categoria." }),
  nota: texto(4000, "A nota"),
  fotos: z.array(esquemaFotoNova).max(MAX_FOTOS, { error: `Uma peça guarda até ${MAX_FOTOS} fotos.` }),
});

const falhaVivido = (erro: string, campo: CampoVivido | null = null): ResultadoVivido => ({ ok: false, erro, campo });

/**
 * "Vivemos isso!": cria a peça (AC- novo, vinculada pelo desejo_origem_id), guarda a nota
 * e as fotos e marca o desejo como vivido, tudo numa transação (função marcar_vivido).
 * Qualquer uma das duas pode marcar; a peça fica em nome de quem marcou.
 */
export async function viverDesejo(entrada: EntradaVivido): Promise<ResultadoVivido> {
  const perfil = await exigirPerfil();
  const dados = esquemaVivido.safeParse(entrada);
  if (!dados.success) {
    const p = primeiroProblema(dados.error, CAMPOS_VIVIDO);
    return falhaVivido(p.erro, p.campo);
  }
  const { desejoId, data, categoria, nota, fotos } = dados.data;
  if (!caminhosValidos(fotos, perfil.id)) return falhaVivido("Uma das fotos não veio do seu envio. Escolha as fotos de novo.", "fotos");

  const supabase = await criarClienteServidor();
  const { data: peca, error } = await supabase.rpc("marcar_vivido", {
    p_desejo_id: desejoId,
    p_data: data,
    p_nota: nota || null,
    p_fotos: fotos.map(fotoParaBanco),
    p_categoria: categoria,
  });

  if (error) {
    // Códigos levantados por marcar_vivido (supabase/migrations/20261211120000_desejos_vivido.sql).
    if (error.code === "23505") {
      updateTag(TAG_DESEJOS);
      updateTag(TAG_MEMORIAS);
      return falhaVivido("Este desejo já foi vivido: ele está em “Vividos”, com a peça no Acervo.");
    }
    if (error.code === "P0002") {
      updateTag(TAG_DESEJOS);
      return falhaVivido("Este desejo não está mais na lista.");
    }
    if (error.code === "42501") return falhaVivido("Uma das fotos não veio do seu envio. Escolha as fotos de novo.", "fotos");
    return falhaVivido(ERRO_CONEXAO);
  }

  updateTag(TAG_MEMORIAS);
  updateTag(TAG_DESEJOS);
  // A peça leva o título do desejo.
  avisarOutra(avisoVivido(perfil.nome, peca.titulo, peca.tombo));
  return { ok: true, tombo: peca.tombo, aviso: `Incorporado ao acervo: ${peca.tombo}` };
}
