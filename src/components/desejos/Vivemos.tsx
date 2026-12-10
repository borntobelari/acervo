"use client";

import { CampoFotos, useFotos } from "@/components/registrar/CampoFotos";
import { Campo, DicaData } from "@/components/registrar/campos";
import { Gaveta } from "@/components/ui/Gaveta";
import { viverDesejo } from "@/lib/acoes/desejos";
import type { EntradaFotoNova } from "@/lib/acoes/fotos";
import { useAcervo } from "@/lib/acervo-store";
import { CATEGORIAS_MEMORIA, categoriaDoDesejo, rotuloCategoriaDesejo } from "@/lib/categorias";
import { hojeISO } from "@/lib/datas";
import type { CategoriaMemoria, Desejo, Gradiente } from "@/lib/tipos";
import { useId, useRef, useState, useTransition } from "react";

/** Placeholder das prévias enquanto a foto é preparada (lavanda, como a sala de Desejos). */
const GRADIENTE_PREVIA: Gradiente = ["lav", "ice"];

type CampoComErro = "data" | "categoria" | "nota" | "fotos";

/**
 * Folha do "Vivemos isso!" (docs/ACERVO.md, seção 2.5): já vem preenchida com o título,
 * a categoria mapeada pela primeira etiqueta e o vínculo com o desejo. As duas só informam
 * data, fotos (opcionais) e uma nota. Ao confirmar, marcar_vivido cria a peça AC- vinculada
 * e marca o desejo como vivido, numa transação.
 */
export function Vivemos({ desejo }: { desejo: Desejo }) {
  const { fechar, concluirVivido } = useAcervo();
  // Etiqueta sem sala correspondente: a categoria fica em branco e a folha pergunta.
  const mapeada = categoriaDoDesejo(desejo);
  const perguntar = mapeada === "outros";
  const [hoje] = useState(hojeISO);
  const [data, setData] = useState(hoje);
  const [categoria, setCategoria] = useState<CategoriaMemoria | "">(perguntar ? "" : mapeada);
  const [nota, setNota] = useState("");
  const [erro, setErro] = useState<{ texto: string; campo: CampoComErro | null } | null>(null);
  const [guardando, iniciar] = useTransition();
  const idAlerta = useId();
  const idDicaCategoria = useId();
  const invalido = (c: CampoComErro) => (erro?.campo === c ? { "aria-invalid": true, "aria-describedby": idAlerta } : {});

  // A primeira foto com data no EXIF preenche a data enquanto ninguém mexeu nela.
  const dataMexida = useRef(false);
  const fotos = useFotos([], (dia) => {
    if (dataMexida.current) return;
    dataMexida.current = true;
    setData(dia);
  });

  const ok = categoria !== "" && data !== "";
  const rotuloEnviar = fotos.envio
    ? fotos.envio.total > 1
      ? `Enviando fotos, ${fotos.envio.atual} de ${fotos.envio.total}…`
      : "Enviando foto…"
    : guardando
      ? "Incorporando…"
      : "Incorporar ao acervo";

  const enviar = () =>
    iniciar(async () => {
      setErro(null);
      if (categoria === "") {
        setErro({ texto: "Escolha em que sala do acervo a peça entra.", campo: "categoria" });
        return;
      }
      let novas: EntradaFotoNova[] = [];
      if (fotos.itens.length > 0) {
        const envio = await fotos.enviar();
        if (!envio.ok) {
          setErro({ texto: envio.erro, campo: "fotos" });
          return;
        }
        // Folha nova: todas as fotos são novas (já enviadas ao Storage).
        novas = envio.fotos.filter((x): x is EntradaFotoNova => "caminho" in x);
      }

      // Enquanto a gravação corre, fechar a folha não apaga os arquivos enviados.
      fotos.registrarGravacao("incerto");
      let r: Awaited<ReturnType<typeof viverDesejo>>;
      try {
        r = await viverDesejo({ desejoId: desejo.id, data, categoria, nota, fotos: novas });
      } catch {
        setErro({ texto: "Não foi possível guardar agora. Confira a conexão e tente de novo.", campo: null });
        return;
      }
      fotos.registrarGravacao(r.ok ? "gravou" : "falhou");
      if (r.ok) concluirVivido(r);
      else setErro({ texto: r.erro, campo: r.campo });
    });

  return (
    <Gaveta
      aoFechar={fechar}
      rotulo={`Vivemos isso: ${desejo.titulo}`}
      aoEnviar={(e) => {
        e.preventDefault();
        if (!ok || guardando) return;
        enviar();
      }}
    >
      <div className="sheet-topo flex justify-between items-center">
        <h2 className="disp" style={{ fontSize: 34 }}>
          Vivemos isso!
        </h2>
        <button type="button" className="mono px-2" onClick={fechar}>
          Fechar
        </button>
      </div>

      <div className="vivido-origem">
        <span className="tag">
          {desejo.tombo}, {rotuloCategoriaDesejo(desejo.categoria)}
        </span>
        <br />
        <span className="t">{desejo.titulo}</span>
        <p className="lede">entra no acervo como uma peça nova, com o carimbo e o vínculo com este desejo.</p>
      </div>

      <CampoFotos fotos={fotos} gradiente={GRADIENTE_PREVIA} invalido={invalido("fotos")} />
      <p className="mono text-soft dica-data">fotos são opcionais; dá para incluir depois, editando a peça.</p>

      <Campo rotulo="Categoria">
        <select
          className="in"
          value={categoria}
          aria-describedby={idDicaCategoria}
          onChange={(e) => setCategoria(e.target.value as CategoriaMemoria)}
          {...invalido("categoria")}
        >
          {perguntar && (
            <option value="" disabled>
              escolha a sala
            </option>
          )}
          {CATEGORIAS_MEMORIA.map((c) => (
            <option key={c.valor} value={c.valor}>
              {c.rotulo}
            </option>
          ))}
        </select>
      </Campo>
      <p id={idDicaCategoria} className="mono text-soft dica-data">
        {perguntar
          ? desejo.tags[0]
            ? `a etiqueta “${desejo.tags[0]}” não diz a sala; escolha uma.`
            : "o desejo não tem etiqueta; escolha a sala."
          : `pela etiqueta “${desejo.tags[0]}”; pode mudar.`}
      </p>

      <Campo rotulo="Data">
        <input
          className="in"
          type="date"
          value={data}
          max={hoje}
          required
          onChange={(e) => {
            dataMexida.current = true;
            setData(e.target.value);
          }}
          {...invalido("data")}
        />
      </Campo>
      <DicaData sugestao={fotos.sugestaoData} data={data} usar={setData} />

      <Campo rotulo="Nota">
        <textarea className="in" value={nota} placeholder="como foi?" onChange={(e) => setNota(e.target.value)} {...invalido("nota")} />
      </Campo>

      <p id={idAlerta} className="alerta" role="alert" hidden={!erro}>
        {erro?.texto}
      </p>

      <button type="submit" className="pill mt-6" style={{ opacity: ok && !guardando ? 1 : 0.45 }} aria-disabled={!ok || guardando}>
        {rotuloEnviar}
      </button>
    </Gaveta>
  );
}
