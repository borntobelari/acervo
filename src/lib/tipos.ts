/*
  Tipos do domínio, alinhados ao modelo de dados (docs/ACERVO.md, seção 3).
  Na Fase 1 as autoras são relativas a quem está logada ("eu" / "ela");
  na Fase 2 viram ids de `perfis`.
*/

export type Autora = "eu" | "ela";
/** Voz de uma nota ou de um registro: minha, dela ou nossa. */
export type Voz = Autora | "nos";

export type Pastel = "ice" | "lav" | "rose";
export type Gradiente = readonly [Pastel, Pastel];

export type CategoriaMemoria = "show" | "museu" | "restaurante" | "viagem" | "selfie" | "outros";

export interface Nota {
  autora: Voz;
  texto: string;
}

export interface Memoria {
  id: string;
  tombo: string;
  titulo: string;
  /** ISO yyyy-mm-dd */
  data: string;
  categoria: CategoriaMemoria;
  local: string | null;
  tecnica: string | null;
  notas: Nota[];
  criadoPor: Voz;
  desejoOrigemId: string | null;
  /** Placeholder em gradiente pastel enquanto não há foto. */
  gradiente: Gradiente;
  /** Fase 1: URL local da foto escolhida. Fase 4: fotos no Storage. */
  imagem: string | null;
}

export type TipoEscrito = "poema" | "carta" | "letra" | "bilhete" | "texto";

export interface Escrito {
  id: string;
  tombo: string;
  titulo: string;
  tipo: TipoEscrito;
  corpo: string;
  epigrafe: string | null;
  /** ISO yyyy-mm-dd */
  dataEscrita: string;
  autora: Autora;
}

export type CategoriaDesejo = "objeto" | "experiencia";
export type StatusDesejo = "desejado" | "planejando" | "vivido";

export interface Desejo {
  id: string;
  tombo: string;
  titulo: string;
  /** null = das duas */
  dono: Autora | null;
  categoria: CategoriaDesejo;
  tags: string[];
  porQue: string | null;
  status: StatusDesejo;
}
