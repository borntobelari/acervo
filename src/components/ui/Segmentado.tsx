"use client";

import type { OpcaoChip } from "./Chips";

/** Alternância em pílula (ativo preto com texto papel). Ex.: Índice | Galeria. */
export function Segmentado<T extends string>({
  opcoes,
  valor,
  aoMudar,
  rotulo,
}: {
  opcoes: readonly OpcaoChip<T>[];
  valor: T;
  aoMudar: (v: T) => void;
  rotulo: string;
}) {
  return (
    <div className="seg" role="group" aria-label={rotulo}>
      {opcoes.map((o) => (
        <button key={o.valor} type="button" className={valor === o.valor ? "on" : ""} aria-pressed={valor === o.valor} onClick={() => aoMudar(o.valor)}>
          {o.rotulo}
        </button>
      ))}
    </div>
  );
}
