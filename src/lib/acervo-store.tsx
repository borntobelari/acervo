"use client";

/*
  Estado da casca no cliente.
  - Memórias: vêm do Supabase (promessa criada no layout, lida com use() dentro de <Suspense>).
    Mutações por server actions (src/lib/acoes/memorias.ts), que chamam updateTag e
    fazem o layout entregar uma promessa nova.
  - Ficha: é rota (/acervo/AC-2026.004), interceptada no slot @gaveta. Aqui ficam só os
    atalhos de navegação (abrir, fechar, sortear) e quem está aberta.
  - Escritos e Desejos: ainda em memória com dados fictícios (Fases 5 e 6).
*/
import { useRouter } from "next/navigation";
import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { DESEJOS_EXEMPLO, ESCRITOS_EXEMPLO } from "./dados-exemplo";
import { hojeISO } from "./datas";
import { proximoTombo } from "./tombo";
import type { Autora, CategoriaDesejo, CategoriaMemoria, Desejo, Escrito, FotoMemoria, Memoria, TipoEscrito } from "./tipos";

export type TipoRegistro = "memoria" | "texto" | "desejo";

export interface FormRegistro {
  tipoRegistro: TipoRegistro;
  /** Presente na edição. */
  id?: string;
  /** Nº de tombo (edição de peça: aparece na confirmação de apagar). */
  tombo?: string;
  titulo: string;
  // memória
  /** Fotos que a peça já tem (edição). As novas vivem no estado do formulário até o envio. */
  fotos: FotoMemoria[];
  categoria: CategoriaMemoria;
  data: string;
  local: string;
  /** Nota de quem está logada (uma por autora em cada peça). */
  nota: string;
  /** Peça registrada pela outra: só a própria nota pode mudar. */
  soNota: boolean;
  /** Música tema (opcional). */
  musicaTitulo: string;
  musicaArtista: string;
  musicaUrl: string;
  // texto
  tipo: TipoEscrito;
  autora: Autora;
  corpo: string;
  // desejo
  dono: Autora | "duas";
  categoriaDesejo: CategoriaDesejo;
}

export type Painel = { tipo: "leitura"; id: string } | { tipo: "registro"; edicao: Partial<FormRegistro> | null };

interface Aviso {
  id: number;
  texto: string;
}

/** URL da ficha de uma peça (compartilhável). */
export const caminhoFicha = (tombo: string) => `/acervo/${encodeURIComponent(tombo)}`;

/** Memórias da mais recente para a mais antiga (ordem estável: empates mantêm a ordem do banco). */
export const ordenarPorData = (ms: readonly Memoria[]) => [...ms].sort((a, b) => b.data.localeCompare(a.data));

