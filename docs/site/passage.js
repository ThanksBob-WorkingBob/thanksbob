// D'où vient-on ? Décidé avant le premier affichage, pour que la page s'ouvre sur le Bob et le logo que l'on vient de quitter. La suite est dans guerrier.js.
// arrivee : la page Working Bob s'ouvre sur Bob bleu, qui devient guerrier. retour : une page Thanks Bob s'ouvre sur le guerrier, qui redevient bleu.
// Sans classe : chaque page montre tout de suite son Bob (page rechargée, changement de langue, animations refusées).
self.passer = revenu => {
  const R = document.documentElement, wb = /workingbob/.test(location.pathname), ici = wb ? 'working' : 'thanks';
  let avant; try { avant = sessionStorage.getItem('thanksbob-page'); if (!self.ailleurs) sessionStorage.setItem('thanksbob-page', ici); } catch {}
  const immobile = matchMedia('(prefers-reduced-motion:reduce)').matches || !revenu && performance.getEntriesByType('navigation')[0]?.type === 'reload';
  const deja = avant === ici && (revenu || document.referrer.includes('/site/'));
  R.classList.toggle('arrivee', wb && !immobile && !deja); R.classList.toggle('retour', !wb && !immobile && avant === 'working');
};
self.passer();
