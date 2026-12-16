"use client";

import { desligarAvisos, ligarAvisos } from "@/lib/acoes/avisos";
import { useAcervo } from "@/lib/acervo-store";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/*
  Avisos no aparelho (CLAUDE.md, fase 9). Cada uma liga no próprio aparelho; quem cria algo
  avisa a outra. Precisa do service worker, que só é registrado em produção: no `next dev`
  o botão não aparece.
*/

const CHAVE = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

type Estado = "indisponivel" | "desligados" | "ligados" | "bloqueados" | "ligando" | "desligando";

const ROTULO: Record<Exclude<Estado, "indisponivel">, string> = {
  desligados: "avisos desligados",
  ligados: "avisos ligados",
  bloqueados: "avisos bloqueados",
  ligando: "ligando avisos…",
  desligando: "desligando avisos…",
};

const BLOQUEADOS = "As notificações do Acervo estão bloqueadas. Libere nas configurações do aparelho e toque de novo.";

/** Chave VAPID (base64url) no formato que a Push API pede. */
function chaveBytes(base64url: string) {
  const base64 = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

function suportado() {
  return (
    CHAVE !== "" &&
    process.env.NODE_ENV === "production" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

/** Liga e desliga os avisos deste aparelho; o estado fica sempre escrito. */
export function Avisos() {
  const { avisar } = useAcervo();
  const [estado, setEstado] = useState<Estado>("indisponivel");

  useEffect(() => {
    if (!suportado()) return;
    let vivo = true;
    (async () => {
      const reg = await navigator.serviceWorker.ready;
      const inscricao = await reg.pushManager.getSubscription();
      if (!vivo) return;
      if (Notification.permission === "denied") return setEstado("bloqueados");
      if (!inscricao) return setEstado("desligados");
      setEstado("ligados");
      // Confirma a inscrição no banco a cada abertura (o navegador pode ter trocado as chaves).
      ligarAvisos(inscricao.toJSON()).catch(() => {});
    })().catch(() => {});
    return () => {
      vivo = false;
    };
  }, []);

  if (estado === "indisponivel") return null;

  async function ligar() {
    setEstado("ligando");
    // Em que passo parou, para o aviso de erro dizer onde foi.
    let etapa = "permissão";
    try {
      const permissao = await Notification.requestPermission();
      if (permissao !== "granted") {
        setEstado(permissao === "denied" ? "bloqueados" : "desligados");
        if (permissao === "denied") avisar(BLOQUEADOS);
        return;
      }
      etapa = "service worker";
      const reg = await navigator.serviceWorker.ready;
      etapa = "cadastro no push";
      const inscricao =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveBytes(CHAVE) }));
      etapa = "servidor";
      const r = await ligarAvisos(inscricao.toJSON());
      if (!r.ok) {
        await inscricao.unsubscribe().catch(() => {});
        setEstado("desligados");
        avisar(r.erro);
        return;
      }
      setEstado("ligados");
      avisar("Avisos ligados neste aparelho");
    } catch (e) {
      setEstado("desligados");
      const detalhe = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
      avisar(`Não foi possível ligar os avisos agora (${etapa}: ${detalhe}). Tente de novo.`);
    }
  }

  async function desligar() {
    setEstado("desligando");
    try {
      const reg = await navigator.serviceWorker.ready;
      const inscricao = await reg.pushManager.getSubscription();
      if (inscricao) {
        const r = await desligarAvisos(inscricao.endpoint);
        if (!r.ok) {
          setEstado("ligados");
          avisar(r.erro);
          return;
        }
        await inscricao.unsubscribe();
      }
      setEstado("desligados");
      avisar("Avisos desligados neste aparelho");
    } catch {
      setEstado("ligados");
      avisar("Não foi possível desligar os avisos agora. Tente de novo.");
    }
  }

  function aoTocar() {
    if (estado === "ligados") return desligar();
    if (estado === "desligados") return ligar();
    if (estado === "bloqueados") {
      // Pode ter sido liberado nas configurações desde a última vez.
      if (Notification.permission !== "denied") return ligar();
      avisar(BLOQUEADOS);
    }
  }

  const mudando = estado === "ligando" || estado === "desligando";
  return (
    <button
      type="button"
      className="mono conta-sair"
      aria-pressed={estado === "ligados" || estado === "desligando"}
      aria-busy={mudando || undefined}
      disabled={mudando}
      onClick={aoTocar}
    >
      {ROTULO[estado]}
    </button>
  );
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Aviso de restaurante abre "/mesa?r={id}": a ficha é um painel da casca, sem URL própria.
 * Abre o painel e limpa o endereço. Usar dentro de <Suspense>.
 */
export function AbrirRestaurantePorAviso() {
  const id = useSearchParams().get("r");
  const naMesa = usePathname() === "/mesa";
  const router = useRouter();
  const { abrirRestaurante } = useAcervo();

  useEffect(() => {
    if (!naMesa || !id || !UUID.test(id)) return;
    abrirRestaurante(id);
    router.replace("/mesa", { scroll: false });
  }, [naMesa, id, abrirRestaurante, router]);

  return null;
}
