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

export function dataCurta(iso: string): string {
  const { mes, dia } = partes(iso);
  return `${String(dia).padStart(2, "0")} de ${MESES[mes - 1].slice(0, 3)}`;
}

export function dataLonga(iso: string): string {
  const { ano, mes, dia } = partes(iso);
  return `${dia} de ${MESES[mes - 1]} de ${ano}`;
}

/** Data local de hoje em ISO. Chamar só em handlers/estado do cliente, nunca na renderização prerenderizada. */
export function hojeISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
