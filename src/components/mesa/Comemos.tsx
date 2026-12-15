"use client";

import { CampoFotos, useFotos } from "@/components/registrar/CampoFotos";
import { Gaveta } from "@/components/ui/Gaveta";
import type { EntradaFotoNova } from "@/lib/acoes/fotos";
import { comemosAqui } from "@/lib/acoes/restaurantes";
import { useAcervo, visitaDoRestaurante, type FormVisita } from "@/lib/acervo-store";
import { hojeISO } from "@/lib/datas";
import type { Gradiente, Restaurante } from "@/lib/tipos";
import { useId, useRef, useState, useTransition } from "react";
import { CamposVisita } from "./campos";

/** Placeholder das prévias enquanto a foto é preparada (rosa, como a sala À mesa). */
const GRADIENTE_PREVIA: Gradiente = ["rose", "ice"];

type CampoComErro = "data" | "avaliacao" | "pratoPreferido" | "nota" | "fotos";

/**
 * Folha do "Comemos aqui!": dia da visita, fotos (opcionais), "voltaríamos?" e a avaliação de
 * quem está logada (a outra avalia depois, pelo lápis). Nada muda até "Guardar visita": um
 * toque sem querer só abre a folha.
 */
export function Comemos({ restaurante }: { restaurante: Restaurante }) {
  const { fechar, concluirPainel } = useAcervo();
  const [hoje] = useState(hojeISO);
  const [v, setV] = useState<FormVisita>(() => visitaDoRestaurante(restaurante, hoje));
  const [erro, setErro] = useState<{ texto: string; campo: CampoComErro | null } | null>(null);
  const [guardando, iniciar] = useTransition();
  const idAlerta = useId();
  const invalido = (c: CampoComErro) => (erro?.campo === c ? { "aria-invalid": true, "aria-describedby": idAlerta } : {});
  const mudar = (patch: Partial<FormVisita>) => setV((x) => ({ ...x, ...patch }));

  // A primeira foto com data no EXIF preenche o dia enquanto ninguém mexeu nele.
  const dataMexida = useRef(false);
  const fotos = useFotos([], (dia) => {
    if (dataMexida.current) return;
    dataMexida.current = true;
    mudar({ data: dia });
  });

  const ok = v.data !== "";
  const rotuloEnviar = fotos.envio
    ? fotos.envio.total > 1
      ? `Enviando fotos, ${fotos.envio.atual} de ${fotos.envio.total}…`
      : "Enviando foto…"
    : guardando
      ? "Guardando…"
      : "Guardar visita";

  const enviar = () =>
    iniciar(async () => {
      setErro(null);
      let novas: EntradaFotoNova[] = [];
      if (fotos.itens.length > 0) {
        const envio = await fotos.enviar();
        if (!envio.ok) {
          setErro({ texto: envio.erro, campo: "fotos" });
          return;
        }
        novas = envio.fotos.filter((x): x is EntradaFotoNova => "caminho" in x);
      }

      fotos.registrarGravacao("incerto");
      let r: Awaited<ReturnType<typeof comemosAqui>>;
      try {
        r = await comemosAqui({ restauranteId: restaurante.id, ...v, fotos: novas });
      } catch {
        setErro({ texto: "Não foi possível guardar agora. Confira a conexão e tente de novo.", campo: null });
        return;
      }
      fotos.registrarGravacao(r.ok ? "gravou" : "falhou");
      if (r.ok) concluirPainel(r.aviso);
      else setErro({ texto: r.erro, campo: r.campo as CampoComErro | null });
    });

  return (
    <Gaveta
      aoFechar={fechar}
      rotulo={`Comemos aqui: ${restaurante.nome}`}
      aoEnviar={(e) => {
        e.preventDefault();
        if (!ok || guardando) return;
        enviar();
      }}
    >
      <div className="sheet-topo flex justify-between items-center">
        <h2 className="disp" style={{ fontSize: 34 }}>
          Comemos aqui!
        </h2>
        <button type="button" className="mono px-2" onClick={fechar}>
          Fechar
        </button>
      </div>

      <div className="vivido-origem">
        <span className="tag">{restaurante.tombo}</span>
        <br />
        <span className="t">{restaurante.nome}</span>
        <p className="lede">vai para “Visitados”, com o carimbo. Ela avalia depois, pelo lápis.</p>
      </div>

      <CamposVisita
        v={v}
        mudar={mudar}
        hoje={hoje}
        sugestaoData={fotos.sugestaoData}
        aoMexerNaData={() => (dataMexida.current = true)}
        invalido={invalido}
      />

      <CampoFotos fotos={fotos} gradiente={GRADIENTE_PREVIA} invalido={invalido("fotos")} contexto="restaurante" />
      <p className="mono text-soft dica-data">fotos são opcionais; dá para incluir depois, pelo lápis.</p>

      <p id={idAlerta} className="alerta" role="alert" hidden={!erro}>
        {erro?.texto}
      </p>

      <button type="submit" className="pill mt-6" style={{ opacity: ok && !guardando ? 1 : 0.45 }} aria-disabled={!ok || guardando}>
        {rotuloEnviar}
      </button>
    </Gaveta>
  );
}
