"use client";

import { Chapa } from "@/components/ornamentos/Chapa";
import { DivisorLuas } from "@/components/ornamentos/DivisorLuas";
import { Carimbo } from "@/components/ui/Carimbo";
import { Gaveta } from "@/components/ui/Gaveta";
import { IconeLapis } from "@/components/ui/IconeLapis";
import { ordenarPorData, useAcervo, useMemorias } from "@/lib/acervo-store";
import { assinaturaNota, procedencia, rotuloCategoria } from "@/lib/categorias";
import { dataLonga } from "@/lib/datas";
import { useParams } from "next/navigation";
import { Suspense, useLayoutEffect } from "react";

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

function Ficha({ tombo }: { tombo: string }) {
  const { fecharFicha, abrirFicha, sortear, sorteada, editarMemoria, registrarFicha } = useAcervo();
  const ordem = ordenarPorData(useMemorias());
  const i = ordem.findIndex((x) => x.tombo === tombo);
  const m = i >= 0 ? ordem[i] : null;

  useLayoutEffect(() => registrarFicha(tombo), [registrarFicha, tombo]);

  if (!m) {
    return (
      <Gaveta aoFechar={fecharFicha} rotulo="Peça não encontrada">
        <div className="sheet-topo flex justify-between items-center">
          <span className="mono text-soft">{tombo}</span>
          <button type="button" className="mono px-2" onClick={fecharFicha}>
            Fechar
          </button>
        </div>
        <h2 className="disp mt-5" style={{ fontSize: 38 }}>
          Peça não encontrada
        </h2>
        <p className="lede">Este número de tombo não está no acervo. Talvez a peça tenha sido apagada.</p>
      </Gaveta>
    );
  }

  const ir = (d: number) => abrirFicha(ordem[(i + d + ordem.length) % ordem.length].tombo);
  const minha = m.criadoPor === "eu";

  const campos: [string, string][] = [
    ["Nº de tombo", m.tombo],
    ["Data", dataLonga(m.data, m.precisao)],
    ["Local", m.local || "não informado"],
    ["Categoria", rotuloCategoria(m.categoria)],
    ["Técnica", m.tecnica || "não informada"],
    ["Procedência", procedencia(m.criadoPor)],
    ["Status", m.desejoOrigemId ? "incorporada de um desejo" : "catalogada"],
  ];

  return (
    <Gaveta aoFechar={fecharFicha} rotulo={m.titulo}>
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
        <Chapa memoria={m} proporcao="4/5" />
      </div>
      <div className="flex justify-between items-start gap-3 mt-5">
        <h2 className="disp" style={{ fontSize: 38 }}>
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
        {m.musica && (
          <div>
            <dt>Música tema</dt>
            <dd>
              {m.musica.titulo}
              {m.musica.artista && <span className="text-soft">, {m.musica.artista}</span>}
              {m.musica.url && (
                <>
                  <br />
                  <a
                    className="mono musica-ouvir"
                    href={m.musica.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Ouvir ${m.musica.titulo} (abre em outra aba)`}
                  >
                    ouvir ↗
                  </a>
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
    </Gaveta>
  );
}
