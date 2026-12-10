import { z } from "zod";

/*
  Peças comuns às server actions (este módulo não é "use server": só exporta ajudantes).
*/

/** Resultado de apagar uma peça, um texto ou um desejo. */
export type ResultadoApagar =
  /** desejoVoltou: a peça tinha nascido de um desejo, que voltou para a lista. */
  | { ok: true; tombo: string; desejoVoltou?: boolean }
  | { ok: false; erro: string };

export const ERRO_CONEXAO = "Não foi possível guardar agora. Confira a conexão e tente de novo.";
export const ERRO_APAGAR = "Não foi possível apagar agora. Confira a conexão e tente de novo.";

/** Texto curto, aparado, com limite e mensagem no tom do app. */
export const texto = (max: number, rotulo: string) =>
  z.string().trim().max(max, { error: `${rotulo} passou de ${max} caracteres. Que tal encurtar?` });

/**
 * Primeiro problema do zod como mensagem e, se for um campo do formulário, o nome dele
 * (para aria-invalid no campo certo).
 */
export function primeiroProblema<C extends string>(erro: z.ZodError, campos: readonly C[]): { erro: string; campo: C | null } {
  const problema = erro.issues[0];
  const campo = problema?.path[0];
  return {
    erro: problema?.message ?? "Confira os campos.",
    campo: typeof campo === "string" && (campos as readonly string[]).includes(campo) ? (campo as C) : null,
  };
}
