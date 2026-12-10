"use client";

import { Gaveta } from "@/components/ui/Gaveta";
import { Segmentado } from "@/components/ui/Segmentado";
import { useAcervo, type FormRegistro, type TipoRegistro } from "@/lib/acervo-store";
import { CATEGORIAS_MEMORIA, TIPOS_ESCRITO } from "@/lib/categorias";
import { hojeISO } from "@/lib/datas";
import { useState, type ReactNode } from "react";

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

/** Registrar (+) e edição: Memória | Texto | Desejo. */
export function Registro({ edicao }: { edicao: Partial<FormRegistro> | null }) {
  const { fechar, salvar } = useAcervo();
  const [f, setF] = useState<FormRegistro>(() => ({
    tipoRegistro: "memoria", titulo: "", categoria: "show", data: hojeISO(), nota: "", autoraNota: "eu", imagem: "", tecnica: "",
    tipo: "poema", autora: "eu", corpo: "", dono: "duas", categoriaDesejo: "experiencia",
    ...edicao,
  }));
  const [nomeArquivo, setNomeArquivo] = useState<string | null>(null);
  const editando = Boolean(edicao);
  const ok = f.titulo.trim() !== "" && (f.tipoRegistro !== "texto" || f.corpo.trim() !== "");
  const set = <K extends keyof FormRegistro>(k: K, v: FormRegistro[K]) => setF((x) => ({ ...x, [k]: v }));

  const rotuloEnviar = editando
    ? "Salvar alterações"
    : f.tipoRegistro === "memoria"
      ? "Guardar no acervo"
      : f.tipoRegistro === "texto"
        ? "Guardar texto"
        : "Guardar desejo";

  return (
    <Gaveta
      aoFechar={fechar}
      rotulo={editando ? "Editar" : "Registrar"}
      aoEnviar={(e) => {
        e.preventDefault();
        if (ok) salvar(f);
      }}
    >
      <div className="sheet-topo flex justify-between items-center">
        <h2 className="disp" style={{ fontSize: 34 }}>
          {editando ? "Editar" : "Registrar"}
        </h2>
        <button type="button" className="mono px-2" onClick={fechar}>
          Fechar
        </button>
      </div>
      {!editando && <Segmentado rotulo="Tipo de registro" opcoes={TIPOS_REGISTRO} valor={f.tipoRegistro} aoMudar={(v) => set("tipoRegistro", v)} />}

      <Campo rotulo="Título">
        <input className="in" value={f.titulo} onChange={(e) => set("titulo", e.target.value)} />
      </Campo>

      {f.tipoRegistro === "memoria" && (
        <div>
          <Campo rotulo="Foto">
            <span className="arquivo">
              <input
                className="sr-only"
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const arquivo = e.target.files?.[0];
                  if (!arquivo) return;
                  set("imagem", URL.createObjectURL(arquivo));
                  setNomeArquivo(arquivo.name);
                }}
              />
              <span className="pill" aria-hidden="true">
                {f.imagem ? "Trocar foto" : "Escolher foto"}
              </span>
              <span className="mono text-soft arquivo-nome">{nomeArquivo ?? (f.imagem ? "foto atual" : "nenhuma foto escolhida")}</span>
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
            <input className="in" type="date" value={f.data} onChange={(e) => set("data", e.target.value)} />
          </Campo>
          <Campo rotulo="Técnica">
            <input className="in" value={f.tecnica} placeholder="ex.: celular, luz de palco" onChange={(e) => set("tecnica", e.target.value)} />
          </Campo>
          <Campo rotulo="Nota">
            <textarea className="in" value={f.nota} onChange={(e) => set("nota", e.target.value)} />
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

      <button type="submit" className="pill mt-6" style={{ opacity: ok ? 1 : 0.45 }} aria-disabled={!ok}>
        {rotuloEnviar}
      </button>
    </Gaveta>
  );
}
