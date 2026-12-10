import { AcervoSala } from "@/components/acervo/AcervoSala";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Acervo" };

/**
 * /acervo/AC-2026.004 aberta direto (link compartilhado ou recarregar): a sala do Acervo
 * por baixo; a ficha abre na gaveta pelo slot @gaveta. Na navegação pelo app esta página
 * não roda: a rota é interceptada e a sala atual continua no lugar.
 */
export default function PecaPagina() {
  return <AcervoSala />;
}
