/*
  Dados fictícios de Desejos (os mesmos do protótipo), até a Fase 6.
  Peças do Acervo e Escritos já vêm do Supabase (src/lib/dados/).
*/
import { formatarTombo } from "./tombo";
import type { Desejo } from "./tipos";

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
