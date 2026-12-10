"use client";

import { Gaveta } from "@/components/ui/Gaveta";
import { Segmentado } from "@/components/ui/Segmentado";
import { salvarMemoria } from "@/lib/acoes/memorias";
import { useAcervo, type FormRegistro, type TipoRegistro } from "@/lib/acervo-store";
import { CATEGORIAS_MEMORIA, TIPOS_ESCRITO } from "@/lib/categorias";
import { hojeISO } from "@/lib/datas";
import { useId, useState, useTransition, type ReactNode } from "react";

const TIPOS_REGISTRO = [
  { valor: "memoria", rotulo: "Memória" },
  { valor: "texto", rotulo: "Texto" },
  { valor: "desejo", rotulo: "Desejo" },
] as const satisfies readonly { valor: TipoRegistro; rotulo: string }[];

function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="lbl">{rotulo}</span>
      {children}
    </label>
  );
}

type CampoComErro = "titulo" | "data" | "nota" | "musicaTitulo" | "musicaArtista" | "musicaUrl";

/** Registrar (+) e edição: Memória | Texto | Desejo. */
export function Registro({ edicao }: { edicao: Partial<FormRegistro> | null }) {
  const { fechar, salvar, concluirMemoria } = useAcervo();
  const [f, setF] = useState<FormRegistro>(() => ({
    tipoRegistro: "memoria", titulo: "", categoria: "show", data: hojeISO(), local: "", nota: "", soNota: false,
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

  const titulo = soNota ? "Minha nota" : editando ? "Editar" : "Registrar";
  const rotuloEnviar = guardando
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
      const r = await salvarMemoria({
        id: f.id, soNota: f.soNota, titulo: f.titulo, data: f.data, categoria: f.categoria, local: f.local, nota: f.nota,
        musicaTitulo: f.musicaTitulo, musicaArtista: f.musicaArtista, musicaUrl: f.musicaUrl,
      });
      if (r.ok) concluirMemoria(r);
      else setErro({ texto: r.erro, campo: r.campo });
    });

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
              <Campo rotulo="Foto">
                {/* O envio de fotos (compressão, HEIC, EXIF) chega na Fase 4. */}
                <span className="arquivo" aria-disabled="true">
                  <span className="pill" aria-hidden="true" style={{ opacity: 0.45 }}>
                    Escolher foto
                  </span>
                  <span className="mono text-soft arquivo-nome">o envio de fotos chega em breve</span>
                </span>
              </Campo>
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
                <input className="in" type="date" value={f.data} onChange={(e) => set("data", e.target.value)} {...invalido("data")} />
              </Campo>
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
    </Gaveta>
  );
}
