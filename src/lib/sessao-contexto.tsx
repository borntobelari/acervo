"use client";

import { createContext, use, type ReactNode } from "react";
import type { Perfil } from "./sessao";

/*
  Perfil de quem está logada, disponível nos Client Components.
  O layout cria a promessa sem esperar por ela; quem consome (usePerfil) fica
  atrás de um <Suspense>, então a casca do app não espera pela sessão.
*/
const Ctx = createContext<Promise<Perfil | null> | null>(null);

export function SessaoProvider({ perfil, children }: { perfil: Promise<Perfil | null>; children: ReactNode }) {
  return <Ctx value={perfil}>{children}</Ctx>;
}

/** Suspende até a sessão chegar: usar dentro de <Suspense>. */
export function usePerfil(): Perfil | null {
  const perfil = use(Ctx);
  if (!perfil) throw new Error("usePerfil precisa estar dentro de <SessaoProvider>");
  return use(perfil);
}
