"use client";

/*
  Estado da casca no cliente.
  - Memórias: vêm do Supabase (promessa criada no layout, lida com use() dentro de <Suspense>).
    Mutações por server actions (src/lib/acoes/memorias.ts), que chamam updateTag e
    fazem o layout entregar uma promessa nova.
  - Escritos: do Supabase, do mesmo jeito (src/lib/dados/escritos.ts, src/lib/acoes/escritos.ts).
  - Ficha (/acervo/AC-2026.004) e leitura (/escritos/ES-2026.001): são rotas, interceptadas
    no slot @gaveta. Aqui ficam só os atalhos de navegação (abrir, fechar, sortear) e quem
    está aberta.
  - Desejos: do Supabase, do mesmo jeito (src/lib/dados/desejos.ts, src/lib/acoes/desejos.ts).
    O "Vivemos isso!" abre uma folha própria (painel "vivido") que cria a peça vinculada.
*/
import { useRouter } from "next/navigation";
import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { Autora, CategoriaDesejo, CategoriaMemoria, Desejo, Escrito, FotoMemoria, Memoria, StatusEscrito, TipoEscrito } from "./tipos";

export type TipoRegistro = "memoria" | "texto" | "desejo";

export interface FormRegistro {
  tipoRegistro: TipoRegistro;
  /** Presente na edição. */
  id?: string;
  /** Nº de tombo (edição: aparece na confirmação de apagar). */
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
  /** Peça nascida de um desejo: apagar devolve o desejo à lista. */
  desejoOrigemId?: string | null;
  /** Música tema (opcional). */
  musicaTitulo: string;
  musicaArtista: string;
  musicaUrl: string;
  // texto (a autora é sempre quem está logada)
  tipo: TipoEscrito;
  status: StatusEscrito;
  epigrafe: string;
  dataEscrita: string;
  corpo: string;
  // desejo
  dono: Autora | "duas";
  categoriaDesejo: CategoriaDesejo;
  /** Etiquetas separadas por vírgula; a primeira mapeia a categoria da peça no "Vivemos isso!". */
  tags: string;
  porQue: string;
  onde: string;
  /** Desejo já vivido: não se apaga (quem desfaz é a peça). */
  vivido?: boolean;
  /** Edição de desejo cadastrado pela outra (só se for das duas): não muda o "de quem" nem apaga. */
  desejoDaOutra?: boolean;
}

/**
 * Painel da casca (ficha e leitura são rotas):
 * - "registro": o formulário de Registrar/editar;
 * - "vivido": a folha do "Vivemos isso!", já preenchida com o desejo.
 */
export type Painel =
  | { tipo: "registro"; edicao: Partial<FormRegistro> | null; inicial?: TipoRegistro }
  | { tipo: "vivido"; desejo: Desejo };

interface Aviso {
  id: number;
  texto: string;
}

/** URL da ficha de uma peça (compartilhável). */
export const caminhoFicha = (tombo: string) => `/acervo/${encodeURIComponent(tombo)}`;
/** URL da leitura de um texto (compartilhável; rascunhos só abrem para a autora). */
export const caminhoLeitura = (tombo: string) => `/escritos/${encodeURIComponent(tombo)}`;

/** Memórias da mais recente para a mais antiga (ordem estável: empates mantêm a ordem do banco). */
export const ordenarPorData = (ms: readonly Memoria[]) => [...ms].sort((a, b) => b.data.localeCompare(a.data));

/** Tamanho da letra na leitura de Escritos: de 16 a 26px, passo 2, padrão 19. */
export const LETRA_LEITURA = { min: 16, max: 26, passo: 2, padrao: 19 } as const;

