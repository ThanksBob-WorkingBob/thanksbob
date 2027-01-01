// Fait marcher l'application sans Internet, et autorise le calcul sur plusieurs cœurs.
const V = 'thanksbob-3.1.2-wb7.0.2';
const M = 'thanksbob-moteur-2'; // gros fichiers, gardés d'une version à l'autre
// Les langues (js/langues/) n'y sont pas : seule celle qu'on choisit se télécharge et se garde (app.js, garderLangue).
const COQUILLE = ['./', 'js/acces.js', 'js/classeurs.js', 'js/actions-classeurs.js', 'js/repartir.js', 'js/partage-classeur.js', 'js/actions-partage.js', 'apercu.html', 'invite.html', 'enseigne.css', 'style.css', 'terminal.css', 'apple-touch-180.png', 'img/web-192.png', 'img/web-512.png', 'img/plein-512.png', 'img/working-bob.svg', 'img/working-bob-onglet.svg', 'img/working-bob-192.png', 'img/working-bob-180.png', 'img/working-bob-512.png', 'img/working-bob-plein-512.png', 'img/katana.webp', 'js/app.js', 'js/reperes.js', ...['compte', 'synchro', 'applications', 'fichiers', 'ia', 'profils', 'menu', 'traduction', 'github', 'conso', 'modele', 'fils', 'voix'].map(x => `js/actions-${x}.js`), 'js/apple.js', 'js/depart.js', 'js/secours.js', 'js/reparer.js', 'js/rangement.js', 'js/flux.js', 'js/auto.js', 'js/pannes.js', 'js/ensemble.js', 'js/signes.js', 'js/ordres-voix.js', 'js/mcp-lire.js', 'js/texte.js', 'js/stock.js', 'js/enfant.js', 'js/resultats.js', 'js/moteur.js', 'js/appareil.js', 'js/modeles.js', 'js/cartes.js', 'js/suivi.js', 'js/forges.js', 'js/outils-wb.js', 'js/plus-wb.js', 'js/effets-wb.js', 'js/regles-wb.js', 'js/maths.js', 'js/partage.js', 'js/invite.js', 'js/phrases.js', 'js/tri.js', 'js/dictee.js', 'js/voix.js', 'js/voix-coupe.js', 'js/parole.js', 'js/voix-micro.js', 'js/tdt.js', 'js/parakeet.js', 'js/morceaux.js', 'js/voix-bob.js', 'js/voix-liste.js', 'js/voix-locale.js', 'js/voix-moteur.js', 'js/voix-service.js', 'js/config.js', 'js/langue.js', 'js/compte.js', 'js/synchro.js', 'js/web.js', 'js/conso.js', 'js/dehors.js', 'js/fenetre.js', 'js/fenetres.js', 'js/raccourcis.js', 'js/taches.js', 'js/nuit.js', 'js/themes.js', 'js/reglages.js', 'js/visite.js', 'js/eau.js', 'js/connexions.js', 'js/depot.js', 'js/propose.js', 'js/relecture.js', 'js/design.js', 'js/indexe.js', 'js/contexte-code.js', 'js/skills.js', 'js/skills-choix.js', 'js/agents-wb.js', 'js/tuiles.js', 'js/sous-reponse.js', 'js/attente.js', 'js/avance.js', 'js/accord-carte.js', 'js/concours.js', 'js/reprendre.js', 'js/vscode.js', 'js/aide-editeur.js', 'js/dossier.js', 'js/atelier.js', 'js/outils-code.js', 'js/pro.js', 'js/github.js', 'js/fichiers.js', 'js/photo.js', 'js/photo-tache.js', 'js/images.js', 'js/terminal.js', 'js/enseigne.js', 'js/bob.js', 'js/gestes.js', 'js/liste.js', 'js/tailles.js', 'js/barre.js', 'js/loue.js', 'img/bob.webp', 'img/bob-corps.webp', 'img/bob-pieces.webp', 'img/bob-visages.webp', 'img/guerrier.webp', 'img/guerrier-corps.webp', 'img/guerrier-pieces.webp', 'img/guerrier-visages.webp', 'img/guerrier-sabre.webp', 'img/combat.webm', ...['gmail', 'gagenda', 'gdrive', 'google', 'microsoft', 'apple', 'outlook', 'notion', 'clickup', 'linear', 'wix', 'paypal', 'hf', 'github'].map(x => `img/apps/${x}.svg`), 'img/apps/fireflies.webp', ...['duckduckgo', 'bing', 'qwant', 'ecosia', 'brave'].map(x => `img/recherche/${x}.svg`), ...['claude', 'qwen', 'mistral', 'gemma', 'hf', 'openai', 'deepseek', 'meta', 'microsoft', 'kimi', 'zai', 'cohere', 'nvidia', 'ibm', 'minimax', 'openllm', 'openbmb', 'apertus', 'eurollm', 'gemini', 'grok', 'groq', 'openrouter'].map(x => `img/ia/${x}.svg`), 'polices/latin.woff2', 'polices/latin-ext.woff2', 'favicon.ico', 'manifest.webmanifest'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(COQUILLE))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('thanksbob-') && k !== V && k !== M).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// Aperçu de code : la page reçoit une origine à part et aucun accès à Internet (mêmes règles que dans apercu.html).
const FERME = "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; form-action 'none'; base-uri 'none'";
const isoler = (r, ferme, copie) => {
  if (!r || r.type === 'opaque' || !r.status) return r;
  const h = new Headers(r.headers);
  if (ferme) h.set('Content-Security-Policy', FERME);
  if (copie) h.set('X-Copie', '1');   // le site ne répond pas : l'application le dit (app.js)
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
    // La page de l'application elle-même, pas l'aperçu de code qu'elle affiche dans un cadre.
    const ferme = u.pathname.endsWith('/apercu.html'), page = e.request.mode === 'navigate' && !ferme && !u.pathname.endsWith('/invite.html');
    const lourd = u.pathname.includes('/moteur/'), c = await caches.open(lourd ? M : V), garde = () => c.match(e.request, { ignoreSearch: true });
    if (lourd || u.pathname.includes('/polices/')) { const g = await garde(); if (g) return isoler(g, ferme); }
    try {
      const r = await fetch(e.request, { cache: 'no-cache' });
      if (r.ok) { const k = r.clone(); e.waitUntil(c.put(page ? './' : e.request, k).catch(() => {})); }
      return isoler(r, ferme);
    } catch (x) {
      const g = await garde() || page && await c.match('./');
      if (g) return isoler(g, ferme, true);
      throw x;
    }
  })());
});
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => l[0] ? l[0].focus() : self.clients.openWindow('./'))); });
