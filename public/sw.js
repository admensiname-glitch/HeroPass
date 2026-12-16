/* Service worker do Painel Vantta (PWA instalável).
   Só cuida do painel e de arquivos estáticos do próprio site.
   Nunca guarda dados do Supabase, login ou respostas de API. */
const CACHE = "vantta-adm-v3";
const STATIC_RE = /\.(?:js|css|png|jpg|jpeg|webp|svg|ico|woff2?)$/;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(["/manifest.webmanifest"])),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
  if (event.data?.type === "GET_VERSION") {
    event.ports[0]?.postMessage({ version: CACHE });
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;

  // Navegação do painel: rede primeiro (sempre fresco), cache só offline.
  if (event.request.mode === "navigate" && url.pathname.startsWith("/adm-vantta")) {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put("/adm-vantta", copy));
          return res;
        })
        .catch(() => caches.match("/adm-vantta")),
    );
    return;
  }

  // Estáticos: cache primeiro, atualiza em segundo plano.
  if (STATIC_RE.test(url.pathname)) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        const network = fetch(event.request)
          .then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((cache) => cache.put(event.request, copy));
            }
            return res;
          })
          .catch(() => cached);
        return cached || network;
      }),
    );
  }
});
