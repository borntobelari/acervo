import { Casca } from "@/components/casca/Casca";
import { AcervoProvider } from "@/lib/acervo-store";
import { obterPerfil } from "@/lib/sessao";
import { SessaoProvider } from "@/lib/sessao-contexto";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  // Promessa sem await: a casca vai para o shell estático e só quem usa o perfil espera.
  const perfil = obterPerfil();
  return (
    <SessaoProvider perfil={perfil}>
      <AcervoProvider>
        <Casca>{children}</Casca>
      </AcervoProvider>
    </SessaoProvider>
  );
}
