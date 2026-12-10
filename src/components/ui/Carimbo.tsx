/** Carimbo circular: "vivemos isso" (desejo vivido) ou "comemos aqui" (restaurante visitado). */
export function Carimbo({ linhas = ["vivemos", "isso"] }: { linhas?: readonly [string, string] }) {
  return (
    <span className="stamp" role="img" aria-label={`${linhas[0][0].toUpperCase()}${linhas[0].slice(1)} ${linhas[1]}`}>
      {linhas[0]}
      <br />
      {linhas[1]}
    </span>
  );
}
