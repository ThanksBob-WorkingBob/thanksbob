// Louer un serveur à Paris, chez Scaleway, sur le compte de la personne. bureau/hebergeur.js parle à Scaleway, garde la clé et pose les questions ; ici, la page.
// Une fois prêt, le serveur loué prend la place de l'adresse du travail de nuit : S.at.nuith, avec nuitl (loué d'ici). nuita : l'adresse d'avant, remise à la fin.
import { L } from './langue.js';
import { esc } from './texte.js';
import { PONT, pont } from './dossier.js';

const COMPTE = 'https://account.scaleway.com/register', CLES = 'https://console.scaleway.com/iam/api-keys';
export function loue(o, { regl, ecran, page, travaux }) {
  const { $, btn, dlg, draw, fermerBtn, shut, toast } = o;
  let e = null, offres = null, occupe = '', err = '', vu = 0, essai = 0;
  const moi = () => e?.l?.find(s => s.moi), prix = n => n.toLocaleString(document.documentElement.lang, { style: 'currency', currency: 'EUR', maximumFractionDigits: 4 }), euros = n => n.toLocaleString(document.documentElement.lang, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  const redessiner = () => { if (ecran() && !document.querySelector('dialog[open]') && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) draw(1); };

  /** L'adresse du serveur loué devient celle du travail de nuit, et le reste quand elle change après un arrêt. */
  function poser() {
    const a = regl(), s = moi();
    if (s?.ip) {
      const h = 'bob@' + s.ip; if (a.nuith === h) return;
      if (!a.nuitl && a.nuith) a.nuita = { h: a.nuith, p: a.nuitp || '' };
      if (a.nuitl) for (const x of travaux()) if (x.h === a.nuitl) x.h = h;
      a.nuith = a.nuitl = h; delete a.nuitp; delete a.nuitv; essai = 0;
    } else if (!s && e?.relie && a.nuitl) {
      if (a.nuith === a.nuitl) { delete a.nuitv; if (a.nuita) { a.nuith = a.nuita.h; if (a.nuita.p) a.nuitp = a.nuita.p; } else delete a.nuith; }
      delete a.nuitl; delete a.nuita;
    }
  }
  /** Relit l'état chez Scaleway : souvent pendant qu'un serveur démarre, rarement sinon, et seulement si la page est ouverte ou qu'un serveur est loué. */
  async function suivre(vite) {
    const bouge = moi() && (!['running', 'stopped'].includes(moi().e) || moi().e === 'running' && !regl().nuitv), la = ecran() && page();
    if (!PONT || occupe || !la && !regl().nuitl || Date.now() - vu < (bouge && la ? 6000 : vite ? 15000 : 300000)) return;
    vu = Date.now(); const av = JSON.stringify([e, err, regl().nuitv]);
    try {
      e = await pont('hebetat'); err = ''; poser();
      if (e.relie && !moi() && !offres && la) offres = await pont('heboffres');
      const a = regl(); if (moi()?.e === 'running' && moi().ip && !a.nuitv) { essai ||= Date.now(); const v = await pont('nuitvoir', a.nuith, '').catch(x => { if (!['injoignable', 'cle', 'serveur'].includes(x.message) || Date.now() - essai > 900000) throw x; }); if (v && !v.prepare) { a.nuitv = v; toast(L`Votre serveur est prêt.`, 'ok'); } }
    } catch (x) { console.error(x); err = x.dit || ''; }
    if (av !== JSON.stringify([e, err, regl().nuitv])) redessiner();
  }
  setInterval(() => { if (PONT && ecran() && page()) suivre(); }, 6000);
  const faire = async (k, f, ...a) => { if (occupe) return; occupe = k; err = ''; draw(1); let r; try { r = await pont(f, ...a); } catch (x) { console.error(x); err = x.dit; } occupe = ''; vu = 0; draw(1); await suivre(true); draw(1); return r; };

  const attend = (k, t) => occupe === k ? L`Un instant…` : t, ETATS = () => ({ running: regl().nuitv ? L`En marche` : L`Installation des outils, encore quelques minutes`, starting: L`Démarrage`, stopping: L`Arrêt en cours`, stopped: L`Éteint. Le disque reste facturé.`, 'stopped in place': L`Éteint. Le disque reste facturé.`, locked: L`Bloqué par Scaleway` });
  function carte({ carte, choix, bouton }) {
    if (!PONT) return '';
    const s = moi(), autres = e?.l?.filter(x => !x.moi) || [], l = [];
    if (!e?.relie) l.push(choix(L`Avec votre propre compte Scaleway`, L`Un hébergeur français, avec des serveurs à Paris. Vous le payez directement, à l’heure. Working Bob prépare le serveur, et le supprime quand vous n’en voulez plus.`, bouton('hebcle', L`Relier`)));
    else if (s) l.push(choix(esc(s.type) + (s.ip ? ' · ' + esc(s.ip) : ''), (ETATS()[s.e] || esc(s.e)) + (s.le ? ' · ' + L`loué depuis le ${new Date(s.le).toLocaleDateString(document.documentElement.lang, { day: 'numeric', month: 'long' })}` : ''), (s.e === 'running' ? bouton('hebpause', attend('pause', L`Éteindre`)) : s.e === 'stopped' ? bouton('hebmarche', attend('pause', L`Allumer`)) : '') + bouton('hebfin:' + s.id, attend('fin', L`Supprimer`))));
    else {
      l.push(choix(L`Choisissez un serveur`, L`Prix donné par Scaleway, sans l’adresse Internet, le disque ni les taxes. 4 Go suffisent pour un dépôt courant.`, ''));
      if (offres) for (const x of offres) l.push(choix(L`${x.ram} Go de mémoire`, `${L`${x.coeurs} cœurs`} · ${L`disque de ${x.disque} Go`} · ${esc(x.type)}<br>${L`${prix(x.heure)} de l’heure, environ ${euros(x.heure * 730)} par mois`}`, bouton('hebloue:' + x.type, attend(x.type, L`Louer`)))); else l.push(`<div class="rwl"><span class="soft">${err ? '' : L`Un instant…`}</span></div>`);
      if (offres && !offres.length) l.push(`<div class="rwl"><span class="soft">${L`Aucun serveur n’est disponible à Paris pour l’instant.`}</span></div>`);
    }
    for (const x of autres) l.push(choix(esc(x.type) + (x.ip ? ' · ' + esc(x.ip) : ''), L`Loué depuis un autre ordinateur, ou resté après une panne. Il est facturé.`, bouton('hebfin:' + x.id, L`Supprimer`)));
    if (e?.reste) l.push(choix(L`Un disque ou une adresse reste chez Scaleway`, L`Il peut être facturé.`, bouton('hebnettoie', attend('net', L`Réessayer`))));
    if (e?.relie) l.push(choix(L`Compte Scaleway relié`, e.durable ? L`La clé est chiffrée sur cet ordinateur.` : L`Cet ordinateur ne sait pas garder la clé à l’abri : elle sera redemandée à la prochaine ouverture.`, bouton('heboublie', L`Retirer la clé`)));
    if (err) l.push(`<div class="rwl"><span class="soft" role="alert">${esc(err).replace(/\n/g, '<br>')}</span></div>`);
    return carte(L`Louer un serveur à Paris`, ...l);
  }

  const actions = {
    hebcle() {
      dlg(`<h1 id="dt">${L`Relier votre compte Scaleway`}</h1><ol class="etl"><li><a href="${COMPTE}" target="_blank" rel="noopener">${L`Créez un compte Scaleway`}</a> ${L`et ajoutez votre moyen de paiement. Si vous en avez déjà un, passez à la suite.`}</li><li><a href="${CLES}" target="_blank" rel="noopener">${L`Créez une clé d’API`}</a> ${L`dans leur page « Clés API ».`}</li><li>${L`Copiez les deux parties de la clé ici.`}</li></ol>
<label><b>${L`Clé d’accès`}</b><input type="text" id="hba" autocomplete="off" spellcheck="false" placeholder="SCW…"></label><label><b>${L`Clé secrète`}</b><input type="password" id="hbs" autocomplete="off"></label>
<p class="soft">${L`La clé reste sur cet ordinateur. Elle permet de louer et de supprimer des serveurs sur votre compte : ne la donnez à personne.`}</p><p class="err" id="nerr" role="alert" hidden></p>${btn('hebcleok', L`Relier`)}${fermerBtn()}`);
    },
    async hebcleok() {
      const z = document.querySelector('[data-a="hebcleok"]'), p = $('#nerr'); if (z.disabled) return; z.disabled = true; p.hidden = true;
      try { await pont('hebrelier', $('#hba').value, $('#hbs').value); $('#hbs').value = ''; shut(); vu = 0; offres = null; e = { relie: true, durable: true, l: [] }; draw(1); await suivre(true); draw(1); }
      catch (x) { console.error(x); p.textContent = x.dit; p.hidden = false; } finally { z.disabled = false; }
    },
    async hebloue(k) { if (await faire(k, 'heblouer', k)) toast(L`Serveur loué. Il sera prêt dans quelques minutes.`); },
    hebpause: () => faire('pause', 'hebeteindre'), hebmarche: () => faire('pause', 'heballumer'), hebnettoie: () => faire('net', 'hebnettoyer'),
    async hebfin(id) {
      const s = e?.l?.find(x => x.id === id), l = s?.moi ? travaux().filter(x => x.h === regl().nuitl) : [];
      if (await faire('fin', 'hebsupprimer', id, l.length)) { const a = regl(); a.nuit = travaux().filter(x => !l.includes(x)); if (!a.nuit.length) delete a.nuit; offres = null; vu = 0; toast(L`Serveur supprimé. Scaleway arrête de le facturer.`, 'ok'); await suivre(true); draw(1); }
    },
    async heboublie(ok) {
      if (!ok) return dlg(`<h1 id="dt">${L`Retirer la clé ?`}</h1><p>${moi() ? L`Votre serveur reste loué et facturé. Sans la clé, Working Bob ne pourra plus l’éteindre ni le supprimer : il faudra passer par le site de Scaleway.` : L`Rien n’est loué. Vous pourrez relier votre compte à nouveau.`}</p>${btn('heboublie:1', L`Retirer la clé`)}${fermerBtn()}`);
      shut(); await faire('cle', 'hebretirer'); offres = null;
    },
  };
  return { actions, carte, suivre, /** Le travail de nuit va sur le serveur loué d'ici. */ sien: () => !!regl().nuitl && regl().nuith === regl().nuitl, /** Loué, pas encore utilisable. */ prepare: () => !!moi() && !regl().nuitv };
}
