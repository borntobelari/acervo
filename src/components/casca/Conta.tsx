"use client";

import { sair } from "@/lib/acoes/sessao";
import { usePerfil } from "@/lib/sessao-contexto";
import { Avisos } from "./Avisos";

/** Quem está logada, os avisos deste aparelho e o "sair", discretos na barra superior (direita). */
export function Conta() {
  const perfil = usePerfil();
  if (!perfil) return null;
  return (
    <div className="conta">
      <span className="mono text-soft conta-nome">{perfil.nome}</span>
      <Avisos />
      <form action={sair}>
        <button type="submit" className="mono conta-sair">
          sair
        </button>
      </form>
    </div>
  );
}
