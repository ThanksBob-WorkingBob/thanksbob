// Fait marcher l'application sans Internet, et autorise le calcul sur plusieurs cœurs.
const V = 'thanksbob-54';
const M = 'thanksbob-moteur-1'; // gros fichiers, gardés d'une version à l'autre
const COQUILLE = ['./', 'style.css', 'js/app.js', 'js/moteur.js', 'js/modeles.js', 'js/config.js', 'js/langue.js', ...['en', 'es', 'de', 'ja', 'ko'].map(x => `js/langues/${x}.js`), 'js/compte.js', 'js/synchro.js', 'js/web.js', 'js/reglages.js', 'js/eau.js', 'js/connexions.js', 'js/fichiers.js', 'js/images.js', 'js/verre.js', 'js/bob.js', 'js/gestes.js', 'img/bob.webp', 'img/bob-corps.webp', 'img/bob-pieces.webp', 'img/bob-visages.webp', ...['gmail', 'gagenda', 'gdrive', 'google', 'microsoft', 'apple', 'outlook', 'notion', 'clickup', 'linear', 'wix', 'paypal', 'hf'].map(x => `img/apps/${x}.svg`), 'img/apps/fireflies.webp', ...['qwen', 'mistral', 'gemma', 'hf', 'openai', 'deepseek', 'meta', 'microsoft', 'kimi', 'zai', 'cohere', 'nvidia', 'ibm', 'minimax', 'openllm', 'openbmb', 'apertus', 'eurollm'].map(x => `img/ia/${x}.svg`), 'polices/latin.woff2', 'polices/latin-ext.woff2', 'favicon.ico', 'manifest.webmanifest'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(COQUILLE))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('thanksbob-') && k !== V && k !== M).map(k => caches.delete(k)))).then(() => self.clients.claim())));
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
  // Site vitrine et back office : ne doivent pas remplacer l'application gardée hors ligne.
  if (['./site/', './admin/', './js/admin.js'].some(x => u.pathname.startsWith(new URL(x, location).pathname))) return;
  e.respondWith((async () => {
    const lourd = u.pathname.includes('/moteur/'), c = await caches.open(lourd ? M : V), garde = () => c.match(e.request, { ignoreSearch: true });
    if (lourd || u.pathname.includes('/polices/')) { const g = await garde(); if (g) return isoler(g); }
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
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => l[0] ? l[0].focus() : self.clients.openWindow('./'))); });
