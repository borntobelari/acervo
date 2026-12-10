"use client";

import { CabecalhoPagina } from "@/components/ornamentos/CabecalhoPagina";
import { Carimbo } from "@/components/ui/Carimbo";
import { Chips } from "@/components/ui/Chips";
import { IconeLapis } from "@/components/ui/IconeLapis";
import { caminhoFicha, useAcervo, useMemorias } from "@/lib/acervo-store";
import { rotuloCategoriaDesejo, rotuloDono } from "@/lib/categorias";
import type { CategoriaDesejo, Desejo } from "@/lib/tipos";
import Link from "next/link";
import { Suspense, useState } from "react";

type FiltroPessoa = "todos" | "eu" | "ela" | "duas";
type FiltroCategoria = "todas" | CategoriaDesejo;

const PESSOAS: readonly { valor: FiltroPessoa; rotulo: string }[] = [
  { valor: "todos", rotulo: "Todos" },
  { valor: "eu", rotulo: "Meus" },
  { valor: "ela", rotulo: "Dela" },
  { valor: "duas", rotulo: "Das duas" },
];
const CATEGORIAS: readonly { valor: FiltroCategoria; rotulo: string }[] = [
  { valor: "todas", rotulo: "Todas" },
  { valor: "objeto", rotulo: "Presentes e objetos" },
  { valor: "experiencia", rotulo: "Experiências" },
];

/** "ver peça": a memória gerada é derivada de memorias.desejo_origem_id (sem chave circular). */
function VerPeca({ desejoId }: { desejoId: string }) {
  const { aoAbrirFichaPorLink } = useAcervo();
  const peca = useMemorias().find((m) => m.desejoOrigemId === desejoId);
  if (!peca) return null;
  return (
    <Link href={caminhoFicha(peca.tombo)} scroll={false} onNavigate={aoAbrirFichaPorLink} className="mono ver-peca">
      ver peça
    </Link>
  );
}

export function DesejosSala() {
  const { desejos, vivemosIsso, editarDesejo } = useAcervo();
  const [pessoa, setPessoa] = useState<FiltroPessoa>("todos");
  const [categoria, setCategoria] = useState<FiltroCategoria>("todas");

  const lista = desejos.filter(
    (w) => (pessoa === "todos" || (w.dono ?? "duas") === pessoa) && (categoria === "todas" || w.categoria === categoria),
  );
  const vividos = lista.filter((w) => w.status === "vivido");

  const linha = (w: Desejo) => {
    const vivido = w.status === "vivido";
    return (
      <div className="wish" key={w.id}>
        <div>
          <span className="tag">
            {w.tombo}, {rotuloCategoriaDesejo(w.categoria)}, {vivido ? "vivido" : "desejado"}
          </span>
          <br />
          <span className="t">{w.titulo}</span>
          {w.porQue && (
            <p className="text-soft" style={{ fontStyle: "italic", margin: "2px 0" }}>
              {w.porQue}
            </p>
          )}
          <span className="tag">
            {rotuloDono(w.dono)}
            {w.tags.length ? ", " + w.tags.join(", ") : ""}
          </span>
          <button type="button" className="px-2 align-middle" aria-label={`Editar desejo: ${w.titulo}`} title="Editar" onClick={() => editarDesejo(w.id)}>
            <IconeLapis />
          </button>
        </div>
        {vivido ? (
          <div className="text-center">
            <Carimbo />
            <Suspense fallback={null}>
              <VerPeca desejoId={w.id} />
            </Suspense>
          </div>
        ) : (
          <button type="button" className="pill flex-none" onClick={() => vivemosIsso(w.id)}>
            Vivemos isso!
          </button>
        )}
      </div>
    );
  };

  return (
    <section className="pg">
      <CabecalhoPagina orbe="lav" linha="lista ✦ futuras aquisições" titulo="Desejos" subtitulo="o que queremos ganhar e viver juntas." />
      <Chips rotulo="Filtrar por pessoa" opcoes={PESSOAS} valor={pessoa} aoMudar={setPessoa} />
      <Chips rotulo="Filtrar por categoria" opcoes={CATEGORIAS} valor={categoria} aoMudar={setCategoria} />
      <div className="gw">{lista.filter((w) => w.status !== "vivido").map(linha)}</div>
      {vividos.length > 0 && (
        <h3 className="disp mt-8" style={{ fontSize: 30 }}>
          Vividos
        </h3>
      )}
      <div className="gw">{vividos.map(linha)}</div>
      {lista.length === 0 && <p className="lede">Nada por aqui com esses filtros. Que tal adicionar um desejo?</p>}
    </section>
  );
}
