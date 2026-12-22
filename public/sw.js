const CACHE_NAME = "kito-hadir-static-v4";
const PRECACHE_URLS = [
  "/manifest.webmanifest",
  "/icons/icon-192x192.png",
  "/icons/icon-512x512.png",
  "/assets/logo-bpom.png",
  "/assets/logo-kitohadir.jpeg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Jangan pernah cache API, autentikasi, atau HMR dev
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/_next/webpack-hmr")
  ) {
    return;
  }

  // Untuk aset statis gambar/ikon, gunakan cache-with-background-update
  if (
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/assets/") ||
    url.pathname === "/manifest.webmanifest"
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((res) => {
            if (res && res.status === 200 && res.type === "basic") {
              const copy = res.clone();
              caches
                .open(CACHE_NAME)
                .then((cache) => cache.put(request, copy))
                .catch(() => {});
            }
            return res;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
    return;
  }

  // Navigasi halaman: Network-first dengan fallback offline ringan
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(
        () =>
          new Response(
            `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Sedang Offline — Kito Hadir</title><style>body{font-family:system-ui,sans-serif;background:#f3fafc;color:#0f2a33;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center}.card{background:#fff;border:1px solid #bfeaf2;border-radius:24px;padding:28px;max-width:360px;box-shadow:0 12px 30px rgba(0,124,146,.12)}h1{font-size:18px;margin:0 0 8px}p{font-size:13px;color:#567079;line-height:1.5;margin:0 0 18px}button{background:#007c92;color:#fff;border:0;border-radius:999px;padding:12px 22px;font-weight:700;font-size:13px;cursor:pointer}</style></head><body><div class="card"><h1>Koneksi Internet Terputus</h1><p>Aplikasi Kito Hadir (BBPOM Palembang) membutuhkan koneksi internet untuk mencatat GPS, foto selfie, dan waktu server WIB.</p><button onclick="location.reload()">Coba Lagi</button></div></body></html>`,
            {
              status: 503,
              headers: { "Content-Type": "text/html; charset=utf-8" },
            }
          )
      )
    );
  }
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "Pengingat Absensi — Kito Hadir",
    body: "Jangan lupa melakukan absensi sesuai jadwal Anda.",
    url: "/m/absen",
    tag: "bbpom-absensi-reminder",
    icon: "/icons/icon-192x192.png",
    badge: "/icons/icon-192x192.png",
  };

  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    }
  } catch {
    if (event.data) {
      payload.body = event.data.text();
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon,
      badge: payload.badge,
      tag: payload.tag,
      renotify: true,
      vibrate: [200, 100, 200],
      data: { url: payload.url || "/m/absen" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification.data && event.notification.data.url) || "/m/absen";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ("focus" in client) {
            if (typeof client.navigate === "function") {
              return client.navigate(targetUrl).then(() => client.focus());
            }
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});
