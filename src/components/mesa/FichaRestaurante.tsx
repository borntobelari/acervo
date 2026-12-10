"use client";

import { Chapa } from "@/components/ornamentos/Chapa";
import { DivisorLuas } from "@/components/ornamentos/DivisorLuas";
import { Carimbo } from "@/components/ui/Carimbo";
import { Carregando, ErroCarregar } from "@/components/ui/Estados";
import { Gaveta } from "@/components/ui/Gaveta";
import { IconeLapis } from "@/components/ui/IconeLapis";
import { caminhoFicha, useAcervo, useMemorias, useRestaurantes } from "@/lib/acervo-store";
import {
  cifroes, CRITERIOS_AVALIACAO, formatarNota, mediaAvaliacao, OPCOES_FAIXA, rotuloVoltaria, vozAvaliacao,
} from "@/lib/categorias";
import { dataLonga } from "@/lib/datas";
import type { Restaurante } from "@/lib/tipos";
import Link from "next/link";
import { Suspense, useId, useState, type ReactNode } from "react";
import { NotaGeral } from "./campos";

/**
 * Ficha de um restaurante de "À mesa" (painel da casca, sem URL própria): fotos, dados,
 * avaliações das duas e as peças levadas ao Acervo. Lê pelo id, então mostra sempre os
 * dados atuais (depois de editar, por exemplo).
 */
export function FichaRestaurante({ id }: { id: string }) {
  const { fechar } = useAcervo();
  const idTitulo = useId();
  return (
    <Gaveta aoFechar={fechar} rotulo="Ficha do restaurante" idRotulo={idTitulo}>
      <ErroCarregar mensagem="Não foi possível abrir a ficha agora. Confira a conexão e tente de novo.">
        <Suspense
          fallback={
            <>
              <Topo />
              <Carregando texto="abrindo a ficha…" />
            </>
          }
        >
          <Conteudo id={id} idTitulo={idTitulo} />
        </Suspense>
      </ErroCarregar>
    </Gaveta>
  );
}

function Topo({ r }: { r?: Restaurante }) {
  const { fechar, editarRestaurante } = useAcervo();
  return (
    <div className="sheet-topo flex justify-between items-center">
      <span className="mono text-soft">{r?.tombo ?? "à mesa"}</span>
      <span className="flex">
        {r && (
          <button type="button" className="px-2" aria-label="Editar restaurante" title="Editar" onClick={() => editarRestaurante(r)}>
            <IconeLapis />
          </button>
        )}
        <button type="button" className="mono px-2" onClick={fechar}>
          Fechar
        </button>
      </span>
    </div>
  );
}

