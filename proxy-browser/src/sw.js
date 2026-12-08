/*global UVServiceWorker,__uv$config*/
// Registered with scope /service/: only proxied pages go through it, so the app's own files are never touched.
importScripts("/uv/uv.bundle.js");
importScripts("/uv/uv.config.js");
importScripts(__uv$config.sw);
const uv = new UVServiceWorker();
self.addEventListener("fetch", (event) => {
  event.respondWith(uv.route(event) ? uv.fetch(event) : fetch(event.request));
});
