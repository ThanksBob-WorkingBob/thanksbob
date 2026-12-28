// Langue choisie dans l'application, sinon celle de l'appareil, sinon l'anglais. Le dictionnaire est lu avant l'application.
(l => {
  let c; try { c = localStorage.getItem('thanksbob-langue'); } catch {}
  c = l.includes(c) ? c : (navigator.languages || [navigator.language]).map(x => x.slice(0, 2)).find(x => l.includes(x)) || 'en';
  document.documentElement.lang = c;
  if (c !== 'fr') document.write('<script src="js/langues/' + c + '.js"><\/script>');
})(['fr', 'en', 'es', 'de', 'ja', 'ko']);
