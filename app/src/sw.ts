/// <reference lib="webworker" />
import { precacheAndRoute } from "workbox-precaching";

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: { url: string; revision: string | null }[] };

precacheAndRoute(self.__WB_MANIFEST);

// Catálogo: rede primeiro, cópia guardada quando não há ligação.
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || url.pathname !== "/catalog.json") return;
  event.respondWith(
    (async () => {
      const cache = await caches.open("catalog");
      try {
        const res = await fetch(event.request, { cache: "no-cache" });
        if (res.ok) {
          await cache.put("/catalog.json", res.clone());
          return res;
        }
        return (await cache.match("/catalog.json")) ?? res;
      } catch {
        return (await cache.match("/catalog.json")) ?? Response.error();
      }
    })(),
  );
});

self.addEventListener("push", (event) => {
  let data: { title?: string; body?: string; url?: string } = {};
  try {
    data = event.data?.json() ?? {};
  } catch {
    data = { body: event.data?.text() };
  }
  event.waitUntil(
    self.registration.showNotification(data.title ?? "NextSaga", {
      body: data.body ?? "",
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      data: { url: data.url ?? "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL((event.notification.data as { url?: string })?.url ?? "/", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = all.find((c) => c.url.startsWith(self.location.origin));
      if (open) {
        try {
          await open.navigate(target);
          return open.focus();
        } catch {
          // janela não controlada: abre uma nova
        }
      }
      return self.clients.openWindow(target);
    })(),
  );
});

// O browser renovou a subscrição: volta a subscrever com a mesma chave; a app reenvia-a ao serviço quando abrir.
self.addEventListener("pushsubscriptionchange", (event) => {
  const e = event as Event & { oldSubscription?: PushSubscription; waitUntil(p: Promise<unknown>): void };
  const key = e.oldSubscription?.options.applicationServerKey;
  if (key) e.waitUntil(self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
});

self.addEventListener("install", () => void self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
