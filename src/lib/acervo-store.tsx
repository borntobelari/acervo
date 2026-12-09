"use client";

/*
  Estado em memória da Fase 1 (dados fictícios). Na Fase 2 as mutações viram server actions
  sobre o Supabase e a ficha/leitura/registro viram rotas interceptadas.
*/
import { useRouter } from "next/navigation";
import { createContext, use, useCallback, useEffect, useState, type ReactNode } from "react";
import { GRADIENTES, categoriaDoDesejo } from "./categorias";
import { DESEJOS_EXEMPLO, ESCRITOS_EXEMPLO, MEMORIAS_EXEMPLO } from "./dados-exemplo";
import { hojeISO } from "./datas";
import { proximoTombo } from "./tombo";
import type { Autora, CategoriaDesejo, CategoriaMemoria, Desejo, Escrito, Memoria, TipoEscrito, Voz } from "./tipos";

export type TipoRegistro = "memoria" | "texto" | "desejo";

export interface FormRegistro {
  tipoRegistro: TipoRegistro;
  /** Presente na edição. */
  id?: string;
  titulo: string;
  // memória
  categoria: CategoriaMemoria;
  data: string;
  nota: string;
  autoraNota: Voz;
  imagem: string;
  tecnica: string;
  // texto
  tipo: TipoEscrito;
  autora: Autora;
  corpo: string;
  // desejo
  dono: Autora | "duas";
  categoriaDesejo: CategoriaDesejo;
}

export type Painel =
  | { tipo: "ficha"; id: string; sorteada: boolean }
  | { tipo: "leitura"; id: string }
  | { tipo: "registro"; edicao: Partial<FormRegistro> | null };

interface Aviso {
  id: number;
  texto: string;
}

/** Memórias da mais recente para a mais antiga (ordem estável). */
export const ordenarPorData = (ms: readonly Memoria[]) => [...ms].sort((a, b) => b.data.localeCompare(a.data));

