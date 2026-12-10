"use client";

import { dataLonga } from "@/lib/datas";
import type { ReactNode } from "react";

/** Campo de formulário: rótulo em mono acima do controle. */
export function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="lbl">{rotulo}</span>
      {children}
    </label>
  );
}

/**
 * Data sugerida pelo EXIF, abaixo do campo de data: "data da foto; pode mudar" quando
 * já é a do campo, ou "a foto é de …" com o atalho "usar esta data".
 */
export function DicaData({ sugestao, data, usar }: { sugestao: string | null; data: string; usar: (dia: string) => void }) {
  if (!sugestao) return null;
  if (sugestao === data) return <p className="mono text-soft dica-data">data da foto; pode mudar</p>;
  return (
    <p className="mono text-soft dica-data">
      a foto é de {dataLonga(sugestao)}
      <button type="button" className="mono dica-usar" onClick={() => usar(sugestao)}>
        usar esta data
      </button>
    </p>
  );
}
