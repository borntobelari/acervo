/*
  Service worker do Acervo (docs/ACERVO.md, seção 4.1): simples e seguro.

  Guarda só o que é público e imutável:
  - /_next/static/* (JS, CSS e fontes do next/font, todos com hash no nome);
  - ícones e a página offline.

  Nunca guarda nem intercepta:
  - páginas (HTML), payloads RSC, server actions (POST) e /_next/image: dependem da sessão;
  - nada de outro domínio (Supabase: login, banco e fotos assinadas passam direto);
  - a música tema (requisições por faixa de bytes).

  Navegação: sempre pela rede; só sem conexão mostra /offline.html.
  Avisos (push; CLAUDE.md, fase 9): mostra o aviso que o servidor mandou e, ao tocar,
  abre o app no caminho dele (só caminhos internos).
  Para publicar uma mudança neste arquivo, troque VERSAO (o activate limpa os caches antigos).
*/
const VERSAO = "acervo-v2";
const CACHE = `${VERSAO}-estaticos`;
const OFFLINE = "/offline.html";
const PRECACHE = [OFFLINE, "/icon.svg", "/icones/icone-192.png", "/icones/icone-512.png"];
const LIMITE = 200;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

function estatico(url) {
  return url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icones/") || url.pathname === "/icon.svg";
}

/** Mantém o cache pequeno: os arquivos de deploys antigos saem primeiro. */
async function aparar(cache) {
  const chaves = await cache.keys();
  for (let i = 0; i < chaves.length - LIMITE; i++) {
    if (!PRECACHE.includes(new URL(chaves[i].url).pathname)) await cache.delete(chaves[i]);
  }
}

async function cacheAntes(request) {
  const cache = await caches.open(CACHE);
  const guardada = await cache.match(request);
  if (guardada) return guardada;
  const resposta = await fetch(request);
  if (resposta.ok && resposta.type === "basic") {
    await cache.put(request, resposta.clone());
    aparar(cache);
  }
  return resposta;
}

async function navegar(request) {
  try {
    return await fetch(request);
  } catch {
    const offline = await caches.match(OFFLINE);
    return offline ?? Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(navegar(request));
    return;
  }
  if (estatico(url)) event.respondWith(cacheAntes(request));
  // O resto (RSC, /_next/image, música, manifesto...) segue direto para a rede.
});

// ---------------------------------------------------------------------------
// Avisos
// ---------------------------------------------------------------------------

/** Só caminhos do próprio app ("/acervo/AC-2026.014"); qualquer outra coisa abre o Acervo. */
function caminhoInterno(c) {
  return typeof c === "string" && c.startsWith("/") && !c.startsWith("//") && !c.startsWith("/\\") ? c : "/acervo";
}

async function mostrarAviso(aviso) {
  const etiqueta = String(aviso.etiqueta || "acervo");
  let { titulo, corpo, url } = aviso;
  let n = 1;

  // Vários seguidos do mesmo tipo (ex.: 5 peças de uma vez): um aviso só, com a contagem.
  if (aviso.agrupado) {
    const anteriores = await self.registration.getNotifications({ tag: etiqueta });
    n = (anteriores[0]?.data?.n ?? 0) + 1;
    if (n > 1) {
      titulo = aviso.agrupado.titulo;
      corpo = aviso.agrupado.corpo.replace("{n}", String(n));
      url = aviso.agrupado.url;
    }
  }

  await self.registration.showNotification(String(titulo || "Acervo"), {
    body: String(corpo || ""),
    tag: etiqueta,
    icon: "/icones/icone-192.png",
    badge: "/icones/badge-96.png",
    lang: "pt-BR",
    data: { url: caminhoInterno(url), n },
  });
}

self.addEventListener("push", (event) => {
  let aviso;
  try {
    aviso = event.data ? event.data.json() : null;
  } catch {
    aviso = null;
  }
  // O navegador exige um aviso visível para cada push recebido.
  event.waitUntil(mostrarAviso(aviso || { titulo: "Acervo", corpo: "Uma novidade no Acervo ✦", url: "/acervo" }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const destino = new URL(caminhoInterno(event.notification.data?.url), self.location.origin).href;

  event.waitUntil(
    (async () => {
      const janelas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const aberta = janelas.find((j) => new URL(j.url).origin === self.location.origin);
      if (aberta) {
        try {
          const navegada = await aberta.navigate(destino);
          await (navegada ?? aberta).focus();
          return;
        } catch {
          // Janela que o service worker não controla: abre uma nova.
        }
      }
      await self.clients.openWindow(destino);
    })(),
  );
});
