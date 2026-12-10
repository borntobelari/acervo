"use client";

import { Gaveta } from "@/components/ui/Gaveta";
import { Segmentado } from "@/components/ui/Segmentado";
import { apagarMemoria, salvarMemoria } from "@/lib/acoes/memorias";
import { useAcervo, type FormRegistro, type TipoRegistro } from "@/lib/acervo-store";
import { CATEGORIAS_MEMORIA, TIPOS_ESCRITO } from "@/lib/categorias";
import { dataLonga, hojeISO } from "@/lib/datas";
import type { Gradiente } from "@/lib/tipos";
import { useEffect, useId, useRef, useState, useTransition, type ReactNode } from "react";
import { CampoFotos, useFotos } from "./CampoFotos";

const TIPOS_REGISTRO = [
  { valor: "memoria", rotulo: "Memória" },
  { valor: "texto", rotulo: "Texto" },
  { valor: "desejo", rotulo: "Desejo" },
] as const satisfies readonly { valor: TipoRegistro; rotulo: string }[];

/** Placeholder das prévias enquanto a foto é preparada. */
const GRADIENTE_PREVIA: Gradiente = ["ice", "lav"];

function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="lbl">{rotulo}</span>
      {children}
    </label>
  );
}

type CampoComErro = "titulo" | "data" | "nota" | "musicaTitulo" | "musicaArtista" | "musicaUrl" | "fotos";

