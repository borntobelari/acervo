import type { NextRequest } from "next/server";
import { atualizarSessao } from "@/lib/supabase/proxy";

/*
  Proxy (antigo middleware, renomeado no Next 16): renova a sessão do Supabase
  e manda quem não entrou para /entrar. Roda no runtime Node.js (padrão do Next 16).
*/
export async function proxy(request: NextRequest) {
  return atualizarSessao(request);
}

export const config = {
  matcher: [
    // Tudo, menos arquivos estáticos e públicos: otimização de imagem, ícones, manifesto,
    // robots, service worker, página offline e a música tema (public/musica).
    // Precisam abrir sem sessão (o navegador busca o sw.js e o manifesto por conta própria).
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png|manifest.webmanifest|robots.txt|sw.js|offline.html|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|woff2?|mp3|m4a|aac|ogg|oga|opus|wav|flac)$).*)",
  ],
};
