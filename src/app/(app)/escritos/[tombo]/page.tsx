import { EscritosSala } from "@/components/escritos/EscritosSala";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Escritos · Acervo" };

/**
 * /escritos/ES-2026.001 aberta direto (link compartilhado ou recarregar): a biblioteca
 * por baixo; a leitura abre na gaveta pelo slot @gaveta. Na navegação pelo app esta
 * página não roda: a rota é interceptada e a sala atual continua no lugar.
 */
export default function TextoPagina() {
  return <EscritosSala />;
}
