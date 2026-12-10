import { LeituraDaRota } from "@/components/escritos/Leitura";
import type { ReactNode } from "react";

/**
 * Leitura aberta pela navegação no app (rota interceptada): a gaveta aparece sobre a sala
 * atual e a URL vira /escritos/ES-2026.001. A leitura fica no layout (e não na página),
 * como a ficha do Acervo.
 */
export default function LeituraInterceptada({ children }: { children: ReactNode }) {
  return (
    <>
      <LeituraDaRota />
      {children}
    </>
  );
}
