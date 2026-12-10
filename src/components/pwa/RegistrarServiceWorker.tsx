"use client";

import { useEffect } from "react";

/**
 * Registra public/sw.js (só em produção: no `next dev` um cache de estáticos atrapalharia
 * o recarregamento). updateViaCache "none": o navegador sempre confere se o sw.js mudou.
 */
export function RegistrarServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      // Sem service worker o app funciona igual (só não instala nem mostra a página offline).
    });
  }, []);
  return null;
}
