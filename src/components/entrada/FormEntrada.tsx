"use client";

import { entrar, type EstadoEntrada } from "@/lib/acoes/sessao";
import { useSearchParams } from "next/navigation";
import { Suspense, useActionState } from "react";

const INICIAL: EstadoEntrada = { erro: null, campo: null, email: "" };

/** Leva o ?de= adiante, para voltar à sala que a pessoa tentou abrir. */
function CampoDestino() {
  const de = useSearchParams().get("de");
  return de ? <input type="hidden" name="de" value={de} /> : null;
}

export function FormEntrada() {
  const [estado, acao, enviando] = useActionState(entrar, INICIAL);
  const erroEmail = estado.campo === "email";
  const erroSenha = estado.campo === "senha";

  return (
    <form action={acao} className="entrada-form" noValidate>
      <label className="block">
        <span className="lbl">E-mail</span>
        <input
          className="in"
          type="email"
          name="email"
          autoComplete="username"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          required
          defaultValue={estado.email}
          aria-invalid={erroEmail || undefined}
          aria-describedby={erroEmail ? "entrada-erro" : undefined}
        />
      </label>
      <label className="block">
        <span className="lbl">Senha</span>
        <input
          className="in"
          type="password"
          name="senha"
          autoComplete="current-password"
          required
          aria-invalid={erroSenha || undefined}
          aria-describedby={erroSenha ? "entrada-erro" : undefined}
        />
      </label>
      <Suspense fallback={null}>
        <CampoDestino />
      </Suspense>

      {/* Erro em tinta com marca ✦ e texto: nunca só por cor (e nunca verde). */}
      <p id="entrada-erro" className="alerta" role="alert" hidden={!estado.erro}>
        {estado.erro}
      </p>

      <button type="submit" className="pill mt-6" disabled={enviando}>
        {enviando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