function useAcervoEstado() {
  const router = useRouter();
  const [memorias, setMemorias] = useState<Memoria[]>(MEMORIAS_EXEMPLO);
  const [escritos, setEscritos] = useState<Escrito[]>(ESCRITOS_EXEMPLO);
  const [desejos, setDesejos] = useState<Desejo[]>(DESEJOS_EXEMPLO);
  const [painel, setPainel] = useState<Painel | null>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [tamanhoLeitura, setTamanhoLeitura] = useState(19);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 2800);
    return () => clearTimeout(t);
  }, [aviso]);

  const avisar = useCallback((texto: string) => setAviso({ id: Date.now(), texto }), []);
  const fechar = useCallback(() => setPainel(null), []);

  const abrirFicha = useCallback((id: string) => setPainel({ tipo: "ficha", id, sorteada: false }), []);
  const abrirLeitura = useCallback((id: string) => setPainel({ tipo: "leitura", id }), []);
  const abrirRegistro = useCallback(() => setPainel({ tipo: "registro", edicao: null }), []);

  /** Lembrança aleatória: sorteia uma peça diferente da atual. */
  const sortear = useCallback(() => {
    const atual = painel?.tipo === "ficha" ? painel.id : null;
    const pool = memorias.filter((m) => m.id !== atual);
    if (pool.length === 0) return;
    setPainel({ tipo: "ficha", id: pool[Math.floor(Math.random() * pool.length)].id, sorteada: true });
  }, [memorias, painel]);

  const editarMemoria = useCallback(
    (id: string) => {
      const m = memorias.find((x) => x.id === id);
      if (!m) return;
      const n = m.notas[0];
      setPainel({
        tipo: "registro",
        edicao: {
          tipoRegistro: "memoria", id, titulo: m.titulo, categoria: m.categoria, data: m.data,
          nota: n?.texto ?? "", autoraNota: n?.autora ?? "eu", imagem: m.imagem ?? "", tecnica: m.tecnica ?? "",
        },
      });
    },
    [memorias],
  );

  const editarEscrito = useCallback(
    (id: string) => {
      const e = escritos.find((x) => x.id === id);
      if (!e) return;
      setPainel({
        tipo: "registro",
        edicao: { tipoRegistro: "texto", id, titulo: e.titulo, tipo: e.tipo, autora: e.autora, corpo: e.corpo },
      });
    },
    [escritos],
  );

  const editarDesejo = useCallback(
    (id: string) => {
      const d = desejos.find((x) => x.id === id);
      if (!d) return;
      setPainel({
        tipo: "registro",
        edicao: { tipoRegistro: "desejo", id, titulo: d.titulo, dono: d.dono ?? "duas", categoriaDesejo: d.categoria },
      });
    },
    [desejos],
  );

  const salvar = useCallback(
    (f: FormRegistro) => {
      if (f.id) {
        if (f.tipoRegistro === "memoria")
          setMemorias((ms) =>
            ms.map((x) =>
              x.id === f.id
                ? {
                    ...x, titulo: f.titulo, categoria: f.categoria, data: f.data, imagem: f.imagem || x.imagem, tecnica: f.tecnica.trim() || null,
                    notas: f.nota ? [{ autora: f.autoraNota, texto: f.nota }, ...x.notas.slice(1)] : x.notas.slice(1),
                  }
                : x,
            ),
          );
        if (f.tipoRegistro === "texto")
          setEscritos((es) => es.map((x) => (x.id === f.id ? { ...x, titulo: f.titulo, tipo: f.tipo, autora: f.autora, corpo: f.corpo } : x)));
        if (f.tipoRegistro === "desejo")
          setDesejos((ds) =>
            ds.map((x) => (x.id === f.id ? { ...x, titulo: f.titulo, dono: f.dono === "duas" ? null : f.dono, categoria: f.categoriaDesejo } : x)),
          );
        setPainel(null);
        avisar("Alterações salvas");
        return;
      }

      if (f.tipoRegistro === "memoria") {
        const tombo = proximoTombo("AC", memorias.map((x) => x.tombo));
        setMemorias((ms) => [
          ...ms,
          {
            id: crypto.randomUUID(), tombo, titulo: f.titulo, data: f.data, categoria: f.categoria,
            local: null, tecnica: f.tecnica.trim() || null,
            notas: f.nota ? [{ autora: f.autoraNota, texto: f.nota }] : [],
            criadoPor: "eu", desejoOrigemId: null, gradiente: GRADIENTES[(ms.length + 1) % 6], imagem: f.imagem || null,
          },
        ]);
        router.push("/acervo");
        avisar(`Guardado: ${tombo}`);
      }
      if (f.tipoRegistro === "texto") {
        setEscritos((es) => [
          ...es,
          {
            id: crypto.randomUUID(), tombo: proximoTombo("ES", es.map((x) => x.tombo)), titulo: f.titulo, tipo: f.tipo,
            autora: f.autora, dataEscrita: hojeISO(), epigrafe: null, corpo: f.corpo,
          },
        ]);
        router.push("/escritos");
        avisar("Texto guardado");
      }
      if (f.tipoRegistro === "desejo") {
        setDesejos((ds) => [
          ...ds,
          {
            id: crypto.randomUUID(), tombo: proximoTombo("DE", ds.map((x) => x.tombo)), titulo: f.titulo,
            dono: f.dono === "duas" ? null : f.dono, categoria: f.categoriaDesejo, tags: [], porQue: null, status: "desejado",
          },
        ]);
        router.push("/desejos");
        avisar("Desejo guardado");
      }
      setPainel(null);
    },
    [avisar, memorias, router],
  );

  /** "Vivemos isso!" (Fase 1: cria a peça de uma vez com a data de hoje, como no protótipo). */
  const vivemosIsso = useCallback(
    (desejoId: string) => {
      const d = desejos.find((x) => x.id === desejoId);
      if (!d || d.status === "vivido") return;
      const tombo = proximoTombo("AC", memorias.map((x) => x.tombo));
      setMemorias((ms) => [
        ...ms,
        {
          id: crypto.randomUUID(), tombo, titulo: d.titulo, data: hojeISO(), categoria: categoriaDoDesejo(d),
          local: null, tecnica: null, notas: [{ autora: "nos", texto: "Nasceu de um desejo da lista." }],
          criadoPor: "nos", desejoOrigemId: d.id, gradiente: GRADIENTES[(ms.length + 1) % 6], imagem: null,
        },
      ]);
      setDesejos((ds) => ds.map((x) => (x.id === d.id ? { ...x, status: "vivido" } : x)));
      avisar(`Incorporado ao acervo: ${tombo}`);
    },
    [avisar, desejos, memorias],
  );

  return {
    memorias, escritos, desejos, painel, aviso, tamanhoLeitura,
    setTamanhoLeitura, fechar, abrirFicha, abrirLeitura, abrirRegistro, sortear,
    editarMemoria, editarEscrito, editarDesejo, salvar, vivemosIsso, setPainel,
  };
}

type AcervoCtx = ReturnType<typeof useAcervoEstado>;
const Ctx = createContext<AcervoCtx | null>(null);

export function AcervoProvider({ children }: { children: ReactNode }) {
  return <Ctx value={useAcervoEstado()}>{children}</Ctx>;
}

export function useAcervo(): AcervoCtx {
  const c = use(Ctx);
  if (!c) throw new Error("useAcervo precisa estar dentro de <AcervoProvider>");
  return c;
}
