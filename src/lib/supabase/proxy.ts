import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { destinoSeguro } from "@/lib/rotas";
import type { Database } from "./banco.types";
import { envSupabase } from "./env";

/** Rotas abertas sem sessão. */
const PUBLICAS = new Set(["/entrar"]);

/**
 * Renova a sessão do Supabase (cookies) e faz a checagem otimista de acesso:
 * sem sessão, qualquer sala leva a /entrar; com sessão, /entrar leva ao Acervo.
 * A autorização de verdade é o RLS do banco: isto só evita telas vazias.
 */
export async function atualizarSessao(request: NextRequest) {
  const { url, chaveAnonima } = envSupabase();
  let resposta = NextResponse.next({ request });

  const supabase = createServerClient<Database>(url, chaveAnonima, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(lista, cabecalhos) {
        for (const { name, value } of lista) request.cookies.set(name, value);
        resposta = NextResponse.next({ request });
        for (const { name, value, options } of lista) resposta.cookies.set(name, value, options);
        for (const [chave, valor] of Object.entries(cabecalhos)) resposta.headers.set(chave, valor);
      },
    },
  });

  // Não colocar código entre a criação do cliente e esta chamada: é ela que renova o token.
  // getClaims() valida o JWT (assinatura e validade), ao contrário de getSession().
  const { data } = await supabase.auth.getClaims();
  const logada = Boolean(data?.claims?.sub);

  const { pathname, search } = request.nextUrl;
  const publica = PUBLICAS.has(pathname);

  if (!logada && !publica) {
    const destino = request.nextUrl.clone();
    destino.pathname = "/entrar";
    destino.search = "";
    if (pathname !== "/") destino.searchParams.set("de", pathname + search);
    return redirecionarMantendoCookies(destino, resposta);
  }

  if (logada && publica) {
    const destino = request.nextUrl.clone();
    destino.pathname = destinoSeguro(request.nextUrl.searchParams.get("de"));
    destino.search = "";
    return redirecionarMantendoCookies(destino, resposta);
  }

  return resposta;
}

/** O redirecionamento precisa levar os cookies renovados, senão a sessão se perde. */
function redirecionarMantendoCookies(destino: URL, base: NextResponse) {
  const redirecionamento = NextResponse.redirect(destino);
  for (const cookie of base.cookies.getAll()) redirecionamento.cookies.set(cookie);
  for (const chave of ["cache-control", "expires", "pragma"]) {
    const valor = base.headers.get(chave);
    if (valor) redirecionamento.headers.set(chave, valor);
  }
  return redirecionamento;
}
