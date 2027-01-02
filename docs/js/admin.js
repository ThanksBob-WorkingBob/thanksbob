// Back office des comptes. Cette page est publique, pas les données : la base vérifie à chaque demande
// que la personne connectée est administratrice (supabase/migrations/…_administration.sql).
import * as cpt from './compte.js';

const $ = s => document.querySelector(s), A = $('#adm'), D = $('#dlg');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const btn = (a, t, c = '') => `<button class="btn ${c}" data-a="${a}">${t}</button>`;
const jour = d => d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Jamais';
const NOMS = { email: 'Mail', google: 'Google', apple: 'Apple', azure: 'Microsoft' };
const FILTRES = [['tous', 'Tous'], ['nouveaux', 'Nouveaux'], ['attente', 'Non confirmés'], ['bloques', 'Bloqués']];
let l = [], info = {}, q = '', filtre = 'tous', page = 0, tour = 0, mail = '', sur = null, temps;
let facteur = null, essai = null;                // application d'authentification activée ; activation en cours

let minuterie;
const toast = t => { const T = $('#toast'); T.textContent = t; T.hidden = false; clearTimeout(minuterie); minuterie = setTimeout(() => T.hidden = true, 5000); };
const tete = fin => `<header><img class="logo" src="img/working-bob.svg" alt="Working Bob">${fin ? '<button data-a="sortir">Se déconnecter</button>' : ''}</header>`;
const plein = (t, p, b = '', fin) => { A.innerHTML = `${tete(fin)}<h1>${t}</h1><p>${p}</p>${b}`; };

// Connexion
function entrer(e = '') {
  A.innerHTML = `${tete()}<div class="cnx"><h1>Gérer les comptes</h1>${cpt.fournisseurs().map(x => `<button class="btn alt four" data-a="par:${x.id}"><img src="img/apps/${x.id === 'azure' ? 'microsoft' : x.id}.svg" alt="">Continuer avec ${x.n}</button>`).join('')}<label><b>Adresse mail</b><input type="email" id="cm" autocomplete="email" value="${esc(mail)}"></label>${e ? `<p class="err">${e}</p>` : ''}${btn('code', 'Recevoir le code')}</div>`;
  $('#cm').focus();
}
function saisir(e = '') {
  A.innerHTML = `${tete()}<div class="cnx"><h1>Code reçu par mail</h1><p>Envoyé à ${esc(mail)}.</p><label><b>Code</b><input type="text" inputmode="numeric" autocomplete="one-time-code" id="cc"></label>${e ? `<p class="err">${e}</p>` : ''}${btn('ok', 'Se connecter')}</div>`;
  $('#cc').focus();
}

// Validation en deux étapes : une fois activée, la base refuse le back office sans le code de l'application d'authentification.
function code2(e = '') {
  A.innerHTML = `${tete(1)}<div class="cnx"><h1>Validation en deux étapes</h1><p>Entrez le code à 6 chiffres de votre application d’authentification.</p><label><b>Code</b><input type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" id="c2"></label>${e ? `<p class="err">${e}</p>` : ''}${btn('ok2', 'Valider')}</div>`;
  $('#c2').focus();
}
async function ouvrir() {
  facteur = null;
  try { facteur = (await cpt.facteurs()).find(f => f.status === 'verified') || null; }
  catch (e) { if (e.message === 'compte') return entrer(); console.error(e); }
  if (facteur && cpt.niveau() !== 'aal2') return code2();
  cadre(); charger();
}

