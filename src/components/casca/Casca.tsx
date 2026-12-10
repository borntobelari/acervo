"use client";

import { Leitura } from "@/components/escritos/Leitura";
import { DivisorLuas } from "@/components/ornamentos/DivisorLuas";
import { Registro } from "@/components/registrar/Registro";
import { useAcervo, useMemorias } from "@/lib/acervo-store";
import { pecasCatalogadas } from "@/lib/categorias";
import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Conta } from "./Conta";

const SALAS = [
  { segmento: "acervo", rotulo: "Acervo" },
  { segmento: "escritos", rotulo: "Escritos" },
  { segmento: "desejos", rotulo: "Desejos" },
] as const;

type Segmento = (typeof SALAS)[number]["segmento"];

function ContagemAcervo({ formato }: { formato: "frase" | "numero" }) {
  const n = useMemorias().length;
  return formato === "frase" ? pecasCatalogadas(n) : String(n).padStart(2, "0");
}

/**
 * Link de sala com o estado ativo. A sala ativa vem do segmento da página, não da URL:
 * com a ficha aberta por cima de Escritos (Lembrança aleatória), a URL é /acervo/…
 * mas a sala continua Escritos. O segmento só existe em tempo de execução (a rota
 * interceptada não sabe de onde se veio), então o shell sai com o link neutro.
 */
function LinkSala({ segmento, classe, aoNavegar, children }: { segmento: Segmento; classe: string; aoNavegar: () => void; children: ReactNode }) {
  const link = (ativa: boolean) => (
    <Link
      href={`/${segmento}`}
      className={[classe, ativa && "on"].filter(Boolean).join(" ") || undefined}
      aria-current={ativa ? "page" : undefined}
      onNavigate={aoNavegar}
    >
      {children}
    </Link>
  );
  return (
    <Suspense fallback={link(false)}>
      <SalaAtiva segmento={segmento} link={link} />
    </Suspense>
  );
}

function SalaAtiva({ segmento, link }: { segmento: Segmento; link: (ativa: boolean) => ReactNode }) {
  return link(useSelectedLayoutSegment() === segmento);
}

/**
 * Casca do app: barra lateral de 288px no desktop (≥1024px), barra superior discreta,
 * barra inferior de vidro no celular/tablet, as gavetas da casca (leitura, registro)
 * e o slot `gaveta` (rotas com URL própria, como a ficha /acervo/AC-2026.004).
 */
export function Casca({ children, gaveta }: { children: ReactNode; gaveta: ReactNode }) {
  const { escritos, desejos, painel, aviso, gavetas, abrirRegistro, sortear, fechar } = useAcervo();
  const contagens: Record<Exclude<Segmento, "acervo">, number> = {
    escritos: escritos.length,
    // Desejos vividos viram peça no Acervo: contam só os que ainda estão na lista.
    desejos: desejos.filter((d) => d.status !== "vivido").length,
  };
  // A leitura pertence à sala Escritos: fecha ao trocar de sala, como no protótipo.
  const aoNavegar = () => {
    if (painel?.tipo === "leitura") fechar();
  };

  return (
    <div className={gavetas > 0 ? "app dr" : "app"}>
      <aside className="side" aria-label="Salas do acervo">
        <span className="brand">Acervo</span>
        <p className="mono text-soft" style={{ margin: "8px 0 30px" }}>
          <Suspense fallback={" "}>
            <ContagemAcervo formato="frase" />
          </Suspense>
        </p>
        <p className="grp">salas</p>
        <nav aria-label="Salas">
          {SALAS.map((s) => (
            <LinkSala key={s.segmento} segmento={s.segmento} classe="sn" aoNavegar={aoNavegar}>
              <span className="t">{s.rotulo}</span>
              <span className="ld" aria-hidden="true" />
              <span className="mono">
                {s.segmento === "acervo" ? (
                  <Suspense fallback="--">
                    <ContagemAcervo formato="numero" />
                  </Suspense>
                ) : (
                  String(contagens[s.segmento]).padStart(2, "0")
                )}
              </span>
            </LinkSala>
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
          <span className="mono text-soft">escritos e desejos de exemplo</span>
          <Suspense fallback={null}>
            <Conta />
          </Suspense>
        </header>
        <main>{children}</main>
      </div>

      <nav className="nav" aria-label="Navegação principal">
        {SALAS.slice(0, 2).map((s) => (
          <LinkSala key={s.segmento} segmento={s.segmento} classe="" aoNavegar={aoNavegar}>
            {s.rotulo}
          </LinkSala>
        ))}
        <button type="button" className="plus" aria-label="Registrar novo item" onClick={abrirRegistro}>
          +
        </button>
        <LinkSala segmento="desejos" classe="" aoNavegar={aoNavegar}>
          Desejos
        </LinkSala>
      </nav>

      {gaveta}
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
