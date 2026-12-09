"use client";

import { useEffect, useRef, type FormEvent, type ReactNode } from "react";

/**
 * Gaveta lateral (desktop, ≥1024px) ou folha que sobe de baixo (celular).
 * No desktop o fundo não é bloqueado: a área principal ganha margem e continua clicável.
 */
export function Gaveta({
  aoFechar,
  rotulo,
  cheia = false,
  aoEnviar,
  children,
}: {
  aoFechar: () => void;
  rotulo: string;
  /** Ocupa a altura toda também no celular (leitura de Escritos). */
  cheia?: boolean;
  /** Se presente, a gaveta é um <form>. */
  aoEnviar?: (e: FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const fecharRef = useRef(aoFechar);
  useEffect(() => {
    fecharRef.current = aoFechar;
  });

  // Foco entra na gaveta ao abrir e volta para quem a abriu ao fechar.
  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") fecharRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (anterior?.isConnected) anterior.focus({ preventScroll: true });
    };
  }, []);

  const props = {
    className: cheia ? "sheet sheet-cheia" : "sheet",
    role: "dialog",
    "aria-label": rotulo,
    tabIndex: -1,
    onClick: (e: React.MouseEvent) => e.stopPropagation(),
  } as const;

  return (
    <div className="ov" onClick={aoFechar}>
      {aoEnviar ? (
        <form {...props} ref={ref as React.RefObject<HTMLFormElement>} onSubmit={aoEnviar}>
          {children}
        </form>
      ) : (
        <article {...props} ref={ref}>
          {children}
        </article>
      )}
    </div>
  );
}
