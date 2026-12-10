/*
  Tipos do domínio, alinhados ao modelo de dados (docs/ACERVO.md, seção 3).
  As autoras são relativas a quem está logada ("eu" / "ela"): o servidor
  converte os ids de `perfis` antes de entregar os dados ao cliente.
*/

export type Autora = "eu" | "ela";
/** Voz de uma nota ou de um registro: minha, dela ou nossa. */
export type Voz = Autora | "nos";

export type Pastel = "ice" | "lav" | "rose";
export type Gradiente = readonly [Pastel, Pastel];

export type CategoriaMemoria = "show" | "museu" | "restaurante" | "viagem" | "selfie" | "outros";
/** Datas podem ser aproximadas: só o mês ou só o ano. */
export type PrecisaoData = "dia" | "mes" | "ano";

export interface Nota {
  autora: Voz;
  texto: string;
}

/** Música tema opcional de uma peça. */
export interface Musica {
  titulo: string;
  artista: string | null;
  /** Link para ouvir (só http/https). */
  url: string | null;
}

export interface Memoria {
  id: string;
  tombo: string;
  titulo: string;
  /** ISO yyyy-mm-dd */
  data: string;
  precisao: PrecisaoData;
  categoria: CategoriaMemoria;
  local: string | null;
  /** Técnica da foto de capa ("Celular, luz de palco"), se houver foto. */
  tecnica: string | null;
  notas: Nota[];
  /** Música tema (null quando não há título). */
  musica: Musica | null;
  criadoPor: Voz;
  desejoOrigemId: string | null;
  /** Placeholder em gradiente pastel enquanto não há foto (ou enquanto ela carrega). */
  gradiente: Gradiente;
  /** URL assinada (curta duração) da foto de capa. */
  imagem: string | null;
  /** URL assinada da miniatura da capa (índice). */
  miniatura: string | null;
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
