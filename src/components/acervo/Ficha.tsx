"use client";

import { Chapa } from "@/components/ornamentos/Chapa";
import { DivisorLuas } from "@/components/ornamentos/DivisorLuas";
import { Carimbo } from "@/components/ui/Carimbo";
import { Carregando, ErroCarregar } from "@/components/ui/Estados";
import { Gaveta } from "@/components/ui/Gaveta";
import { IconeLapis } from "@/components/ui/IconeLapis";
import { PlayerPeca } from "@/components/ui/MiniPlayer";
import { ordenarPorData, useAcervo, useDesejos, useMemorias } from "@/lib/acervo-store";
import { assinaturaNota, descreverTecnica, procedencia, rotuloCategoria } from "@/lib/categorias";
import { dataLonga } from "@/lib/datas";
import { ehAudioDireto } from "@/lib/musica";
import { catchError, type ErrorInfo } from "next/error";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useId, useLayoutEffect, useState } from "react";

/**
 * Ficha da peça aberta pela URL (/acervo/AC-2026.004): gaveta no desktop, folha no celular.
 * Fica no layout do slot @gaveta, então trocar de ficha (‹ próxima ›) mantém a gaveta
 * montada, sem repetir a animação de entrada. O tombo vem da URL no cliente: numa
 * navegação dentro do app a ficha abre na hora, com os dados que já estão no navegador.
 */
export function FichaDaRota() {
  return (
    <Suspense fallback={null}>
      <FichaPorTombo />
    </Suspense>
  );
}

function FichaPorTombo() {
  const params = useParams<{ tombo?: string }>();
  const tombo = params.tombo ? decodeURIComponent(params.tombo) : null;
  return tombo ? <Ficha tombo={tombo} /> : null;
}

/** A outra ponta do vínculo: o desejo que virou esta peça (tombo DE- e título). */
function OrigemDesejo({ id }: { id: string }) {
  const d = useDesejos().find((x) => x.id === id);
  if (!d) return "da lista de desejos";
  return (
    <>
      {d.tombo}, {d.titulo}
      <br />
      <Link className="mono musica-ouvir" href="/desejos">
        ver nos desejos
      </Link>
    </>
  );
}

/** Barra de cima enquanto a ficha carrega, falha ou não existe: dá sempre para fechar. */
function TopoSimples({ tombo }: { tombo: string }) {
  const { fecharFicha } = useAcervo();
  return (
    <div className="sheet-topo flex justify-between items-center">
      <span className="mono text-soft">{tombo}</span>
      <button type="button" className="mono px-2" onClick={fecharFicha}>
        Fechar
      </button>
    </div>
  );
}

const FalhaFicha = catchError(({ tombo }: { tombo: string }, { retry }: ErrorInfo) => (
  <>
    <TopoSimples tombo={tombo} />
    <div className="falha">
      <p className="alerta" role="alert">
        Não foi possível abrir a ficha agora. Confira a conexão e tente de novo.
      </p>
      <button type="button" className="pill mt-4" onClick={() => retry()}>
        Tentar de novo
      </button>
    </div>
  </>
));

/**
 * A gaveta abre na hora; o conteúdo espera as peças no seu <Suspense> (como a leitura
 * dos Escritos). Assim dá para fechar mesmo se o acervo demorar ou falhar.
 */
function Ficha({ tombo }: { tombo: string }) {
  const { fecharFicha, registrarFicha } = useAcervo();
  const idTitulo = useId();

  useLayoutEffect(() => registrarFicha(tombo), [registrarFicha, tombo]);

  return (
    <Gaveta aoFechar={fecharFicha} rotulo={`Ficha, ${tombo}`} idRotulo={idTitulo}>
      <FalhaFicha tombo={tombo}>
        <Suspense
          fallback={
            <>
              <TopoSimples tombo={tombo} />
              <Carregando texto="abrindo a ficha…" />
            </>
          }
        >
          <ConteudoFicha tombo={tombo} idTitulo={idTitulo} />
        </Suspense>
      </FalhaFicha>
    </Gaveta>
  );
}

