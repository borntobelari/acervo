import type { Memoria } from "@/lib/tipos";

/**
 * Chapa de catálogo: moldura dupla, marcas de corte e rótulo de tombo sobre a foto.
 * Sem foto, mostra o placeholder em gradiente pastel (150°) com ✦. Com foto, o gradiente
 * fica por baixo e aparece enquanto ela carrega (ou se a URL assinada expirar).
 * Para o arco, envolva num elemento com a classe `arch`.
 */
export function Chapa({
  memoria,
  proporcao = "4/5",
  mini = false,
}: {
  memoria: Pick<Memoria, "tombo" | "gradiente" | "imagem" | "miniatura">;
  proporcao?: string;
  mini?: boolean;
}) {
  const [a, b] = memoria.gradiente;
  const foto = mini ? (memoria.miniatura ?? memoria.imagem) : memoria.imagem;
  const gradiente = `linear-gradient(150deg, var(--${a}), var(--${b}))`;
  const fundo = foto ? `center / cover no-repeat url(${JSON.stringify(foto)}), ${gradiente}` : gradiente;
  return (
    <div className={mini ? "plate mini" : "plate"} style={{ aspectRatio: proporcao }}>
      <div className="img" style={{ background: fundo }}>
        {!foto && (
          <span className="ph" aria-hidden="true">
            ✦
          </span>
        )}
      </div>
      <span className="tb">{memoria.tombo}</span>
    </div>
  );
}
