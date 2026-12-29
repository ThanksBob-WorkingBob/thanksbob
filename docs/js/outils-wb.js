// Working Bob : serveurs MCP, appareils et simulateurs, environnements distants, tunnels, copies de travail, vidéos, groupes, liens invités, fenêtres à part.
// Ce fichier tient les pages des paramètres et les boutons ; l'ordinateur fait le reste (bureau/machine.js, bureau/copies.js, bureau/principal.js).
import { L } from './langue.js';
import { ic } from './images.js';
import { esc, masquer } from './texte.js';
import * as cx from './connexions.js';
import { CONNUS, lireMcp } from './mcp-lire.js';
import { PONT, pont } from './dossier.js';
import { extrait, plier } from './partage.js';
import { SITE } from './config.js';

const c_ = encodeURIComponent, d_ = decodeURIComponent, IAS = { claude: 'Claude Code', codex: 'Codex' };
const HOTE = /^(?:[\w.-]+@)?[A-Za-z0-9][\w.-]{0,250}$/, DOS = /^[~\w./-]{1,300}$/;
/** La commande qui ouvre un environnement distant. `quoi` : '' (un terminal), claude, codex, ou un port à montrer ici. null si l'adresse n'est pas possible. */
export function commandeDistante({ h, p, d }, quoi = '') {
  if (!HOTE.test(h || '') || p && !(+p > 0 && +p < 65536) || d && (!DOS.test(d) || d.startsWith('-'))) return null;
  const ssh = `ssh ${+p ? `-p ${+p} ` : ''}`, port = /^\d+$/.test(quoi) ? +quoi : 0; if (port) return port < 65536 ? `${ssh}-N -L ${port}:localhost:${port} ${h}` : null;
  const va = d ? `cd ${d} && ` : '';
  return `${ssh}-t ${h} '${va}${IAS[quoi] ? `PATH=$HOME/.local/bin:$PATH ${quoi}` : 'exec $SHELL -l'}'`;
}

