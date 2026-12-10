"use client";

import { sair } from "@/lib/acoes/sessao";
import { usePerfil } from "@/lib/sessao-contexto";

/** Quem está logada e o "sair", discretos na barra superior (direita). */
export function Conta() {
  const perfil = usePerfil();
  if (!perfil) return null;
  return (
    <form action={sair} className="conta">
      <span className="mono text-soft conta-nome">{perfil.nome}</span>
      <button type="submit" className="mono conta-sair">
        sair
      </button>
    </form>
  );
}
