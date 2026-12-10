import { FichaDaRota } from "@/components/acervo/Ficha";
import type { ReactNode } from "react";

/**
 * Ficha aberta por link direto ou recarregamento (/acervo/AC-2026.004): o Acervo
 * aparece por baixo (acervo/[tombo]/page.tsx) e a ficha abre na gaveta, como no app.
 */
export default function FichaDireta({ children }: { children: ReactNode }) {
  return (
    <>
      <FichaDaRota />
      {children}
    </>
  );
}
