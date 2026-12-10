"use client";

import { Campo, DicaData } from "@/components/registrar/campos";
import { Segmentado } from "@/components/ui/Segmentado";
import type { FormVisita } from "@/lib/acervo-store";
import { CRITERIOS_AVALIACAO, formatarNota, OPCOES_VOLTARIA } from "@/lib/categorias";
import { useId } from "react";

/**
 * Nota de 1 a 5 em ✦ (cheia) / ✧ (vazia): rádios nativos escondidos, alvo de 44px por estrela
 * e o valor sempre escrito ("4 de 5"), nunca só pela forma ou pela cor.
 */
export function Estrelas({ rotulo, valor, aoMudar }: { rotulo: string; valor: number; aoMudar: (n: number) => void }) {
  const nome = useId();
  return (
    <fieldset className="estrelas">
      <legend className="lbl">{rotulo}</legend>
      <div className="estrelas-op">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="estrela">
            <input className="sr-only" type="radio" name={nome} value={n} checked={valor === n} onChange={() => aoMudar(n)} />
            <span aria-hidden="true">{n <= valor ? "✦" : "✧"}</span>
            <span className="sr-only">
              {n} de 5
            </span>
          </label>
        ))}
        <span className="mono text-soft estrelas-valor" aria-hidden="true">
          {valor ? `${valor} de 5` : "sem nota"}
        </span>
      </div>
    </fieldset>
  );
}

/** "✦ 4,3" com o número sempre escrito; leitor de tela ouve "nota geral 4,3 de 5". */
export function NotaGeral({ nota, rotulo = "nota geral" }: { nota: number | null; rotulo?: string }) {
  if (nota === null) return null;
  const n = formatarNota(nota);
  return (
    <span className="nota-geral" role="img" aria-label={`${rotulo} ${n} de 5`}>
      <span aria-hidden="true">✦ {n}</span>
    </span>
  );
}

type CampoVisitaComErro = "data" | "avaliacao" | "pratoPreferido" | "nota";

/**
 * Campos da visita, no "Comemos aqui!" e na edição de um restaurante visitado: data,
 * "voltaríamos?" e a avaliação de quem está logada (as três notas juntas, prato e nota).
 */
export function CamposVisita({
  v,
  mudar,
  hoje,
  sugestaoData,
  aoMexerNaData,
  invalido,
}: {
  v: FormVisita;
  mudar: (patch: Partial<FormVisita>) => void;
  hoje: string;
  sugestaoData: string | null;
  aoMexerNaData: () => void;
  invalido: (c: CampoVisitaComErro) => Record<string, unknown>;
}) {
  const idDica = useId();
  const avaliou = Boolean(v.ambiente || v.comida || v.custoBeneficio || v.pratoPreferido || v.nota);
  return (
    <>
      <Campo rotulo="Dia da visita">
        <input
          className="in"
          type="date"
          value={v.data}
          max={hoje}
          required
          onChange={(e) => {
            aoMexerNaData();
            mudar({ data: e.target.value });
          }}
          {...invalido("data")}
        />
      </Campo>
      <DicaData sugestao={sugestaoData} data={v.data} usar={(dia) => mudar({ data: dia })} />

      <div className="campo-status">
        <span className="lbl">Voltaríamos?</span>
        {/* Sem resposta ainda: nenhuma opção marcada. */}
        <Segmentado<FormVisita["voltariamos"]>
          rotulo="Voltaríamos?"
          opcoes={OPCOES_VOLTARIA}
          valor={v.voltariamos}
          aoMudar={(x) => mudar({ voltariamos: x })}
        />
      </div>

      <fieldset className="avaliacao" aria-describedby={idDica} {...invalido("avaliacao")}>
        <legend className="grp">minha avaliação</legend>
        <p id={idDica} className="mono text-soft dica-data">
          de 1 a 5; a nota geral é a média, junto com a dela.
        </p>
        {CRITERIOS_AVALIACAO.map((c) => (
          <Estrelas key={c.chave} rotulo={c.rotulo} valor={v[c.chave]} aoMudar={(n) => mudar({ [c.chave]: n })} />
        ))}
        {v.ambiente > 0 && v.comida > 0 && v.custoBeneficio > 0 && (
          <p className="mono text-soft dica-data">
            minha média: {formatarNota((v.ambiente + v.comida + v.custoBeneficio) / 3)}
          </p>
        )}
        <Campo rotulo="Prato preferido">
          <input className="in" value={v.pratoPreferido} placeholder="ex.: o risoto de cogumelos" onChange={(e) => mudar({ pratoPreferido: e.target.value })} {...invalido("pratoPreferido")} />
        </Campo>
        <Campo rotulo="Minha nota">
          <textarea className="in" value={v.nota} placeholder="como foi?" onChange={(e) => mudar({ nota: e.target.value })} {...invalido("nota")} />
        </Campo>
        {avaliou && (
          <button
            type="button"
            className="mono apagar-link mt-2"
            onClick={() => mudar({ ambiente: 0, comida: 0, custoBeneficio: 0, pratoPreferido: "", nota: "" })}
          >
            limpar minha avaliação
          </button>
        )}
      </fieldset>
    </>
  );
}
