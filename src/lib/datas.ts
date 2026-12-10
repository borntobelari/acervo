/*
  Formatação de datas em pt-BR, determinística (mesmo resultado no servidor e no navegador).
  Reproduz o protótipo: curta "14 de mar", longa "14 de março de 2026".
*/

const MESES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
] as const;

function partes(iso: string) {
  const [ano, mes, dia] = iso.split("-").map(Number);
  return { ano, mes, dia };
}

/** Precisão da data (datas aproximadas guardam só o mês ou só o ano). */
type Precisao = "dia" | "mes" | "ano";

/** "14 de mar" (só mês: "mar"; só ano: "2026"). */
export function dataCurta(iso: string, precisao: Precisao = "dia"): string {
  const { ano, mes, dia } = partes(iso);
  if (precisao === "ano") return String(ano);
  if (precisao === "mes") return MESES[mes - 1].slice(0, 3);
  return `${String(dia).padStart(2, "0")} de ${MESES[mes - 1].slice(0, 3)}`;
}

/** "14 de março de 2026" (só mês: "março de 2026"; só ano: "2026"). */
export function dataLonga(iso: string, precisao: Precisao = "dia"): string {
  const { ano, mes, dia } = partes(iso);
  if (precisao === "ano") return String(ano);
  if (precisao === "mes") return `${MESES[mes - 1]} de ${ano}`;
  return `${dia} de ${MESES[mes - 1]} de ${ano}`;
}

/**
 * Grupo do índice por ano e mês: chave ordenável e rótulo ("março de 2026").
 * Datas só com o ano formam um grupo próprio daquele ano.
 */
export function grupoDoMes(iso: string, precisao: Precisao = "dia"): { chave: string; rotulo: string } {
  const { ano, mes } = partes(iso);
  if (precisao === "ano") return { chave: String(ano), rotulo: String(ano) };
  return { chave: `${ano}-${String(mes).padStart(2, "0")}`, rotulo: `${MESES[mes - 1]} de ${ano}` };
}

/** Data local de hoje em ISO. Chamar só em handlers/estado do cliente, nunca na renderização prerenderizada. */
export function hojeISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
