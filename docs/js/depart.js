// Petite fenêtre qui prolonge un accès Google (connexions.js, prolonger) : elle donne la réponse à l'application et se ferme, sans rien ouvrir d'autre.
if (/[#&]state=bis\./.test(location.hash)) { try { localStorage.setItem('thanksbob-bis', location.hash.slice(1)); } catch {} history.replaceState(null, '', location.pathname); window.close(); window.stop(); }
// Langue choisie dans l'application, sinon celle de l'appareil, sinon l'anglais. Le dictionnaire est lu avant l'application.
(l => {
  // Venue d'une page du site, l'application s'ouvre dans la langue de cette page : par son installeur (PC) ou par son adresse (?langue=en).
  let c; const i = window.thanksbobBureau?.installee || new URLSearchParams(location.search).get('langue');
  try { c = localStorage.getItem('thanksbob-langue'); if (!c && l.includes(i)) localStorage.setItem('thanksbob-langue', c = i); } catch {}
  c = l.includes(c) ? c : (navigator.languages || [navigator.language]).map(x => x.slice(0, 2)).find(x => l.includes(x)) || 'en';
  document.documentElement.lang = c;
  if (c !== 'fr') document.write('<script src="js/langues/' + c + '.js"><\/script>');
})(['fr', 'en', 'es', 'de', 'ja', 'ko']);
