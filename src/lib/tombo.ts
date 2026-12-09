/*
  Nº de tombo: SERIE-AAAA.NNN, por ordem de cadastro dentro do ano de registro.
  Na Fase 2 quem gera é a função `proximo_tombo` do banco; aqui é só o espelho no cliente.
*/

export type Serie = "AC" | "ES" | "DE";

export function formatarTombo(serie: Serie, ano: number, n: number): string {
  return `${serie}-${ano}.${String(n).padStart(3, "0")}`;
}

export function proximoTombo(serie: Serie, existentes: readonly string[], ano = new Date().getFullYear()): string {
  const prefixo = `${serie}-${ano}.`;
  const ultimo = existentes
    .filter((t) => t.startsWith(prefixo))
    .reduce((max, t) => Math.max(max, Number(t.slice(prefixo.length)) || 0), 0);
  return formatarTombo(serie, ano, ultimo + 1);
}
