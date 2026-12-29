// Exécute ce que la voix commande (ordres-voix.js) : ouvrir une session, choisir un projet, une branche, une IA, un écran.
// Rien ici ne donne un accord, n'écrit un fichier ni n'envoie sur GitHub : ces boutons restent à la personne.
import { L } from './langue.js';
import { PONT, pont } from './dossier.js';
import * as cx from './connexions.js';
import * as gh from './github.js';
import { nomBranche, ordre, proche } from './ordres-voix.js';
import { esc } from './texte.js';
import { ic } from './images.js';

const c_ = encodeURIComponent, court = d => d.split('/').at(-1);
export const EXEMPLES = () => [L`Bob, nouvelle session`, L`Bob, nouvelle session dans le projet boutique sur la branche main`, L`Bob, ouvre le projet boutique`, L`Bob, ajoute le projet api`, L`Bob, va sur la branche correction`, L`Bob, crée une branche panier`, L`Bob, prends Opus`, L`Bob, ouvre la discussion panier`, L`Bob, ouvre les paramètres`, L`Bob, envoie`, L`Bob, efface`, L`Bob, arrête`, L`Bob, retour`];

export function actionsVoix(o, E) {
  const { $, X, conv, draw, toast } = o; let depots = null;
  const dire = t => { toast(t); o.annoncer(t); return t; };
  const libre = () => { if (!E.busy) return true; dire(L`Attendez la fin de la réponse.`); return false; };
  const projets = async () => { if (cx.relie('github') && !depots) depots = await gh.projets().catch(e => { console.error(e); return null; }); return [...o.atl().lieux(), ...(depots || []).map(x => ({ d: x.d, b: x.b }))].map(x => [x.d, x]); };
  const trouver = async n => proche(n, o.atl().lieux().map(x => [x.d, x])) || proche(n, await projets());
  const ouvrir = p => p.local ? X.atprojet(p.local, c_(p.d)) : X.ghouvre(p.d, p.b || 'main');
  /** Change de branche. Une branche inconnue n'est jamais créée sans que la personne ait dit « crée ». */
  async function branche(dit, neuve) {
    const g = conv()?.gh; if (E.S.v !== 'chat' || !g) return dire(L`Ouvrez d’abord un projet.`);
    if (Object.keys(g.ch || {}).length) return dire(L`Des modifications attendent dans ce projet. Écrivez-les ou annulez-les d’abord.`);
    if (g.local) {
      const t = await pont('git', g.local), b = neuve ? nomBranche(dit) : proche(dit, t.branches.map(x => [x, x])); if (!b) return dire(L`Je ne trouve pas la branche « ${dit} ».`);
      if (b !== t.branche) { await o.atl().vider(); await pont('branche', g.local, b, !!neuve); await o.atl().rafraichir(); draw(1); } return dire(L`Branche ${b}.`);
    }
    if (neuve) return dire(L`Sur GitHub, Bob crée la branche quand vous enregistrez.`);
    const l = await gh.branches(g.d), b = proche(dit, l.map(x => [x, x])); if (!b) return dire(L`Je ne trouve pas la branche « ${dit} ».`); g.b = b; draw(1); return dire(L`Branche ${b}.`);
  }
  const F = {
    accord: () => dire(L`Ma voix ne peut pas le faire : c’est à vous de cliquer.`),
    async neuve({ projet, branche: b }) {
      if (!libre()) return; const p = projet ? await trouver(projet) : null;
      if (projet && !p) return dire(L`Je ne trouve pas le projet « ${projet} ».`);
      const ici = E.S.v === 'chat' && conv()?.gh || o.atl().lieu();
      if (p || ici && (b || !projet)) ouvrir(p || ici); else { o.start('code'); draw(); }
      if (b) return branche(b); return dire(p || ici ? L`Nouvelle session dans ${court((p || ici).d)}.` : L`Nouvelle session.`);
    },
    async projet({ projet }) { if (!libre()) return; const p = await trouver(projet); if (!p) return dire(L`Je ne trouve pas le projet « ${projet} ».`); ouvrir(p); return dire(L`Projet ${court(p.d)}.`); },
    async ajoute({ projet }) { const p = await trouver(projet); if (!p) return dire(L`Je ne trouve pas le projet « ${projet} ».`); return o.ajouterProjet(p) ? dire(L`${court(p.d)} est ajouté à cette discussion.`) : dire(L`Ouvrez d’abord un projet.`); },
    branche: ({ branche: b, neuve }) => libre() && branche(b, neuve),
    fil({ titre }) { const c = proche(titre, E.S.chats.filter(c => c.who === E.S.cur && c.ms.length && c.t && c.a === 'code').reverse().map(c => [c.t, c])); if (!c) return dire(L`Je ne trouve pas la discussion « ${titre} ».`); X.open(String(c.id)); return dire(c.t); },
    ia({ ia }) { const x = proche(ia, o.prets().map(x => [x.n, x])); if (!x) return dire(L`Je ne trouve pas l’IA « ${ia} ».`); o.me().model = x.id; draw(1); return dire(x.n); },
    page({ page }) { if (page.startsWith('at') && !PONT) return dire(L`Cette partie n’existe que dans l’application pour ordinateur.`); const [a, x] = page.split(':'); page === 'ia' ? X.ia() : page === 'par' ? X.go('par') : a.startsWith('at') ? X[a](x) : X.go(page); return ''; },
    faire({ a }) { o.atl().faire(a); return ''; }, retour() { X.ecran('-1'); return ''; },
    envoie() { const z = $('#say'); if (!z?.value.trim()) return dire(L`Il n’y a rien à envoyer.`); if (!libre()) return; const b = document.querySelector('.say [data-a="send"]'); if (b) b.click(); return ''; },
    efface() { const z = $('#say'); if (z) { z.value = ''; z.dispatchEvent(new Event('input', { bubbles: true })); } return ''; },
    aide() { o.dlg(`<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${L`Commander à la voix`}</h1></div><p class="soft">${L`Pendant un yap ou un appel, commencez par « Bob ». Tout le reste s’écrit normalement. Accepter, écrire ou supprimer reste à vous, d’un clic.`}</p><ul class="ordv">${EXEMPLES().map(x => `<li>${esc(x)}</li>`).join('')}</ul>`, 'feuille'); return ''; },
  };
  /** Exécute ce qui vient d'être dit. Faux : ce n'était pas une commande. Vrai, ou ce que Bob répond à voix haute. */
  return async t => {
    const x = o.wb() && !o.kid() && !E.S.at?.sansordres ? ordre(t) : null; if (!x) return false;
    if (o.D.open) o.shut();
    try { return await F[x.k](x) || true; } catch (e) { console.error(e); return dire(e.dit || L`Je n’ai pas pu le faire.`); }
  };
}
