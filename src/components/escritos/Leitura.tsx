"use client";

import { Carregando, ErroCarregar } from "@/components/ui/Estados";
import { Gaveta } from "@/components/ui/Gaveta";
import { IconeLapis } from "@/components/ui/IconeLapis";
import { LETRA_LEITURA, useAcervo, useEscritos } from "@/lib/acervo-store";
import { assinaturaEscrito, rotuloTipo } from "@/lib/categorias";
import { dataLonga } from "@/lib/datas";
import { useParams } from "next/navigation";
import { Suspense, useId, useLayoutEffect } from "react";

/**
 * Leitura de um texto aberta pela URL (/escritos/ES-2026.001): gaveta no desktop,
 * tela cheia no celular. Fica no layout do slot @gaveta, como a ficha do Acervo.
 */
export function LeituraDaRota() {
  return (
    <Suspense fallback={null}>
      <LeituraPorTombo />
    </Suspense>
  );
}

function LeituraPorTombo() {
  const params = useParams<{ tombo?: string }>();
  const tombo = params.tombo ? decodeURIComponent(params.tombo) : null;
  return tombo ? <Leitura tombo={tombo} /> : null;
}

/**
 * A gaveta e a barra de cima (A- A+, Fechar) abrem na hora; o texto espera os dados
 * no seu <Suspense>. Assim dá para fechar mesmo se a biblioteca demorar ou falhar.
 */
function Leitura({ tombo }: { tombo: string }) {
  const { fecharLeitura, registrarLeitura, tamanhoLeitura: z, setTamanhoLeitura } = useAcervo();
  const idTitulo = useId();

  useLayoutEffect(() => registrarLeitura(tombo), [registrarLeitura, tombo]);

  return (
    <Gaveta aoFechar={fecharLeitura} rotulo={`Leitura, ${tombo}`} idRotulo={idTitulo} cheia>
      <div className="sheet-topo flex justify-between items-center">
        <span className="flex">
          <button
            type="button"
            className="mono px-3"
            aria-label="Diminuir letra"
            disabled={z <= LETRA_LEITURA.min}
            onClick={() => setTamanhoLeitura(Math.max(LETRA_LEITURA.min, z - LETRA_LEITURA.passo))}
          >
            A-
          </button>
          <button
            type="button"
            className="mono px-3"
            aria-label="Aumentar letra"
            disabled={z >= LETRA_LEITURA.max}
            onClick={() => setTamanhoLeitura(Math.min(LETRA_LEITURA.max, z + LETRA_LEITURA.passo))}
          >
            A+
          </button>
        </span>
        <span className="flex">
          <ErroCarregar mensagem="" compacto>
            <Suspense fallback={null}>
              <LapisDaAutora tombo={tombo} />
            </Suspense>
          </ErroCarregar>
          <button type="button" className="mono px-2" onClick={fecharLeitura}>
            Fechar
          </button>
        </span>
      </div>
      <ErroCarregar mensagem="Não foi possível abrir o texto agora. Confira a conexão e tente de novo.">
        <Suspense fallback={<Carregando texto="abrindo o texto…" />}>
          <Texto tombo={tombo} idTitulo={idTitulo} tamanho={z} />
        </Suspense>
      </ErroCarregar>
    </Gaveta>
  );
}

/** Lápis de editar: só para quem escreveu (o RLS garante no banco). */
function LapisDaAutora({ tombo }: { tombo: string }) {
  const { editarEscrito } = useAcervo();
  const e = useEscritos().find((x) => x.tombo === tombo);
  if (!e || e.autora !== "eu") return null;
  return (
    <button type="button" className="px-2" aria-label="Editar texto" title="Editar" onClick={() => editarEscrito(e)}>
      <IconeLapis />
    </button>
  );
}

function Texto({ tombo, idTitulo, tamanho }: { tombo: string; idTitulo: string; tamanho: number }) {
  const e = useEscritos().find((x) => x.tombo === tombo);

  if (!e) {
    return (
      <>
        <p className="mono mt-6 text-soft">{tombo}</p>
        <h2 id={idTitulo} className="disp mt-2" style={{ fontSize: 38 }}>
          Texto não encontrado
        </h2>
        <p className="lede">Este número de tombo não está nos Escritos. Talvez o texto tenha sido apagado.</p>
      </>
    );
  }

  return (
    <>
      <p className="mono mt-6 text-soft">
        {e.tombo}, {rotuloTipo(e.tipo)}
      </p>
      {e.status === "rascunho" && <p className="mono marca-rascunho mt-1">rascunho, só você vê</p>}
      <h2 id={idTitulo} className="disp mt-2" style={{ fontSize: 48 }}>
        {e.titulo}
      </h2>
      {e.epigrafe && <p className="epigrafe">{e.epigrafe}</p>}
      <div className="body mt-8" style={{ fontSize: tamanho, lineHeight: 1.75, maxWidth: "34ch" }}>
        {e.corpo}
      </div>
      <p className="mono mt-8 text-soft">
        escrito por {assinaturaEscrito(e)}, {dataLonga(e.dataEscrita)}
      </p>
    </>
  );
}
