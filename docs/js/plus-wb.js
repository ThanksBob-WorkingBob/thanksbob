// Working Bob, suite de outils-wb.js : partage en direct, copies de travail, reprise de Claude Code et Codex, entretien, projets nommés, clonage, étapes toutes prêtes.
// Les pages des paramètres et leurs boutons sont ici ; l'ordinateur fait le reste (bureau/portail.js, reprises.js, entretien.js, copies.js).
import { L } from './langue.js';
import * as accesB from './acces.js';
import { ic } from './images.js';
import { esc } from './texte.js';
import * as cx from './connexions.js';
import { PONT, pont } from './dossier.js';
import { cartes as seg } from './cartes.js';
import { duree, etapesFlux } from './regles-wb.js';

const c_ = encodeURIComponent, d_ = decodeURIComponent, IAS = { claude: 'Claude Code', codex: 'Codex' };
const go = n => n >= 1e9 ? (n / 1e9).toFixed(1) + ' Go' : Math.max(1, Math.round(n / 1e6)) + ' Mo';

export function plusWb(o, E, { regl, libre, liste, partir, ouvrir }) {
  const { $, btn, tog, ligne, D, dlg, draw, fermerBtn, shut, toast, nid } = o;
  const dire = e => { console.error(e); toast(e.dit || L`L’ordinateur n’a pas pu le faire. Réessayez ; le journal en dit plus dans Paramètres, Diagnostics.`, 'alerte'); };
  const mini = (a, t, dit = '') => `<button class="mini" data-a="${a}"${dit ? ` aria-label="${dit}"` : ''}>${t}</button>`;
  const rangee = (t, s, ...b) => `<div class="rwl tache"><span><b>${t}</b>${s ? `<span class="soft">${s}</span>` : ''}</span>${b.join('')}</div>`;
  const tete = t => `<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${t}</h1></div>`;
  const page = k => E.S.v === 'rg' && E.S.rg === k, ici = t => `<p class="soft">${t}</p>`, sansOrdi = () => ici(L`Il faut l’application pour ordinateur.`);
  const copier = async (t, dit) => { try { await navigator.clipboard.writeText(t); toast(dit); } catch { toast(L`La copie n’est pas disponible ici.`); } };
  const fil = i => E.S.chats.find(c => c.id == i), miens = () => E.S.chats.filter(c => c.who === E.S.cur && c.a === 'code' && c.ms.length);
  const dossiers = () => ({ claude: regl().clidirclaude || '', codex: regl().clidircodex || '' });
  /** Une chose lue sur l'ordinateur pour une page : demandée une fois, puis la page se remet à jour. */
  const lecture = (f, ...pages) => { let v, en = false; return { get v() { return v; }, set v(x) { v = x; }, oublier() { v = undefined; }, async lire() { if (en || !PONT) return; en = true; try { v = await f(); } catch (e) { console.error(e); v = { panne: e.dit || L`L’ordinateur n’a pas pu le faire. Réessayez ; le journal en dit plus dans Paramètres, Diagnostics.` }; } en = false; if (pages.some(page)) draw(1); } }; };
  const jamais = x => { if (x.v === undefined) setTimeout(() => x.lire()); return x.v === undefined; };

  // ---------- Partage en direct ----------
  const por = lecture(() => pont('portail'), 'partage');
  const faire = async (...a) => { try { const r = await pont(...a); if (r) por.v = r; draw(1); return r; } catch (e) { dire(e); por.oublier(); draw(1); } };
  const adresse = x => { const l = por.v?.adresses || []; return (l.find(a => a.startsWith('https')) || l.at(-1) || '') + x.p; };
  const partage = ({ carte }) => {
    if (!PONT) return '';
    if (jamais(por)) return `<h2>${L`Partage en direct`}</h2>` + ici(L`Je regarde ce qui est partagé…`);
    const p = por.v; if (p.panne) return `<h2>${L`Partage en direct`}</h2>` + ici(esc(p.panne));
    const genre = { invite: L`Discussion`, mcp: L`Accès pour une autre application`, web: L`Webhook` }, nom = x => x.genre === 'invite' ? esc(fil(x.c)?.t || x.nom) : esc(x.nom || genre[x.genre]);
    return `<h2>${L`Partage en direct`}</h2><p class="sous">${L`Vos discussions restent sur cet ordinateur. Un invité les lit pendant que Working Bob est ouvert ; fermé, ses liens ne répondent plus.`}</p>`
      + carte('', ...p.liens.map(x => rangee(nom(x), genre[x.genre] + (x.repondre ? ' · ' + L`Peut proposer des messages` : ''), mini('porcopie:' + x.id, L`Copier`, L`Copier l’adresse de ${nom(x)}`), mini('porretire:' + x.id, L`Arrêter`, L`Arrêter le partage de ${nom(x)}`))),
        ligne('porneuf', L`Partager une discussion en direct`), ligne('porgenre:mcp', L`Créer une adresse MCP`, L`Une autre application lit vos discussions et vous propose des messages`), ligne('porgenre:web', L`Créer un webhook`, L`Un service envoie un texte, Bob le reçoit dans une discussion`))
      + (p.clients.length ? carte(L`Appareils reliés`, ...p.clients.map(x => rangee(esc(x.nom || L`Appareil`), x.ok ? L`Accepté` : L`Attend votre accord`, x.ok ? '' : mini('porclient:' + x.id + ':1', L`Accepter`), mini('porclient:' + x.id, L`Déconnecter`))), ligne('porclient:*', L`Déconnecter tous les appareils`)) : '')
      + carte(L`Accès`, tog('porregle:approuver', p.approuver, L`Accepter chaque nouvel appareil`, L`Personne ne lit rien avant votre accord.`), tog('porregle:reseau', p.reseau, L`Sur votre réseau`, L`Les appareils du même Wi-Fi peuvent ouvrir vos liens.`), tog('portail', !!p.tail, 'Tailscale', L`Une adresse sécurisée, pour vos seuls appareils. Tailscale doit être installé et connecté.`), p.tun ? rangee(L`Adresse publique`, esc(p.tun.u)) : ligne('portunnel', L`Ouvrir une adresse publique`, L`Pour un invité loin d’ici. Le lien reste secret, mais le trajet passe par un service de tunnel.`));
  };
  /** Ce que le portail demande à la page. */
  async function invite(d) {
    const p = d.portail, rend = x => pont('portailrepond', p.q, x).catch(e => console.error(e)), l = c => c.ms.filter(g => g.t && !g.e).slice(-200).map(g => ({ r: g.me ? 'user' : 'bob', t: g.t.slice(0, 40000) }));
    if (p.genre === 'etat') { const c = fil(p.c); return rend(c ? { titre: c.t, ecrit: E.occupe(c.id), repondre: !!por.v?.liens?.find(x => x.id === p.id)?.repondre, l: l(c) } : { titre: '', l: [] }); }
    if (p.genre === 'client') { if (!p.ok) toast(L`Un appareil demande à lire votre discussion : Paramètres, Partage et tunnels.`, 'cadenas'); return por.lire(); }
    if (p.genre === 'message') return accord(L`Message d’un invité`, p.nom || L`Appareil`, p.t, p.c);
    if (p.genre === 'web') return webhook(p);
    if (p.genre !== 'mcp') return;
    const a = p.a || {}, c = fil(a.id);
    if (p.outil === 'list_conversations') return rend({ t: miens().slice(-100).reverse().map(c => `${c.id}\t${c.t}${c.gh ? '\t' + c.gh.d : ''}`).join('\n') || 'No conversation.' });
    if (!c) return rend({ t: 'Unknown conversation.', e: 1 });
    if (p.outil === 'read_conversation') return rend({ t: l(c).slice(-30).map(m => (m.r === 'user' ? 'Owner: ' : 'AI: ') + m.t).join('\n\n') });
    if (typeof a.text !== 'string' || !a.text.trim()) return rend({ t: 'Empty text.', e: 1 });
    rend({ t: 'The message waits for the approval of the owner.' }); return accord(L`Message d’une autre application`, '', a.text.slice(0, 10000), c.id);
  }
  const attente = [];
  /** Un message venu d'ailleurs ne part jamais seul : la personne le lit et l'accepte. */
  function accord(titre, de, t, c) { attente.push({ titre, de, t, c }); suivant(); }
  function suivant() { const x = attente[0]; if (!x || D.open) return; const c = fil(x.c); if (!c) { attente.shift(); return suivant(); }
    dlg(`<h1 id="dt">${x.titre}</h1><p class="soft">${esc(x.de ? x.de + ' · ' : '')}${esc(c.t)}</p><div class="details"><p><span>${esc(x.t)}</span></p></div>${btn('poraccepte', L`Envoyer à Bob`)}${btn('porrefuse', L`Refuser`, 'alt')}`); }
  D.addEventListener('close', () => setTimeout(suivant, 400));
  function webhook(p) {
    let c = E.S.chats.find(c => c.hook === p.id); const nom = por.v?.liens?.find(x => x.id === p.id)?.nom || 'Webhook';
    if (!c) { c = { id: nid(), who: E.S.cur, a: 'code', t: nom, ms: [], hook: p.id }; E.S.chats.push(c); }
    c.ms.push({ t: L`Reçu de ${nom} :` + '\n\n```\n' + p.corps.replace(/```/g, '’’’').slice(0, 20000) + '\n```', m: 'Webhook', fixe: 1 }); c.ts = Date.now(); c.nv = 1; draw(1); toast(L`Webhook reçu : ${nom}`);
  }

  // ---------- Copies de travail ----------
  const copies = ({ titre, carte, choix, champ }) => {
    const a = regl(); if (!PONT) return titre(L`Worktrees`) + sansOrdi();
    return titre(L`Worktrees`) + `<p class="sous">${L`Des worktrees Git : une branche par discussion, sans toucher au dossier ouvert.`}</p>`
      + carte(L`Nouveaux worktrees`, champ('copou', L`Emplacement`, L`Vide : à côté du dépôt.`, '~/Copies'), champ('prefixe', L`Début du nom des branches`, L`Proposé quand vous créez une branche ou un worktree.`, 'bob/'),
        tog('rgatb:copdistant', a.copdistant, L`Partir de la dernière version en ligne`, L`Sinon, le worktree part de ce que vous avez sur cet ordinateur.`),
        tog('rgatb:copvite', a.copvite, L`Préparation rapide`, L`Reprend les dépendances déjà installées et les fichiers de réglages du dépôt, au lieu de tout réinstaller.`))
      + carte(L`Ménage`, tog('rgatb:copfils', a.copfils, L`Retirer le worktree d’une discussion supprimée`, L`Dès qu’aucune discussion ne s’en sert, après un jour.`), tog('rgatb:copfusion', a.copfusion, L`Retirer les worktrees dont le travail est fusionné`),
        choix(L`Retirer les worktrees inactifs`, '', seg('rgat:copjours', [['', L`Jamais`], ['7', L`7 jours`], ['30', L`30 jours`], ['90', L`90 jours`]], String(a.copjours || ''), L`Retirer les worktrees inactifs`)), ligne('copmenage', L`Faire le ménage maintenant`))
      + ici(L`Seuls les worktrees créés par Working Bob sont retirés, jamais ceux qui contiennent un travail non enregistré. La branche reste.`);
  };
  /** Les discussions gardent leur copie : une copie dont plus aucune discussion ne parle peut partir, si la personne le veut. */
  const menage = () => { const a = regl(); return pont('copiesmenage', { fils: E.S.chats.map(c => c.gh?.local).filter(Boolean), vides: !!a.copfils, fusion: !!a.copfusion, jours: +a.copjours || 0, ici: ouvrir.projet()?.id || '' }); };

  // ---------- Reprendre depuis Claude Code et Codex ----------
  const mcps = lecture(() => pont('mcptrouves', dossiers()), 'mcp'), autres = lecture(() => pont('autresprojets', dossiers()), 'projets');
  const mcp = ({ carte }) => !PONT ? '' : mcps.v === undefined ? carte(L`Déjà réglés ailleurs`, ligne('mcpcherche', L`Chercher dans Claude Code et Codex`, L`Pour reprendre leurs serveurs sans les retaper`))
    : !mcps.v || mcps.v.panne ? '' : mcps.v.length ? carte(L`Trouvés dans Claude Code et Codex`, ...mcps.v.map((x, i) => rangee(esc(x.n), esc(IAS[x.src] + ' · ' + (x.cmd || x.u || '')), mini(x.cmd ? 'mcpprend:' + i : 'mcpadresse:' + i, L`Ajouter`, L`Ajouter ${esc(x.n)}`)))) : `<h2>${L`Déjà réglés ailleurs`}</h2>` + ici(L`Aucun serveur trouvé dans Claude Code ni dans Codex.`);
  const nomP = p => regl().projs?.[p.id]?.n || p.nom, icoP = id => regl().projs?.[id]?.i || 'projet';
  const projets = ({ titre, carte }) => {
    const l = liste(), v = autres.v;
    return titre(L`Dépôts`) + carte('', ligne('atdossier', L`Ouvrir un dossier`), PONT ? ligne('clone', L`Cloner un dépôt`, L`Depuis GitHub, GitLab ou une autre adresse Git`) : '', ligne('projetsgh', L`Ouvrir un dépôt GitHub`))
      + (l.length ? carte(L`Récents`, ...l.map(d => `<div class="rwl"><i class="pico" aria-hidden="true">${ic(icoP(d.id))}</i><span><b>${esc(nomP(d))}</b><span class="soft">${esc(d.ou)}</span></span>${mini(`atprojet:${d.id}:${c_(d.nom)}`, L`Ouvrir`)}${mini('projregle:' + d.id, L`Régler`, L`Régler ${esc(nomP(d))}`)}${mini('atoublie:' + d.id, L`Retirer`, L`Retirer ${esc(nomP(d))}`)}</div>`)) + ici(L`Retirer un dépôt de cette liste n’efface aucun fichier.`) : '')
      + (!PONT ? '' : v === undefined ? carte(L`Venir d’une autre application`, ligne('repcherche', L`Retrouver mes dépôts de Claude Code et Codex`, L`Leurs dossiers, et leurs discussions si vous le voulez`))
        : !v || v.panne ? '' : v.length ? carte(L`Trouvés dans Claude Code et Codex`, ...v.map((x, i) => rangee(esc(x.nom), esc(x.c) + ' · ' + (x.n > 1 ? L`${x.n} discussions` : L`Une discussion`), mini('repouvre:' + i, L`Ouvrir`, L`Ouvrir ${esc(x.nom)}`), mini('repliste:' + i, L`Discussions`, L`Discussions de ${esc(x.nom)}`)))) : ici(L`Aucun dépôt trouvé dans Claude Code ni dans Codex.`));
  };
  let reprise = null;

  // ---------- Entretien ----------
  const dia = lecture(() => pont('diagnostics'), 'diag'), cmdT = lecture(() => pont('commande', ''), 'propos');
  const clis = () => Object.keys(IAS).filter(k => regl()['cli' + k]);
  const nv = {};
  async function versions(dit) {
    const a = regl(); a.clivu = Date.now();
    for (const k of clis()) { const v = a['cli' + k]; if (v === '1') continue; try { const r = await pont('clineuve', k, v); nv[k] = r?.neuve ? r.v : ''; if (r?.neuve && a.climajauto && !E.travail) { await o.X.climaj(k); nv[k] = ''; } } catch (e) { console.error(e); if (dit) dire(e); } }
    if (page('appli') || page('code')) draw(1); else if (Object.values(nv).some(Boolean) && !a.climajauto) toast(L`Une mise à jour est prête pour ${Object.keys(nv).filter(k => nv[k]).map(k => IAS[k]).join(', ')} : Paramètres, Fournisseurs.`);
    if (dit && !Object.values(nv).some(Boolean)) toast(L`Vos outils sont à jour.`, 'ok');
  }
  const entretien = ({ carte, choix }) => { const a = regl(); if (!PONT) return '';
    return carte(L`Au démarrage et en arrière-plan`, tog('rgatb:reprendre', a.reprendre, L`Reprendre après un redémarrage`, L`Si Working Bob se ferme pendant une réponse, la même demande repart à l’ouverture suivante.`),
        choix(L`Activité en arrière-plan`, L`Économe : Bob vérifie moins souvent ce qui l’attend, pour ménager la batterie.`, seg('rgat:fond', [['eco', L`Économe`], ['', L`Équilibrée`], ['vif', L`Réactive`]], a.fond || '', L`Activité en arrière-plan`)))
      + carte(L`Outils en ligne de commande`, tog('rgatb:climajauto', a.climajauto, L`Mettre à jour tout seul`, L`Claude Code et Codex, quand Bob ne travaille pas.`),
        choix(L`Chercher une nouvelle version`, '', seg('rgat:climajint', [['non', L`Jamais`], ['6', L`Toutes les 6 heures`], ['', L`Chaque jour`], ['168', L`Chaque semaine`]], String(a.climajint || ''), L`Chercher une nouvelle version`)), ligne('cliverifie', L`Chercher maintenant`))
      + carte(L`Ménage`, choix(L`Garder les journaux et les images jointes`, L`Les journaux disent ce qui n’a pas marché. Les images sont celles de vos anciens messages.`, seg('rgat:menage', [['', L`Toujours`], ['90', L`90 jours`], ['30', L`30 jours`], ['7', L`7 jours`]], String(a.menage || ''), L`Garder les journaux et les images jointes`)), ligne('menagefait', L`Supprimer maintenant`, L`Les journaux, et les images de plus de 7 jours`), ligne('rg:diag', L`Diagnostics`, L`Ce qui tourne, la mémoire et le journal`)); };
  const diag = ({ titre, carte }) => {
    const h = titre(L`Diagnostics`); if (!PONT) return h + sansOrdi(); if (jamais(dia)) return h + `<p class="soft" role="status">${L`Je cherche…`}</p>`; const d = dia.v; if (d.panne) return h + ici(esc(d.panne));
    return h + carte(L`Application`, rangee(L`Version`, esc(d.version) + ' · Electron ' + esc(d.electron)), rangee(L`Ordinateur`, esc(d.systeme) + ' · ' + L`${d.coeurs} cœurs`), rangee(L`Mémoire libre`, `${go(d.libre)} / ${go(d.total)}`), rangee(L`Ouvert depuis`, duree(d.depuis)), rangee(L`En cours`, L`IA : ${d.marches.ia}, terminaux : ${d.marches.terminaux}, sites : ${d.marches.sites}`))
      + carte(L`Programmes`, ...d.proc.map(x => rangee(esc({ Browser: L`Application`, Tab: L`Fenêtre`, GPU: L`Affichage` }[x.k] || x.n || x.k), `${x.cpu} % · ${go(x.mem)}`)))
      + carte(L`Journal du jour`, `<pre class="lic jnl" tabindex="0">${esc(d.journaux.t || L`Rien à signaler.`)}</pre>`, ligne('diagcopie', L`Copier pour le support`, L`Sans vos clés ni vos messages`), ligne('diagrelit', L`Actualiser`));
  };
  const commande = () => { if (!PONT) return ''; if (jamais(cmdT)) return ''; const v = cmdT.v; if (!v || v.panne) return ''; return tog('cmdpose', v.la, L`Commande « workingbob »`, v.la && !v.connu ? L`Installée dans ${esc(v.ou)}. Ajoutez ce dossier à votre PATH pour l’utiliser partout.` : L`Dans un terminal, « workingbob . » ouvre le dossier où vous êtes.`); };

  // ---------- Étapes toutes prêtes ----------
  const flux = lecture(() => pont('workflows'), 'flux');
  const pageFlux = ({ titre, carte }) => {
    const h = titre(L`Suites d’étapes`) + `<p class="sous">${L`Un fichier texte par suite : chaque titre « ## » est une étape, envoyée à Bob quand la précédente est finie. {{sujet}} vous est demandé au départ.`}</p>`; if (!PONT) return h + sansOrdi(); if (jamais(flux)) return h;
    const l = Array.isArray(flux.v) ? flux.v : [];
    return h + (l.length ? carte('', ...l.map((x, i) => rangee(esc(x.n), L`${etapesFlux(x.t).length} étapes`, mini('fluxva:' + i, L`Lancer`, L`Lancer ${esc(x.n)}`)))) : ici(L`Aucune suite pour l’instant.`)) + carte('', ligne('fluxdossier', L`Ouvrir le dossier des suites`, L`Un exemple s’y trouve`), ligne('fluxrelit', L`Actualiser la liste`));
  };

  const actions = {
    porneuf(i, r) {
      if (!i) { const l = miens().slice(-30).reverse(); return dlg(`${tete(L`Partager une discussion en direct`)}<div class="grp">${l.map(c => `<button class="rang" data-a="porneuf:${c.id}"><span>${esc(c.t)}</span><i>${ic('next')}</i></button>`).join('') || ici(L`Aucune discussion pour l’instant.`)}</div>`, 'feuille'); }
      const c = fil(i); if (!c) return;
      if (!r) return dlg(`<h1 id="dt">${esc(c.t)}</h1><p>${L`L’invité lit la discussion et sa suite, tant que vous ne l’arrêtez pas.`}</p>${btn(`porneuf:${i}:lit`, L`Lire seulement`)}${btn(`porneuf:${i}:dit`, L`Lire et proposer des messages`, 'alt')}${fermerBtn()}`);
      shut(); return creer('invite', { c: String(c.id), nom: c.t, repondre: r === 'dit' });
    },
    porgenre(g) { dlg(`<h1 id="dt">${g === 'mcp' ? L`Créer une adresse MCP` : L`Créer un webhook`}</h1><label><b>${L`Nom`}</b><input type="text" id="pon" maxlength="60" placeholder="${g === 'mcp' ? 'Claude' : 'GitHub'}" autocomplete="off"></label>${btn('porgenreok:' + g, L`Créer`)}${fermerBtn()}`); $('#pon').focus(); },
    porgenreok(g) { const nom = $('#pon').value.trim(); if (!nom) return $('#pon').focus(); shut(); return creer(g, { nom }); },
    porcopie(id) { const x = por.v?.liens.find(x => x.id === id); if (x) copier(adresse(x), L`Adresse copiée`); },
    porretire: id => faire('portailretire', id), porclient: (id, ok) => faire('portailclient', id, !!ok), porregle: k => faire('portailregle', k, !por.v[k]), portail: () => faire('portailtail', !por.v.tail), portunnel: () => faire('portailtunnel'),
    poraccepte() { const x = attente.shift(); shut(); if (!libre()) { attente.unshift(x); return; } if (['par', 'rg'].includes(E.S.v)) o.X.rgferme(); o.X.open(x.c); o.post(x.t); }, porrefuse() { attente.shift(); shut(); },

    async copmenage() { try { const r = await menage(); toast(r.retires.length ? L`Worktrees retirés : ${r.retires.length}` : L`Rien à retirer.`, r.retires.length ? 'ok' : ''); } catch (e) { dire(e); } },

    mcpcherche: () => mcps.lire(), repcherche: () => autres.lire(),
    async mcpprend(i) { const x = mcps.v[i]; try { const id = await pont('mcpreprend', dossiers(), x.src, x.n); if (!id) return; cx.poserLocal(id, x.n, x.cmd); mcps.v = mcps.v.filter(y => y !== x); draw(1); toast(L`${x.n} est relié`, 'ok'); } catch (e) { dire(e); } },
    mcpadresse(i) { const u = mcps.v[i].u; o.X.appurl(); const z = D.querySelector('input'); if (z) { z.value = u; z.dispatchEvent(new Event('input', { bubbles: true })); } },
    async repouvre(i) { if (!libre()) return; try { const d = await pont('autreouvre', dossiers(), autres.v[i].c); if (d) o.X.atprojet(d.id, c_(d.nom)); } catch (e) { dire(e); } },
    async repliste(i) {
      const x = autres.v[i]; try { reprise = { x, l: await pont('autressessions', dossiers(), x.c) }; } catch (e) { return dire(e); } if (!reprise.l) return;
      dlg(`${tete(esc(x.nom))}<p class="soft">${L`Une discussion reprise est copiée ici. Celle d’origine ne change pas.`}</p><div class="grp">${reprise.l.map((s, j) => `<button class="rang" data-a="repprend:${j}"><span>${esc(s.titre)}<small>${IAS[s.o]} · ${o.quand(s.le)}</small></span><i>${ic('plus')}</i></button>`).join('')}</div>`, 'feuille');
    },
    async repprend(j) {
      const s = reprise?.l[j]; if (!s || !libre()) return;
      try {
        const d = await pont('autreouvre', dossiers(), reprise.x.c); if (!d) return; const r = await pont('autresession', dossiers(), s.o, s.s); if (!r?.l.length) return toast(L`Cette discussion est vide.`);
        // La suite repart de la même session : Claude Code ou Codex se souvient de tout.
        const c = { id: nid(), who: E.S.cur, a: 'code', t: r.titre.slice(0, 70), ts: r.le, gh: { d: d.nom, local: d.id, b: '', ch: {} }, ms: r.l.map(m => m.r === 'user' ? { me: 1, t: m.t } : { t: m.t, m: IAS[s.o] }), cli: { [s.o]: s.s } };
        E.S.chats.push(c); shut(); o.X.rgferme(); o.X.open(c.id); toast(L`Discussion reprise de ${IAS[s.o]}`, 'ok');
      } catch (e) { dire(e); }
    },

    clone(e = '') { dlg(`<h1 id="dt">${L`Cloner un dépôt`}</h1><label><b>${L`Adresse`}</b><input type="text" id="clu" placeholder="https://github.com/equipe/projet.git" autocomplete="off" spellcheck="false"></label><p class="soft">${L`Git utilise les accès déjà réglés sur cet ordinateur. Le dossier est créé dans ${esc(regl().depart || L`le dossier que vous choisirez`)}.`}</p><p class="err" id="cle" role="status" ${e ? '' : 'hidden'}>${esc(e)}</p>${btn('cloneok', L`Cloner`)}${fermerBtn()}`); $('#clu').focus(); },
    async cloneok() {
      const u = $('#clu').value.trim(), b = $('[data-a="cloneok"]'), z = $('#cle'); if (!u || b.disabled) return; b.disabled = true; b.textContent = L`Je clone…`; z.hidden = true;
      try { const d = await pont('cloner', u, regl().depart || '', !!regl().clonehote); if (d) { shut(); return o.X.atprojet(d.id, c_(d.nom)); } } catch (e) { console.error(e); if (z.isConnected) { z.textContent = e.dit || L`Git n’a pas pu cloner cette adresse.`; z.hidden = false; } }
      if (b.isConnected) { b.disabled = false; b.textContent = L`Cloner`; }
    },
    projregle(id) {
      const p = liste().find(x => x.id === id) || { id, nom: ouvrir.projet()?.nom || '' }, r = regl().projs?.[id] || {}, ias = o.prets();
      dlg(`${tete(L`Régler ce dépôt`)}<label><b>${L`Nom`}</b><input type="text" id="prn" maxlength="60" value="${esc(r.n || '')}" placeholder="${esc(p.nom)}" autocomplete="off"></label><div class="champ"><b>${L`Icône`}</b><div class="picos" role="radiogroup" aria-label="${L`Icône`}">${['projet', 'code', 'globe', 'tel', 'srv', 'etoiles', 'coeur', 'cube', 'palette', 'chat'].map(i => `<button role="radio" aria-checked="${(r.i || 'projet') === i}" data-a="projico:${i}" aria-label="${i}">${ic(i)}</button>`).join('')}</div></div>
<p class="soft">${L`Ce qui suit ne vaut que pour ce dépôt, sur cet ordinateur.`}</p><label><b>${L`IA de départ`}</b><select id="pri"><option value="">${L`Comme partout`}</option>${ias.map(x => `<option value="${esc(x.id)}" ${r.ia === x.id ? 'selected' : ''}>${esc(x.n)}</option>`).join('')}</select></label>
<label><b>${L`Accès de Bob`}</b><select id="pra">${[['', L`Comme partout`], ['demande', L`Demander`], ['auto', L`Accès auto`], ['complet', L`Accès complet`]].map(([v, t]) => `<option value="${v}" ${(r.acces ? accesB.lu(r.acces) : '') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
<label><b>${L`Instructions`}</b><textarea id="prc" rows="3" maxlength="2000" placeholder="${L`Par exemple : ce dépôt s’écrit en TypeScript`}">${esc(r.c || '')}</textarea></label>${btn('projok:' + id, L`Enregistrer`)}`, 'feuille');
    },
    projico(i) { for (const b of D.querySelectorAll('.picos button')) b.setAttribute('aria-checked', b.dataset.a === 'projico:' + i); },
    async projok(id) { if (!await o.atl().accorde($('#pra').value)) return;
      const a = regl(), r = Object.fromEntries(Object.entries({ n: $('#prn').value.trim(), i: D.querySelector('.picos [aria-checked=true]')?.dataset.a.slice(8).replace(/^projet$/, ''), ia: $('#pri').value, acces: $('#pra').value, c: $('#prc').value.trim() }).filter(x => x[1]));
      a.projs ||= {}; if (Object.keys(r).length) a.projs[id] = r; else delete a.projs[id]; if (!Object.keys(a.projs).length) delete a.projs; shut(); draw(1);
    },

    cliverifie: () => versions(true),
    clivarsv(k) { return (async () => { let l = []; try { l = await pont('clivars', k); } catch (e) { return dire(e); } dlg(`<h1 id="dt">${L`Variables de ${IAS[k]}`}</h1><p>${L`Données à ${IAS[k]} à chaque lancement. Elles restent dans un fichier protégé de cet ordinateur ; ici, seuls leurs noms s’affichent.`}</p>${l.length ? `<p class="soft">${L`Déjà là : ${l.map(esc).join(', ')}`}</p>` : ''}<label><b>${L`Variables, une par ligne`}</b><textarea id="clv" rows="4" placeholder="NOM=valeur" autocomplete="off" spellcheck="false"></textarea></label><p class="soft">${L`Ce que vous écrivez remplace tout. Vide : aucune variable.`}</p>${btn('clivarsok:' + k, L`Enregistrer`)}${fermerBtn()}`); })(); },
    async clivarsok(k) { try { await pont('clivars', k, $('#clv').value); shut(); toast(L`Variables enregistrées`, 'ok'); } catch (e) { dire(e); } },
    async menagefait() { try { const n = await pont('journauxvide', 0); const i = await images(7); toast(L`Supprimés : ${n} journaux et ${i} images`); } catch (e) { dire(e); } draw(1); },
    diagrelit() { dia.oublier(); draw(1); }, diagcopie() { const d = dia.v; copier([`Working Bob ${d.version}, Electron ${d.electron}, ${d.systeme}`, ...d.proc.map(x => `${x.n || x.k} : ${x.cpu} %, ${go(x.mem)}`), '', d.journaux.t].join('\n'), L`Diagnostics copiés`); },
    async cmdpose() { try { cmdT.v = await pont('commande', cmdT.v?.la ? 'retire' : 'pose') || cmdT.v; } catch (e) { dire(e); } draw(1); },

    fluxrelit() { flux.oublier(); draw(1); }, async fluxdossier() { await pont('workflowsdossier').catch(dire); },
    fluxva(i) {
      const x = flux.v[i], noms = [...new Set([...x.t.matchAll(/\{\{\s*([^{}\n]{1,40}?)\s*\}\}/g)].map(m => m[1]))];
      if (!etapesFlux(x.t).length) return toast(L`Cette suite n’a aucune étape.`);
      const la = ouvrir.projet()?.id; dlg(`<h1 id="dt">${esc(x.n)}</h1>${noms.map((n, j) => `<label><b>${esc(n)}</b><input type="text" id="flu${j}" data-nom="${esc(n)}" autocomplete="off"></label>`).join('')}<label><b>${L`Dépôt`}</b><select id="flp"><option value="">${L`Sans dépôt`}</option>${liste().map(d => `<option value="${esc(d.id)}" data-n="${esc(d.nom)}" ${d.id === la ? 'selected' : ''}>${esc(nomP(d))}</option>`).join('')}</select></label>${btn('fluxgo:' + i, L`Lancer`)}${fermerBtn()}`);
    },
    fluxgo(i) {
      if (!libre()) return; const x = flux.v[i], v = Object.fromEntries([...D.querySelectorAll('[data-nom]')].map(z => [z.dataset.nom, z.value.trim()])), p = $('#flp').selectedOptions[0];
      if (Object.values(v).some(t => !t)) return D.querySelector('[data-nom]')?.focus();
      const l = etapesFlux(x.t).map(t => t.replace(/\{\{\s*([^{}\n]{1,40}?)\s*\}\}/g, (m, n) => v[n] ?? m)); o.X.rgferme();
      partir({ n: x.n, m: l[0], suite: l.slice(1), ...p.value ? { p: { id: p.value, d: p.dataset.n } } : {} });
    },
  };
  async function creer(genre, q) { const r = await faire('portaillien', genre, q); if (!r) return; const x = r.liens.find(x => x.id === r.id); if (x) copier(adresse(x), L`Adresse copiée. Elle marche sur cet ordinateur ; ouvrez-la à votre réseau ou à Internet dans Partage et tunnels.`); if (E.S.v !== 'rg') o.X.rg('partage'); }
  /** Les images jointes aux messages de plus de `j` jours. Les messages restent. */
  async function images(j) { let n = 0; const t = Date.now() - j * 864e5; for (const c of E.S.chats) if ((c.ts || 0) < t) for (const g of c.ms) if (g.im) { delete g.im; delete g.imgs; n++; } if (n) await o.trierImages(); return n; }

  // ---------- Ce qui se fait tout seul ----------
  let jour = 0;
  function suivre() {
    const a = regl(), t = Date.now();
    if (a.climajint !== 'non' && clis().length && t - (a.clivu || 0) > (+a.climajint || 24) * 36e5) versions();
    if (t - jour > 6 * 36e5) {
      jour = t; if (a.menage) { pont('journauxvide', +a.menage).catch(e => console.error(e)); images(+a.menage).catch(e => console.error(e)); }
      if (a.copfils || a.copfusion || a.copjours) menage().catch(e => console.error(e));
      if (a.etapesvieux) o.alleger(30);
    }
  }
  if (PONT) por.lire();
  return { partage, copies, mcp, projets, entretien, diag, commande, flux: pageFlux, actions, suivre, invite, nouvelle: k => nv[k] || '', nomP, icoP };
}
