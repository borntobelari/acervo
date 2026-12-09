"use client";

import { CabecalhoPagina } from "@/components/ornamentos/CabecalhoPagina";
import { useAcervo } from "@/lib/acervo-store";
import { pronomeAutora, rotuloTipo } from "@/lib/categorias";
import { dataCurta } from "@/lib/datas";

export function EscritosSala() {
  const { escritos, abrirLeitura } = useAcervo();

  return (
    <section className="pg">
      <CabecalhoPagina orbe="rose" linha={`biblioteca ✦ ${escritos.length} textos`} titulo="Escritos" subtitulo="poemas, cartas e bilhetes, de nós duas." />
      {escritos.map((x) => {
        const linhas = x.corpo.split("\n");
        return (
          <button key={x.id} type="button" className="erow" onClick={() => abrirLeitura(x.id)}>
            <span className="mono text-soft">
              {x.tombo}
              <br />
              {rotuloTipo(x.tipo)}
            </span>
            <span>
              <span className="t">{x.titulo}</span>
              <br />
              <span className="mono text-soft">
                por {pronomeAutora(x.autora)}, {dataCurta(x.dataEscrita)}
              </span>
              <br />
              <span className="text-soft" style={{ fontStyle: "italic" }}>
                {linhas[0]}
              </span>
            </span>
            <span className="xt mono text-soft">{linhas.filter(Boolean).length} linhas</span>
          </button>
        );
      })}
    </section>
  );
}
