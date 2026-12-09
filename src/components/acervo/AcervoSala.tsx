"use client";

import { CabecalhoPagina } from "@/components/ornamentos/CabecalhoPagina";
import { Chapa } from "@/components/ornamentos/Chapa";
import { Chips } from "@/components/ui/Chips";
import { Segmentado } from "@/components/ui/Segmentado";
import { ordenarPorData, useAcervo } from "@/lib/acervo-store";
import { CATEGORIAS_MEMORIA, rotuloCategoria } from "@/lib/categorias";
import { dataCurta } from "@/lib/datas";
import type { CategoriaMemoria } from "@/lib/tipos";
import { useState } from "react";

type Visao = "indice" | "galeria";
type Filtro = CategoriaMemoria | "todas";

const VISOES = [
  { valor: "indice", rotulo: "Índice" },
  { valor: "galeria", rotulo: "Galeria" },
] as const;
const FILTROS: readonly { valor: Filtro; rotulo: string }[] = [{ valor: "todas", rotulo: "Todas" }, ...CATEGORIAS_MEMORIA];
const PROPORCOES = ["4/5", "1/1", "3/4", "5/4"];

export function AcervoSala() {
  const { memorias, abrirFicha, sortear } = useAcervo();
  const [visao, setVisao] = useState<Visao>("indice");
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const ordem = ordenarPorData(memorias);
  const lista = ordem.filter((m) => filtro === "todas" || m.categoria === filtro);

  return (
    <section className="pg">
      {/* Abertura: em áreas ≥ 900px vira grade com os destaques numa coluna à direita. */}
      <div className="abertura">
        <CabecalhoPagina
          linha={`coleção ✦ ${memorias.length} peças catalogadas`}
          titulo="Acervo"
          subtitulo="uma coleção de duas, catalogada à luz de vela."
        />
        <button type="button" className="pill mobonly" onClick={sortear}>
          Lembrança aleatória
        </button>

        <div className="featw">
          <p className="grp">últimas peças catalogadas</p>
          <div className="feat">
            {ordem.slice(0, 2).map((m, i) => (
              <button key={m.id} type="button" className="arch" style={{ marginTop: i ? 40 : 0, textAlign: "left" }} onClick={() => abrirFicha(m.id)}>
                <Chapa memoria={m} proporcao="3/4" />
                <span className="t block mt-2" style={{ fontSize: 18 }}>
                  {m.titulo}
                </span>
                <span className="mono text-soft">{m.tombo}</span>
              </button>
            ))}
          </div>
        </div>

        <Segmentado rotulo="Modo de exibição" opcoes={VISOES} valor={visao} aoMudar={setVisao} />
        <div className="filtros mt-3">
          <Chips rotulo="Filtrar por categoria" opcoes={FILTROS} valor={filtro} aoMudar={setFiltro} />
        </div>
      </div>

      {lista.length === 0 && <p className="lede">Nenhuma peça nesta categoria ainda. Toque em + para registrar a primeira.</p>}

      {visao === "indice" ? (
        lista.map((m) => (
          <button key={m.id} type="button" className="irow" onClick={() => abrirFicha(m.id)}>
            <span className="mono text-soft">{dataCurta(m.data)}</span>
            <Chapa memoria={m} proporcao="1/1" mini />
            <span>
              <span className="t">{m.titulo}</span>
              <br />
              <span className="mono text-soft">
                {m.tombo}, {m.local || rotuloCategoria(m.categoria)}
              </span>
              <span className="xt text-soft" style={{ fontStyle: "italic", fontSize: 15, marginTop: 4 }}>
                {m.notas[0]?.texto ?? ""}
              </span>
            </span>
            <span className="xt mono">
              {rotuloCategoria(m.categoria)}
              <br />
              <span className="text-soft">{m.local || "sem local"}</span>
            </span>
            <span className="xt mono text-soft">{m.tecnica || "técnica não informada"}</span>
            <span className="xt mono">{m.desejoOrigemId ? "incorporada" : "catalogada"}</span>
          </button>
        ))
      ) : (
        <div className="col">
          {lista.map((m, i) => (
            <button key={m.id} type="button" className={i % 3 === 1 ? "arch" : ""} onClick={() => abrirFicha(m.id)}>
              <Chapa memoria={m} proporcao={i % 3 === 1 ? "3/4" : PROPORCOES[i % 4]} />
              <span className="t block mt-2" style={{ fontSize: 20 }}>
                {m.titulo}
              </span>
              <span className="mono text-soft">{dataCurta(m.data)}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
