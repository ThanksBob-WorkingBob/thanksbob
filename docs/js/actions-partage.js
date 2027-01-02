// Partager un classeur avec d'autres personnes : inviter, entrer, changer un droit, partir. Les échanges sont dans partage-classeur.js, les droits dans la base.
import { L } from './langue.js';
import { esc } from './texte.js';
import * as cpt from './compte.js';
import * as M from './classeurs.js';
import { chiffrer, nouveauCode } from './synchro.js';
import { changeClasseur, echangerClasseur, extrait, invitation, lireInvitation, nomChiffre } from './partage-classeur.js';

/** `h` : { lireFichier(cle), garderFichier(cle, blob), libre() }. Rend { actions, carte(k), fil(c), lit(k), bientot, voir }. */
export function partageWb(o, E, h) {
  const { btn, dlg, draw, fermerBtn, shut, toast } = o, S = () => E.S, de = u => M.trouve(S(), u), moi = () => S().people.find(p => p.id === S().cur) || {}, nom = () => String(moi().n || '?').slice(0, 60);
  const partages = () => M.miens(S()).filter(k => k.pt), lit = k => k?.pt?.droit === 'lire', DROIT = () => ({ proprio: L`Propriétaire`, modifier: L`Peut modifier`, lire: L`Peut lire` });
  let pret = false, cours = null, minuteur = 0;
  const distant = { lire: (id, v) => cpt.rpc('partage_lire', { p: id, p_version: v }), ecrire: (id, v, d) => cpt.rpc('partage_ecrire', { p: id, p_version: v, p_donnees: d }) };
  const lire = async f => { const b = await h.lireFichier(M.cleFichier(f)); return b ? b.text() : ''; }, garder = (f, t) => h.garderFichier(M.cleFichier(f), new Blob([t], { type: 'text/plain' }));
  const dire = e => /trop/.test(e.message) ? L`Il y a trop de partages ou d’invitations en attente.` : /gros/.test(e.message) ? L`Ce classeur est trop gros pour être partagé. Retirez des fichiers ou des discussions.` : L`Le partage n’a pas pu se faire. Réessayez.`;

  /** Un passage sur tous les classeurs partagés. Sans rien de neuf, il ne demande que le numéro de version. */
  async function passer(force) {
    if (cours) { await cours; if (!force) return; } if (!pret || !cpt.connecte() || !navigator.onLine) return;
    return cours = (async () => {
      let bouge = false;
      for (const k of partages()) try {
        if (!h.libre()) break; const l = force || changeClasseur(S(), k, nom()) ? 1 : await cpt.rpc('partage_lire', { p: k.pt.id, p_version: k.pt.v || 0 }); if (!l) throw new Error('sorti'); if (l !== 1 && !l.donnees && l.droit === k.pt.droit && l.membres.length === k.pt.membres?.length) continue;
        const r = await echangerClasseur({ S, k, nom: nom(), distant, lire, garder, libre: h.libre }); if (!r) continue; bouge = true; if (r.regles) toast(L`Les instructions de ${k.n} ont été changées par une autre personne.`);
      } catch (e) {
        console.error(e.message);
        if (/sorti|code/.test(e.message)) { delete k.pt; for (const c of M.discussions(S(), k)) delete c.pt; bouge = true; toast(L`${k.n} n’est plus partagé avec vous. Ce que vous aviez reçu reste ici.`); } else if (k.pt.err !== (/gros/.test(e.message) ? 'gros' : 'net')) { k.pt.err = /gros/.test(e.message) ? 'gros' : 'net'; bouge = true; }
      }
      if (bouge) { o.save(); if (!o.D.open && h.libre()) draw(1); }
    })().finally(() => { cours = null; });
  }
  const bientot = () => { if (pret && !minuteur && !cours && partages().some(k => changeClasseur(S(), k, nom()))) minuteur = setTimeout(() => { minuteur = 0; passer(); }, 4000); };
  setInterval(() => { if (!document.hidden && partages().length) passer(); }, 60000); addEventListener('online', () => { if (partages().length) passer(); });

  /** La partie « Personnes » des réglages du classeur. Rien tant que le serveur ne sait pas partager. */
  function carte(k, { ligne, carte }) {
    if (!cpt.pret()) return ''; const titre = `<h2>${L`Personnes`}</h2>`, pt = k.pt;
    if (!cpt.connecte()) return titre + carte(ligne('compte', L`Partager ce classeur`, L`Il faut un compte`)); if (!pret && !pt) return '';
    if (!pt) return titre + carte(ligne('clspt:' + k.u, L`Partager ce classeur`, L`Avec le droit de lire, ou de modifier`));
    const D = DROIT(), m = pt.membres || [], maitre = pt.droit === 'proprio';
    return titre + carte(...m.map(x => `<div class="rwl"><span><b>${x.moi ? L`Vous` : esc(x.n)}</b><span class="soft">${D[x.droit]}</span></span>${maitre && !x.moi ? `<select data-clpt="${k.u}:${x.u}" aria-label="${L`Droit de ${esc(x.n)}`}">${['modifier', 'lire'].map(v => `<option value="${v}" ${x.droit === v ? 'selected' : ''}>${D[v]}</option>`).join('')}</select><button class="mini" data-a="clsptnon:${k.u}:${x.u}" aria-label="${L`Retirer ${esc(x.n)}`}">${L`Retirer`}</button>` : ''}</div>`))
      + (pt.err ? `<p class="soft" role="status">${pt.err === 'gros' ? L`Ce classeur est trop gros pour être partagé. Retirez des fichiers ou des discussions.` : L`Le dernier échange n’a pas abouti. Un nouvel essai se fera tout seul.`}</p>` : '') + (maitre ? btn('clsptinv:' + k.u, L`Inviter`) + btn('clsptfin:' + k.u, L`Arrêter le partage`, 'alt') : btn('clsptfin:' + k.u, L`Quitter ce classeur`, 'alt'))
      + `<p class="soft">${L`Chacun voit le nom, les instructions, les souvenirs, les dépôts GitHub et les textes des fichiers. Une discussion n’est vue que si vous la partagez, depuis « Ce que l’IA reçoit ici ».`}</p>`;
  }
  /** Le bouton d'une discussion : la montrer aux autres, ou non. */
  const fil = c => { const k = de(c?.cl); return !k?.pt || lit(k) ? '' : btn('clsptfil:' + c.id, c.pt ? L`Ne plus partager cette discussion` : L`Partager cette discussion avec les personnes du classeur`, 'alt'); };

  const actions = {
    clspt(u) { const k = de(u); if (k) dlg(`<h1 id="dt">${L`Partager ${esc(k.n)} ?`}</h1><p>${L`Les personnes invitées verront le nom, les instructions, les souvenirs, les dépôts GitHub et les textes des fichiers de ce classeur. Vos discussions, vos images et vos dossiers restent ici.`}</p><p>${L`Tout est chiffré avant de partir : seules les personnes invitées peuvent le lire.`}</p>${btn('clsptok:' + u, L`Partager`)}${fermerBtn()}`); },
    async clsptok(u) {
      const k = de(u); if (!k || k.pt) return; const b = o.$('#dlg .btn'); if (b) { b.disabled = true; b.textContent = L`Un instant…`; }
      try {
        // Le numéro vient de la base, et la clé en dépend : une première copie vide, puis la vraie.
        const cle = nouveauCode(), id = await cpt.rpc('partage_creer', { p_donnees: '-', p_nom: '-' }), pt = { id, cle, droit: 'proprio' }, txt = new Map(); for (const f of k.f || []) if (!f.im) txt.set(f.id, await lire(f));
        const z = await chiffrer(extrait(S(), k, nom(), txt), cle, id); if (z.length > 4e6) { await cpt.rpc('partage_supprimer', { p: id }); throw new Error('gros'); }
        await cpt.rpc('partage_ecrire', { p: id, p_version: 1, p_donnees: z }); await cpt.rpc('partage_nom', { p: id, p_nom: await nomChiffre(nom(), pt) }); k.pt = pt; o.save(); await passer(true); actions.clsptinv(u); draw(1);
      } catch (e) { console.error(e); shut(); toast(dire(e), 'alerte'); }
    },
    clsptinv(u) { const k = de(u); if (k?.pt) dlg(`<h1 id="dt">${L`Inviter dans ${esc(k.n)}`}</h1><p>${L`Que pourra faire cette personne ?`}</p>${btn(`clsptcode:${u}:modifier`, L`Lire et modifier`)}${btn(`clsptcode:${u}:lire`, L`Lire seulement`, 'alt')}${fermerBtn()}`); },
    async clsptcode(u, droit) {
      const k = de(u); if (!k?.pt) return; try { const i = await invitation(k.pt); await cpt.rpc('partage_inviter', { p: k.pt.id, p_jeton: i.jeton, p_droit: droit });
        dlg(`<h1 id="dt">${L`Donnez ce code`}</h1><p>${L`Il sert une seule fois, pendant 7 jours. Envoyez-le à la personne : elle ouvre Working Bob, « Nouveau classeur », « J’ai une invitation ».`}</p><p class="cs">${i.texte}</p>${btn('clsptcopie', L`Copier le code`)}${fermerBtn(L`Fermer`)}`); }
      catch (e) { console.error(e); shut(); toast(dire(e), 'alerte'); }
    },
    clsptcopie() { const b = o.D.querySelector('[data-a=clsptcopie]'); navigator.clipboard.writeText(o.D.querySelector('.cs').textContent).then(() => { b.textContent = L`Code copié`; }, () => { b.textContent = L`Copie impossible, notez-le`; }); },
    clsptentre(e = '') {
      if (!cpt.connecte()) return dlg(`<h1 id="dt">${L`Entrer dans un classeur partagé`}</h1><p>${L`Il faut un compte pour entrer dans un classeur partagé.`}</p>${btn('compte', L`Me connecter`)}${fermerBtn()}`);
      dlg(`<h1 id="dt">${L`Entrer dans un classeur partagé`}</h1><p>${e || L`Collez le code que la personne vous a donné.`}</p><textarea id="clpi" rows="4" aria-label="${L`Code d’invitation`}" autocomplete="off" spellcheck="false"></textarea>${btn('clsptva', L`Entrer`)}${fermerBtn()}`); o.$('#clpi').focus();
    },
    async clsptva() {
      const i = await lireInvitation(o.$('#clpi').value); if (!i) return actions.clsptentre(L`Ce code n’est pas complet.`); const deja = partages().find(k => k.pt.id === i.id); if (deja) { shut(); return toast(L`Vous êtes déjà dans ${deja.n}.`); }
      try {
        const id = await cpt.rpc('partage_entrer', { p_jeton: i.jeton, p_nom: await nomChiffre(nom(), i) }); if (!id) return actions.clsptentre(L`Ce code a déjà servi, ou il a plus de 7 jours. Demandez-en un autre.`);
        const k = { ...M.neuf(S(), { id: o.nid(), u: crypto.randomUUID(), n: L`Classeur partagé` }), c: [], pt: { id, cle: i.cle, droit: 'lire' } }; (S().cls ||= []).push(k); pret = true; shut(); await passer(true); o.save(); o.X.clsva(k.u, 'instr'); toast(L`Vous êtes dans ${k.n}. Relisez ses instructions : l’IA les suivra ici.`);
      } catch (e) { console.error(e); shut(); toast(dire(e), 'alerte'); }
    },
    async clsptnon(u, q) { const k = de(u); if (!k?.pt) return; try { await cpt.rpc('partage_droit', { p: k.pt.id, p_qui: q, p_droit: null }); k.pt.membres = k.pt.membres.filter(m => m.u !== q); draw(1); toast(L`Personne retirée. Ce qu’elle a déjà reçu reste chez elle.`, 'ok'); } catch (e) { console.error(e); toast(dire(e), 'alerte'); } },
    clsptfin(u, ok) {
      const k = de(u), maitre = k?.pt?.droit === 'proprio'; if (!k?.pt) return;
      if (!ok) return dlg(`<h1 id="dt">${maitre ? L`Arrêter le partage ?` : L`Quitter ce classeur ?`}</h1><p>${maitre ? L`La copie en ligne est supprimée. Chacun garde ce qu’il a déjà reçu.` : L`Vous ne recevrez plus rien. Ce que vous avez déjà reçu reste ici.`}</p>${btn(`clsptfin:${u}:1`, maitre ? L`Arrêter` : L`Quitter`)}${fermerBtn()}`);
      (maitre ? cpt.rpc('partage_supprimer', { p: k.pt.id }) : cpt.rpc('partage_droit', { p: k.pt.id, p_qui: k.pt.membres?.find(m => m.moi)?.u, p_droit: null })).then(() => { delete k.pt; for (const c of M.discussions(S(), k)) delete c.pt; shut(); draw(1); toast(L`Ce classeur n’est plus partagé.`); }, e => { console.error(e); shut(); toast(dire(e), 'alerte'); });
    },
    clsptfil(i) { const c = S().chats.find(c => c.id == i), k = de(c?.cl); if (!k?.pt || lit(k)) return; if (c.pt) delete c.pt; else c.pt = 1; shut(); draw(1); toast(c.pt ? L`Partagée avec les personnes de ${k.n}. Les documents joints restent ici.` : L`Elle n’est plus partagée. Ce qui a déjà été reçu reste chez les autres.`); },
  };
  document.addEventListener('change', async e => { const x = e.target.dataset?.clpt; if (!x) return; const [u, q] = x.split(':'), k = de(u), v = e.target.value; try { await cpt.rpc('partage_droit', { p: k.pt.id, p_qui: q, p_droit: v }); k.pt.membres.find(m => m.u === q).droit = v; } catch (z) { console.error(z); toast(dire(z), 'alerte'); } draw(1); });
  // Qui lit seulement ne peut rien changer de commun : le bouton le dit au lieu d'écrire dans le vide.
  const FIGES = ['clsok', 'clsinstrok', 'clsinstrnon', 'clspropok', 'clsmemok', 'clsfnon'];
  return { actions, carte, fil, lit, dispo: () => pret, bientot, passer, garde: X => { for (const a of FIGES) { const f = X[a]; X[a] = (u, ...r) => u && lit(de(u)) ? (shut(), toast(L`Vous pouvez lire ce classeur, pas le modifier.`)) : f(u, ...r); } return X; },
    async voir() { if (!cpt.pret() || !cpt.connecte()) return; pret = await cpt.rpc('partage_lire', {}).then(() => true, e => /HTTP 404/.test(e.message) ? false : pret); if (pret && partages().length) passer(); else if (pret && S().v === 'cls' && !o.D.open) draw(1); } };
}
