"use client";

import { TEMA, type Faixa } from "@/lib/musica";
import { useArquivoDisponivel, useMusica, type EstadoPlayer } from "@/lib/musica-contexto";

/** Triângulo e barras desenhados (o caractere ▶ vira emoji em alguns celulares). */
function IconePlayer({ tocando }: { tocando: boolean }) {
  return (
    <svg className="player-icone" viewBox="0 0 10 10" width="10" height="10" aria-hidden="true" focusable="false">
      {tocando ? (
        <path d="M2 1h2v8H2zM6 1h2v8H6z" fill="currentColor" />
      ) : (
        <path d="M2 1l7 4-7 4z" fill="currentColor" />
      )}
    </svg>
  );
}

const TEXTO_ESTADO: Record<EstadoPlayer, string> = {
  parada: "",
  carregando: "carregando…",
  tocando: "tocando",
  pausada: "pausada",
  indisponivel: "não deu para tocar",
};

/** Estado desta faixa no player compartilhado. */
function useFaixa(f: Faixa) {
  const { faixa, estado, alternar, falhou } = useMusica();
  const nesta = faixa?.src === f.src;
  const est: EstadoPlayer = falhou(f.src) ? "indisponivel" : nesta ? estado : "parada";
  return { est, tocando: est === "tocando" || est === "carregando", alternar: () => alternar(f) };
}

/** Botão tocar/pausar em pílula, com o estado escrito ao lado (nunca só por cor ou ícone). */
function BotaoTocar({ f, anunciar = true }: { f: Faixa; anunciar?: boolean }) {
  const { est, tocando, alternar } = useFaixa(f);
  const nome = `“${f.titulo}”${f.artista ? `, de ${f.artista}` : ""}`;
  return (
    <>
      <button
        type="button"
        className="pill player-botao"
        onClick={alternar}
        disabled={est === "indisponivel"}
        aria-label={tocando ? `Pausar ${nome}` : `Tocar ${nome}`}
      >
        <IconePlayer tocando={tocando} />
        {tocando ? "pausar" : "tocar"}
      </button>
      <span className={`mono text-soft player-estado${est === "tocando" ? " soando" : ""}`} role={anunciar ? "status" : undefined}>
        {TEXTO_ESTADO[est]}
      </span>
    </>
  );
}

/**
 * Mini player do tema global, discreto no topo do Acervo. Só aparece quando o arquivo
 * está em public/ (sem arquivo, nada de botão quebrado nem aviso de desenvolvimento).
 */
export function PlayerTema() {
  const disponivel = useArquivoDisponivel(TEMA.src);
  if (!disponivel) return null;
  return (
    <div className="player" role="group" aria-label="Música tema do Acervo">
      <BotaoTocar f={TEMA} />
      <p className="player-faixa">
        <span className="mono text-soft">música tema ✦ </span>
        {TEMA.titulo}
        {TEMA.artista && <span className="text-soft">, {TEMA.artista}</span>}
      </p>
    </div>
  );
}

/**
 * Música de uma peça, na ficha. Arquivo de áudio direto: toca aqui mesmo (e, se falhar,
 * oferece o link). Outros links (Spotify, YouTube...): "ouvir ↗" em outra aba.
 */
export function PlayerPeca({ f, url, direto }: { f: Faixa; url: string | null; direto: boolean }) {
  const { falhou } = useMusica();
  const link = url && (
    <a
      className="mono musica-ouvir"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Ouvir ${f.titulo} (abre em outra aba)`}
    >
      ouvir ↗
    </a>
  );
  if (!direto || falhou(f.src)) return link;
  return (
    <span className="player player-ficha">
      <BotaoTocar f={f} />
    </span>
  );
}

/**
 * Barra superior: enquanto há uma música no player, mostra qual é e deixa pausar
 * de qualquer sala (o tema continua ao trocar de sala; nunca fica sem controle).
 */
export function TocandoAgora() {
  const { faixa, estado } = useMusica();
  if (!faixa || estado === "parada" || estado === "indisponivel") return null;
  return (
    <div className="player player-topo" role="group" aria-label="Música tocando">
      {/* O estado já é anunciado pelo player de onde a música saiu. */}
      <BotaoTocar f={faixa} anunciar={false} />
      <span className="player-faixa mono">{faixa.titulo}</span>
    </div>
  );
}
