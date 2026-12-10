"use client";

import { Gaveta } from "@/components/ui/Gaveta";
import { IconeLapis } from "@/components/ui/IconeLapis";
import { useAcervo } from "@/lib/acervo-store";
import { pronomeAutora, rotuloTipo } from "@/lib/categorias";
import { dataLonga } from "@/lib/datas";

/** Leitura de um escrito: gaveta no desktop, tela cheia no celular. Fonte de 16 a 26px. */
export function Leitura({ id }: { id: string }) {
  const { escritos, fechar, editarEscrito, tamanhoLeitura: z, setTamanhoLeitura } = useAcervo();
  const o = escritos.find((x) => x.id === id);
  if (!o) return null;

  return (
    <Gaveta aoFechar={fechar} rotulo={o.titulo} cheia>
      <div className="sheet-topo flex justify-between items-center">
        <span className="flex">
          <button type="button" className="mono px-3" aria-label="Diminuir letra" onClick={() => setTamanhoLeitura(Math.max(16, z - 2))}>
            A-
          </button>
          <button type="button" className="mono px-3" aria-label="Aumentar letra" onClick={() => setTamanhoLeitura(Math.min(26, z + 2))}>
            A+
          </button>
        </span>
        <span className="flex">
          <button type="button" className="px-2" aria-label="Editar texto" title="Editar" onClick={() => editarEscrito(o.id)}>
            <IconeLapis />
          </button>
          <button type="button" className="mono px-2" onClick={fechar}>
            Fechar
          </button>
        </span>
      </div>
      <p className="mono mt-6 text-soft">
        {o.tombo}, {rotuloTipo(o.tipo)}
      </p>
      <h2 className="disp mt-2" style={{ fontSize: 48 }}>
        {o.titulo}
      </h2>
      {o.epigrafe && <p style={{ fontStyle: "italic", color: "var(--soft)" }}>{o.epigrafe}</p>}
      <div className="body mt-8" style={{ fontSize: z, lineHeight: 1.75, maxWidth: "34ch" }}>
        {o.corpo}
      </div>
      <p className="mono mt-8 text-soft">
        escrito por {pronomeAutora(o.autora)}, {dataLonga(o.dataEscrita)}
      </p>
    </Gaveta>
  );
}
