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
    // Tudo, menos arquivos estáticos, otimização de imagem e ícones/manifest.
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|woff2?)$).*)",
  ],
};