// Liste
const etat = x => x.bloque ? 'Bloqué' : !x.confirme ? 'Non confirmé' : x.admin ? 'Admin' : '';
const rangee = x => `<button class="item" data-a="voir:${x.id}"><span><b>${esc(x.email || 'Sans adresse')}</b><span class="soft">Créé le ${jour(x.created_at)}</span></span>${etat(x) ? `<span class="badge">${etat(x)}</span>` : ''}</button>`;
function cadre() {
  A.innerHTML = `${tete(1)}<h1>Comptes</h1><p class="soft" id="n">&nbsp;</p>${facteur ? '' : '<p class="deux">L’accès ne tient qu’à votre boîte mail. <button data-a="deux">Activer la validation en deux étapes</button></p>'}<input class="rech" type="text" id="q" placeholder="Rechercher une adresse" aria-label="Rechercher une adresse" value="${esc(q)}"><div class="seg">${FILTRES.map(([k, n]) => `<button data-a="filtre:${k}" aria-pressed="${k === filtre}">${n}</button>`).join('')}</div><div id="l"></div>`;
}
const s = (n, un, des) => `${n} ${n > 1 ? des : un}`;
function lister() {
  $('#n').textContent = `${s(info.total, 'compte', 'comptes')} · ${s(info.nouveaux, 'nouveau', 'nouveaux')} en 7 jours · ${s(info.actifs, 'connecté', 'connectés')} en 30 jours`;
  $('#l').innerHTML = (l.map(rangee).join('') || '<p>Aucun compte trouvé.</p>') + (l.length < info.trouves ? btn('suite', 'Voir la suite', 'alt') : '');
}
async function charger(suite) {
  const t = ++tour;
  if (!suite) page = 0;
  if (!$('#l')) cadre();
  $('#l').setAttribute('aria-busy', true);
  try {
    const r = await cpt.rpc('admin_comptes', { p_cherche: q, p_filtre: filtre, p_page: page });
    if (t !== tour) return;                       // une recherche plus récente est partie
    info = r; l = suite ? [...l, ...r.lignes.filter(x => !l.some(y => y.id === x.id))] : r.lignes;
    lister();
  } catch (e) {
    if (t !== tour) return;
    if (e.message !== 'compte') console.error(e);
    if (e.message === 'compte') entrer();
    else if (/HTTP 404/.test(e.message)) plein('Une étape à terminer', 'Le back office n’est pas encore installé dans Supabase.', '<p><a href="https://github.com/ThanksBob-WorkingBob/workingbob-appPC/blob/main/BACKOFFICE.md">Voir les étapes</a></p>', 1);
    else if (/interdit/.test(e.message)) plein('Accès réservé', 'Ce compte n’est pas administrateur.', '', 1);
    else if (/HTTP 401|HTTP 403/.test(e.message) && facteur) code2();
    else plein('Les comptes ne se chargent pas', 'Vérifiez votre connexion.', btn('encore', 'Réessayer'), 1);
  } finally { $('#l')?.removeAttribute('aria-busy'); }
}

// Un compte
const dlg = h => { D.innerHTML = h; if (!D.open) D.showModal(); };
function voir(x) {
  sur = x;
  const li = (t, v) => `<dt>${t}</dt><dd>${esc(v)}</dd>`;
  dlg(`<h1 id="dt">${esc(x.email || 'Sans adresse')}</h1><dl>${li('État', etat(x) || 'Actif')}${li('Créé le', jour(x.created_at))}${li('Dernière connexion', jour(x.last_sign_in_at))}${li('Se connecte avec', x.par.map(p => NOMS[p] || p).join(', ') || 'Mail')}${x.abonnement ? li('Abonnement', ({ active: 'En cours', trialing: 'Essai', past_due: 'Paiement en retard', canceled: 'Arrêté' })[x.abonnement] || x.abonnement) : ''}</dl>${x.admin ? '' : `${btn('agir:' + (x.bloque ? 'debloquer' : 'bloquer'), x.bloque ? 'Débloquer' : 'Bloquer', 'alt')}${x.bloque ? '' : btn('agir:deconnecter', 'Déconnecter partout', 'alt')}${btn('sup', 'Supprimer', 'alt bad')}`}${btn('fermer', 'Fermer', 'alt')}`);
}
const FAIT = { bloquer: 'Compte bloqué', debloquer: 'Compte débloqué', deconnecter: 'Compte déconnecté', supprimer: 'Compte supprimé' };

