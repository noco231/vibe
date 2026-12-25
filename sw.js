// Only cache the Vibe app shell. Keep profile data, tokens and API traffic out of Cache Storage.
const CACHE_NAME = "vibe-shell-v5";
const URLS_TO_CACHE = [
  "./",
  "./index.html",
  "./chat.html",
  "./profile.html",
  "./settings.html",
  "./about.html",
  "./group.html",
  "./user.html",
  "./style/auth.css",
  "./style/mobile.css",
  "./style/glass.css",
  "./scripts/glass.js",
  "./icons/vibe.svg",
  "./scripts/mobile.js",
  "./scripts/push.js",
  "./style/chat.css",
  "./style/pages.css",
  "./scripts/firebase-config.js",
  "./scripts/auth.js",
  "./scripts/chat.js",
  "./scripts/nav.js",
  "./scripts/profile.js",
  "./scripts/settings.js",
  "./scripts/about.js",
  "./scripts/group.js",
  "./scripts/user.js",
  "./scripts/theme.js"
];
const assets = new Set(URLS_TO_CACHE.map(path => new URL(path, self.registration.scope).href));

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll([...assets].map(url => new Request(url, {cache: "reload"})));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key === "messenger-v1" || (key.startsWith("vibe-shell-") && key !== CACHE_NAME)) {
        await caches.delete(key);
      }
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  url.search = "";
  if (!assets.has(url.href)) return;
  const cached = caches.open(CACHE_NAME).then(cache => cache.match(url.href));
  const refresh = fetch(url.href, {cache: "no-cache"}).then(async response => {
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(url.href, response.clone());
    }
    return response;
  });
  event.waitUntil(refresh.catch(() => {}));
  event.respondWith(cached.then(response => response || refresh));
});
