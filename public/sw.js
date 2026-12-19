/* Service worker do Painel Vantta (PWA instalável).
   Só cuida do painel e de arquivos estáticos do próprio site.
   Nunca guarda dados do Supabase, login ou respostas de API. */
const CACHE = "vantta-adm-v6";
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


// Web Push: notificações nunca incluem dados pessoais do cadastro.
self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {};
  }
  const title = typeof payload.title === "string" ? payload.title : "Vantta ADM";
  const body = typeof payload.body === "string" ? payload.body : "Há uma nova atualização no painel.";
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag: typeof payload.tag === "string" ? payload.tag : "vantta-adm",
      icon: typeof payload.icon === "string" && payload.icon.startsWith("https://")
        ? payload.icon
        : "https://wiulegwshqyqssnkmlbf.supabase.co/storage/v1/object/public/site-assets/vantta-logo.jpg",
      badge: "/notification-badge.png",
      data: { url: "/adm-vantta" },
      renotify: false,
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (clients) => {
      const target = new URL("/adm-vantta", self.location.origin).href;
      const existing = clients.find((client) => new URL(client.url).origin === self.location.origin);
      if (existing) {
        if ("navigate" in existing) await existing.navigate(target);
        return existing.focus();
      }
      return self.clients.openWindow(target);
    }),
  );
});