function Conteudo({ id, idTitulo }: { id: string; idTitulo: string }) {
  const { abrirComemos, abrirLevar } = useAcervo();
  const r = useRestaurantes().find((x) => x.id === id);
  const [vista, setVista] = useState<string | null>(null);

  if (!r) {
    return (
      <>
        <Topo />
        <h2 id={idTitulo} className="disp mt-5" style={{ fontSize: 38 }}>
          Restaurante não encontrado
        </h2>
        <p className="lede">Ele não está mais em “À mesa”. Talvez tenha sido apagado.</p>
      </>
    );
  }

  const visitado = r.status === "visitado";
  const capa = r.fotos.find((x) => x.capa) ?? r.fotos[0] ?? null;
  const foto = r.fotos.find((x) => x.id === vista) ?? capa;
  const nFoto = foto ? r.fotos.indexOf(foto) + 1 : 0;
  const faixa = OPCOES_FAIXA.find((o) => o.valor === String(r.faixaPreco ?? ""))?.rotulo;

  const campos: [string, ReactNode][] = [
    ["Nº de tombo", r.tombo],
    [
      "Onde",
      <>
        {r.onde || "não informado"}
        {r.link && (
          <>
            <br />
            <a className="mono musica-ouvir" href={r.link} target="_blank" rel="noopener noreferrer">
              abrir link ↗
            </a>
          </>
        )}
      </>,
    ],
    ["Cozinha", r.cozinhas.length ? r.cozinhas.join(", ") : "não informada"],
    ["Preço", r.faixaPreco ? `${cifroes(r.faixaPreco)}, ${faixa?.split(", ")[1] ?? ""}` : "não sabemos"],
    ["Vale-refeição", r.aceitaVr === null ? "não sabemos" : r.aceitaVr ? "aceita VR" : "não aceita VR"],
    ["Status", visitado && r.visitadoEm ? `visitado em ${dataLonga(r.visitadoEm)}` : "a provar"],
  ];
  if (visitado && r.voltariamos) campos.push(["Voltaríamos?", rotuloVoltaria(r.voltariamos)]);
  if (visitado) campos.push(["Nota geral", r.notaGeral !== null ? <NotaGeral nota={r.notaGeral} /> : "ainda sem avaliação"]);
  campos.push(["Procedência", r.criadoPor === "eu" ? "cadastro meu" : "cadastro dela"]);

  const chapa = { tombo: r.tombo, gradiente: r.gradiente, imagem: foto?.imagem ?? null, miniatura: foto?.miniatura ?? null };

  return (
    <>
      <Topo r={r} />
      {foto && (
        <>
          <div className="arch">
            <Chapa memoria={chapa} proporcao="4/5" descricao={foto.legenda || `Foto ${nFoto} de ${r.nome}`} />
          </div>
          {foto.legenda && <p className="legenda">{foto.legenda}</p>}
        </>
      )}
      {r.fotos.length > 1 && (
        <div className="fotos-tira" role="group" aria-label={`Fotos do restaurante, ${nFoto} de ${r.fotos.length}`}>
          {r.fotos.map((x, j) => (
            <button
              key={x.id}
              type="button"
              className={x === foto ? "on" : undefined}
              aria-current={x === foto ? "true" : undefined}
              aria-label={`Ver foto ${j + 1} de ${r.fotos.length}${x.legenda ? `: ${x.legenda}` : ""}`}
              onClick={() => setVista(x.id)}
            >
              <Chapa memoria={{ ...chapa, imagem: x.imagem, miniatura: x.miniatura }} proporcao="1/1" mini />
            </button>
          ))}
          <span className="mono text-soft fotos-conta" aria-hidden="true">
            foto {nFoto} de {r.fotos.length}
          </span>
        </div>
      )}

      <div className="flex justify-between items-start gap-3 mt-5">
        <h2 id={idTitulo} className="disp mesa-titulo" style={{ fontSize: 38 }}>
          {r.nome}
        </h2>
        {visitado && <Carimbo linhas={["comemos", "aqui"]} />}
      </div>
      {r.porQue && <p className="wish-porque">{r.porQue}</p>}

      <dl>
        {campos.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
        <ErroCarregar mensagem="" compacto>
          <Suspense fallback={null}>
            <PecasLevadas id={r.id} />
          </Suspense>
        </ErroCarregar>
      </dl>

      {visitado && (
        <>
          <DivisorLuas />
          {r.avaliacoes.length === 0 && <p className="lede">Ainda sem avaliação. Pelo lápis, cada uma dá a sua.</p>}
          {r.avaliacoes.map((a) => (
            <div className="note avaliacao-voz" key={a.autora}>
              <p className="mono" style={{ fontStyle: "normal" }}>
                avaliação {vozAvaliacao(a.autora)}: <NotaGeral nota={mediaAvaliacao(a)} rotulo={`média ${vozAvaliacao(a.autora)}`} />
              </p>
              <p className="mono text-soft" style={{ fontStyle: "normal" }}>
                {CRITERIOS_AVALIACAO.map((c) => `${c.rotulo} ${a[c.chave]}`).join(" · ")}
              </p>
              {a.pratoPreferido && <p>prato preferido: {a.pratoPreferido}</p>}
              {a.nota && <p>{a.nota}</p>}
            </div>
          ))}
          {r.avaliacoes.length === 1 && (
            <p className="mono text-soft dica-data">
              {`${r.avaliacoes[0].autora === "eu" ? "falta a avaliação dela" : "falta a sua avaliação, pelo lápis"}; por enquanto a nota geral é ${formatarNota(r.notaGeral ?? 0)}, só com a que já existe.`}
            </p>
          )}
        </>
      )}

      <div className="flex flex-wrap gap-3 mt-6">
        {visitado ? (
          <button type="button" className="pill" onClick={() => abrirLevar(r)}>
            Levar para o Acervo
          </button>
        ) : (
          <button type="button" className="pill" onClick={() => abrirComemos(r)}>
            Comemos aqui!
          </button>
        )}
      </div>
    </>
  );
}

/** Peças levadas deste restaurante ao Acervo (memorias.restaurante_origem_id). */
function PecasLevadas({ id }: { id: string }) {
  const { aoAbrirRotaPorLink } = useAcervo();
  const pecas = useMemorias().filter((m) => m.restauranteOrigemId === id);
  if (pecas.length === 0) return null;
  return (
    <div>
      <dt>No Acervo</dt>
      <dd>
        {pecas.map((m) => (
          <span key={m.id} className="block">
            <Link className="mono musica-ouvir" href={caminhoFicha(m.tombo)} scroll={false} onNavigate={aoAbrirRotaPorLink}>
              {m.tombo}, ver peça
            </Link>
          </span>
        ))}
      </dd>
    </div>
  );
}
