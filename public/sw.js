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
  Para publicar uma mudança neste arquivo, troque VERSAO (o activate limpa os caches antigos).
*/
const VERSAO = "acervo-v1";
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