/** Registrar (+) e edição: Memória | Texto | Desejo. */
export function Registro({ edicao }: { edicao: Partial<FormRegistro> | null }) {
  const { fechar, salvar, concluirMemoria } = useAcervo();
  const [f, setF] = useState<FormRegistro>(() => ({
    tipoRegistro: "memoria", titulo: "", fotos: [], categoria: "show", data: hojeISO(), local: "", nota: "", soNota: false,
    musicaTitulo: "", musicaArtista: "", musicaUrl: "",
    tipo: "poema", autora: "eu", corpo: "", dono: "duas", categoriaDesejo: "experiencia",
    ...edicao,
  }));
  const [erro, setErro] = useState<{ texto: string; campo: CampoComErro | null } | null>(null);
  const [guardando, iniciar] = useTransition();
  const idAlerta = useId();
  const editando = Boolean(edicao);
  const soNota = f.tipoRegistro === "memoria" && f.soNota;
  const ok = soNota || (f.titulo.trim() !== "" && (f.tipoRegistro !== "texto" || f.corpo.trim() !== ""));
  const set = <K extends keyof FormRegistro>(k: K, v: FormRegistro[K]) => setF((x) => ({ ...x, [k]: v }));
  const invalido = (c: CampoComErro) => (erro?.campo === c ? { "aria-invalid": true, "aria-describedby": idAlerta } : {});

  // Data sugerida pelo EXIF: num registro novo, a primeira foto com data preenche o campo
  // enquanto ninguém mexeu nele. Depois disso (ou na edição), vira só uma sugestão.
  const dataMexida = useRef(editando);
  const fotos = useFotos(f.fotos, (dia) => {
    if (dataMexida.current) return;
    dataMexida.current = true;
    set("data", dia);
  });

  const titulo = soNota ? "Minha nota" : editando ? "Editar" : "Registrar";
  const rotuloEnviar = fotos.envio
    ? fotos.envio.total > 1
      ? `Enviando fotos, ${fotos.envio.atual} de ${fotos.envio.total}…`
      : "Enviando foto…"
    : guardando
      ? "Guardando…"
      : soNota
        ? "Guardar nota"
        : editando
          ? "Salvar alterações"
          : f.tipoRegistro === "memoria"
            ? "Guardar no acervo"
            : f.tipoRegistro === "texto"
              ? "Guardar texto"
              : "Guardar desejo";

  const enviarMemoria = () =>
    iniciar(async () => {
      setErro(null);
      let listaFotos: Parameters<typeof salvarMemoria>[0]["fotos"] = [];
      if (!soNota) {
        if (!editando && fotos.itens.length === 0) {
          setErro({ texto: "Escolha pelo menos uma foto para a peça.", campo: "fotos" });
          return;
        }
        const envio = await fotos.enviar();
        if (!envio.ok) {
          setErro({ texto: envio.erro, campo: "fotos" });
          return;
        }
        listaFotos = envio.fotos;
      }

      // Enquanto a gravação corre, fechar o formulário não apaga os arquivos enviados.
      fotos.registrarGravacao("incerto");
      let r: Awaited<ReturnType<typeof salvarMemoria>>;
      try {
        r = await salvarMemoria({
          id: f.id, soNota: f.soNota, titulo: f.titulo, data: f.data, categoria: f.categoria, local: f.local, nota: f.nota,
          musicaTitulo: f.musicaTitulo, musicaArtista: f.musicaArtista, musicaUrl: f.musicaUrl, fotos: listaFotos,
        });
      } catch {
        // Sem resposta: talvez tenha gravado. As fotos enviadas ficam no bucket por segurança
        // (registrarGravacao continua "incerto").
        setErro({ texto: "Não foi possível guardar agora. Confira a conexão e tente de novo.", campo: null });
        return;
      }
      fotos.registrarGravacao(r.ok ? "gravou" : "falhou");
      if (r.ok) concluirMemoria(r);
      else setErro({ texto: r.erro, campo: r.campo });
    });

  const sugestao = fotos.sugestaoData;

  return (
    <Gaveta
      aoFechar={fechar}
      rotulo={titulo}
      aoEnviar={(e) => {
        e.preventDefault();
        if (!ok || guardando) return;
        if (f.tipoRegistro === "memoria") enviarMemoria();
        else salvar(f);
      }}
    >
      <div className="sheet-topo flex justify-between items-center">
        <h2 className="disp" style={{ fontSize: 34 }}>
          {titulo}
        </h2>
        <button type="button" className="mono px-2" onClick={fechar}>
          Fechar
        </button>
      </div>
      {!editando && <Segmentado rotulo="Tipo de registro" opcoes={TIPOS_REGISTRO} valor={f.tipoRegistro} aoMudar={(v) => set("tipoRegistro", v)} />}

      {soNota ? (
        // Peça registrada pela outra: cada uma escreve só a própria nota (uma por peça).
        <p className="lede mt-3">
          Nota sobre “{f.titulo}”. A peça é dela; a nota é sua.
        </p>
      ) : (
        <Campo rotulo="Título">
          <input className="in" value={f.titulo} onChange={(e) => set("titulo", e.target.value)} {...invalido("titulo")} />
        </Campo>
      )}

      {f.tipoRegistro === "memoria" && (
        <div>
          {!soNota && (
            <>
              <CampoFotos fotos={fotos} gradiente={GRADIENTE_PREVIA} invalido={invalido("fotos")} />
              <Campo rotulo="Categoria">
                <select className="in" value={f.categoria} onChange={(e) => set("categoria", e.target.value as FormRegistro["categoria"])}>
                  {CATEGORIAS_MEMORIA.map((c) => (
                    <option key={c.valor} value={c.valor}>
                      {c.rotulo}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo rotulo="Data">
                <input
                  className="in"
                  type="date"
                  value={f.data}
                  onChange={(e) => {
                    dataMexida.current = true;
                    set("data", e.target.value);
                  }}
                  {...invalido("data")}
                />
              </Campo>
              {sugestao &&
                (sugestao === f.data ? (
                  <p className="mono text-soft dica-data">data da foto; pode mudar</p>
                ) : (
                  <p className="mono text-soft dica-data">
                    a foto é de {dataLonga(sugestao)}
                    <button type="button" className="mono dica-usar" onClick={() => set("data", sugestao)}>
                      usar esta data
                    </button>
                  </p>
                ))}
              <Campo rotulo="Local">
                <input className="in" value={f.local} placeholder="ex.: Allianz Parque, São Paulo" onChange={(e) => set("local", e.target.value)} />
              </Campo>
            </>
          )}
          {!soNota && (
            // Música tema (opcional): mesmo traço dos outros campos, agrupada sob um rótulo em itálico.
            <fieldset className="musica-campos">
              <legend className="grp">música tema, se houver</legend>
              <Campo rotulo="Música">
                <input className="in" value={f.musicaTitulo} placeholder="ex.: Misery Business" onChange={(e) => set("musicaTitulo", e.target.value)} {...invalido("musicaTitulo")} />
              </Campo>
              <Campo rotulo="Artista">
                <input className="in" value={f.musicaArtista} placeholder="ex.: Paramore" onChange={(e) => set("musicaArtista", e.target.value)} {...invalido("musicaArtista")} />
              </Campo>
              <Campo rotulo="Link para ouvir">
                <input
                  className="in"
                  type="url"
                  inputMode="url"
                  autoComplete="off"
                  value={f.musicaUrl}
                  placeholder="https://"
                  onChange={(e) => set("musicaUrl", e.target.value)}
                  {...invalido("musicaUrl")}
                />
              </Campo>
            </fieldset>
          )}
          <Campo rotulo={soNota ? "Minha nota" : "Nota"}>
            <textarea className="in" value={f.nota} onChange={(e) => set("nota", e.target.value)} {...invalido("nota")} />
          </Campo>
        </div>
      )}

      {f.tipoRegistro === "texto" && (
        <div>
          <Campo rotulo="Tipo">
            <select className="in" value={f.tipo} onChange={(e) => set("tipo", e.target.value as FormRegistro["tipo"])}>
              {TIPOS_ESCRITO.map((t) => (
                <option key={t.valor} value={t.valor}>
                  {t.rotulo}
                </option>
              ))}
            </select>
          </Campo>
          <Campo rotulo="Autora">
            <select className="in" value={f.autora} onChange={(e) => set("autora", e.target.value as FormRegistro["autora"])}>
              <option value="eu">Eu</option>
              <option value="ela">Ela</option>
            </select>
          </Campo>
          <Campo rotulo="Texto">
            <textarea className="in" value={f.corpo} onChange={(e) => set("corpo", e.target.value)} />
          </Campo>
        </div>
      )}

      {f.tipoRegistro === "desejo" && (
        <div>
          <Campo rotulo="De quem">
            <select className="in" value={f.dono} onChange={(e) => set("dono", e.target.value as FormRegistro["dono"])}>
              <option value="eu">Meu</option>
              <option value="ela">Dela</option>
              <option value="duas">Das duas</option>
            </select>
          </Campo>
          <Campo rotulo="Categoria">
            <select className="in" value={f.categoriaDesejo} onChange={(e) => set("categoriaDesejo", e.target.value as FormRegistro["categoriaDesejo"])}>
              <option value="experiencia">Experiência, show ou lugar</option>
              <option value="objeto">Presente ou objeto</option>
            </select>
          </Campo>
        </div>
      )}

      <p id={idAlerta} className="alerta" role="alert" hidden={!erro}>
        {erro?.texto}
      </p>

      <button type="submit" className="pill mt-6" style={{ opacity: ok && !guardando ? 1 : 0.45 }} aria-disabled={!ok || guardando}>
        {rotuloEnviar}
      </button>

      {editando && f.tipoRegistro === "memoria" && !soNota && f.id && (
        <ApagarPeca id={f.id} tombo={f.tombo ?? ""} titulo={f.titulo} ocupada={guardando} />
      )}
    </Gaveta>
  );
}

/**
 * "Apagar peça": link discreto no fim do formulário de edição (só para quem postou).
 * A confirmação acontece dentro da gaveta (sem confirm()); o foco vai para "Manter".
 */
function ApagarPeca({ id, tombo, titulo, ocupada }: { id: string; tombo: string; titulo: string; ocupada: boolean }) {
  const { concluirApagar } = useAcervo();
  const [confirmando, setConfirmando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [apagando, iniciar] = useTransition();
  const idPergunta = useId();
  const manterRef = useRef<HTMLButtonElement>(null);
  const linkRef = useRef<HTMLButtonElement>(null);
  const jaAbriu = useRef(false);

  useEffect(() => {
    if (confirmando) {
      jaAbriu.current = true;
      manterRef.current?.focus();
      manterRef.current?.scrollIntoView({ block: "nearest" });
    } else if (jaAbriu.current) {
      linkRef.current?.focus();
    }
  }, [confirmando]);

  const apagar = () =>
    iniciar(async () => {
      setErro(null);
      try {
        const r = await apagarMemoria(id);
        if (r.ok) concluirApagar(r.tombo);
        else setErro(r.erro);
      } catch {
        setErro("Não foi possível apagar agora. Confira a conexão e tente de novo.");
      }
    });

  if (!confirmando) {
    return (
      <div className="apagar">
        <button ref={linkRef} type="button" className="mono apagar-link" disabled={ocupada} onClick={() => setConfirmando(true)}>
          Apagar peça
        </button>
      </div>
    );
  }

  return (
    <div className="apagar apagar-confirma" role="group" aria-labelledby={idPergunta}>
      <p id={idPergunta} className="apagar-pergunta">
        Apagar “{titulo}” do acervo? As fotos e as notas saem junto, e o nº {tombo} não volta a ser usado.
      </p>
      <div className="apagar-botoes">
        <button type="button" className="pill" aria-disabled={apagando} style={{ opacity: apagando ? 0.45 : 1 }} onClick={() => !apagando && apagar()}>
          {apagando ? "Apagando…" : "Apagar"}
        </button>
        <button ref={manterRef} type="button" className="pill" disabled={apagando} onClick={() => setConfirmando(false)}>
          Manter
        </button>
      </div>
      <p className="alerta" role="alert" hidden={!erro}>
        {erro}
      </p>
    </div>
  );
}