export function outilsWb(o, E, { regl, terminal, naviguer, libre, projet, rafraichir, plus, filmweb }) {
  const { $, btn, conv, D, dlg, draw, fermerBtn, shut, toast, save } = o;
  const dire = e => { console.error(e); toast(e.dit || L`L’ordinateur n’a pas pu le faire.`); };
  const mini = (a, t, dit = '', plus = '') => `<button class="mini" data-a="${a}"${dit ? ` aria-label="${dit}"` : ''}${plus}>${t}</button>`;
  const rangee = (t, s, ...b) => `<div class="rwl tache"><span><b>${t}</b>${s ? `<span class="soft">${s}</span>` : ''}</span>${b.join('')}</div>`;
  const tete = t => `<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${t}</h1></div>`;
  const page = k => E.S.v === 'rg' && E.S.rg === k, sansOrdi = t => `<p class="soft">${t}</p>`;
  const copier = async (t, dit) => { try { await navigator.clipboard.writeText(t); toast(dit); return true; } catch { return false; } };
  const discussion = i => E.S.chats.find(c => c.id == i);
  /** Quitte les paramètres : le terminal et le navigateur sont sous la discussion. */
  const sortir = () => { shut(); o.X.rgferme?.(); if (!['home', 'chat'].includes(E.S.v)) o.X.go('home'); };

  // ---------- Serveurs MCP ----------
  const serveurs = () => cx.relies().filter(s => !s.type);
  let outils = null, lus = [];
  /** Les serveurs connus qui ne sont pas encore reliés : ceux des applications, puis ceux des développeurs. */
  const connus = () => { const l = serveurs().map(s => (s.url || s.d || '').replace(/\/$/, '')); return [...cx.SERVICES.filter(s => s.url && !cx.relie(s.id)).map(s => [s.n, s.url, s.id]), ...CONNUS.filter(([, x]) => !l.includes(x.replace(/\/$/, '')) && (PONT || /^https:/.test(x)))]; };
  /** Relie un serveur reconnu. Une adresse passe par la connexion de son site ; une commande demande l'accord de l'ordinateur. */
  async function relierLu(x) {
    if (x.url) { const u = new URL(x.url); return o.X.relier(0, { id: 'x' + u.href.replace(/[^\w]/g, '').slice(0, 60), n: x.n, d: u.hostname, url: u.href, perso: 1 }, x.cle || ''); }
    if (!PONT) return toast(L`Les serveurs lancés par une commande demandent l’application pour ordinateur.`);
    toast(L`Je démarre le serveur…`);
    try { const id = await pont('mcpajoute', x.c, x.env || {}); if (!id) return; const s = cx.poserLocal(id, x.n, x.c); draw(1); return voirOutils(s.id); }
    catch (e) { console.error(e); o.X.mcpcmd(e.dit, { n: x.n, c: x.c, v: Object.entries(x.env || {}).map(([k, v]) => k + '=' + v).join('\n') }); }
  }
  async function voirOutils(id) {
    const s = cx.service(id); if (!s) return;
    outils = null; dlg(`${tete(esc(s.n))}<p class="soft" id="mcpa" role="status">${L`Je demande la liste de ses outils…`}</p>`, 'feuille'); const ici = $('#mcpa');
    let l; try { l = await cx.tousOutils(s); } catch (e) { console.error(e); if (ici.isConnected) dlg(`${tete(esc(s.n))}<p>${e.message === 'reconnecter' ? L`${esc(s.n)} demande de vous reconnecter.` : esc(e.dit || L`${s.n} ne répond pas.`)}</p>${btn('mcpoutils:' + id, L`Réessayer`)}`, 'feuille'); return; }
    if (!ici.isConnected) return; outils = { id, l }; listeOutils();
  }
  const listeOutils = () => { const s = cx.service(outils.id); dlg(`${tete(esc(s.n))}<p class="soft">${outils.l.length ? L`Outils proposés : ${outils.l.length}. Un outil coupé n’est plus proposé à l’IA. Ceux qui changent quelque chose demandent toujours votre accord.` : L`Ce serveur répond, mais ne propose aucun outil.`}</p><div class="grp">${outils.l.map((x, i) => `<button class="rang" role="switch" aria-checked="${x.on}" data-a="mcpcoupe:${i}"><span>${esc(x.titre)}<small>${x.lecture ? L`Lit seulement` : L`Peut modifier`}${x.description ? ' · ' + esc(x.description.slice(0, 120)) : ''}</small></span><span class="sw"></span></button>`).join('')}</div>`, 'feuille'); };
  const mcp = ({ titre, carte, ligne }) => { const l = serveurs();
    return titre(L`Serveurs MCP`) + `<p class="sous">${L`MCP est la prise commune des outils d’IA : chaque serveur donne à Bob de nouveaux outils, dans une discussion où vous le choisissez avec le bouton +.`}</p>`
      + (l.length ? carte(L`Reliés`, ...l.map(s => rangee(esc(s.n), esc(s.local ? L`Sur cet ordinateur : ${s.d}` : s.d || ''), mini('mcpoutils:' + s.id, L`Outils`, L`Outils de ${esc(s.n)}`), mini('mcpretire:' + s.id, L`Retirer`, L`Retirer ${esc(s.n)}`)))) : '')
      + carte(L`Ajouter`, `<div class="rwl haut mcpc"><span><b>${L`Collez ce que donne son aide`}</b><span class="soft">${PONT ? L`Une adresse, une commande, une ligne « claude mcp add » ou un fichier de configuration. Working Bob reconnaît tout seul.` : L`Une adresse, ou un fichier de configuration qui en contient. Working Bob reconnaît tout seul.`}</span></span><textarea id="mcolle" rows="3" spellcheck="false" autocomplete="off" aria-label="${L`Collez ce que donne son aide`}" placeholder="https://mcp.exemple.com/mcp"></textarea><button class="mini fort" data-a="mcpcolle">${L`Relier`}</button></div>`)
      + carte(L`En un clic`, `<div class="rwl"><div class="mcpk">${connus().map(([n, x]) => `<button class="mini" data-a="mcpconnu:${c_(n)}" title="${esc(x)}">${ic('plus')}${esc(n)}</button>`).join('')}</div></div>`)
      + carte(L`À la main`, ligne('appurl', L`Par son adresse`, L`Un serveur en ligne`), PONT ? ligne('mcpcmd', L`Par sa commande`, L`Un programme de cet ordinateur`) : '', ligne('go:cx', L`Applications prêtes à relier`)) + (PONT ? '' : sansOrdi(L`Les serveurs lancés par une commande demandent l’application pour ordinateur.`)) + plus.mcp({ carte, ligne }); };

  // ---------- Appareils et simulateurs ----------
  let app = null, cherche = false;
  async function chercher() { if (cherche || !PONT) return; cherche = true; try { app = await pont('appareils'); } catch (e) { console.error(e); app = { android: [], avd: [], ios: [], outils: {} }; } cherche = false; if (page('appareils')) draw(1); }
  const appareils = ({ titre, carte, ligne, champ }) => {
    const h = titre(L`Appareils et simulateurs`) + `<p class="sous">${L`Essayez votre projet sur un téléphone branché, un émulateur Android ou un simulateur iPhone, et montrez leur écran à Bob.`}</p>`; if (!PONT) return h + sansOrdi(L`Il faut l’application pour ordinateur.`);
    if (!app) { setTimeout(chercher); return h + `<p class="soft" role="status">${L`Je cherche…`}</p>`; }
    const etat = { pret: L`Prêt`, absent: L`Ne répond pas`, accord: L`Acceptez la connexion sur le téléphone`, arrete: L`Éteint` }, vifs = (k, x) => x.e === 'pret' ? [mini(`appphoto:${k}:${c_(x.id)}`, L`Montrer à Bob`), mini(`appva:${k}:${c_(x.id)}`, L`Ouvrir la page`)] : [];
    const a = app.android.map(x => rangee(esc(x.n), etat[x.e], ...vifs('android', x), x.sim ? mini(`appferme:android:${c_(x.id)}`, L`Éteindre`) : '')), v = app.avd.map(x => rangee(esc(x.replace(/_/g, ' ')), L`Émulateur Android`, mini(`appouvre:avd:${c_(x)}`, L`Démarrer`))), i = app.ios.map(x => rangee(esc(x.n), esc(x.os) + ' · ' + etat[x.e], ...x.e === 'pret' ? [...vifs('ios', x), mini(`appferme:ios:${x.id}`, L`Éteindre`)] : [mini(`appouvre:ios:${x.id}`, L`Démarrer`)]));
    return h + carte('', champ('apppage', L`Page à ouvrir`, L`L’adresse de votre site en cours d’essai.`, 'http://localhost:3000'), ligne('appreseau', L`Ajouter un appareil du réseau`, L`Avec le débogage sans fil d’Android`), ligne('appcherche', L`Actualiser la liste`),
        o.tog('rgatb:appia', regl().appia, L`Laisser l’IA piloter un appareil Android`, L`Elle lit l’écran, touche et écrit. L’ordinateur vous demande encore votre accord pour chaque appareil. Pour les IA reliées avec votre clé.`))
      + (a.length || v.length ? carte('Android', ...a, ...v) : `<h2>Android</h2>` + sansOrdi(app.outils.adb ? L`Aucun téléphone branché, aucun émulateur. Sur le téléphone, activez le « débogage USB » dans les options pour les développeurs.` : L`Installez Android Studio pour utiliser un téléphone Android ou un émulateur.`))
      + (app.outils.mac ? i.length ? carte('iPhone et iPad', ...i) : `<h2>iPhone et iPad</h2>` + sansOrdi(L`Installez Xcode pour utiliser ses simulateurs.`) : '');
  };

  // ---------- Environnements distants ----------
  const lieux = () => regl().distants || [];
  const distants = ({ titre, carte, ligne }) => { const l = lieux(), h = titre(L`Environnements distants`) + `<p class="sous">${L`Vos autres machines, par SSH : un terminal, Claude Code ou Codex y travaillent comme ici, et leurs ports s’ouvrent dans votre navigateur.`}</p>`; if (!PONT) return h + sansOrdi(L`Il faut l’application pour ordinateur.`);
    return h + carte(L`Cet ordinateur`, o.tog('rgatb:sanslocal', !regl().sanslocal, L`Commandes de Bob sur cet ordinateur`, L`Coupé, Bob ne lance rien ici. Vos terminaux ne changent pas. Claude Code et Codex gardent leurs propres règles.`)) + (l.length ? carte(L`Autres machines`, ...l.map(x => rangee(esc(x.n), esc(x.h) + (x.p ? ':' + esc(x.p) : '') + (x.d ? ' · ' + esc(x.d) : ''), mini(`distva:${x.id}`, L`Terminal`), ...Object.entries(IAS).map(([k, n]) => mini(`distva:${x.id}:${k}`, n)), mini(`distport:${x.id}`, L`Voir un port`), mini(`distneuf:${x.id}`, L`Modifier`), mini(`distoter:${x.id}`, L`Supprimer`, L`Supprimer ${esc(x.n)}`)))) : '')
      + carte('', ligne('distneuf', L`Ajouter un environnement`), ligne('rg:nuit', L`Travail de nuit`, L`Confier un travail et fermer l’ordinateur`)) + sansOrdi(L`La connexion utilise les clés SSH de cet ordinateur. Aucun mot de passe n’est gardé ici.`); };

  // ---------- Partage et tunnels ----------
  let tun = null;
  const lireTunnels = async () => { try { tun = await pont('tunnels'); } catch { tun = []; } if (page('partage')) draw(1); };
  const partage = ({ titre, carte }) => { if (PONT && !tun) setTimeout(lireTunnels);
    return titre(L`Partage et tunnels`) + plus.partage({ carte }) + `<h2>${L`Montrer un site de cet ordinateur`}</h2><p class="sous">${L`Une adresse publique, le temps du partage, pour montrer un site en cours ou l’ouvrir sur votre téléphone.`}</p>` + (PONT ? carte('', ...(tun || []).map(x => rangee(`localhost:${x.port}`, `<a class="ln" href="${esc(x.u)}" target="_blank" rel="noopener">${esc(x.u)}</a>`, mini('tuncopie:' + x.k, L`Copier`), mini('tunfin:' + x.k, L`Arrêter`))),
      `<div class="rwl"><span><b>${L`Port`}</b><span class="soft">${L`Le nombre après « localhost: » dans l’adresse de votre site.`}</span></span><input type="text" id="tunp" inputmode="numeric" maxlength="5" placeholder="3000" value="${esc(regl().tunp || '')}" aria-label="${L`Port`}">${mini('tunnel', L`Partager`)}</div>`) + sansOrdi(L`Le trajet passe par Cloudflare si son outil « cloudflared » est installé, sinon par localhost.run.`) : sansOrdi(L`Il faut l’application pour ordinateur.`))
      + `<h2>${L`Inviter à lire une discussion`}</h2><p class="sous">${L`Dans une discussion, ouvrez le menu à côté de son titre, puis « Lien invité ». La copie est dans le lien lui-même : aucun serveur ne la garde, et la personne n’a pas besoin de compte.`}</p>`; };

  // ---------- Vidéos ----------
  let film = null, ecrans = [], vus = false;
  const duree = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  async function filmer(source) {
    let flux, voix = null;
    try { if (source) await pont('videosource', source); flux = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: +regl().vidfps || 30 }, audio: false }); }
    catch (e) { if (e.name !== 'NotAllowedError' || source) dire(e); return; }
    if (regl().vidvoix) try { voix = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { console.error(e); toast(L`Sans micro : la vidéo n’aura pas de son.`); }
    const type = ['video/mp4;codecs=avc1.640028,opus', 'video/webm;codecs=vp9,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)) || '', m = new MediaRecorder(new MediaStream([...flux.getVideoTracks(), ...voix?.getAudioTracks() || []]), { ...type ? { mimeType: type } : {}, videoBitsPerSecond: regl().vidfps === '60' ? 1e7 : 6e6 }), p = [], de = Date.now();
    const b = document.createElement('div'); b.id = 'film'; b.setAttribute('role', 'status'); b.innerHTML = `<i></i><span>0:00</span><button class="mini" data-a="filmfin">${L`Arrêter la vidéo`}</button>`; document.body.append(b);
    const t = setInterval(() => { b.querySelector('span').textContent = duree((Date.now() - de) / 1000); }, 500);
    m.ondataavailable = e => { if (e.data.size) p.push(e.data); };
    m.onstop = () => {
      clearInterval(t); b.remove(); film = null; if (regl().vidtouches || vus) { vus = false; filmweb(false); } for (const x of [flux, voix]) x?.getTracks().forEach(y => y.stop()); if (!p.length) return toast(L`La vidéo est vide.`);
      const a = document.createElement('a'), mp4 = /mp4/.test(m.mimeType); a.href = URL.createObjectURL(new Blob(p, { type: m.mimeType })); a.download = `working-bob-${new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-')}.${mp4 ? 'mp4' : 'webm'}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); toast(L`Vidéo enregistrée`);
    };
    flux.getVideoTracks()[0].addEventListener('ended', () => film?.stop()); film = { stop: () => m.state !== 'inactive' && m.stop() }; m.start(1000); if (PONT && regl().vidtouches) { vus = true; filmweb(true); }
  }

  const actions = {
    mcpoutils: id => voirOutils(id),
    mcpcolle() {
      const z = $('#mcolle'); if (!z?.value.trim()) return z?.focus(); lus = lireMcp(z.value);
      if (!lus.length) return toast(L`Je ne reconnais ni adresse ni commande. Copiez la ligne donnée par l’aide du serveur.`);
      if (lus.length === 1) return relierLu(lus[0]);
      dlg(`${tete(L`Quel serveur relier ?`)}<div class="grp">${lus.map((x, i) => `<button class="rang" data-a="mcplu:${i}">${ic(x.url ? 'globe' : 'term')}<span>${esc(x.n)}<small>${esc(x.url || x.c)}</small></span><i>${ic('next')}</i></button>`).join('')}</div>`, 'feuille');
    },
    mcplu(i) { const x = lus[i]; shut(); if (x) relierLu(x); },
    mcpconnu(n) { const x = connus().find(y => y[0] === d_(n)); if (!x) return; if (x[2]) return o.X.app(x[2]); const l = lireMcp(x[1])[0]; relierLu({ ...l, n: x[0] }); },
    mcpcoupe(i) { const x = outils?.l[i]; if (!x) return; x.on = !x.on; cx.couperOutil(outils.id, x.name, x.on); listeOutils(); D.querySelector(`[data-a="mcpcoupe:${i}"]`)?.focus(); },
    mcpretire(id) { const s = cx.service(id); if (s?.local) pont('mcpretire', s.local).catch(e => console.error(e)); cx.delier(id); draw(1); toast(L`Serveur retiré`); },
    mcpcmd(e = '', v = {}) { dlg(`<h1 id="dt">${L`Ajouter un serveur MCP`}</h1><p>${L`Copiez la commande donnée par son auteur. L’ordinateur vous demandera votre accord.`}</p><label><b>${L`Nom`}</b><input type="text" id="mcn" maxlength="40" value="${esc(v.n || '')}" autocomplete="off"></label><label><b>${L`Commande`}</b><input type="text" id="mcc" value="${esc(v.c || '')}" placeholder="npx -y @modelcontextprotocol/server-memory" autocomplete="off" spellcheck="false"></label><label><b>${L`Variables, une par ligne`}</b><textarea id="mcv" rows="3" placeholder="CLE=valeur" autocomplete="off" spellcheck="false">${esc(v.v || '')}</textarea></label><p class="err" id="mce" ${e ? '' : 'hidden'}>${esc(e)}</p>${btn('mcpcmdok', L`Ajouter`)}${fermerBtn()}`); },
    async mcpcmdok() {
      const n = $('#mcn').value.trim(), c = $('#mcc').value.trim(), b = $('[data-a="mcpcmdok"]'), e0 = $('#mce'); if (b.disabled) return; if (!c) return $('#mcc').focus();
      const env = Object.fromEntries($('#mcv').value.split('\n').map(x => x.trim()).filter(Boolean).map(x => { const i = x.indexOf('='); return [x.slice(0, i < 0 ? x.length : i).trim(), i < 0 ? '' : x.slice(i + 1)]; }));
      b.disabled = true; b.textContent = L`Je démarre le serveur…`; e0.hidden = true;
      try { const id = await pont('mcpajoute', c, env); if (!b.isConnected) { if (id) cx.poserLocal(id, n || c.split(/[\s/]+/).at(-1), c); return draw(1); } if (id) { const s = cx.poserLocal(id, n || c.split(/[\s/]+/).at(-1), c); shut(); draw(1); return voirOutils(s.id); } } catch (e) { console.error(e); if (e0.isConnected) { e0.textContent = e.dit; e0.hidden = false; } }
      if (b.isConnected) { b.disabled = false; b.textContent = L`Ajouter`; }
    },

    appreseau() { dlg(`<h1 id="dt">${L`Ajouter un appareil du réseau`}</h1><p>${L`Sur le téléphone, dans les options pour les développeurs, ouvrez « Débogage sans fil ». Il affiche une adresse et un port.`}</p><label><b>${L`Adresse`}</b><input type="text" id="apr" placeholder="192.168.1.20:37015" autocomplete="off" spellcheck="false"></label><p class="err" id="ape" hidden></p>${btn('appreseauok', L`Relier`)}${fermerBtn()}`); $('#apr').focus(); },
    async appreseauok() { const u = $('#apr').value.trim(), z = $('#ape'); if (!u) return; try { await pont('appareilrelie', u, true); shut(); app = null; draw(1); toast(L`Appareil relié`); } catch (e) { console.error(e); if (z.isConnected) { z.textContent = e.dit; z.hidden = false; } } },
    appcherche() { app = null; draw(1); },
    async appouvre(k, id) { toast(L`Démarrage. Cela prend une minute…`); try { await pont('appareilouvre', k, d_(id)); } catch (e) { return dire(e); } for (const t of [4000, 20000, 45000]) setTimeout(() => page('appareils') && chercher(), t); },
    async appferme(k, id) { try { await pont('appareilferme', k, d_(id)); } catch (e) { dire(e); } setTimeout(chercher, 1500); },
    async appva(k, id) { const u = (regl().apppage || 'http://localhost:3000').trim(); try { await pont('appareilva', k, d_(id), /^https?:\/\//.test(u) ? u : 'http://' + u); } catch (e) { dire(e); } },
    async appphoto(k, id) { if (!libre()) return; try { const r = await pont('appareilphoto', k, d_(id)), f = new File([await (await fetch(r)).blob()], L`Écran du téléphone` + '.png', { type: 'image/png' }); sortir(); await o.X.fichier([f]); } catch (e) { dire(e); } },

    distneuf(id = '') { const x = lieux().find(x => x.id == id) || {}; dlg(`<h1 id="dt">${id ? L`Modifier l’environnement` : L`Ajouter un environnement`}</h1>${[['n', L`Nom`, L`Mon serveur`], ['h', L`Adresse`, 'bob@203.0.113.10'], ['p', L`Port`, '22'], ['d', L`Dossier du projet`, '~/projet']].map(([k, t, ex]) => `<label><b>${t}</b><input type="text" id="di-${k}" value="${esc(x[k] || '')}" placeholder="${ex}" autocomplete="off" spellcheck="false"></label>`).join('')}<p class="err" id="die" hidden></p>${btn('distok:' + id, L`Enregistrer`)}${fermerBtn()}`); $('#di-n').focus(); },
    distok(id) {
      const x = Object.fromEntries(['n', 'h', 'p', 'd'].map(k => [k, $('#di-' + k).value.trim()])); if (!commandeDistante(x)) { $('#die').textContent = L`Vérifiez l’adresse, le port et le dossier : ni espace, ni guillemet.`; $('#die').hidden = false; return; }
      const a = regl(), y = { id: +id || Date.now(), ...x, n: x.n || x.h }; for (const k of ['p', 'd']) if (!y[k]) delete y[k]; a.distants = id ? lieux().map(z => z.id == id ? y : z) : [...lieux(), y]; shut(); draw(1);
    },
    distoter(id) { const a = regl(), avant = a.distants; a.distants = lieux().filter(x => x.id != id); if (!a.distants.length) delete a.distants; draw(1); toast(L`Environnement supprimé`, () => { a.distants = avant; draw(1); }); },
    distva(id, quoi = '') { const x = lieux().find(x => x.id == id), l = x && commandeDistante(x, quoi); if (!l) return; sortir(); return terminal({ ligne: l + '\r' }); },
    distport(id) { dlg(`<h1 id="dt">${L`Voir un port`}</h1><p>${L`Un site qui tourne sur cette machine s’ouvre ici, à la même adresse localhost.`}</p><label><b>${L`Port`}</b><input type="text" id="dip" inputmode="numeric" maxlength="5" placeholder="3000"></label>${btn('distportok:' + id, L`Ouvrir`)}${fermerBtn()}`); $('#dip').focus(); },
    async distportok(id) { const x = lieux().find(x => x.id == id), p = $('#dip').value.trim(), l = /^\d+$/.test(p) && x && commandeDistante(x, p); if (!l) return $('#dip').focus(); sortir(); await terminal({ ligne: l + '\r' }); setTimeout(() => naviguer('localhost:' + p), 4000); },

    async tunnel() { const p = $('#tunp').value.trim(), b = $('[data-a="tunnel"]'); if (!/^\d+$/.test(p)) return $('#tunp').focus(); regl().tunp = p; b.disabled = true; b.textContent = L`J’ouvre…`; try { const r = await pont('tunnel', p); if (r && await copier(r.u, L`Adresse copiée`)); } catch (e) { dire(e); } await lireTunnels(); },
    tuncopie(k) { const x = tun?.find(x => x.k == k); if (x) copier(x.u, L`Adresse copiée`); },
    async tunfin(k) { await pont('tunnelfin', +k).catch(dire); await lireTunnels(); },

    // ---------- Copies de travail ----------
    async atcopies() {
      const p = projet(); if (!p) return toast(L`Ouvrez un dossier d’abord.`);
      let l; try { l = await pont('copies', p.id); } catch (e) { return e.message === 'sansgit' ? toast(L`Ce dossier n’utilise pas Git.`) : dire(e); }
      dlg(`${tete(L`Copies de travail`)}<p class="soft">${L`Chaque copie est un dossier à part, sur sa propre branche. Bob peut y travailler sans toucher à celui-ci, et plusieurs discussions avancent en même temps.`}</p><div class="grp">${l.map(x => `<div class="copie"><button class="rang" data-a="copieva:${c_(x.ou)}"${x.ici || x.perdu ? ' disabled' : ''}>${ic('projet')}<span>${esc(x.b || x.nom)}<small>${x.perdu ? L`Dossier disparu` : esc(x.ou)}</small></span>${x.ici ? ic('ok') : ''}</button>${x.principal || x.ici ? '' : `<button class="sq0" data-a="copieoter:${c_(x.ou)}" aria-label="${L`Retirer la copie ${esc(x.b || x.nom)}`}" title="${L`Retirer`}">${ic('del')}</button>`}</div>`).join('')}</div>${btn('copieneuve', L`Nouvelle copie`)}`, 'feuille');
    },
    copieneuve() { dlg(`<h1 id="dt">${L`Nouvelle copie de travail`}</h1><label><b>${L`Nom de la branche`}</b><input type="text" id="cob" value="${esc(regl().prefixe || '')}" autocomplete="off" spellcheck="false"></label><p class="soft">${regl().copou ? L`Le dossier est créé dans ${esc(regl().copou)}. Une branche qui n’existe pas encore est créée aussi.` : L`Le dossier est créé à côté du projet. Une branche qui n’existe pas encore est créée aussi.`}</p><p class="err" id="coe" hidden></p>${btn('copieok', L`Créer`)}${fermerBtn()}`); $('#cob').focus(); },
    async copieok() {
      const p = projet(), b = $('#cob').value.trim(), k = $('[data-a="copieok"]'); if (!p || !b || k.disabled || !libre()) return; k.disabled = true;
      try { const g = await pont('git', p.id), d = await pont('copieneuve', p.id, b, !g.branches.includes(b), { ou: regl().copou || '', distant: !!regl().copdistant, vite: !!regl().copvite }); shut(); o.X.atprojet(d.id, c_(d.nom)); toast(L`Copie ouverte sur ${b}`); } catch (e) { console.error(e); if (k.isConnected) { $('#coe').textContent = e.message === 'existe' ? L`Un dossier porte déjà ce nom.` : e.dit; $('#coe').hidden = false; k.disabled = false; } }
    },
    async copieva(c) { if (!libre()) return; try { const d = await pont('copieouvre', projet().id, d_(c)); o.X.atprojet(d.id, c_(d.nom)); } catch (e) { dire(e); } },
    async copieoter(c, ok) {
      if (!ok) return dlg(`<h1 id="dt">${L`Retirer cette copie ?`}</h1><p>${esc(d_(c))}</p><p>${L`Le dossier est effacé. Sa branche et ses versions enregistrées restent. S’il contient des modifications non enregistrées, rien n’est effacé.`}</p>${btn(`copieoter:${c}:1`, L`Retirer`, 'bad')}${fermerBtn()}`);
      try { await pont('copieretire', projet().id, d_(c)); toast(L`Copie retirée`); await actions.atcopies(); } catch (e) { shut(); dire(e); }
    },

    // ---------- Vidéos ----------
    async video() {
      if (film) return film.stop(); if (!navigator.mediaDevices?.getDisplayMedia || !globalThis.MediaRecorder) return toast(L`Cet appareil ne sait pas enregistrer l’écran.`);
      if (!PONT) return filmer();
      try { ecrans = await pont('ecrans') || []; } catch (e) { return dire(e); } if (!ecrans.length) return toast(L`Aucune fenêtre à enregistrer.`);
      dlg(`${tete(L`Que voulez-vous enregistrer ?`)}<div class="caps">${ecrans.map((x, i) => `<button data-a="videook:${i}"><img src="${x.v}" alt=""><span>${x.ecran ? L`Tout l’écran` : esc(x.nom)}</span></button>`).join('')}</div>`, 'feuille');
    },
    videook(i) { const x = ecrans[+i]; shut(); if (x) return filmer(x.id); }, filmfin() { film?.stop(); },

    // ---------- Groupes de discussions ----------
    grouper(i) {
      const c = discussion(i); if (!c) return; const l = [...new Set(E.S.chats.filter(x => x.who === E.S.cur && x.grp).map(x => x.grp))].sort((a, b) => a.localeCompare(b));
      dlg(`${tete(L`Ranger dans un groupe`)}<div class="grp">${l.map(g => `<button class="rang" data-a="grpmet:${i}:${c_(g)}" aria-pressed="${c.grp === g}"><span>${esc(g)}</span>${c.grp === g ? ic('ok') : ''}</button>`).join('')}<button class="rang" data-a="grpmet:${i}" aria-pressed="${!c.grp}"><span>${L`Aucun groupe`}</span>${c.grp ? '' : ic('ok')}</button></div><label><b>${L`Nouveau groupe`}</b><input type="text" id="grn" maxlength="40" autocomplete="off"></label>${btn('grpneuf:' + i, L`Créer`)}`, 'feuille');
    },
    grpmet(i, g = '') { const c = discussion(i); if (!c) return; if (g) c.grp = d_(g); else delete c.grp; shut(); draw(1); }, grpneuf(i) { const g = $('#grn').value.trim(); if (!g) return $('#grn').focus(); actions.grpmet(i, c_(g)); },
    grpgere(g) { const n = d_(g); dlg(`<h1 id="dt">${L`Groupe`}</h1><label><b>${L`Nom`}</b><input type="text" id="grn" maxlength="40" value="${esc(n)}" autocomplete="off"></label>${btn('grpnom:' + g, L`Renommer`)}${btn('grpdefait:' + g, L`Défaire le groupe`, 'alt')}<p class="soft">${L`Les discussions restent, elles reprennent leur place dans le menu.`}</p>${fermerBtn()}`); },
    grpnom(g) { const n = $('#grn').value.trim(); if (!n) return; for (const c of E.S.chats) if (c.who === E.S.cur && c.grp === d_(g)) c.grp = n; shut(); draw(1); }, grpdefait(g) { for (const c of E.S.chats) if (c.who === E.S.cur && c.grp === d_(g)) delete c.grp; shut(); draw(1); },

    // ---------- Fenêtre à part, lien invité ----------
    async detacher(i) { shut(); save(); await o.sauver(); if (PONT) return pont('detacher', +i).catch(dire); if (!open(location.pathname + '?fil=' + +i, '_blank', 'popup,width=760,height=820')) toast(L`Le navigateur a bloqué la fenêtre.`); },
    inviter(i, ok) {
      const c = discussion(i); if (!c) return;
      if (!ok) return dlg(`<h1 id="dt">${L`Créer un lien invité ?`}</h1><p>${L`Toute personne qui a le lien pourra lire une copie de cette discussion : vos messages et les réponses de Bob. Les fichiers joints n’y sont pas.`}</p><p>${L`Un lien donné ne peut plus être repris. Relisez la discussion si elle contient des mots de passe ou des adresses.`}</p>${masquer(c.ms.map(g => g.t).join('\n')) !== c.ms.map(g => g.t).join('\n') ? `<p class="err">${L`Elle semble contenir une adresse ou une clé : elles seront masquées dans la copie.`}</p>` : ''}${btn(`inviter:${i}:1`, L`Créer le lien`)}${fermerBtn()}`);
      return (async () => {
        const x = extrait(c); x.t = masquer(x.t); x.m = x.m.map(([m, t]) => [m, masquer(t)]);
        const r = x.m.length && await plier(x); if (!r) { shut(); return toast(L`Cette discussion est trop longue pour un lien.`); }
        const u = (PONT ? SITE : location.origin + location.pathname.replace(/index\.html$/, '')) + 'invite.html#' + r.s;
        dlg(`<h1 id="dt">${L`Lien invité`}</h1>${r.coupe ? `<p>${L`La discussion est longue : le lien commence après ses ${r.coupe} premiers messages.`}</p>` : ''}<label><b>${L`Adresse`}</b><input type="text" id="invu" readonly value="${esc(u)}"></label>${btn('invcopie', L`Copier le lien`)}${fermerBtn(L`Fermer`)}`); $('#invu').select();
      })();
    },
    invcopie() { const z = $('#invu'); z.select(); copier(z.value, L`Lien copié`); },
  };
  return { mcp, appareils, distants, partage, plus, actions, recevoir(d) { if (d.tunnel) { lireTunnels(); toast(L`Un partage s’est arrêté.`); } } };
}
