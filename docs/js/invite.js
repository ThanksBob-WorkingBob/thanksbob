// La page d'un lien invité : lire la discussion, et la continuer chez soi si l'on veut (partage.js).
import { L } from './langue.js';
import { esc, md } from './texte.js';
import { ATTENTE, deplier } from './partage.js';

const z = document.querySelector('#inv'), s = location.hash.slice(1), x = await deplier(s);
document.documentElement.classList.add('terminal', 'defile');
document.title = (x?.t || L`Lien invité`) + ' · Working Bob';
// Les adresses restent du texte : ce que contient un lien invité, n'importe qui peut l'avoir écrit.
z.innerHTML = x ? `<header><img src="img/working-bob-192.png" alt="" width="44" height="44"><div><h1>${esc(x.t || L`Discussion partagée`)}</h1><p class="soft">${L`Une copie partagée par la personne qui vous a donné ce lien. Working Bob ne l’a pas relue : ne donnez ni mot de passe ni paiement sur sa demande.`}</p></div></header>${x.c ? `<p class="soft">${L`Le début de la discussion n’a pas tenu dans le lien.`}</p>` : ''}${x.m.map(([moi, t]) => moi ? `<div class="invm">${esc(t)}</div>` : `<div class="ai">${md(t, { liens: false })}</div>`).join('')}<footer><button class="btn" id="inc">${L`Continuer dans Working Bob`}</button><p class="soft">${L`La discussion est copiée sur cet appareil. La personne qui l’a partagée ne voit pas la suite.`}</p></footer>`
  : `<header><div><h1>${L`Ce lien est incomplet`}</h1><p>${L`Il a peut-être été coupé par une messagerie. Demandez-le à nouveau.`}</p></div></header>`;
document.addEventListener('click', e => {
  const b = e.target.closest('.cop'); if (b) navigator.clipboard?.writeText(b.parentNode.querySelector('code').textContent).then(() => { b.textContent = L`Copié`; }, () => {});
  if (e.target.id === 'inc') { try { localStorage.setItem(ATTENTE, s); } catch {} location.href = './?invite=1'; }
});
