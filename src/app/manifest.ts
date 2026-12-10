import type { MetadataRoute } from "next";

/*
  Manifesto do PWA (docs/ACERVO.md, seção 4.1): instalável no Android, só tema claro.
  Cores da paleta: fundo e barra em --paper (#ECEEF1); os ícones são tinta (--ink) sobre papel.
  Ícones gerados por scripts/gerar-icones.cjs a partir de src/app/icon.svg.
*/
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Acervo",
    short_name: "Acervo",
    description: "Uma coleção de duas: memórias catalogadas, escritos e futuras aquisições.",
    lang: "pt-BR",
    dir: "ltr",
    start_url: "/acervo",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#ECEEF1",
    theme_color: "#ECEEF1",
    categories: ["lifestyle", "photo"],
    icons: [
      { src: "/icones/icone-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icones/icone-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icones/icone-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