const X = {
  par: id => cpt.avec(id).catch(e => { console.error(e); entrer('La connexion n’a pas pu s’ouvrir. Réessayez.'); }),
  async code() {
    mail = $('#cm').value.trim();
    if (!/^\S+@\S+\.\S+$/.test(mail)) return entrer('Vérifiez l’adresse.');
    $('.cnx .btn:not(.four)').textContent = 'Envoi…';
    try { await cpt.demander(mail); saisir(); } catch (e) { console.error(e); entrer(/429/.test(e.message) ? 'Trop de codes demandés. Attendez quelques minutes.' : /HTTP 4/.test(e.message) ? 'Aucun compte avec cette adresse.' : 'Le code n’a pas pu être envoyé. Réessayez.'); }
  },
  async ok() {
    const c = $('#cc').value.replace(/\s/g, '');
    $('.cnx .btn').textContent = 'Connexion…';
    try { await cpt.verifier(mail, c); } catch (e) { console.error(e); return saisir('Ce code n’est pas bon ou a expiré.'); }
    ouvrir();
  },
  async ok2() {
    const c = $('#c2').value.replace(/\D/g, '');
    if (c.length !== 6) return code2('Le code a 6 chiffres.');
    $('.cnx .btn').textContent = 'Vérification…';
    try { await cpt.validerFacteur(facteur.id, c); } catch (e) { console.error(e); return e.message === 'compte' ? entrer() : code2(/HTTP 4/.test(e.message) ? 'Ce code n’est pas bon. Attendez le suivant et réessayez.' : 'La vérification n’a pas abouti. Réessayez.'); }
    cadre(); charger();
  },
  async deux() {
    try {
      essai = await cpt.ajouterFacteur();
      dlg(`<h1 id="dt">Validation en deux étapes</h1><p>Scannez cette image avec une application d’authentification, puis entrez le code à 6 chiffres qu’elle affiche.</p><img class="qr" src="${esc(essai.totp.qr_code)}" alt="Code QR de la clé" width="200" height="200"><p class="soft">Sans appareil photo, tapez cette clé dans l’application : <b class="cle">${esc(essai.totp.secret)}</b></p><label><b>Code à 6 chiffres</b><input type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" id="c2"></label><p class="err" id="e2" hidden></p>${btn('deuxok', 'Activer')}${btn('fermer', 'Annuler', 'alt')}`);
      $('#c2').focus();
    } catch (e) { console.error(e); toast(e.message === 'compte' ? 'Reconnectez-vous.' : 'L’activation n’a pas pu commencer. Réessayez.'); }
  },
  async deuxok() {
    const c = $('#c2').value.replace(/\D/g, ''), dire = t => { const e = $('#e2'); e.textContent = t; e.hidden = false; };
    if (c.length !== 6) return dire('Le code a 6 chiffres.');
    try { await cpt.validerFacteur(essai.id, c); } catch (e) { console.error(e); return dire(/HTTP 4/.test(e.message) ? 'Ce code n’est pas bon. Attendez le suivant et réessayez.' : 'L’activation n’a pas abouti. Réessayez.'); }
    facteur = { id: essai.id }; essai = null; D.close(); toast('Validation en deux étapes activée'); cadre(); charger();
  },
  async sortir() { await cpt.sortir(); l = []; q = ''; filtre = 'tous'; entrer(); },
  encore() { ouvrir(); },
  filtre(k) { filtre = k; for (const b of document.querySelectorAll('.seg button')) b.setAttribute('aria-pressed', b.dataset.a === 'filtre:' + k); charger(); },
  suite() { page++; charger(1); },
  voir(id) { const x = l.find(x => x.id === id); if (x) voir(x); },
  sup() { dlg(`<h1 id="dt">Supprimer ce compte ?</h1><p>${esc(sur.email)}</p><p>C’est définitif. Ses discussions restent sur ses appareils.</p>${btn('agir:supprimer', 'Supprimer')}${btn('retour', 'Annuler', 'alt')}`); },
  retour() { voir(sur); }, fermer() { D.close(); },
  async agir(a) {
    for (const b of D.querySelectorAll('button')) b.disabled = true;
    try { await cpt.rpc('admin_agir', { p_id: sur.id, p_action: a }); D.close(); toast(FAIT[a]); }
    catch (e) {
      console.error(e); D.close();
      toast(/abonne/.test(e.message) ? 'Arrêtez d’abord son abonnement dans Stripe.' : /absent/.test(e.message) ? 'Ce compte n’existe plus.' : 'Cela n’a pas marché. Réessayez.');
    }
    charger();
  },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return e.target === D && D.close(); const [a, ...v] = b.dataset.a.split(':'); X[a]?.(v.join(':')); });
document.addEventListener('input', e => { if (e.target.id !== 'q') return; q = e.target.value; clearTimeout(temps); temps = setTimeout(charger, 250); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && ['cm', 'cc', 'c2'].includes(e.target.id)) X[{ cm: 'code', cc: 'ok', c2: D.open ? 'deuxok' : 'ok2' }[e.target.id]](); });

// La session est celle du profil ouvert dans l'application ; jamais celle d'un enfant.
try { const o = JSON.parse(localStorage.getItem('thanksbob1')), p = o?.people?.find(p => p.id === o.cur); cpt.profil(p && p.r !== 'enfant' ? p.id : 1); } catch { cpt.profil(1); }
await cpt.reglages().catch(() => {});
const lien = await cpt.revenir();
if (lien?.confirmer && confirm(`Se connecter avec ${lien.confirmer} ? Continuez seulement si cette adresse est la vôtre.`)) lien.garder();
if (cpt.connecte() || cpt.attend()) ouvrir(); else entrer();