function useAcervoEstado(memorias: Promise<Memoria[]>) {
  const router = useRouter();
  const [escritos, setEscritos] = useState<Escrito[]>(ESCRITOS_EXEMPLO);
  const [desejos, setDesejos] = useState<Desejo[]>(DESEJOS_EXEMPLO);
  const [painel, setPainel] = useState<Painel | null>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [tamanhoLeitura, setTamanhoLeitura] = useState(19);
  /** Tombo da ficha aberta (a própria ficha se registra ao montar). */
  const [fichaAberta, setFichaAberta] = useState<string | null>(null);
  /** Tombo da ficha aberta pela Lembrança aleatória (mostra "Sortear outra"). */
  const [sorteada, setSorteada] = useState<string | null>(null);
  /** Gavetas/folhas abertas: no desktop a área principal abre espaço para elas. */
  const [gavetas, setGavetas] = useState(0);
  /** A ficha foi aberta navegando dentro do app? Então "Fechar" volta no histórico. */
  const fichaNoApp = useRef(false);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 2800);
    return () => clearTimeout(t);
  }, [aviso]);

  const avisar = useCallback((texto: string) => setAviso({ id: Date.now(), texto }), []);
  const fechar = useCallback(() => setPainel(null), []);

  const registrarGaveta = useCallback(() => {
    setGavetas((n) => n + 1);
    return () => setGavetas((n) => n - 1);
  }, []);

  const registrarFicha = useCallback((tombo: string) => {
    setFichaAberta(tombo);
    return () => setFichaAberta((t) => (t === tombo ? null : t));
  }, []);

  /** Para os <Link> que levam à ficha: fecha outros painéis e lembra que a ficha veio do app. */
  const aoAbrirFichaPorLink = useCallback(() => {
    fichaNoApp.current = true;
    setPainel(null);
    setSorteada(null);
  }, []);

  /** Abre (ou troca) a ficha. Entre fichas, substitui a entrada do histórico. */
  const abrirFicha = useCallback(
    (tombo: string, opcoes?: { sorteada?: boolean }) => {
      setPainel(null);
      setSorteada(opcoes?.sorteada ? tombo : null);
      if (fichaAberta) {
        router.replace(caminhoFicha(tombo), { scroll: false });
      } else {
        fichaNoApp.current = true;
        router.push(caminhoFicha(tombo), { scroll: false });
      }
    },
    [fichaAberta, router],
  );

  const fecharFicha = useCallback(() => {
    setSorteada(null);
    if (fichaNoApp.current) {
      fichaNoApp.current = false;
      router.back();
    } else {
      // Ficha aberta por link direto: não há para onde voltar dentro do app.
      router.push("/acervo", { scroll: false });
    }
  }, [router]);

  /** Painéis da casca (leitura, registro) não se empilham sobre a ficha. */
  const abrirPainel = useCallback(
    (p: Painel) => {
      if (fichaAberta) fecharFicha();
      setPainel(p);
    },
    [fichaAberta, fecharFicha],
  );

  const abrirLeitura = useCallback((id: string) => abrirPainel({ tipo: "leitura", id }), [abrirPainel]);
  const abrirRegistro = useCallback(() => abrirPainel({ tipo: "registro", edicao: null }), [abrirPainel]);

  /** Lembrança aleatória: sorteia uma peça diferente da atual e abre a ficha. */
  const sortear = useCallback(async () => {
    const lista = await memorias;
    const pool = lista.filter((m) => m.tombo !== fichaAberta);
    if (pool.length === 0) {
      if (lista.length === 0) avisar("O acervo ainda está vazio. Toque em + para registrar a primeira peça.");
      return;
    }
    abrirFicha(pool[Math.floor(Math.random() * pool.length)].tombo, { sorteada: true });
  }, [abrirFicha, avisar, fichaAberta, memorias]);

  /** Lápis da ficha: quem postou edita a peça; a outra escreve a própria nota. */
  const editarMemoria = useCallback(
    (m: Memoria) => {
      abrirPainel({
        tipo: "registro",
        edicao: {
          tipoRegistro: "memoria", id: m.id, tombo: m.tombo, soNota: m.criadoPor !== "eu", titulo: m.titulo, fotos: m.fotos, categoria: m.categoria,
          data: m.data, local: m.local ?? "", nota: m.notas.find((n) => n.autora === "eu")?.texto ?? "",
          musicaTitulo: m.musica?.titulo ?? "", musicaArtista: m.musica?.artista ?? "", musicaUrl: m.musica?.url ?? "",
        },
      });
    },
    [abrirPainel],
  );

  /** Depois que a server action guardou a peça. */
  const concluirMemoria = useCallback(
    (r: { nova: boolean; aviso: string }) => {
      setPainel(null);
      avisar(r.aviso);
      if (r.nova) router.push("/acervo");
    },
    [avisar, router],
  );

  /**
   * Depois que a server action apagou a peça. A ficha já fechou quando o formulário
   * de edição abriu (painéis não se empilham sobre ela); aqui sai o formulário.
   */
  const concluirApagar = useCallback(
    (tombo: string) => {
      setPainel(null);
      setSorteada(null);
      avisar(`${tombo} apagada`);
    },
    [avisar],
  );

  const editarEscrito = useCallback(
    (id: string) => {
      const e = escritos.find((x) => x.id === id);
      if (!e) return;
      abrirPainel({
        tipo: "registro",
        edicao: { tipoRegistro: "texto", id, titulo: e.titulo, tipo: e.tipo, autora: e.autora, corpo: e.corpo },
      });
    },
    [abrirPainel, escritos],
  );

  const editarDesejo = useCallback(
    (id: string) => {
      const d = desejos.find((x) => x.id === id);
      if (!d) return;
      abrirPainel({
        tipo: "registro",
        edicao: { tipoRegistro: "desejo", id, titulo: d.titulo, dono: d.dono ?? "duas", categoriaDesejo: d.categoria },
      });
    },
    [abrirPainel, desejos],
  );

  /** Textos e desejos (ainda em memória). Memórias vão por salvarMemoria (server action). */
  const salvar = useCallback(
    (f: FormRegistro) => {
      if (f.id) {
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
    [avisar, router],
  );

  /**
   * "Vivemos isso!" provisório: só marca o desejo como vivido.
   * A Fase 6 troca por marcar_vivido (folha com data, fotos e nota, peça AC- vinculada).
   */
  const vivemosIsso = useCallback(
    (desejoId: string) => {
      const d = desejos.find((x) => x.id === desejoId);
      if (!d || d.status === "vivido") return;
      setDesejos((ds) => ds.map((x) => (x.id === d.id ? { ...x, status: "vivido" } : x)));
      avisar("Desejo marcado como vivido");
    },
    [avisar, desejos],
  );

  return {
    memorias, escritos, desejos, painel, aviso, tamanhoLeitura, gavetas, fichaAberta, sorteada,
    setTamanhoLeitura, fechar, abrirLeitura, abrirRegistro, sortear, abrirFicha, fecharFicha, aoAbrirFichaPorLink,
    registrarGaveta, registrarFicha, editarMemoria, concluirMemoria, concluirApagar, editarEscrito, editarDesejo, salvar, vivemosIsso,
  };
}

type AcervoCtx = ReturnType<typeof useAcervoEstado>;
const Ctx = createContext<AcervoCtx | null>(null);

export function AcervoProvider({ memorias, children }: { memorias: Promise<Memoria[]>; children: ReactNode }) {
  return <Ctx value={useAcervoEstado(memorias)}>{children}</Ctx>;
}

export function useAcervo(): AcervoCtx {
  const c = use(Ctx);
  if (!c) throw new Error("useAcervo precisa estar dentro de <AcervoProvider>");
  return c;
}

/** Peças do Acervo. Suspende até os dados chegarem: usar dentro de <Suspense>. */
export function useMemorias(): Memoria[] {
  return use(useAcervo().memorias);
}