function useAcervoEstado(memorias: Promise<Memoria[]>, escritos: Promise<Escrito[]>, desejos: Promise<Desejo[]>) {
  const router = useRouter();
  const [painel, setPainel] = useState<Painel | null>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [tamanhoLeitura, setTamanhoLeitura] = useState<number>(LETRA_LEITURA.padrao);
  /** Tombo da ficha aberta (a própria ficha se registra ao montar). */
  const [fichaAberta, setFichaAberta] = useState<string | null>(null);
  /** Tombo do texto em leitura (a própria leitura se registra ao montar). */
  const [leituraAberta, setLeituraAberta] = useState<string | null>(null);
  /** Tombo da ficha aberta pela Lembrança aleatória (mostra "Sortear outra"). */
  const [sorteada, setSorteada] = useState<string | null>(null);
  /** Gavetas/folhas abertas: no desktop a área principal abre espaço para elas. */
  const [gavetas, setGavetas] = useState(0);
  /** A ficha ou a leitura foi aberta navegando dentro do app? Então "Fechar" volta no histórico. */
  const rotaNoApp = useRef(false);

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

  const registrarLeitura = useCallback((tombo: string) => {
    setLeituraAberta(tombo);
    return () => setLeituraAberta((t) => (t === tombo ? null : t));
  }, []);

  /** Para os <Link> que levam à ficha ou à leitura: fecha outros painéis e lembra que a rota veio do app. */
  const aoAbrirRotaPorLink = useCallback(() => {
    rotaNoApp.current = true;
    setPainel(null);
    setSorteada(null);
  }, []);

  /** Abre (ou troca) a ficha. Com outra gaveta de rota aberta, substitui a entrada do histórico. */
  const abrirFicha = useCallback(
    (tombo: string, opcoes?: { sorteada?: boolean }) => {
      setPainel(null);
      setSorteada(opcoes?.sorteada ? tombo : null);
      if (fichaAberta || leituraAberta) {
        router.replace(caminhoFicha(tombo), { scroll: false });
      } else {
        rotaNoApp.current = true;
        router.push(caminhoFicha(tombo), { scroll: false });
      }
    },
    [fichaAberta, leituraAberta, router],
  );

  /** Fecha a ficha ou a leitura: volta no histórico, ou vai para a sala se veio por link direto. */
  const fecharRota = useCallback(
    (sala: string) => {
      setSorteada(null);
      if (rotaNoApp.current) {
        rotaNoApp.current = false;
        router.back();
      } else {
        // Aberta por link direto: não há para onde voltar dentro do app.
        router.push(sala, { scroll: false });
      }
    },
    [router],
  );
  const fecharFicha = useCallback(() => fecharRota("/acervo"), [fecharRota]);
  const fecharLeitura = useCallback(() => fecharRota("/escritos"), [fecharRota]);

  /** O formulário da casca não se empilha sobre a ficha nem sobre a leitura. */
  const abrirPainel = useCallback(
    (p: Painel) => {
      if (fichaAberta) fecharFicha();
      else if (leituraAberta) fecharLeitura();
      setPainel(p);
    },
    [fichaAberta, leituraAberta, fecharFicha, fecharLeitura],
  );

  /** Registrar (+). `tipo` escolhe a aba inicial (ex.: "Escrever um texto" na biblioteca vazia). */
  const abrirRegistro = useCallback(
    (tipo?: TipoRegistro) => abrirPainel({ tipo: "registro", edicao: null, ...(tipo && { inicial: tipo }) }),
    [abrirPainel],
  );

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
          desejoOrigemId: m.desejoOrigemId,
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


  /** Depois que a server action guardou o texto. Texto novo: a biblioteca aparece por baixo. */
  const concluirEscrito = useCallback(
    (r: { nova: boolean; aviso: string }) => {
      setPainel(null);
      avisar(r.aviso);
      if (r.nova) router.push("/escritos");
    },
    [avisar, router],
  );

  /**
   * Depois que a server action apagou a peça ou o texto. A ficha/leitura já fechou quando
   * o formulário de edição abriu (painéis não se empilham sobre elas); aqui sai o formulário.
   */
  const concluirApagar = useCallback(
    (texto: string) => {
      setPainel(null);
      setSorteada(null);
      avisar(texto);
    },
    [avisar],
  );

  /** Lápis da leitura (só aparece para a autora; o RLS garante no banco). */
  const editarEscrito = useCallback(
    (e: Escrito) => {
      abrirPainel({
        tipo: "registro",
        edicao: {
          tipoRegistro: "texto", id: e.id, tombo: e.tombo, titulo: e.titulo, tipo: e.tipo, status: e.status,
          epigrafe: e.epigrafe ?? "", dataEscrita: e.dataEscrita, corpo: e.corpo,
        },
      });
    },
    [abrirPainel],
  );

  /** Lápis do desejo: quem cadastrou, ou as duas se for "das duas" (o RLS garante no banco). */
  const editarDesejo = useCallback(
    (d: Desejo) => {
      abrirPainel({
        tipo: "registro",
        edicao: {
          tipoRegistro: "desejo", id: d.id, tombo: d.tombo, titulo: d.titulo, dono: d.dono ?? "duas", categoriaDesejo: d.categoria,
          tags: d.tags.join(", "), porQue: d.porQue ?? "", onde: d.onde ?? "", vivido: d.status === "vivido",
          desejoDaOutra: d.criadoPor !== "eu",
        },
      });
    },
    [abrirPainel],
  );

  /** Depois que a server action guardou o desejo. Desejo novo: a lista aparece por baixo. */
  const concluirDesejo = useCallback(
    (r: { nova: boolean; aviso: string }) => {
      setPainel(null);
      avisar(r.aviso);
      if (r.nova) router.push("/desejos");
    },
    [avisar, router],
  );

  /** "Vivemos isso!": abre a folha já preenchida (data, fotos e nota ficam por conta delas). */
  const vivemosIsso = useCallback((d: Desejo) => abrirPainel({ tipo: "vivido", desejo: d }), [abrirPainel]);

  /** Depois que marcar_vivido criou a peça: o desejo vai para "Vividos", com o carimbo. */
  const concluirVivido = useCallback(
    (r: { aviso: string }) => {
      setPainel(null);
      avisar(r.aviso);
    },
    [avisar],
  );

  return {
    memorias, escritos, desejos, painel, aviso, tamanhoLeitura, gavetas, fichaAberta, leituraAberta, sorteada,
    setTamanhoLeitura, fechar, abrirRegistro, sortear, abrirFicha, fecharFicha, fecharLeitura, aoAbrirRotaPorLink,
    registrarGaveta, registrarFicha, registrarLeitura, editarMemoria, concluirMemoria, concluirEscrito, concluirApagar,
    editarEscrito, editarDesejo, concluirDesejo, vivemosIsso, concluirVivido,
  };
}

type AcervoCtx = ReturnType<typeof useAcervoEstado>;
const Ctx = createContext<AcervoCtx | null>(null);

export function AcervoProvider({
  memorias,
  escritos,
  desejos,
  children,
}: {
  memorias: Promise<Memoria[]>;
  escritos: Promise<Escrito[]>;
  desejos: Promise<Desejo[]>;
  children: ReactNode;
}) {
  return <Ctx value={useAcervoEstado(memorias, escritos, desejos)}>{children}</Ctx>;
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

/**
 * Textos da biblioteca (publicados e os rascunhos de quem está logada).
 * Suspende até os dados chegarem: usar dentro de <Suspense> e de <ErroCarregar>.
 */
export function useEscritos(): Escrito[] {
  return use(useAcervo().escritos);
}

/**
 * Lista de desejos (a viver e vividos). Suspende até os dados chegarem: usar dentro de
 * <Suspense> e de <ErroCarregar>.
 */
export function useDesejos(): Desejo[] {
  return use(useAcervo().desejos);
}
