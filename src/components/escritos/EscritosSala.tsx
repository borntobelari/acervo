"use client";

import { CabecalhoPagina } from "@/components/ornamentos/CabecalhoPagina";
import { Carregando, ErroCarregar } from "@/components/ui/Estados";
import { caminhoLeitura, useAcervo, useEscritos } from "@/lib/acervo-store";
import { assinaturaEscrito, contarLinhas, contarTextos, rotuloTipo } from "@/lib/categorias";
import { dataCurta } from "@/lib/datas";
import type { Escrito } from "@/lib/tipos";
import Link from "next/link";
import { Suspense } from "react";

/**
 * Sala dos Escritos: índice só de texto, sem cards. O cabeçalho vai no shell estático;
 * a contagem e a lista esperam os dados, cada uma no seu <Suspense>.
 */
export function EscritosSala() {
  return (
    <section className="pg">
      <CabecalhoPagina
        orbe="rose"
        linha={
          <ErroCarregar mensagem="biblioteca ✦" compacto>
            <Suspense fallback="biblioteca ✦">
              <LinhaBiblioteca />
            </Suspense>
          </ErroCarregar>
        }
        titulo="Escritos"
        subtitulo="poemas, cartas e bilhetes, de nós duas."
      />
      <ErroCarregar mensagem="Não foi possível abrir a biblioteca agora. Confira a conexão e tente de novo.">
        <Suspense fallback={<Carregando texto="abrindo a biblioteca…" />}>
          <Indice />
        </Suspense>
      </ErroCarregar>
    </section>
  );
}

function LinhaBiblioteca() {
  return <>biblioteca ✦ {contarTextos(useEscritos().length)}</>;
}

/** Primeira linha com texto (o corpo pode começar por uma estrofe em branco). */
const primeiraLinha = (corpo: string) => corpo.split("\n").find((l) => l.trim())?.trim() ?? "";

function Indice() {
  const { abrirRegistro } = useAcervo();
  const escritos = useEscritos();

  if (escritos.length === 0) {
    return (
      <div className="vazio">
        <p className="lede">A biblioteca ainda está vazia. Que tal o primeiro poema, uma carta ou um bilhete?</p>
        <button type="button" className="pill" onClick={() => abrirRegistro("texto")}>
          Escrever um texto
        </button>
      </div>
    );
  }

  // Rascunhos (só a autora vê) ficam num grupo à parte, acima dos publicados.
  const rascunhos = escritos.filter((e) => e.status === "rascunho");
  if (rascunhos.length === 0) return escritos.map((e) => <LinhaEscrito key={e.id} e={e} />);

  const publicados = escritos.filter((e) => e.status === "publicado");
  return (
    <>
      <section className="idx-grupo" aria-label="Rascunhos, só você vê">
        <h2 className="idx-mes">rascunhos, só você vê</h2>
        {rascunhos.map((e) => (
          <LinhaEscrito key={e.id} e={e} />
        ))}
      </section>
      {publicados.length > 0 && (
        <section className="idx-grupo" aria-label="Publicados">
          <h2 className="idx-mes">publicados</h2>
          {publicados.map((e) => (
            <LinhaEscrito key={e.id} e={e} />
          ))}
        </section>
      )}
    </>
  );
}

function LinhaEscrito({ e }: { e: Escrito }) {
  const { aoAbrirRotaPorLink } = useAcervo();
  const rascunho = e.status === "rascunho";
  return (
    <Link href={caminhoLeitura(e.tombo)} scroll={false} onNavigate={aoAbrirRotaPorLink} className="erow">
      <span className="mono text-soft">
        {e.tombo}
        <br />
        {rotuloTipo(e.tipo)}
        {rascunho && (
          <>
            <br />
            <span className="marca-rascunho">rascunho</span>
          </>
        )}
      </span>
      <span>
        <span className="t">{e.titulo}</span>
        <br />
        <span className="mono text-soft">
          por {assinaturaEscrito(e)}, {dataCurta(e.dataEscrita)}
        </span>
        <br />
        <span className="erow-linha">{primeiraLinha(e.corpo)}</span>
      </span>
      <span className="xt mono text-soft">{contarLinhas(e.corpo)}</span>
    </Link>
  );
}
