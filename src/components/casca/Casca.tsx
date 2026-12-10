"use client";

import { Ficha } from "@/components/acervo/Ficha";
import { Leitura } from "@/components/escritos/Leitura";
import { DivisorLuas } from "@/components/ornamentos/DivisorLuas";
import { Registro } from "@/components/registrar/Registro";
import { useAcervo } from "@/lib/acervo-store";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Conta } from "./Conta";

const SALAS = [
  { href: "/acervo", rotulo: "Acervo" },
  { href: "/escritos", rotulo: "Escritos" },
  { href: "/desejos", rotulo: "Desejos" },
] as const;

/**
 * Casca do app: barra lateral de 288px no desktop (≥1024px), barra superior discreta,
 * barra inferior de vidro no celular/tablet e a gaveta/folha da ficha, leitura e registro.
 */
export function Casca({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { memorias, escritos, desejos, painel, aviso, abrirRegistro, sortear, fechar } = useAcervo();
  const contagens: Record<(typeof SALAS)[number]["href"], number> = {
    "/acervo": memorias.length,
    "/escritos": escritos.length,
    // Desejos vividos viram peça no Acervo: contam só os que ainda estão na lista.
    "/desejos": desejos.filter((d) => d.status !== "vivido").length,
  };
  const ativa = (href: string) => pathname === href || pathname.startsWith(href + "/");
  // A leitura pertence à sala Escritos: fecha ao trocar de sala, como no protótipo.
  const aoNavegar = () => {
    if (painel?.tipo === "leitura") fechar();
  };

  return (
    <div className={painel ? "app dr" : "app"}>
      <aside className="side" aria-label="Salas do acervo">
        <span className="brand">Acervo</span>
        <p className="mono text-soft" style={{ margin: "8px 0 30px" }}>
          {memorias.length} peças catalogadas
        </p>
        <p className="grp">salas</p>
        <nav aria-label="Salas">
          {SALAS.map((s) => (
            <Link key={s.href} href={s.href} className={ativa(s.href) ? "sn on" : "sn"} aria-current={ativa(s.href) ? "page" : undefined} onNavigate={aoNavegar}>
              <span className="t">{s.rotulo}</span>
              <span className="ld" aria-hidden="true" />
              <span className="mono">{String(contagens[s.href]).padStart(2, "0")}</span>
            </Link>
          ))}
        </nav>
        <div style={{ marginTop: 28 }}>
          <button type="button" className="pill w-full" onClick={abrirRegistro}>
            Registrar
          </button>
          <button type="button" className="pill w-full mt-3" onClick={sortear}>
            Lembrança aleatória
          </button>
        </div>
        <div style={{ marginTop: "auto" }}>
          <DivisorLuas />
          <p className="mono text-soft" style={{ textAlign: "center" }}>
            uma coleção de duas
          </p>
        </div>
      </aside>

      <div className="mn">
        <header className="top">
          <span className="mono text-soft">dados de exemplo</span>
          <Suspense fallback={null}>
            <Conta />
          </Suspense>
        </header>
        <main>{children}</main>
      </div>

      <nav className="nav" aria-label="Navegação principal">
        {SALAS.slice(0, 2).map((s) => (
          <Link key={s.href} href={s.href} className={ativa(s.href) ? "on" : ""} aria-current={ativa(s.href) ? "page" : undefined} onNavigate={aoNavegar}>
            {s.rotulo}
          </Link>
        ))}
        <button type="button" className="plus" aria-label="Registrar novo item" onClick={abrirRegistro}>
          +
        </button>
        <Link href="/desejos" className={ativa("/desejos") ? "on" : ""} aria-current={ativa("/desejos") ? "page" : undefined} onNavigate={aoNavegar}>
          Desejos
        </Link>
      </nav>

      {painel?.tipo === "ficha" && <Ficha id={painel.id} sorteada={painel.sorteada} />}
      {painel?.tipo === "leitura" && <Leitura id={painel.id} />}
      {painel?.tipo === "registro" && <Registro key={JSON.stringify(painel.edicao)} edicao={painel.edicao} />}

      {aviso && (
        <div key={aviso.id} className="toast" role="status">
          {aviso.texto}
        </div>
      )}
    </div>
  );
}
