import { formatarNota } from "@/lib/categorias";

/*
  Textos dos avisos no aparelho (CLAUDE.md, fase 9). Sempre para a outra: `nome` é quem fez.
  No feminino, com o tombo quando houver, sem emoji além do ✦.
*/

export interface Aviso {
  titulo: string;
  corpo: string;
  /** Caminho interno aberto ao tocar no aviso. */
  url: string;
  /**
   * Avisos com a mesma etiqueta se substituem no aparelho. Com `agrupado`, o service worker
   * conta os que chegaram seguidos e troca o texto ("{n}" vira o número).
   */
  etiqueta: string;
  agrupado?: { titulo: string; corpo: string; url: string };
}

const aspas = (s: string) => `“${s}”`;

export const avisoPecaNova = (nome: string, titulo: string, tombo: string): Aviso => ({
  titulo: "Nova peça no Acervo",
  corpo: `${nome} incorporou ${aspas(titulo)} ao Acervo · ${tombo}`,
  url: `/acervo/${tombo}`,
  etiqueta: "peca-nova",
  agrupado: { titulo: "Novas peças no Acervo", corpo: `${nome} incorporou {n} peças ao Acervo.`, url: "/acervo" },
});

export const avisoVivido = (nome: string, desejo: string, tombo: string): Aviso => ({
  titulo: "Um desejo foi vivido ✦",
  corpo: `${nome} marcou ${aspas(desejo)} como vivido. A peça ${tombo} já está no Acervo.`,
  url: `/acervo/${tombo}`,
  etiqueta: `vivido-${tombo}`,
});

export const avisoEscrito = (nome: string, titulo: string, tombo: string): Aviso => ({
  titulo: "Um escrito novo para você",
  corpo: `${nome} publicou ${aspas(titulo)} nos Escritos.`,
  url: `/escritos/${tombo}`,
  etiqueta: `escrito-${tombo}`,
});

/** De quem é o desejo, visto por quem recebe o aviso. */
export type DonoDesejo = "duas" | "quem-anotou" | "quem-recebe";

export function avisoDesejo(nome: string, titulo: string, dono: DonoDesejo): Aviso {
  const corpo = {
    duas: `${nome} anotou: ${aspas(titulo)}.`,
    "quem-anotou": `${nome} anotou um desejo dela: ${aspas(titulo)}.`,
    "quem-recebe": `${nome} anotou um desejo seu: ${aspas(titulo)}.`,
  }[dono];
  return {
    titulo: dono === "duas" ? "Um desejo das duas" : "Um desejo novo",
    corpo,
    url: "/desejos",
    etiqueta: "desejo-novo",
    agrupado: { titulo: "Desejos novos", corpo: `${nome} anotou {n} desejos.`, url: "/desejos" },
  };
}

/** "/mesa?r={id}": a casca abre a ficha do restaurante (painel sem URL própria). */
const urlRestaurante = (id: string) => `/mesa?r=${encodeURIComponent(id)}`;

export function avisoRestaurante(nome: string, restaurante: string, onde: string | null, id: string): Aviso {
  return {
    titulo: "Mais um para provar",
    corpo: onde ? `${nome} anotou ${restaurante}, em ${onde}, no À mesa.` : `${nome} anotou ${restaurante} no À mesa.`,
    url: urlRestaurante(id),
    etiqueta: "restaurante-novo",
    agrupado: { titulo: "Mais para provar", corpo: `${nome} anotou {n} restaurantes no À mesa.`, url: "/mesa" },
  };
}

/**
 * Avaliação nova (no "Comemos aqui!" ou depois, pelo lápis).
 * `geral`: nota geral com as duas avaliações; null se quem recebe ainda não avaliou.
 */
export function avisoAvaliou(nome: string, restaurante: string, id: string, media: number, geral: number | null): Aviso {
  return {
    titulo: `${nome} avaliou ${restaurante}`,
    corpo:
      geral === null
        ? `✦ ${formatarNota(media)} pela ${nome}. Falta a sua avaliação.`
        : `✦ ${formatarNota(media)} pela ${nome}. A nota geral ficou ✦ ${formatarNota(geral)}.`,
    url: urlRestaurante(id),
    etiqueta: `avaliou-${id}`,
  };
}

/** "Comemos aqui!" sem avaliação. */
export const avisoVisitado = (nome: string, restaurante: string, id: string): Aviso => ({
  titulo: `${restaurante} em “Visitados”`,
  corpo: `${nome} marcou a visita. Que tal deixar a sua avaliação?`,
  url: urlRestaurante(id),
  etiqueta: `avaliou-${id}`,
});

export const avisoNota = (nome: string, titulo: string, tombo: string): Aviso => ({
  titulo: "Uma nota nova",
  corpo: `${nome} deixou uma nota em ${aspas(titulo)}.`,
  url: `/acervo/${tombo}`,
  etiqueta: `nota-${tombo}`,
});
