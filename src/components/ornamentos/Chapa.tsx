import type { Memoria } from "@/lib/tipos";

/**
 * Chapa de catálogo: moldura dupla, marcas de corte e rótulo de tombo sobre a foto.
 * Sem foto, mostra o placeholder em gradiente pastel (150°) com ✦.
 * Para o arco, envolva num elemento com a classe `arch`.
 */
export function Chapa({
  memoria,
  proporcao = "4/5",
  mini = false,
}: {
  memoria: Pick<Memoria, "tombo" | "gradiente" | "imagem">;
  proporcao?: string;
  mini?: boolean;
}) {
  const [a, b] = memoria.gradiente;
  const fundo = memoria.imagem
    ? `center / cover url(${JSON.stringify(memoria.imagem)})`
    : `linear-gradient(150deg, var(--${a}), var(--${b}))`;
  return (
    <div className={mini ? "plate mini" : "plate"} style={{ aspectRatio: proporcao }}>
      <div className="img" style={{ background: fundo }}>
        {!memoria.imagem && (
          <span className="ph" aria-hidden="true">
            ✦
          </span>
        )}
      </div>
      <span className="tb">{memoria.tombo}</span>
    </div>
  );
}
