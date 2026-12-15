import type { ReactNode } from "react";

/**
 * Abertura de cada sala: orbe de vidro em pastel (as órbitas pontilhadas vêm de `.pg::before`),
 * linha editorial em mono, título grande, subtítulo em itálico e filete duplo.
 */
export function CabecalhoPagina({
  linha,
  titulo,
  subtitulo,
  orbe,
}: {
  linha: ReactNode;
  titulo: string;
  subtitulo: string;
  orbe?: "rose" | "lav";
}) {
  return (
    <>
      <div className={orbe ? `orb orb-${orbe}` : "orb"} aria-hidden="true" />
      <p className="mono eyebrow text-soft">{linha}</p>
      {/* Maiúscula acentuada ("À mesa"): o acento passa da caixa da linha e ganha espaço acima. */}
      <h1 className={/^[ÀÁÂÃÉÊÍÓÔÕÚ]/.test(titulo) ? "h1 h1-acento disp" : "h1 disp"}>{titulo}</h1>
      <p className="lede">{subtitulo}</p>
    </>
  );
}
