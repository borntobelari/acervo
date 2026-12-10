import { Casca } from "@/components/casca/Casca";
import { AcervoProvider } from "@/lib/acervo-store";
import { listarDesejos } from "@/lib/dados/desejos";
import { listarEscritos } from "@/lib/dados/escritos";
import { listarMemorias } from "@/lib/dados/memorias";
import { listarRestaurantes } from "@/lib/dados/restaurantes";
import { MusicaProvider } from "@/lib/musica-contexto";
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
  const restaurantes = listarRestaurantes();
  return (
    <SessaoProvider perfil={perfil}>
      <AcervoProvider memorias={memorias} escritos={escritos} desejos={desejos} restaurantes={restaurantes}>
        {/* Um só player para o app: a música continua ao trocar de sala. */}
        <MusicaProvider>
          <Casca gaveta={gaveta}>{children}</Casca>
        </MusicaProvider>
      </AcervoProvider>
    </SessaoProvider>
  );
}
