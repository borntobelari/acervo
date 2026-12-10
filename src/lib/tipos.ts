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

/** Técnica de uma foto (enum tecnica_foto do banco). */
export type TecnicaFoto = "celular" | "analogica" | "print" | "outra";

/** Foto de uma peça, já com URLs assinadas (bucket privado). */
export interface FotoMemoria {
  id: string;
  /** URL assinada (curta duração) da versão principal (~2000px). */
  imagem: string | null;
  /** URL assinada da miniatura (~480px). */
  miniatura: string | null;
  largura: number | null;
  altura: number | null;
  legenda: string | null;
  tecnica: TecnicaFoto;
  /** Ex.: "luz de palco, tremida (com carinho)". */
  tecnicaObs: string | null;
  capa: boolean;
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
  /** Peça levada de um restaurante de "À mesa" (opcional). */
  restauranteOrigemId: string | null;
  /** Placeholder em gradiente pastel enquanto não há foto (ou enquanto ela carrega). */
  gradiente: Gradiente;
  /** URL assinada (curta duração) da foto de capa. */
  imagem: string | null;
  /** URL assinada da miniatura da capa (índice). */
  miniatura: string | null;
  /** Todas as fotos, na ordem de exibição (a capa está entre elas). */
  fotos: FotoMemoria[];
}

export type TipoEscrito = "poema" | "carta" | "letra" | "bilhete" | "texto";
/** Rascunho só a autora vê (o RLS garante); publicado, as duas. */
export type StatusEscrito = "rascunho" | "publicado";

export interface Escrito {
  id: string;
  tombo: string;
  titulo: string;
  tipo: TipoEscrito;
  /** Quebras e estrofes preservadas (renderizar com white-space: pre-wrap). */
  corpo: string;
  epigrafe: string | null;
  /** ISO yyyy-mm-dd */
  dataEscrita: string;
  /** Relativa a quem está logada. */
  autora: Autora;
  /** Nome de quem escreveu (perfis.nome), para "por Fulana" nos textos da outra. */
  autoraNome: string;
  status: StatusEscrito;
}

export type CategoriaDesejo = "objeto" | "experiencia";
export type StatusDesejo = "desejado" | "planejando" | "vivido";

export interface Desejo {
  id: string;
  tombo: string;
  titulo: string;
  /** null = das duas (relativo a quem está logada). */
  dono: Autora | null;
  categoria: CategoriaDesejo;
  /** A primeira mapeia a categoria da peça no "Vivemos isso!" (show, museu, viagem, restaurante). */
  tags: string[];
  porQue: string | null;
  /** Lugar previsto; vira o local da peça no "Vivemos isso!". */
  onde: string | null;
  status: StatusDesejo;
  /** Quem cadastrou: só ela edita e apaga (o RLS garante). */
  criadoPor: Autora;
}

export type StatusRestaurante = "a_provar" | "visitado";
/** "Voltaríamos?" */
export type Voltaria = "sim" | "talvez" | "nao";

/** Avaliação de uma autora (uma por restaurante); notas de 1 a 5. */
export interface Avaliacao {
  autora: Autora;
  ambiente: number;
  comida: number;
  custoBeneficio: number;
  pratoPreferido: string | null;
  nota: string | null;
}

/** Restaurante da sala "À mesa" (sempre das duas). */
export interface Restaurante {
  id: string;
  tombo: string;
  nome: string;
  onde: string | null;
  /** Maps, Instagram... (só http/https). */
  link: string | null;
  /** Tipo de cozinha, em etiquetas livres. */
  cozinhas: string[];
  porQue: string | null;
  /** 1 a 4 ($ a $$$$); null = não sabemos. */
  faixaPreco: number | null;
  /** null = não sabemos. */
  aceitaVr: boolean | null;
  status: StatusRestaurante;
  /** Dia da visita (ISO yyyy-mm-dd). */
  visitadoEm: string | null;
  voltariamos: Voltaria | null;
  /** Quem cadastrou: só ela apaga. As duas editam. */
  criadoPor: Autora;
  avaliacoes: Avaliacao[];
  /** Média das categorias de cada autora e depois entre as que avaliaram; null sem avaliação. */
  notaGeral: number | null;
  /** Mesmo formato das fotos das peças (reaproveita o campo de fotos). */
  fotos: FotoMemoria[];
  gradiente: Gradiente;
}
