/** Sala inicial depois de entrar. */
export const INICIO = "/acervo";

/**
 * Destino de volta depois de entrar (?de=/escritos). Só aceita caminhos internos,
 * para o link de entrada não virar redirecionamento aberto para outro site.
 */
export function destinoSeguro(de: string | null | undefined): string {
  if (!de || !de.startsWith("/") || de.startsWith("//") || de.startsWith("/\\")) return INICIO;
  if (de === "/entrar" || de.startsWith("/entrar?") || de.startsWith("/entrar/")) return INICIO;
  return de;
}
