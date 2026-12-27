const build = "BUILD_VERSION";
const scope = self.registration.scope;
const prefix = "MagicClassKit-iPad:" + scope + ":";
const cacheName = prefix + build;
const files = ["index.html", "manifest.webmanifest", "icon.png", "touch.css", "install.js"];
const urls = new Set(files.map((file) => new URL(file, scope).href));
const index = new URL("index.html", scope).href;
const marker = '<meta name="magic-kit-preview" content="' + build + '">';

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const responses = await Promise.all([...urls].map(async (url) => {
      const response = await fetch(url, { cache: "reload", redirect: "error" });
      if (!response.ok || response.url !== url ||
          (url === index && !(await response.clone().text()).includes(marker)))
        throw new Error("The complete matching preview could not be cached.");
      return [url, response];
    }));
    const cache = await caches.open(cacheName);
    await Promise.all(responses.map(([url, response]) => cache.put(url, response)));
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith(prefix) && key !== cacheName)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = event.request.url;
  const key = event.request.mode === "navigate" && url === scope ? index : url;
  if (!urls.has(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return (await cache.match(key)) || fetch(event.request);
  })());
});
