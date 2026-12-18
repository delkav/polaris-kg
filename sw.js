const version = "76378b84aecff9a5";
const files = ["assets/index-D95SIBsO.js","assets/index-cntFwW3K.css","assets/web-CsTHMkJz.js","assets/web-DePWCs73.js","icon-180.png","icon-192.png","icon-512.png","index.html","manifest.webmanifest"];
const prefix = "polaris-kg-shell-";
const key = prefix + version;
const base = self.registration.scope;
const shell = new Set(files.map((path) => new URL(path, base).href));

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(key)
      .then((cache) =>
        cache.addAll(
          [...shell].map((url) => new Request(url, { cache: "reload" })),
        ),
      ),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith(prefix) && name !== key) await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(base)) return;
  const url =
    request.mode === "navigate"
      ? new URL("index.html", base).href
      : request.url;
  if (!shell.has(url)) return;
  event.respondWith(
    caches
      .open(key)
      .then(async (cache) => (await cache.match(url)) || fetch(request)),
  );
});
