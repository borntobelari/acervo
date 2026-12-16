import "server-only";

import { criarClienteServidor } from "@/lib/supabase/servidor";
import { after } from "next/server";
import webpush from "web-push";
import type { Aviso } from "./textos";

/*
  Envio dos avisos no aparelho (CLAUDE.md, fase 9).
  Sai depois da resposta da server action (`after`): guardar nunca espera pelo push, e uma
  falha no push nunca desfaz o que foi guardado. Sem as chaves VAPID (ex.: no `next dev`
  sem .env), não envia nada.
*/

function chaves() {
  const publica = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privada = process.env.VAPID_PRIVATE_KEY;
  const contato = process.env.VAPID_SUBJECT;
  if (!publica || !privada || !contato) return null;
  return { publica, privada, contato };
}

/** Avisa a outra (todos os aparelhos em que ela ligou os avisos). */
export function avisarOutra(aviso: Aviso) {
  const vapid = chaves();
  if (!vapid) return;

  after(async () => {
    try {
      const supabase = await criarClienteServidor();
      const { data: destinos, error } = await supabase.rpc("destinos_aviso");
      if (error || !destinos?.length) return;

      const corpo = JSON.stringify(aviso);
      await Promise.all(
        destinos.map(async (d) => {
          try {
            await webpush.sendNotification(
              { endpoint: d.endpoint, keys: { p256dh: d.chave_p256dh, auth: d.chave_auth } },
              corpo,
              {
                vapidDetails: { subject: vapid.contato, publicKey: vapid.publica, privateKey: vapid.privada },
                // Aparelho desligado: o aviso espera até um dia.
                TTL: 60 * 60 * 24,
                urgency: "normal",
                timeout: 8000,
              },
            );
          } catch (e) {
            // 404/410: o aparelho saiu (app desinstalado, permissão retirada). Os outros erros passam.
            const status = (e as { statusCode?: number }).statusCode;
            if (status === 404 || status === 410) await supabase.rpc("descartar_inscricao", { p_endpoint: d.endpoint });
            else console.error("aviso não enviado", status ?? e);
          }
        }),
      );
    } catch (e) {
      console.error("aviso não enviado", e);
    }
  });
}
