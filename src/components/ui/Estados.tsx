"use client";

import { catchError, type ErrorInfo } from "next/error";

/*
  Estados de carregamento e de erro, no tom do app: mono discreto, ✦ e filete à esquerda.
  Nunca verde, nunca alert(); o estado é dito em texto (não só por cor).
*/

/** Linha de carregamento ("abrindo a biblioteca…"), anunciada aos leitores de tela. */
export function Carregando({ texto }: { texto: string }) {
  return (
    <p className="mono text-soft carregando" role="status">
      {texto}
    </p>
  );
}

function FalhaAoCarregar(
  { mensagem, compacto = false }: { mensagem: string; compacto?: boolean },
  { retry }: ErrorInfo,
) {
  // Em lugares apertados (contagens, linha editorial), só um texto neutro no lugar do dado.
  if (compacto) return mensagem;
  return (
    <div className="falha">
      <p className="alerta" role="alert">
        {mensagem}
      </p>
      <button type="button" className="pill mt-4" onClick={() => retry()}>
        Tentar de novo
      </button>
    </div>
  );
}

/**
 * Limite de erro para dados que vêm do servidor (promessas lidas com use()).
 * "Tentar de novo" busca outra vez e, dando certo, troca a falha pelo conteúdo.
 */
export const ErroCarregar = catchError(FalhaAoCarregar);
