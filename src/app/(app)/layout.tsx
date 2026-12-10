import { Casca } from "@/components/casca/Casca";
import { AcervoProvider } from "@/lib/acervo-store";
import { listarDesejos } from "@/lib/dados/desejos";
import { listarEscritos } from "@/lib/dados/escritos";
import { listarMemorias } from "@/lib/dados/memorias";
import { obterPerfil } from "@/lib/sessao";
import { SessaoProvider } from "@/lib/sessao-contexto";
import type { ReactNode } from "react";

export default function AppLayout({ children, gaveta }: { children: ReactNode; gaveta: ReactNode }) {
  // Promessas sem await: a casca vai para o shell estático e só quem usa os dados espera
  // (dentro de <Suspense>). As server actions chamam updateTag e o layout entrega promessas novas.
  const perfil = obterPerfil();
  const memorias = listarMemorias();
  const escritos = listarEscritos();
  const desejos = listarDesejos();
  return (
    <SessaoProvider perfil={perfil}>
      <AcervoProvider memorias={memorias} escritos={escritos} desejos={desejos}>
        <Casca gaveta={gaveta}>{children}</Casca>
      </AcervoProvider>
    </SessaoProvider>
  );
}
