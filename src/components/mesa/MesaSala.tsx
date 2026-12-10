"use client";

import { CabecalhoPagina } from "@/components/ornamentos/CabecalhoPagina";
import { Carimbo } from "@/components/ui/Carimbo";
import { Chips } from "@/components/ui/Chips";
import { Carregando, ErroCarregar } from "@/components/ui/Estados";
import { IconeLapis } from "@/components/ui/IconeLapis";
import { useAcervo, useRestaurantes } from "@/lib/acervo-store";
import { cifroes, rotuloVoltaria, rotuloVr } from "@/lib/categorias";
import { dataLonga } from "@/lib/datas";
import type { Restaurante } from "@/lib/tipos";
import { Suspense, useState } from "react";
import { NotaGeral } from "./campos";

type FiltroStatus = "todos" | "a_provar" | "visitado";
type FiltroVr = "todos" | "vr";

const STATUS: readonly { valor: FiltroStatus; rotulo: string }[] = [
  { valor: "todos", rotulo: "Todos" },
  { valor: "a_provar", rotulo: "A provar" },
  { valor: "visitado", rotulo: "Visitados" },
];
const VR: readonly { valor: FiltroVr; rotulo: string }[] = [
  { valor: "todos", rotulo: "Com ou sem VR" },
  { valor: "vr", rotulo: "Aceita VR" },
];

/** Visitados: maior nota geral primeiro (sem avaliação, no fim); empate, a visita mais recente. */
const porNota = (a: Restaurante, b: Restaurante) =>
  (b.notaGeral ?? -1) - (a.notaGeral ?? -1) || (b.visitadoEm ?? "").localeCompare(a.visitadoEm ?? "");

/**
 * Sala "À mesa" (CLAUDE.md, fase 8): filtros por status e VR, os restaurantes a provar e,
 * abaixo, os visitados com o carimbo e a nota geral. Cabeçalho e filtros vão no shell
 * estático; a lista espera os dados no seu <Suspense>.
 */
export function MesaSala() {
  const [status, setStatus] = useState<FiltroStatus>("todos");
  const [vr, setVr] = useState<FiltroVr>("todos");

  return (
    <section className="pg">
      <CabecalhoPagina orbe="rose" linha="roteiro ✦ à mesa" titulo="À mesa" subtitulo="onde queremos comer e onde já comemos juntas." />
      <Chips rotulo="Filtrar por visita" opcoes={STATUS} valor={status} aoMudar={setStatus} />
      <Chips rotulo="Filtrar por vale-refeição" opcoes={VR} valor={vr} aoMudar={setVr} />
      <ErroCarregar mensagem="Não foi possível abrir “À mesa” agora. Confira a conexão e tente de novo.">
        <Suspense fallback={<Carregando texto="pondo a mesa…" />}>
          <Lista status={status} vr={vr} />
        </Suspense>
      </ErroCarregar>
    </section>
  );
}

function Lista({ status, vr }: { status: FiltroStatus; vr: FiltroVr }) {
  const { abrirRegistro } = useAcervo();
  const restaurantes = useRestaurantes();

  if (restaurantes.length === 0) {
    return (
      <div className="vazio">
        <p className="lede">A mesa ainda está vazia. Onde vocês querem comer juntas?</p>
        <button type="button" className="pill" onClick={() => abrirRegistro("restaurante")}>
          Adicionar um restaurante
        </button>
      </div>
    );
  }

  const lista = restaurantes.filter((r) => (status === "todos" || r.status === status) && (vr === "todos" || r.aceitaVr === true));
  if (lista.length === 0) return <p className="lede">Nada por aqui com esses filtros. Que tal adicionar um restaurante?</p>;

  const aProvar = lista.filter((r) => r.status === "a_provar");
  const visitados = lista.filter((r) => r.status === "visitado").sort(porNota);

  return (
    <>
      {aProvar.length > 0 ? (
        <section className="gw" aria-label="A provar">
          {aProvar.map((r) => (
            <LinhaRestaurante key={r.id} r={r} />
          ))}
        </section>
      ) : (
        status !== "visitado" && <p className="lede">Todos já foram provados. Que tal um restaurante novo?</p>
      )}
      {visitados.length > 0 && (
        <section aria-labelledby="visitados-titulo">
          <h2 id="visitados-titulo" className="disp mt-8 vividos-titulo">
            Visitados
          </h2>
          <div className="gw">
            {visitados.map((r) => (
              <LinhaRestaurante key={r.id} r={r} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function LinhaRestaurante({ r }: { r: Restaurante }) {
  const { abrirComemos, editarRestaurante, abrirRestaurante } = useAcervo();
  const visitado = r.status === "visitado";
  const topo = [r.tombo, ...r.cozinhas, cifroes(r.faixaPreco)].filter(Boolean).join(", ");
  const lugar = [r.onde, rotuloVr(r.aceitaVr)].filter(Boolean).join(" · ");

  return (
    <div className="wish">
      <div>
        <span className="tag">{topo}</span>
        <br />
        <button type="button" className="t mesa-nome" aria-label={`Abrir a ficha de ${r.nome}`} onClick={() => abrirRestaurante(r.id)}>
          {r.nome}
        </button>
        {r.porQue && <p className="wish-porque">{r.porQue}</p>}
        {lugar && <span className="tag">{lugar}</span>}
        {visitado && r.visitadoEm && (
          <p className="tag mesa-visita">
            fomos em {dataLonga(r.visitadoEm)}
            {r.voltariamos && `; ${rotuloVoltaria(r.voltariamos)}`}
          </p>
        )}
        {/* Sempre das duas: as duas editam (só quem cadastrou apaga). */}
        <button type="button" className="px-2 align-middle" aria-label={`Editar restaurante: ${r.nome}`} title="Editar" onClick={() => editarRestaurante(r)}>
          <IconeLapis />
        </button>
      </div>
      {visitado ? (
        <div className="wish-vivido">
          <Carimbo linhas={["comemos", "aqui"]} />
          {r.notaGeral !== null ? <NotaGeral nota={r.notaGeral} /> : <span className="mono text-soft mesa-sem-nota">sem nota</span>}
          <button type="button" className="mono ver-peca" aria-label={`Ver ficha: ${r.nome}`} onClick={() => abrirRestaurante(r.id)}>
            ver ficha
          </button>
        </div>
      ) : (
        <button type="button" className="pill flex-none" aria-label={`Comemos aqui: ${r.nome}`} onClick={() => abrirComemos(r)}>
          Comemos aqui!
        </button>
      )}
    </div>
  );
}
