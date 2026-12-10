"use client";

import { CabecalhoPagina } from "@/components/ornamentos/CabecalhoPagina";
import { Carimbo } from "@/components/ui/Carimbo";
import { Chips } from "@/components/ui/Chips";
import { Carregando, ErroCarregar } from "@/components/ui/Estados";
import { IconeLapis } from "@/components/ui/IconeLapis";
import { caminhoFicha, useAcervo, useDesejos, useMemorias } from "@/lib/acervo-store";
import { podeEditarDesejo, rotuloCategoriaDesejo, rotuloDono } from "@/lib/categorias";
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

/**
 * Sala de Desejos ("futuras aquisições"): filtros por pessoa e categoria, os desejos a viver
 * e, abaixo, os vividos com o carimbo e o link para a peça. O cabeçalho e os filtros vão no
 * shell estático; a lista espera os dados no seu <Suspense>.
 */
export function DesejosSala() {
  const [pessoa, setPessoa] = useState<FiltroPessoa>("todos");
  const [categoria, setCategoria] = useState<FiltroCategoria>("todas");

  return (
    <section className="pg">
      <CabecalhoPagina orbe="lav" linha="lista ✦ futuras aquisições" titulo="Desejos" subtitulo="o que queremos ganhar e viver juntas." />
      <Chips rotulo="Filtrar por pessoa" opcoes={PESSOAS} valor={pessoa} aoMudar={setPessoa} />
      <Chips rotulo="Filtrar por categoria" opcoes={CATEGORIAS} valor={categoria} aoMudar={setCategoria} />
      <ErroCarregar mensagem="Não foi possível abrir a lista de desejos agora. Confira a conexão e tente de novo.">
        <Suspense fallback={<Carregando texto="abrindo a lista…" />}>
          <Lista pessoa={pessoa} categoria={categoria} />
        </Suspense>
      </ErroCarregar>
    </section>
  );
}

function Lista({ pessoa, categoria }: { pessoa: FiltroPessoa; categoria: FiltroCategoria }) {
  const { abrirRegistro } = useAcervo();
  const desejos = useDesejos();

  if (desejos.length === 0) {
    return (
      <div className="vazio">
        <p className="lede">A lista ainda está vazia. O que vocês querem ganhar ou viver juntas?</p>
        <button type="button" className="pill" onClick={() => abrirRegistro("desejo")}>
          Adicionar um desejo
        </button>
      </div>
    );
  }

  const lista = desejos.filter(
    (w) => (pessoa === "todos" || (w.dono ?? "duas") === pessoa) && (categoria === "todas" || w.categoria === categoria),
  );
  if (lista.length === 0) return <p className="lede">Nada por aqui com esses filtros. Que tal adicionar um desejo?</p>;

  const aViver = lista.filter((w) => w.status !== "vivido");
  const vividos = lista.filter((w) => w.status === "vivido");

  return (
    <>
      {aViver.length > 0 ? (
        <section className="gw" aria-label="A viver">
          {aViver.map((w) => (
            <LinhaDesejo key={w.id} w={w} />
          ))}
        </section>
      ) : (
        <p className="lede">Tudo por aqui já foi vivido. Que tal um desejo novo?</p>
      )}
      {vividos.length > 0 && (
        <section aria-labelledby="vividos-titulo">
          <h2 id="vividos-titulo" className="disp mt-8 vividos-titulo">
            Vividos
          </h2>
          <div className="gw">
            {vividos.map((w) => (
              <LinhaDesejo key={w.id} w={w} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

const rotuloStatus = (w: Desejo) => (w.status === "vivido" ? "vivido" : w.status === "planejando" ? "planejando" : "desejado");

function LinhaDesejo({ w }: { w: Desejo }) {
  const { vivemosIsso, editarDesejo } = useAcervo();
  const vivido = w.status === "vivido";
  return (
    <div className="wish">
      <div>
        <span className="tag">
          {w.tombo}, {rotuloCategoriaDesejo(w.categoria)}, {rotuloStatus(w)}
        </span>
        <br />
        <span className="t">{w.titulo}</span>
        {w.porQue && <p className="wish-porque">{w.porQue}</p>}
        <span className="tag">
          {rotuloDono(w.dono)}
          {w.tags.length ? ", " + w.tags.join(", ") : ""}
        </span>
        {/* Quem cadastrou edita; se for das duas, as duas editam (o RLS garante no banco). */}
        {podeEditarDesejo(w) && (
          <button type="button" className="px-2 align-middle" aria-label={`Editar desejo: ${w.titulo}`} title="Editar" onClick={() => editarDesejo(w)}>
            <IconeLapis />
          </button>
        )}
      </div>
      {vivido ? (
        <div className="wish-vivido">
          <Carimbo />
          <ErroCarregar mensagem="" compacto>
            <Suspense fallback={null}>
              <VerPeca desejo={w} />
            </Suspense>
          </ErroCarregar>
        </div>
      ) : (
        <button type="button" className="pill flex-none" aria-label={`Vivemos isso: ${w.titulo}`} onClick={() => vivemosIsso(w)}>
          Vivemos isso!
        </button>
      )}
    </div>
  );
}

/** "ver peça": a peça é derivada de memorias.desejo_origem_id (sem chave circular). */
function VerPeca({ desejo }: { desejo: Desejo }) {
  const { aoAbrirRotaPorLink } = useAcervo();
  const peca = useMemorias().find((m) => m.desejoOrigemId === desejo.id);
  if (!peca) return null;
  return (
    <Link
      href={caminhoFicha(peca.tombo)}
      scroll={false}
      onNavigate={aoAbrirRotaPorLink}
      className="mono ver-peca"
      aria-label={`Ver peça ${peca.tombo}: ${desejo.titulo}`}
    >
      ver peça
    </Link>
  );
}