function ConteudoFicha({ tombo, idTitulo }: { tombo: string; idTitulo: string }) {
  const { fecharFicha, abrirFicha, sortear, sorteada, editarMemoria } = useAcervo();
  const ordem = ordenarPorData(useMemorias());
  const i = ordem.findIndex((x) => x.tombo === tombo);
  const m = i >= 0 ? ordem[i] : null;

  // Foto à vista. Guardada com o tombo: ao trocar de ficha (a gaveta fica montada), volta à capa.
  const [vista, setVista] = useState<{ tombo: string; id: string } | null>(null);

  if (!m) {
    return (
      <>
        <TopoSimples tombo={tombo} />
        <h2 id={idTitulo} className="disp mt-5" style={{ fontSize: 38 }}>
          Peça não encontrada
        </h2>
        <p className="lede">Este número de tombo não está no acervo. Talvez a peça tenha sido apagada.</p>
      </>
    );
  }

  const ir = (d: number) => abrirFicha(ordem[(i + d + ordem.length) % ordem.length].tombo);
  const minha = m.criadoPor === "eu";
  const capa = m.fotos.find((x) => x.capa) ?? m.fotos[0] ?? null;
  const foto = (vista?.tombo === m.tombo && m.fotos.find((x) => x.id === vista.id)) || capa;
  const nFoto = foto ? m.fotos.indexOf(foto) + 1 : 0;

  const campos: [string, string][] = [
    ["Nº de tombo", m.tombo],
    ["Data", dataLonga(m.data, m.precisao)],
    ["Local", m.local || "não informado"],
    ["Categoria", rotuloCategoria(m.categoria)],
    ["Técnica", (foto ? descreverTecnica(foto) : m.tecnica) || "não informada"],
    ["Procedência", procedencia(m.criadoPor)],
    ["Status", m.desejoOrigemId ? "incorporada de um desejo" : "catalogada"],
  ];

  return (
    <>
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
          <button
            type="button"
            className="px-2"
            aria-label={minha ? "Editar peça" : "Escrever minha nota"}
            title={minha ? "Editar" : "Minha nota"}
            onClick={() => editarMemoria(m)}
          >
            <IconeLapis />
          </button>
          <button type="button" className="mono px-2" onClick={fecharFicha}>
            Fechar
          </button>
        </span>
      </div>
      <div className="arch">
        <Chapa
          memoria={foto ? { ...m, imagem: foto.imagem, miniatura: foto.miniatura } : m}
          proporcao="4/5"
          descricao={foto ? foto.legenda || `Foto ${nFoto} de “${m.titulo}”` : undefined}
        />
      </div>
      {foto?.legenda && <p className="legenda">{foto.legenda}</p>}
      {m.fotos.length > 1 && (
        // Outras fotos da peça: miniaturas em chapa; a que está à vista ganha filete e aria-current.
        <div className="fotos-tira" role="group" aria-label={`Fotos da peça, ${nFoto} de ${m.fotos.length}`}>
          {m.fotos.map((x, j) => (
            <button
              key={x.id}
              type="button"
              className={x === foto ? "on" : undefined}
              aria-current={x === foto ? "true" : undefined}
              aria-label={`Ver foto ${j + 1} de ${m.fotos.length}${x.legenda ? `: ${x.legenda}` : ""}`}
              onClick={() => setVista({ tombo: m.tombo, id: x.id })}
            >
              <Chapa memoria={{ ...m, imagem: x.imagem, miniatura: x.miniatura }} proporcao="1/1" mini />
            </button>
          ))}
          <span className="mono text-soft fotos-conta" aria-hidden="true">
            foto {nFoto} de {m.fotos.length}
          </span>
        </div>
      )}
      <div className="flex justify-between items-start gap-3 mt-5">
        <h2 id={idTitulo} className="disp" style={{ fontSize: 38 }}>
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
        {m.desejoOrigemId && (
          <div>
            <dt>Desejo de origem</dt>
            <dd>
              <ErroCarregar mensagem="da lista de desejos" compacto>
                <Suspense fallback="da lista de desejos">
                  <OrigemDesejo id={m.desejoOrigemId} />
                </Suspense>
              </ErroCarregar>
            </dd>
          </div>
        )}
        {m.musica && (
          <div>
            <dt>Música tema</dt>
            <dd>
              {m.musica.titulo}
              {m.musica.artista && <span className="text-soft">, {m.musica.artista}</span>}
              {m.musica.url && (
                <>
                  <br />
                  <PlayerPeca
                    f={{ src: m.musica.url, titulo: m.musica.titulo, artista: m.musica.artista }}
                    url={m.musica.url}
                    direto={ehAudioDireto(m.musica.url)}
                  />
                </>
              )}
            </dd>
          </div>
        )}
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
      {sorteada === m.tombo && (
        <button type="button" className="pill mt-4" onClick={sortear}>
          Sortear outra
        </button>
      )}
    </>
  );
}
