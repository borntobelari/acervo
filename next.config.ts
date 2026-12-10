import type { NextConfig } from "next";

/*
  Host do Supabase para imagens remotas (Storage). Lido no build; sem a variável
  (ex.: build local sem .env), aceita qualquer projeto *.supabase.co.
*/
function hostSupabase() {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname || "*.supabase.co";
  } catch {
    return "*.supabase.co";
  }
}

/*
  Cabeçalhos de segurança para todas as rotas. A CSP aqui é a parte que não depende
  de nonce (scripts do Next continuam liberados): sem iframes de fora, sem <object>,
  formulários e <base> só para o próprio site.
*/
const SEGURANCA = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
  // App privado: nada de indexar (também em robots.txt e nos metadados).
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  images: {
    // As fotos hoje são URLs assinadas usadas como fundo CSS; isto deixa o next/image pronto para elas.
    remotePatterns: [{ protocol: "https", hostname: hostSupabase(), pathname: "/storage/v1/object/**" }],
  },
  async headers() {
    return [
      { source: "/(.*)", headers: SEGURANCA },
      {
        // O navegador precisa sempre buscar a versão nova do service worker.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
      {
        source: "/icones/:arquivo*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800" }],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
