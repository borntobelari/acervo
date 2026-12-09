/*
  Dados fictícios da Fase 1 (os mesmos do protótipo). Substituídos pelo Supabase na Fase 2.
*/
import { GRADIENTES } from "./categorias";
import { formatarTombo } from "./tombo";
import type { CategoriaMemoria, Desejo, Escrito, Memoria, Nota } from "./tipos";

const m = (
  i: number,
  titulo: string,
  data: string,
  categoria: CategoriaMemoria,
  local: string,
  tecnica: string,
  notas: Nota[],
): Memoria => ({
  id: `m${i + 1}`,
  tombo: formatarTombo("AC", 2026, i + 1),
  titulo,
  data,
  categoria,
  local,
  tecnica,
  notas,
  criadoPor: notas[0]?.autora ?? "nos",
  desejoOrigemId: null,
  gradiente: GRADIENTES[i % 6],
  imagem: null,
});

export const MEMORIAS_EXEMPLO: Memoria[] = [
  m(0, "Hayley Williams, noite 1", "2026-03-14", "show", "São Paulo", "Celular, luz de palco, tremida (com carinho)", [
    { autora: "eu", texto: "Gritamos tanto que a voz foi embora antes do bis." },
    { autora: "ela", texto: "Guardei o ingresso na carteira." },
  ]),
  m(1, "Aespa", "2026-08-23", "show", "São Paulo", "Celular, contraluz", [
    { autora: "ela", texto: "As luzes pareciam um céu inteiro só nosso." },
  ]),
  m(2, "Exposição, sábado de chuva", "2026-06-06", "museu", "Centro", "Celular", [
    { autora: "ela", texto: "Li cada etiqueta de parede. Você esperou sem reclamar." },
  ]),
  m(3, "Jantar de aniversário", "2026-09-12", "restaurante", "Pinheiros", "Analógica", [
    { autora: "eu", texto: "Dividimos a sobremesa e o silêncio bom." },
  ]),
  m(4, "Selfie no espelho do museu", "2026-06-06", "selfie", "Centro", "Celular", [
    { autora: "eu", texto: "A foto saiu torta e é a minha favorita." },
  ]),
  m(5, "Fim de semana no litoral", "2026-10-17", "viagem", "Litoral norte", "Analógica", [
    { autora: "eu", texto: "Chuva o dia todo, nenhuma pressa." },
  ]),
];

export const ESCRITOS_EXEMPLO: Escrito[] = [
  {
    id: "e1",
    tombo: formatarTombo("ES", 2026, 1),
    titulo: "Constelação de bolso",
    tipo: "poema",
    autora: "eu",
    dataEscrita: "2026-05-02",
    epigrafe: "para ela, depois do show",
    corpo:
      "Guardei teu riso no bolso\njunto com o ingresso amassado.\nDe noite ele acende,\nestrela pequena,\npra eu lembrar o caminho.\n\nSe a cidade apagar,\nbasta abrir a mão.",
  },
  {
    id: "e2",
    tombo: formatarTombo("ES", 2026, 2),
    titulo: "Bilhete na garrafa de café",
    tipo: "bilhete",
    autora: "ela",
    dataEscrita: "2026-10-20",
    epigrafe: null,
    corpo: "Deixei café pronto.\nBoa sorte na apresentação.\nVolto antes das oito.",
  },
  {
    id: "e3",
    tombo: formatarTombo("ES", 2026, 3),
    titulo: "Carta sobre o primeiro museu",
    tipo: "carta",
    autora: "eu",
    dataEscrita: "2026-08-09",
    epigrafe: "texto de exemplo",
    corpo:
      "Querida,\n\nLembro de te ver diante da vitrine, lendo a etiqueta com mais cuidado do que olhando a obra. Foi ali que entendi o seu jeito de amar: com atenção, com nome e data.\n\nÉ assim que eu te olho.",
  },
];

const d = (i: number, titulo: string, dono: Desejo["dono"], categoria: Desejo["categoria"], tags: string[], porQue: string): Desejo => ({
  id: `d${i + 1}`,
  tombo: formatarTombo("DE", 2026, i + 1),
  titulo,
  dono,
  categoria,
  tags,
  porQue,
  status: "desejado",
});

export const DESEJOS_EXEMPLO: Desejo[] = [
  d(0, "Show da Chappell Roan", null, "experiencia", ["show"], "Cantar junto, de perto."),
  d(1, "Vinil do Paramore", "eu", "objeto", ["música"], "Pra ouvir na vitrola."),
  d(2, "Livro de arte para a estante", "ela", "objeto", ["livro"], "Capa dura, papel bom."),
  d(3, "Exposição imersiva", null, "experiencia", ["museu"], "Entrar dentro da obra."),
  d(4, "Viagem de inverno", "ela", "experiencia", ["viagem"], "Cobertor, chá e nenhum despertador."),
  d(5, "O Fantasma da Ópera ao vivo", null, "experiencia", ["teatro"], "Pra assistir de mãos dadas."),
];
