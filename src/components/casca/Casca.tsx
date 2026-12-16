"use client";

import { Vivemos } from "@/components/desejos/Vivemos";
import { Comemos } from "@/components/mesa/Comemos";
import { FichaRestaurante } from "@/components/mesa/FichaRestaurante";
import { Levar } from "@/components/mesa/Levar";
import { DivisorLuas } from "@/components/ornamentos/DivisorLuas";
import { Registro } from "@/components/registrar/Registro";
import { ErroCarregar } from "@/components/ui/Estados";
import { TocandoAgora } from "@/components/ui/MiniPlayer";
import { useAcervo, useDesejos, useEscritos, useMemorias, useRestaurantes } from "@/lib/acervo-store";
import { pecasCatalogadas } from "@/lib/categorias";
import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { AbrirRestaurantePorAviso } from "./Avisos";
import { Conta } from "./Conta";

const SALAS = [
  { segmento: "acervo", rotulo: "Acervo" },
  { segmento: "escritos", rotulo: "Escritos" },
  { segmento: "desejos", rotulo: "Desejos" },
  { segmento: "mesa", rotulo: "À mesa" },
] as const;

type Segmento = (typeof SALAS)[number]["segmento"];

function ContagemAcervo({ formato }: { formato: "frase" | "numero" }) {
  const n = useMemorias().length;
  return formato === "frase" ? pecasCatalogadas(n) : String(n).padStart(2, "0");
}

function ContagemEscritos() {
  return String(useEscritos().length).padStart(2, "0");
}

/** Desejos vividos viram peça no Acervo: contam só os que ainda estão na lista. */
function ContagemDesejos() {
  return String(useDesejos().filter((d) => d.status !== "vivido").length).padStart(2, "0");
}

/** À mesa: contam os restaurantes ainda a provar. */
function ContagemMesa() {
  return String(useRestaurantes().filter((r) => r.status === "a_provar").length).padStart(2, "0");
}

const CONTAGENS: Record<Segmento, () => ReactNode> = {
  acervo: () => <ContagemAcervo formato="numero" />,
  escritos: () => <ContagemEscritos />,
  desejos: () => <ContagemDesejos />,
  mesa: () => <ContagemMesa />,
};

/** Contagem de uma sala na barra lateral: "--" enquanto carrega ou se a leitura falhar. */
function Contagem({ segmento }: { segmento: Segmento }) {
  return (
    <ErroCarregar mensagem="--" compacto>
      <Suspense fallback="--">{CONTAGENS[segmento]()}</Suspense>
    </ErroCarregar>
  );
}

/**
 * Link de sala com o estado ativo. A sala ativa vem do segmento da página, não da URL:
 * com a ficha aberta por cima de Escritos (Lembrança aleatória), a URL é /acervo/…
 * mas a sala continua Escritos. O segmento só existe em tempo de execução (a rota
 * interceptada não sabe de onde se veio), então o shell sai com o link neutro.
 */
function LinkSala({ segmento, classe, children }: { segmento: Segmento; classe: string; children: ReactNode }) {
  const link = (ativa: boolean) => (
    <Link
      href={`/${segmento}`}
      className={[classe, ativa && "on"].filter(Boolean).join(" ") || undefined}
      aria-current={ativa ? "page" : undefined}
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
 * barra inferior de vidro no celular/tablet, a gaveta de Registrar/editar e o slot `gaveta`
 * (rotas com URL própria: a ficha /acervo/AC-2026.004 e a leitura /escritos/ES-2026.001).
 * Ficha e leitura fecham sozinhas ao trocar de sala: o slot casa a sala com null.
 */
export function Casca({ children, gaveta }: { children: ReactNode; gaveta: ReactNode }) {
  const { painel, aviso, gavetas, abrirRegistro, sortear } = useAcervo();

  return (
    <div className={gavetas > 0 ? "app dr" : "app"}>
      <aside className="side" aria-label="Salas do acervo">
        <span className="brand">Acervo</span>
        <p className="mono text-soft" style={{ margin: "8px 0 30px" }}>
          <ErroCarregar mensagem=" " compacto>
            <Suspense fallback={" "}>
              <ContagemAcervo formato="frase" />
            </Suspense>
          </ErroCarregar>
        </p>
        <p className="grp">salas</p>
        <nav aria-label="Salas">
          {SALAS.map((s) => (
            <LinkSala key={s.segmento} segmento={s.segmento} classe="sn">
              <span className="t">{s.rotulo}</span>
              <span className="ld" aria-hidden="true" />
              <span className="mono">
                <Contagem segmento={s.segmento} />
              </span>
            </LinkSala>
          ))}
        </nav>
        <div style={{ marginTop: 28 }}>
          <button type="button" className="pill w-full" onClick={() => abrirRegistro()}>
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
          <div className="top-esq">
            <TocandoAgora />
          </div>
          <Suspense fallback={null}>
            <Conta />
          </Suspense>
        </header>
        <main>{children}</main>
      </div>

      <nav className="nav" aria-label="Navegação principal">
        {SALAS.slice(0, 2).map((s) => (
          <LinkSala key={s.segmento} segmento={s.segmento} classe="">
            {s.rotulo}
          </LinkSala>
        ))}
        <button type="button" className="plus" aria-label="Registrar novo item" onClick={() => abrirRegistro()}>
          +
        </button>
        {SALAS.slice(2).map((s) => (
          <LinkSala key={s.segmento} segmento={s.segmento} classe="">
            {s.rotulo}
          </LinkSala>
        ))}
      </nav>

      {gaveta}
      <Suspense fallback={null}>
        <AbrirRestaurantePorAviso />
      </Suspense>
      {painel?.tipo === "registro" && (
        <Registro key={JSON.stringify([painel.edicao, painel.inicial])} edicao={painel.edicao} inicial={painel.inicial} />
      )}
      {painel?.tipo === "vivido" && <Vivemos key={painel.desejo.id} desejo={painel.desejo} />}
      {painel?.tipo === "restaurante" && <FichaRestaurante key={painel.id} id={painel.id} />}
      {painel?.tipo === "comemos" && <Comemos key={painel.restaurante.id} restaurante={painel.restaurante} />}
      {painel?.tipo === "levar" && <Levar key={painel.restaurante.id} restaurante={painel.restaurante} />}

      {aviso && (
        <div key={aviso.id} className="toast" role="status">
          {aviso.texto}
        </div>
      )}
    </div>
  );
}
