"use client";

import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Faixa } from "./musica";

/*
  Um único <audio> para o app inteiro: o tema do Acervo e a música de uma peça nunca
  tocam juntos, e a música continua ao trocar de sala (a casca não desmonta).
  Nada toca sozinho: só depois de um toque em "tocar" (sem autoplay).
*/

export type EstadoPlayer = "parada" | "carregando" | "tocando" | "pausada" | "indisponivel";

interface MusicaCtx {
  /** Faixa carregada no player (tocando ou pausada); null se nada foi tocado. */
  faixa: Faixa | null;
  estado: EstadoPlayer;
  /** Tocar/pausar esta faixa (troca de faixa se outra estava no player). */
  alternar: (f: Faixa) => void;
  /** Para e descarrega o player. */
  parar: () => void;
  /** Faixas que falharam ao carregar (arquivo ausente, formato sem suporte...). */
  falhou: (src: string) => boolean;
}

const Ctx = createContext<MusicaCtx | null>(null);

export function MusicaProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const faixaRef = useRef<Faixa | null>(null);
  const [faixa, setFaixa] = useState<Faixa | null>(null);
  const [estado, setEstado] = useState<EstadoPlayer>("parada");
  const [falhas, setFalhas] = useState<ReadonlySet<string>>(() => new Set());

  const marcarFalha = useCallback((src: string) => {
    setFalhas((s) => (s.has(src) ? s : new Set(s).add(src)));
    setEstado("indisponivel");
  }, []);

  /** O elemento nasce no primeiro toque (nunca na renderização). */
  const obterAudio = useCallback(() => {
    if (audioRef.current) return audioRef.current;
    const a = new Audio();
    a.preload = "none";
    a.addEventListener("playing", () => setEstado("tocando"));
    a.addEventListener("waiting", () => setEstado("carregando"));
    a.addEventListener("pause", () => setEstado((e) => (e === "indisponivel" ? e : "pausada")));
    a.addEventListener("ended", () => setEstado("parada"));
    a.addEventListener("error", () => {
      const f = faixaRef.current;
      if (f && a.getAttribute("src")) marcarFalha(f.src);
    });
    audioRef.current = a;
    return a;
  }, [marcarFalha]);

  const alternar = useCallback(
    (f: Faixa) => {
      const a = obterAudio();
      const mesma = faixaRef.current?.src === f.src;
      if (mesma && !a.paused) {
        a.pause();
        return;
      }
      if (!mesma) {
        a.src = f.src;
        faixaRef.current = f;
        setFaixa(f);
      }
      setEstado("carregando");
      anunciarNoSistema(f);
      a.play().catch((erro: unknown) => {
        const nome = erro instanceof DOMException ? erro.name : "";
        // AbortError: trocou de faixa no meio do carregamento. NotAllowedError: o navegador barrou.
        if (nome === "AbortError") return;
        if (nome === "NotAllowedError") setEstado("pausada");
        else marcarFalha(f.src);
      });
    },
    [obterAudio, marcarFalha],
  );

  const parar = useCallback(() => {
    const a = audioRef.current;
    if (a) {
      a.pause();
      a.removeAttribute("src");
      a.load();
    }
    faixaRef.current = null;
    setFaixa(null);
    setEstado("parada");
  }, []);

  // Sair do app (ou desmontar a casca) silencia a música.
  useEffect(
    () => () => {
      const a = audioRef.current;
      if (!a) return;
      a.pause();
      a.removeAttribute("src");
      a.load();
    },
    [],
  );

  const falhou = useCallback((src: string) => falhas.has(src), [falhas]);
  const valor = useMemo(() => ({ faixa, estado, alternar, parar, falhou }), [faixa, estado, alternar, parar, falhou]);
  return <Ctx value={valor}>{children}</Ctx>;
}

export function useMusica(): MusicaCtx {
  const c = use(Ctx);
  if (!c) throw new Error("useMusica precisa estar dentro de <MusicaProvider>");
  return c;
}

/** Título e artista na tela de bloqueio e nos controles de mídia do celular. */
function anunciarNoSistema(f: Faixa) {
  if (!("mediaSession" in navigator) || typeof MediaMetadata === "undefined") return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: f.titulo,
    artist: f.artista ?? "",
    album: "Acervo",
    artwork: [{ src: "/icones/icone-512.png", sizes: "512x512", type: "image/png" }],
  });
}

/*
  O arquivo do tema existe? Confere uma vez por sessão (HEAD, sem baixar o áudio).
  Sem arquivo em public/ (ou se não for áudio), o mini player do tema não aparece.
*/
const verificacoes = new Map<string, Promise<boolean>>();

function verificarArquivo(src: string) {
  let p = verificacoes.get(src);
  if (!p) {
    p = fetch(src, { method: "HEAD", cache: "no-store" })
      .then((r) => r.ok && (r.headers.get("content-type") ?? "").startsWith("audio/"))
      .catch(() => false);
    verificacoes.set(src, p);
  }
  return p;
}

/** null enquanto confere; depois, se dá para tocar. */
export function useArquivoDisponivel(src: string): boolean | null {
  const [ok, setOk] = useState<{ src: string; ok: boolean } | null>(null);
  useEffect(() => {
    let vivo = true;
    verificarArquivo(src).then((r) => {
      if (vivo) setOk({ src, ok: r });
    });
    return () => {
      vivo = false;
    };
  }, [src]);
  return ok?.src === src ? ok.ok : null;
}
