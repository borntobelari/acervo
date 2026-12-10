import type { Autora, Avaliacao, CategoriaDesejo, CategoriaMemoria, Desejo, Gradiente, TecnicaFoto, TipoEscrito, Voltaria, Voz } from "./tipos";

export const CATEGORIAS_MEMORIA: readonly { valor: CategoriaMemoria; rotulo: string }[] = [
  { valor: "show", rotulo: "Show" },
  { valor: "museu", rotulo: "Museu" },
  { valor: "restaurante", rotulo: "Restaurante" },
  { valor: "viagem", rotulo: "Viagem" },
  { valor: "selfie", rotulo: "Selfie" },
  { valor: "outros", rotulo: "Outros" },
];

export const rotuloCategoria = (c: CategoriaMemoria) =>
  CATEGORIAS_MEMORIA.find((x) => x.valor === c)?.rotulo ?? "Outros";

export const TIPOS_ESCRITO: readonly { valor: TipoEscrito; rotulo: string }[] = [
  { valor: "poema", rotulo: "Poema" },
  { valor: "carta", rotulo: "Carta" },
  { valor: "letra", rotulo: "Letra de música" },
  { valor: "bilhete", rotulo: "Bilhete" },
  { valor: "texto", rotulo: "Texto" },
];

export const rotuloTipo = (t: TipoEscrito) => TIPOS_ESCRITO.find((x) => x.valor === t)?.rotulo ?? "Texto";

export const rotuloCategoriaDesejo = (c: CategoriaDesejo) => (c === "objeto" ? "objeto" : "experiência");

/** Mapeamento do "Vivemos isso!" pela primeira tag do desejo (seção 2.5). */
export function categoriaDoDesejo(d: Desejo): CategoriaMemoria {
  const mapa: Record<string, CategoriaMemoria> = { show: "show", museu: "museu", viagem: "viagem", restaurante: "restaurante" };
  return mapa[d.tags[0] ?? ""] ?? "outros";
}

/** "nota minha" / "nota dela" / "nota nossa" */
export const assinaturaNota = (v: Voz) => (v === "eu" ? "minha" : v === "ela" ? "dela" : "nossa");
/** "registro meu" / "registro dela" / "registro nosso" */
export const procedencia = (v: Voz) => (v === "eu" ? "registro meu" : v === "ela" ? "registro dela" : "registro nosso");
/** "por mim" / "por Fulana" (nome de quem escreveu; "ela" se o nome faltar). */
export const assinaturaEscrito = (e: { autora: Autora; autoraNome: string }) => (e.autora === "eu" ? "mim" : e.autoraNome || "ela");

/** "1 texto" / "3 textos" */
export const contarTextos = (n: number) => (n === 1 ? "1 texto" : `${n} textos`);
/** "1 linha" / "12 linhas" (linhas com texto; estrofes em branco não contam). */
export const contarLinhas = (corpo: string) => {
  const n = corpo.split("\n").filter((l) => l.trim()).length;
  return n === 1 ? "1 linha" : `${n} linhas`;
};
/**
 * Quem edita um desejo: "meu"/"dela", só quem cadastrou; "das duas", as duas.
 * Apagar continua só com quem cadastrou. Espelho da política do banco (RLS).
 */
export const podeEditarDesejo = (d: Pick<Desejo, "criadoPor" | "dono">) => d.criadoPor === "eu" || d.dono === null;

/** "meu" / "dela" / "das duas" */
export const rotuloDono = (d: Autora | null) => (d === "eu" ? "meu" : d === "ela" ? "dela" : "das duas");

/** "1 peça catalogada" / "7 peças catalogadas" */
export const pecasCatalogadas = (n: number) => (n === 1 ? "1 peça catalogada" : `${n} peças catalogadas`);

/** Técnica da foto (enum tecnica_foto do banco). */
export const TECNICAS_FOTO = { celular: "Celular", analogica: "Analógica", print: "Print", outra: "Outra" } as const satisfies Record<
  TecnicaFoto,
  string
>;

export const OPCOES_TECNICA: readonly { valor: TecnicaFoto; rotulo: string }[] = (Object.keys(TECNICAS_FOTO) as TecnicaFoto[]).map((valor) => ({
  valor,
  rotulo: TECNICAS_FOTO[valor],
}));

/** "Celular, luz de palco, tremida (com carinho)" */
export const descreverTecnica = (f: { tecnica: TecnicaFoto; tecnicaObs: string | null }) =>
  [TECNICAS_FOTO[f.tecnica], f.tecnicaObs].filter(Boolean).join(", ");

// ---------------------------------------------------------------------------
// À mesa (restaurantes)
// ---------------------------------------------------------------------------

/** "$" a "$$$$"; null = não sabemos. */
export const cifroes = (faixa: number | null) => (faixa ? "$".repeat(faixa) : null);

export const OPCOES_FAIXA: readonly { valor: string; rotulo: string }[] = [
  { valor: "", rotulo: "não sabemos" },
  { valor: "1", rotulo: "$, em conta" },
  { valor: "2", rotulo: "$$, médio" },
  { valor: "3", rotulo: "$$$, caro" },
  { valor: "4", rotulo: "$$$$, ocasião especial" },
];

/** "aceita VR" / "não aceita VR" / null (não sabemos: não aparece no cartão). */
export const rotuloVr = (v: boolean | null) => (v === null ? null : v ? "aceita VR" : "não aceita VR");

export const OPCOES_VOLTARIA: readonly { valor: Voltaria; rotulo: string }[] = [
  { valor: "sim", rotulo: "Sim" },
  { valor: "talvez", rotulo: "Talvez" },
  { valor: "nao", rotulo: "Não" },
];

/** "voltaríamos" / "talvez voltássemos" / "não voltaríamos" */
export const rotuloVoltaria = (v: Voltaria) => (v === "sim" ? "voltaríamos" : v === "talvez" ? "talvez voltássemos" : "não voltaríamos");

/** Categorias da avaliação (1 a 5 cada); a nota geral é a média delas. */
export const CRITERIOS_AVALIACAO = [
  { chave: "ambiente", rotulo: "Ambiente" },
  { chave: "comida", rotulo: "Comida" },
  { chave: "custoBeneficio", rotulo: "Custo-benefício" },
] as const satisfies readonly { chave: keyof Avaliacao; rotulo: string }[];

/** Média das três categorias de uma avaliação. */
export const mediaAvaliacao = (a: Pick<Avaliacao, "ambiente" | "comida" | "custoBeneficio">) => (a.ambiente + a.comida + a.custoBeneficio) / 3;

/** Nota geral: média de cada autora e depois entre as que avaliaram (só uma: vale a dela). */
export function notaGeral(avaliacoes: readonly Avaliacao[]): number | null {
  if (avaliacoes.length === 0) return null;
  return avaliacoes.reduce((s, a) => s + mediaAvaliacao(a), 0) / avaliacoes.length;
}

/** 4.333 → "4,3" (uma casa, vírgula). */
export const formatarNota = (n: number) => (Math.round(n * 10) / 10).toFixed(1).replace(".", ",");

/** "minha" / "dela" (voz de uma avaliação). */
export const vozAvaliacao = (a: Autora) => (a === "eu" ? "minha" : "dela");

/** Pares de gradiente dos placeholders (seção 1.2). */
export const GRADIENTES: readonly Gradiente[] = [
  ["ice", "lav"], ["rose", "ice"], ["lav", "rose"], ["ice", "rose"], ["lav", "ice"], ["rose", "lav"],
];
