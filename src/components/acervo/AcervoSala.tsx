"use client";

import { CabecalhoPagina } from "@/components/ornamentos/CabecalhoPagina";
import { Chapa } from "@/components/ornamentos/Chapa";
import { Chips } from "@/components/ui/Chips";
import { Carregando, ErroCarregar } from "@/components/ui/Estados";
import { PlayerTema } from "@/components/ui/MiniPlayer";
import { Segmentado } from "@/components/ui/Segmentado";
import { caminhoFicha, ordenarPorData, useAcervo, useMemorias } from "@/lib/acervo-store";
import { CATEGORIAS_MEMORIA, pecasCatalogadas, rotuloCategoria } from "@/lib/categorias";
import { dataCurta, grupoDoMes } from "@/lib/datas";
import type { CategoriaMemoria, Memoria } from "@/lib/tipos";
import Link from "next/link";
import { Suspense, useState } from "react";

type Visao = "indice" | "galeria";
type Filtro = CategoriaMemoria | "todas";

const VISOES = [
  { valor: "indice", rotulo: "Índice" },
  { valor: "galeria", rotulo: "Galeria" },
] as const;
const FILTROS: readonly { valor: Filtro; rotulo: string }[] = [{ valor: "todas", rotulo: "Todas" }, ...CATEGORIAS_MEMORIA];
const PROPORCOES = ["4/5", "1/1", "3/4", "5/4"];

/**
 * Sala do Acervo. Cabeçalho, alternância e filtros vão no shell estático; só o que depende
 * das peças (contagem, destaques e lista) espera os dados, cada parte no seu <Suspense>.
 */
export function AcervoSala() {
  const { sortear } = useAcervo();
  const [visao, setVisao] = useState<Visao>("indice");
  const [filtro, setFiltro] = useState<Filtro>("todas");

  return (
    <section className="pg">
      {/* Abertura: em áreas ≥ 900px vira grade com os destaques numa coluna à direita. */}
      <div className="abertura">
        <CabecalhoPagina
          linha={
            <ErroCarregar mensagem="coleção ✦" compacto>
              <Suspense fallback="coleção ✦">
                <LinhaColecao />
              </Suspense>
            </ErroCarregar>
          }
          titulo="Acervo"
          subtitulo="uma coleção de duas, catalogada à luz de vela."
        />
        <PlayerTema />
        <button type="button" className="pill mobonly" onClick={sortear}>
          Lembrança aleatória
        </button>
        <ErroCarregar mensagem="" compacto>
          <Suspense fallback={null}>
            <Destaques />
          </Suspense>
        </ErroCarregar>
        <Segmentado rotulo="Modo de exibição" opcoes={VISOES} valor={visao} aoMudar={setVisao} />
        <div className="filtros mt-3">
          <Chips rotulo="Filtrar por categoria" opcoes={FILTROS} valor={filtro} aoMudar={setFiltro} />
        </div>
      </div>
      <ErroCarregar mensagem="Não foi possível abrir o acervo agora. Confira a conexão e tente de novo.">
        <Suspense fallback={<Carregando texto="abrindo o acervo…" />}>
          <Pecas visao={visao} filtro={filtro} />
        </Suspense>
      </ErroCarregar>
    </section>
  );
}

function LinhaColecao() {
  return <>coleção ✦ {pecasCatalogadas(useMemorias().length)}</>;
}

/** Link para a ficha: URL própria, sem rolar a página por baixo da gaveta. */
function useLinkFicha() {
  const { aoAbrirRotaPorLink } = useAcervo();
  return (m: Memoria) => ({ href: caminhoFicha(m.tombo), scroll: false, onNavigate: aoAbrirRotaPorLink });
}

/** "últimas peças catalogadas": as duas mais recentes, em arco, a segunda 40px abaixo. */
function Destaques() {
  const linkFicha = useLinkFicha();
  const recentes = ordenarPorData(useMemorias()).slice(0, 2);
  if (recentes.length === 0) return null;
  return (
    <div className="featw">
      <p className="grp">últimas peças catalogadas</p>
      <div className="feat">
        {recentes.map((m, i) => (
          <Link key={m.id} {...linkFicha(m)} className="arch" style={{ marginTop: i ? 40 : 0, textAlign: "left" }}>
            <Chapa memoria={m} proporcao="3/4" />
            <span className="t block mt-2" style={{ fontSize: 18 }}>
              {m.titulo}
            </span>
            <span className="mono text-soft">{m.tombo}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

/** Índice em produção: agrupado por ano e mês, do mais recente para o mais antigo. */
function agruparPorMes(ms: readonly Memoria[]) {
  const grupos: { chave: string; rotulo: string; itens: Memoria[] }[] = [];
  for (const m of ms) {
    const { chave, rotulo } = grupoDoMes(m.data, m.precisao);
    const ultimo = grupos.at(-1);
    if (ultimo?.chave === chave) ultimo.itens.push(m);
    else grupos.push({ chave, rotulo, itens: [m] });
  }
  return grupos;
}

function Pecas({ visao, filtro }: { visao: Visao; filtro: Filtro }) {
  const linkFicha = useLinkFicha();
  const { abrirRegistro } = useAcervo();
  const memorias = useMemorias();
  const lista = ordenarPorData(memorias).filter((m) => filtro === "todas" || m.categoria === filtro);

  if (memorias.length === 0) {
    return (
      <div className="vazio">
        <p className="lede">O acervo ainda está vazio. Qual lembrança vai inaugurar a coleção?</p>
        <button type="button" className="pill" onClick={() => abrirRegistro("memoria")}>
          Registrar a primeira peça
        </button>
      </div>
    );
  }
  if (lista.length === 0) return <p className="lede">Nenhuma peça nesta categoria ainda.</p>;

  if (visao === "galeria") {
    return (
      <div className="col">
        {lista.map((m, i) => (
          <Link key={m.id} {...linkFicha(m)} className={i % 3 === 1 ? "arch" : ""}>
            <Chapa memoria={m} proporcao={i % 3 === 1 ? "3/4" : PROPORCOES[i % 4]} />
            <span className="t block mt-2" style={{ fontSize: 20 }}>
              {m.titulo}
            </span>
            <span className="mono text-soft">{dataCurta(m.data, m.precisao)}</span>
          </Link>
        ))}
      </div>
    );
  }

  return agruparPorMes(lista).map((g) => (
    <section key={g.chave} className="idx-grupo" aria-label={g.rotulo}>
      <h2 className="idx-mes">{g.rotulo}</h2>
      {g.itens.map((m) => (
        <Link key={m.id} {...linkFicha(m)} className="irow">
          <span className="mono text-soft">{dataCurta(m.data, m.precisao)}</span>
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
        </Link>
      ))}
    </section>
  ));
}
