"use client";

import { Chapa } from "@/components/ornamentos/Chapa";
import { DivisorLuas } from "@/components/ornamentos/DivisorLuas";
import { Carimbo } from "@/components/ui/Carimbo";
import { Gaveta } from "@/components/ui/Gaveta";
import { IconeLapis } from "@/components/ui/IconeLapis";
import { ordenarPorData, useAcervo } from "@/lib/acervo-store";
import { assinaturaNota, procedencia, rotuloCategoria } from "@/lib/categorias";
import { dataLonga } from "@/lib/datas";

/** Ficha da peça: gaveta no desktop, folha no celular. */
export function Ficha({ id, sorteada }: { id: string; sorteada: boolean }) {
  const { memorias, fechar, abrirFicha, sortear, editarMemoria } = useAcervo();
  const ordem = ordenarPorData(memorias);
  const i = Math.max(0, ordem.findIndex((x) => x.id === id));
  const m = ordem[i];
  if (!m) return null;
  const ir = (d: number) => abrirFicha(ordem[(i + d + ordem.length) % ordem.length].id);

  const campos: [string, string][] = [
    ["Nº de tombo", m.tombo],
    ["Data", dataLonga(m.data)],
    ["Local", m.local || "não informado"],
    ["Categoria", rotuloCategoria(m.categoria)],
    ["Técnica", m.tecnica || "não informada"],
    ["Procedência", procedencia(m.criadoPor)],
    ["Status", m.desejoOrigemId ? "incorporada de um desejo" : "catalogada"],
  ];

  return (
    <Gaveta aoFechar={fechar} rotulo={m.titulo}>
      <div className="sheet-topo flex justify-between items-center">
        <span className="mono text-soft">
          ficha {i + 1} de {ordem.length}
        </span>
        <span className="flex">
          <button type="button" className="mono px-2" aria-label="Ficha anterior" onClick={() => ir(-1)}>
            ‹
          </button>
          <button type="button" className="mono px-2" onClick={() => ir(1)}>
            próxima ›
          </button>
          <button type="button" className="px-2" aria-label="Editar peça" title="Editar" onClick={() => editarMemoria(m.id)}>
            <IconeLapis />
          </button>
          <button type="button" className="mono px-2" onClick={fechar}>
            Fechar
          </button>
        </span>
      </div>
      <div className="arch">
        <Chapa memoria={m} proporcao="4/5" />
      </div>
      <div className="flex justify-between items-start gap-3 mt-5">
        <h2 className="disp" style={{ fontSize: 38 }}>
          {m.titulo}
        </h2>
        {m.desejoOrigemId && <Carimbo />}
      </div>
      <dl>
        {campos.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <DivisorLuas />
      {m.notas.map((n, j) => (
        <p className="note" key={j}>
          {n.texto}
          <br />
          <span className="mono text-soft" style={{ fontStyle: "normal" }}>
            nota {assinaturaNota(n.autora)}
          </span>
        </p>
      ))}
      {sorteada && (
        <button type="button" className="pill mt-4" onClick={sortear}>
          Sortear outra
        </button>
      )}
    </Gaveta>
  );
}
