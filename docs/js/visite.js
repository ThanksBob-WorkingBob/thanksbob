// La visite guidée de Working Bob. L'écran s'assombrit, sauf l'endroit dont Bob parle, et une carte l'explique à côté.
// Thanks Bob n'en a pas (demande du propriétaire). Une étape dont l'endroit n'est pas affiché est sautée.
import { L } from './langue.js';
import { bob } from './bob.js';

const ETAPES = pont => [
  ['.ouv .lieu [data-a="lieux"]', L`Choisissez votre projet`, pont ? L`Un dossier de votre ordinateur ou un projet GitHub. Sans projet, vous posez simplement une question.` : L`Un projet GitHub. Sans projet, vous posez simplement une question.`],
  ['.say', L`Dites ce que vous voulez`, L`Écrivez-le avec vos mots, ou dictez-le. Avec +, vous joignez une image ou un fichier.`],
  ['.say .ia, .ouv .lieu [data-a="ia"], .ouv .wbi', L`Choisissez l’IA`, L`Celle de cet appareil est gratuite. Reliez Claude, GPT ou une autre pour les gros travaux. Avec Auto, Bob prend la moins chère qui suffit.`],
  ['.wbh [data-a="atd"]', L`Regardez ce que Bob change`, L`Ce panneau montre les fichiers, chaque modification et votre site en direct. Vous pouvez toujours revenir en arrière.`],
  ['.wbh [data-a="atterm"]', L`Ouvrez le terminal`, L`Vos commandes, sans quitter Bob. Si l’une échoue, il peut la corriger.`],
  ['nav.side .rangee, #app nav:not(.side):not(.rwn)', L`Suivez le reste`, L`Pull requests, tickets, dépenses et paramètres. La visite se revoit dans Paramètres, À propos.`],
];

/** o : pont, sur l'ordinateur ; regl(), les réglages de Working Bob ; accueil(), va à la page d'ouverture ; garder(), enregistre ; dessiner() ; peindre(), accorde les boutons de la fenêtre ; btn. */
export function visite(o) {
  let d = null, l = [], i = 0, ou = '';
  const vu = s => [...document.querySelectorAll(s)].find(e => e.getClientRects().length);
  const placer = () => {
    const e = d?.open && vu(l[i][0]); if (!e) return;
    const W = innerWidth, H = innerHeight, r = e.getBoundingClientRect(), k0 = [i, r.left, r.top, r.width, r.height, innerWidth, innerHeight].join(); if (k0 === ou) return; ou = k0;
    const m = 6, x = Math.max(2, r.left - m), y = Math.max(2, r.top - m), w = Math.min(W - 2, r.right + m) - x, h = Math.min(H - 2, r.bottom + m) - y, k = Math.min(12, w / 2, h / 2);
    d.style.setProperty('--trou', `path(evenodd,"M0 0H${W}V${H}H0ZM${x + k} ${y}h${w - 2 * k}a${k} ${k} 0 0 1 ${k} ${k}v${h - 2 * k}a${k} ${k} 0 0 1 ${-k} ${k}h${2 * k - w}a${k} ${k} 0 0 1 ${-k} ${-k}v${2 * k - h}a${k} ${k} 0 0 1 ${k} ${-k}z")`);
    // En dessous, sinon au-dessus, sinon là où il reste de la place.
    const c = d.getBoundingClientRect(), g = 14, bas = y + h + g, haut = y - g - c.height, t = bas + c.height <= H - g ? bas : haut >= g ? haut : Math.max(g, H - g - c.height);
    d.style.left = Math.min(Math.max(g, x + w / 2 - c.width / 2), W - g - c.width) + 'px'; d.style.top = t + 'px';
  };
  // L'endroit montré peut bouger (police chargée, réponse qui arrive, fenêtre redimensionnée) : le cadre le suit.
  const suivre = () => { if (!d) return; placer(); requestAnimationFrame(suivre); };
  const fin = () => { if (!d) return; const x = d; d = null; x.close(); x.remove(); o.regl().visite = 1; o.garder(); o.dessiner(); };
  return {
    visite(n) {
      if (!d) { o.accueil(); l = ETAPES(o.pont).filter(e => vu(e[0])); if (!l.length) return; }
      i = +n || 0; if (!l[i]) return fin();
      if (!d) {
        d = document.createElement('dialog'); d.className = 'vis'; d.setAttribute('aria-labelledby', 'vist');
        d.addEventListener('cancel', e => { e.preventDefault(); fin(); }); document.body.append(d);
      }
      const der = i === l.length - 1;
      d.innerHTML = `<div class="vish">${bob('')}<span class="soft">${L`${i + 1} sur ${l.length}`}</span></div><h1 id="vist">${l[i][1]}</h1><p>${l[i][2]}</p><div class="visb">${der ? '' : o.btn('visitefin', L`Passer`, 'alt')}${o.btn('visite:' + (i + 1), der ? L`Commencer` : L`Suivant`)}</div>`;
      ou = ''; if (d.open) placer(); else { d.showModal(); suivre(); } d.querySelector('.btn:not(.alt)').focus(); o.peindre();
    },
    visitefin: fin,
  };
}
