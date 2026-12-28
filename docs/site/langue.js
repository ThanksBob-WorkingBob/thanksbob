// Langue choisie, sinon celle de l'appareil. Les moteurs de recherche restent sur la page demandée.
(l => { let c; try { c = localStorage.getItem('thanksbob-langue'); } catch {}
  c = l.includes(c) ? c : (navigator.languages || [navigator.language]).map(x => x.slice(0, 2)).find(x => l.includes(x)) || 'en';
  if (c !== 'fr' && !/bot|crawl|spider|preview|externalhit/i.test(navigator.userAgent)) self.ailleurs = 1, location.replace(c + '/' + location.pathname.split('/').pop() + location.hash);
})(['fr', 'en', 'es', 'de', 'ja', 'ko']);
