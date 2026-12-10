import { LeituraDaRota } from "@/components/escritos/Leitura";
import type { ReactNode } from "react";

/**
 * Leitura aberta por link direto ou recarregamento (/escritos/ES-2026.001): a biblioteca
 * aparece por baixo (escritos/[tombo]/page.tsx) e o texto abre na gaveta, como no app.
 */
export default function LeituraDireta({ children }: { children: ReactNode }) {
  return (
    <>
      <LeituraDaRota />
      {children}
    </>
  );
}
