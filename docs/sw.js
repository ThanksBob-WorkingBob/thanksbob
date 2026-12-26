// Fait marcher l'application sans Internet, et autorise le calcul sur plusieurs cœurs.
const V = 'thanksbob-5';
const COQUILLE = ['./', 'style.css', 'js/app.js', 'js/moteur.js', 'js/modeles.js', 'js/fichiers.js', 'js/images.js', 'js/verre.js', 'moteur/wllama.js', 'moteur/wllama.wasm', 'polices/latin.woff2', 'polices/latin-ext.woff2', 'img/logo-blanc.webp', 'favicon.ico', 'manifest.webmanifest'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(COQUILLE))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('thanksbob-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const isoler = r => {
  if (!r || r.type === 'opaque' || !r.status) return r;
  const h = new Headers(r.headers);
  h.set('Cross-Origin-Opener-Policy', 'same-origin');
  h.set('Cross-Origin-Embedder-Policy', 'require-corp');
  h.set('Cross-Origin-Resource-Policy', 'same-origin');
  return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
};
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', location).pathname)) return;
  e.respondWith((async () => {
    const c = await caches.open(V), garde = () => c.match(e.request, { ignoreSearch: true });
    if (u.pathname.includes('/moteur/') || u.pathname.includes('/polices/')) { const g = await garde(); if (g) return isoler(g); }
    try {
      const r = await fetch(e.request, { cache: 'no-cache' });
      if (r.ok) { const k = r.clone(); e.waitUntil(c.put(e.request.mode === 'navigate' ? './' : e.request, k).catch(() => {})); }
      return isoler(r);
    } catch (x) {
      const g = await garde() || e.request.mode === 'navigate' && await c.match('./');
      if (g) return isoler(g);
      throw x;
    }
  })());
});
