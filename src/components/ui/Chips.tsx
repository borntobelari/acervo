"use client";

export interface OpcaoChip<T extends string> {
  valor: T;
  rotulo: string;
}

/** Chips de filtro em mono, rolagem horizontal, ativo em lavanda. */
export function Chips<T extends string>({
  opcoes,
  valor,
  aoMudar,
  rotulo,
}: {
  opcoes: readonly OpcaoChip<T>[];
  valor: T;
  aoMudar: (v: T) => void;
  rotulo: string;
}) {
  return (
    <div className="chips" role="group" aria-label={rotulo}>
      {opcoes.map((o) => (
        <button key={o.valor} type="button" className={valor === o.valor ? "on" : ""} aria-pressed={valor === o.valor} onClick={() => aoMudar(o.valor)}>
          {o.rotulo}
        </button>
      ))}
    </div>
  );
}
