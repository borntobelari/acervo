import { FichaDaRota } from "@/components/acervo/Ficha";
import type { ReactNode } from "react";

/**
 * Ficha aberta pela navegação no app (rota interceptada): a gaveta aparece sobre a sala
 * atual e a URL vira /acervo/AC-2026.004. A ficha fica no layout (e não na página) para
 * continuar montada ao trocar de peça com ‹ próxima ›.
 */
export default function FichaInterceptada({ children }: { children: ReactNode }) {
  return (
    <>
      <FichaDaRota />
      {children}
    </>
  );
}
