/*
  Serves the preview inside the admin panel: the real site, at /admin/preview/, with the draft in
  it. Pages and pictures of the draft wait in the browser's cache (preview.js and draft.js put
  them there); anything else comes from the site itself. It works only under /admin/, so
  visitors of the site never meet it.
*/
const PREVIEW = "/admin/preview/";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || !url.pathname.startsWith(PREVIEW)) return;
  const asked = url.pathname.slice(PREVIEW.length) || "index.html";
  const path = asked.includes(".") ? asked : `${asked}.html`; // the site's links have no .html
  e.respondWith(caches.open("admin-preview").then((box) => box.match(PREVIEW + path)).then((found) => found || fetch(`/${path}`)));
});
