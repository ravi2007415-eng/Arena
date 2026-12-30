const CACHE_NAME = "arena-shell-v5";
const APP_SHELL = [
  "/en",
  "/ta",
  "/offline",
  "/about",
  "/privacy",
  "/terms",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];
// Only public pages are cached for offline navigation; signed-in pages and API
// responses stay out of the cache so private data never lingers on shared devices.
const PUBLIC_PAGES = new Set(["/", "/en", "/ta", "/offline", "/about", "/privacy", "/terms"]);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith("arena-shell-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/_next/") || url.pathname === "/sw.js") return;
  if (url.pathname.startsWith("/api/") || url.pathname.includes("/admin")) return;

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res.ok && PUBLIC_PAGES.has(url.pathname)) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
          }
          return res;
        })
        .catch(() =>
          caches
            .match(event.request)
            .then((cached) => cached || caches.match("/offline") || caches.match("/en"))
        )
    );
    return;
  }

  // Never cache Next.js router requests, private documents or arbitrary fetches.
  if (event.request.destination !== "image" || !/^\/(icons|sports)\//.test(url.pathname)) return;
  event.respondWith(
    caches.match(event.request).then(
      (cached) =>
        cached ||
        fetch(event.request).then((res) => {
          if (res.ok && res.type === "basic") {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
          }
          return res;
        })
    )
  );
});

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {};
  }
  const locale = payload && payload.locale === "ta" ? "ta" : "en";
  const ta = locale === "ta";
  const page = payload && payload.page === "messages" ? "messages" : "notifications";
  const thread = page === "messages" && typeof payload.conversation === "string" &&
    /^[a-zA-Z0-9_-]{1,100}$/.test(payload.conversation) ? payload.conversation : "";
  const title = page === "messages"
    ? (ta ? "Arena · புதிய செய்தி" : "New message on Arena")
    : (ta ? "Arena · புதிய அறிவிப்பு" : "New activity on Arena");
  const body = page === "messages"
    ? (ta ? "உங்களுக்கு புதிய செய்தி வந்துள்ளது. பதிலளிக்க தட்டவும்." : "You have a new message. Tap to reply.")
    : (ta ? "உங்கள் பதிவுகள் அல்லது போட்டிகளில் புதிய செயல்பாடு உள்ளது." : "You have new activity on your posts or matches.");
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: thread ? `messages:${thread}` : page,
      renotify: true,
      data: { url: `/${locale}/${page}${thread ? `?conversation=${thread}` : ""}` },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const target = new URL(typeof data.url === "string" ? data.url : "/en/notifications", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (clients) => {
      for (const client of clients) {
        if (client.url.startsWith(self.location.origin)) {
          try {
            if ("navigate" in client && client.url !== target) await client.navigate(target);
            if ("focus" in client) return client.focus();
          } catch {
            // Fall through to opening a new window.
          }
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(target);
      return undefined;
    })
  );
});
