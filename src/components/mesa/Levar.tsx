"use client";

import { Chapa } from "@/components/ornamentos/Chapa";
import { CampoFotos, useFotos } from "@/components/registrar/CampoFotos";
import { Campo, DicaData } from "@/components/registrar/campos";
import { Gaveta } from "@/components/ui/Gaveta";
import type { EntradaFotoNova } from "@/lib/acoes/fotos";
import { levarParaAcervo } from "@/lib/acoes/restaurantes";
import { useAcervo } from "@/lib/acervo-store";
import { hojeISO } from "@/lib/datas";
import type { Gradiente, Restaurante } from "@/lib/tipos";
import { useId, useState, useTransition } from "react";

const GRADIENTE_PREVIA: Gradiente = ["rose", "lav"];

type CampoComErro = "titulo" | "data" | "nota" | "fotos";

/**
 * "Levar para o Acervo" (opcional, só em visitados): uma peça nova, categoria restaurante,
 * com as fotos escolhidas (as do restaurante são copiadas; dá para incluir outras). Feito
 * para a foto de vocês, não a do prato: por isso nada vem marcado.
 */
export function Levar({ restaurante: r }: { restaurante: Restaurante }) {
  const { fechar, concluirPainel } = useAcervo();
  const [hoje] = useState(hojeISO);
  const [titulo, setTitulo] = useState(r.nome);
  const [data, setData] = useState(r.visitadoEm ?? hoje);
  const [nota, setNota] = useState("");
  const [escolhidas, setEscolhidas] = useState<string[]>([]);
  const [erro, setErro] = useState<{ texto: string; campo: CampoComErro | null } | null>(null);
  const [guardando, iniciar] = useTransition();
  const idAlerta = useId();
  const idFotosR = useId();
  const invalido = (c: CampoComErro) => (erro?.campo === c ? { "aria-invalid": true, "aria-describedby": idAlerta } : {});
  const fotos = useFotos([], () => {});

  const total = escolhidas.length + fotos.itens.length;
  const ok = titulo.trim() !== "" && data !== "" && total > 0;
  const rotuloEnviar = fotos.envio
    ? fotos.envio.total > 1
      ? `Enviando fotos, ${fotos.envio.atual} de ${fotos.envio.total}…`
      : "Enviando foto…"
    : guardando
      ? "Levando…"
      : "Levar para o Acervo";

  const alternar = (id: string) => setEscolhidas((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]));

  const enviar = () =>
    iniciar(async () => {
      setErro(null);
      if (total === 0) {
        setErro({ texto: "Escolha pelo menos uma foto para a peça.", campo: "fotos" });
        return;
      }
      let novas: EntradaFotoNova[] = [];
      if (fotos.itens.length > 0) {
        const envio = await fotos.enviar();
        if (!envio.ok) {
          setErro({ texto: envio.erro, campo: "fotos" });
          return;
        }
        novas = envio.fotos.filter((x): x is EntradaFotoNova => "caminho" in x);
      }
      // Ordem da peça: as do restaurante (na ordem da ficha), depois as novas.
      const ids = r.fotos.map((f) => f.id).filter((id) => escolhidas.includes(id));
      const capaNova = novas.findIndex((f) => f.capa);
      const capa = ids.length > 0 ? `r:${ids[0]}` : `n:${Math.max(capaNova, 0)}`;

      fotos.registrarGravacao("incerto");
      let res: Awaited<ReturnType<typeof levarParaAcervo>>;
      try {
        res = await levarParaAcervo({ restauranteId: r.id, titulo, data, nota, fotoIds: ids, novas, capa });
      } catch {
        setErro({ texto: "Não foi possível guardar agora. Confira a conexão e tente de novo.", campo: null });
        return;
      }
      fotos.registrarGravacao(res.ok ? "gravou" : "falhou");
      if (res.ok) concluirPainel(res.aviso);
      else setErro({ texto: res.erro, campo: res.campo });
    });

  return (
    <Gaveta
      aoFechar={fechar}
      rotulo={`Levar para o Acervo: ${r.nome}`}
      aoEnviar={(e) => {
        e.preventDefault();
        if (!ok || guardando) return;
        enviar();
      }}
    >
      <div className="sheet-topo flex justify-between items-center">
        <h2 className="disp" style={{ fontSize: 34 }}>
          Levar para o Acervo
        </h2>
        <button type="button" className="mono px-2" onClick={fechar}>
          Fechar
        </button>
      </div>

      <div className="vivido-origem">
        <span className="tag">{r.tombo}</span>
        <br />
        <span className="t">{r.nome}</span>
        <p className="lede">vira uma peça nova no Acervo, na sala Restaurante. O restaurante continua aqui, como está.</p>
      </div>

      {r.fotos.length > 0 && (
        <fieldset className="levar-fotos" aria-describedby={idFotosR} {...invalido("fotos")}>
          <legend className="lbl">Fotos do restaurante que vão junto</legend>
          <p id={idFotosR} className="mono text-soft dica-data">
            a primeira escolhida vira a capa; dá para trocar depois, editando a peça.
          </p>
          <ul className="levar-lista">
            {r.fotos.map((f, i) => {
              const marcada = escolhidas.includes(f.id);
              return (
                <li key={f.id}>
                  <label className="levar-item">
                    <input type="checkbox" checked={marcada} onChange={() => alternar(f.id)} />
                    <Chapa memoria={{ tombo: r.tombo, gradiente: r.gradiente, imagem: f.imagem, miniatura: f.miniatura }} proporcao="1/1" mini />
                    <span className="mono">
                      foto {i + 1}
                      {f.legenda ? `, ${f.legenda}` : ""}
                      {marcada ? " · vai" : ""}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>
      )}

      <CampoFotos fotos={fotos} gradiente={GRADIENTE_PREVIA} invalido={r.fotos.length === 0 ? invalido("fotos") : {}} />
      <p className="mono text-soft dica-data">
        {r.fotos.length > 0 ? "outras fotos, se quiser (a de vocês duas, por exemplo)." : "a peça precisa de pelo menos uma foto."}
      </p>

      <Campo rotulo="Título">
        <input className="in" value={titulo} onChange={(e) => setTitulo(e.target.value)} {...invalido("titulo")} />
      </Campo>
      <Campo rotulo="Data">
        <input className="in" type="date" value={data} max={hoje} required onChange={(e) => setData(e.target.value)} {...invalido("data")} />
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
