"use server";

import { avisarOutra } from "@/lib/avisos/enviar";
import { avisoEscrito } from "@/lib/avisos/textos";
import { TAG_ESCRITOS } from "@/lib/dados/escritos";
import { exigirPerfil } from "@/lib/sessao";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { updateTag } from "next/cache";
import { z } from "zod";
import { ERRO_APAGAR, ERRO_CONEXAO, primeiroProblema, texto, type ResultadoApagar } from "./comum";

export interface EntradaEscrito {
  /** Presente na edição. */
  id?: string;
  titulo: string;
  tipo: string;
  status: string;
  epigrafe: string;
  dataEscrita: string;
  corpo: string;
}

const CAMPOS = ["titulo", "corpo", "epigrafe", "dataEscrita"] as const;
type CampoComErro = (typeof CAMPOS)[number];

export type ResultadoEscrito =
  | { ok: true; tombo: string; nova: boolean; aviso: string }
  | { ok: false; erro: string; campo: CampoComErro | null };

/**
 * Corpo do texto: preserva recuos, quebras e estrofes. Só normaliza o fim de linha,
 * tira linhas em branco do começo e espaços do fim.
 */
const corpo = z
  .string()
  .max(50000, { error: "O texto passou de 50 mil caracteres. Que tal dividir em dois?" })
  .transform((s) => s.replace(/\r\n?/g, "\n").replace(/^(?:[ \t]*\n)+/, "").trimEnd())
  .refine((s) => s.length > 0, { error: "Escreva o texto antes de guardar." });

const esquema = z.object({
  id: z.uuid({ error: "Texto não encontrado." }).optional(),
  titulo: texto(200, "O título").min(1, { error: "Dê um título ao texto." }),
  tipo: z.enum(["poema", "carta", "letra", "bilhete", "texto"], { error: "Escolha o tipo do texto." }),
  status: z.enum(["rascunho", "publicado"], { error: "Escolha entre rascunho e publicado." }),
  epigrafe: texto(300, "A epígrafe"),
  dataEscrita: z.iso.date({ error: "Confira a data." }),
  corpo,
});

const falha = (erro: string, campo: CampoComErro | null = null): ResultadoEscrito => ({ ok: false, erro, campo });

/**
 * Escrever ou editar um texto dos Escritos. A autora é sempre quem está logada;
 * só ela edita (o RLS garante, aqui só traduzimos o resultado em mensagens).
 * Rascunho só a autora vê; ao publicar, as duas veem.
 */
export async function salvarEscrito(entrada: EntradaEscrito): Promise<ResultadoEscrito> {
  const perfil = await exigirPerfil();
  const dados = esquema.safeParse(entrada);
  if (!dados.success) {
    const p = primeiroProblema(dados.error, CAMPOS);
    return falha(p.erro, p.campo);
  }
  const { id, titulo, tipo, status, epigrafe, dataEscrita, corpo } = dados.data;
  const campos = { titulo, tipo, status, epigrafe: epigrafe || null, data_escrita: dataEscrita, corpo };
  const supabase = await criarClienteServidor();

  if (id) {
    // Lê antes para separar "sumiu" de "é dela" e saber se o texto acabou de ser publicado.
    const { data: atual, error: erroLeitura } = await supabase.from("escritos").select("autora_id, status").eq("id", id).maybeSingle();
    if (erroLeitura) return falha(ERRO_CONEXAO);
    if (!atual) return falha("Este texto não está mais nos Escritos.");
    if (atual.autora_id !== perfil.id) return falha("Só quem escreveu o texto pode editá-lo.");

    const { data: salvo, error } = await supabase.from("escritos").update(campos).eq("id", id).select("tombo").maybeSingle();
    if (error) return falha(ERRO_CONEXAO);
    if (!salvo) return falha("Só quem escreveu o texto pode editá-lo.");

    updateTag(TAG_ESCRITOS);
    // Rascunho nunca avisa (só a autora vê); avisa quando passa a publicado.
    if (atual.status === "rascunho" && status === "publicado") avisarOutra(avisoEscrito(perfil.nome, titulo, salvo.tombo));
    const aviso =
      atual.status === status
        ? "Alterações salvas"
        : status === "publicado"
          ? `Publicado: ${salvo.tombo}`
          : `${salvo.tombo} voltou a ser rascunho`;
    return { ok: true, tombo: salvo.tombo, nova: false, aviso };
  }

  const { data: criado, error } = await supabase
    .from("escritos")
    .insert({ ...campos, autora_id: perfil.id })
    .select("tombo")
    .single();
  if (error || !criado) return falha(ERRO_CONEXAO);

  updateTag(TAG_ESCRITOS);
  if (status === "publicado") avisarOutra(avisoEscrito(perfil.nome, titulo, criado.tombo));
  return {
    ok: true,
    tombo: criado.tombo,
    nova: true,
    aviso: status === "publicado" ? `Publicado: ${criado.tombo}` : `Rascunho guardado: ${criado.tombo}`,
  };
}

/** Apagar um texto (só a autora; o RLS garante). O nº de tombo não é reaproveitado. */
export async function apagarEscrito(id: string): Promise<ResultadoApagar> {
  await exigirPerfil();
  const valido = z.uuid().safeParse(id);
  if (!valido.success) return { ok: false, erro: "Texto não encontrado." };
  const supabase = await criarClienteServidor();

  const { data: apagado, error } = await supabase.from("escritos").delete().eq("id", valido.data).select("tombo").maybeSingle();
  if (error) return { ok: false, erro: ERRO_APAGAR };
  // Nenhuma linha: o texto já tinha saído ou é da outra (o RLS não deixa apagar).
  if (!apagado) return { ok: false, erro: "Só quem escreveu o texto pode apagá-lo." };

  updateTag(TAG_ESCRITOS);
  return { ok: true, tombo: apagado.tombo };
}
