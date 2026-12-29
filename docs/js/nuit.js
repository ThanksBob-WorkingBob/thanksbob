// Travail de nuit de Working Bob : un travail confié à un serveur, ou à Claude et ChatGPT en ligne, continue quand l'ordinateur est fermé.
// L'application de bureau fait le trajet (bureau/serveur.js). Ici : la page des paramètres, l'envoi, le retour.
// Réglages : S.at.nuith (adresse), nuitp (port), nuitv (ce qu'il y a sur le serveur), nuit : les travaux, [{ id, n, m, o, p: { id, d }, h, pt, le, e, r, k, change }].
import { L } from './langue.js';
import { ic } from './images.js';
import { esc } from './texte.js';
import { PONT, pont } from './dossier.js';
import { quand } from './fenetre.js';
import { loue } from './loue.js';

const WIN = /Win/.test(navigator.platform), IAS = { claude: 'Claude Code', codex: 'Codex' };
/** La commande qui confie un travail à Claude ou à ChatGPT en ligne. Le message est dans l'environnement du terminal : ses guillemets ne sont lus par personne. */
export const commandeEnLigne = (k, perso = '', win = WIN) => `${perso ? (win ? '& ' : '') + perso : k} ${k === 'claude' ? '--cloud' : 'exec --cloud'} ${win ? '"$env:BOB_TACHE"' : '"$BOB_TACHE"'}`;
/** Installer ou connecter une IA sur le serveur, depuis un terminal d'ici. */
export const commandeServeur = (quoi, h, p, conf = '') => `ssh ${conf ? `-F "${conf}" ` : ''}-t ${+p ? `-p ${+p} ` : ''}${h} ` + { claude: `'curl -fsSL https://claude.ai/install.sh | bash'`, codex: `'npm install -g --prefix ~/.local @openai/codex'`,
  claudeok: `'~/.local/bin/claude auth login || claude auth login'`, codexok: `'PATH=$HOME/.local/bin:$PATH codex login --device-auth'` }[quoi];

export function nuit(o, E, { regl, terminal, liste, ouvrir, libre }) {
  const { $, btn, conv, dlg, draw, fermerBtn, toast, shut } = o;
  const travaux = () => regl().nuit || [], un = id => travaux().find(x => x.id === id), hote = () => (regl().nuith || '').trim();
  let vu = 0, occupe = '', panne = '';
  const heb = loue(o, { regl, ecran: () => ecran(), page: () => E.S.v === 'rg', travaux: () => travaux() });
  const ecran = () => E.S.v === 'rg' && E.S.rg === 'nuit' || E.S.v === 'home';
  const oter = id => { const a = regl(); a.nuit = travaux().filter(x => x.id !== id); if (!a.nuit.length) delete a.nuit; };

  /** Demande au serveur où en sont les travaux : toutes les deux minutes, et tout de suite quand la page s'ouvre. */
  async function suivre(vite) {
    heb.suivre(vite);
    const l = travaux().filter(x => x.e === 'marche'); if (!PONT || !l.length || occupe || Date.now() - vu < (vite ? 8000 : 120000)) return;
    vu = Date.now(); let change = false;
    const lieux = new Map(); for (const x of l) { const k = x.h + ' ' + (x.pt || ''); lieux.has(k) || lieux.set(k, []); lieux.get(k).push(x); }
    for (const [k, xs] of lieux) {
      const [h, p] = k.split(' ');
      try {
        const r = await pont('nuitetat', h, p, xs.map(x => [x.id, x.o])); if (panne) change = true; panne = '';
        for (const y of r || []) {
          const x = un(y.id); if (!x) continue;
          if (x.k !== y.o) { x.k = y.o; change = true; }
          if (y.e === 'marche') continue;
          Object.assign(x, { e: y.e, r: y.r, change: y.change, err: y.m, fin: Date.now() }); delete x.k; change = true;
          toast(y.e === 'fini' ? L`Travail de nuit terminé : ${x.n}` : L`Travail de nuit arrêté : ${x.n}`);
        }
      } catch (e) { if (panne !== e.dit) change = true; panne = e.dit || ''; console.error(e); }
    }
    if (change && ecran() && !document.querySelector('dialog[open]') && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) draw(1);
  }
  const etat = x => x.e === 'marche' ? L`Bob travaille depuis ${quand(x.le)}` + (x.k ? ' · ' + esc(x.k) : '') : x.e === 'fini' ? (x.change ? L`Terminé, à reprendre` : L`Terminé, aucun fichier changé`)
    : x.e === 'absent' ? L`Le serveur n’a plus ce travail` : L`Arrêté avant la fin` + (x.err ? ' : ' + esc(x.err) : '');
  const rangee = x => `<div class="rwl tache"><span><b>${esc(x.n)}</b><span class="soft">${esc(x.p.d)} · ${IAS[x.o]} · ${etat(x)}</span></span>${x.e === 'marche' ? '' : x.change || x.r ? `<button class="mini" data-a="nuitreprendre:${x.id}"${occupe === x.id ? ' disabled' : ''}>${occupe === x.id ? L`Un instant…` : L`Reprendre`}</button>` : ''}<button class="mini" data-a="nuitretire:${x.id}">${x.e === 'marche' ? L`Arrêter` : L`Retirer`}</button></div>`;

  function page({ titre, carte, choix, champ, ligne }) {
    setTimeout(() => suivre(true));
    const a = regl(), v = a.nuitv, l = travaux(), bouton = (x, t) => `<button class="mini" data-a="${x}">${t}</button>`;
    const ia = k => choix(IAS[k], v[k] ? (v[k + 'ok'] ? L`Prêt : ${esc(v[k])}` : L`Installé, pas encore connecté à votre abonnement.`) : L`Pas installé sur ce serveur.`, v[k + 'ok'] ? ic('ok') : v[k] ? bouton('nuitprepare:' + k + 'ok', L`Se connecter`) : bouton('nuitprepare:' + k, L`Installer`));
    return titre(L`Travail de nuit`) + `<p class="sous">${L`Confiez un travail à une machine en ligne et fermez l’ordinateur : elle continue. Au matin, vous reprenez le résultat dans votre projet.`}</p>`
      + (l.length ? carte(L`Travaux`, ...l.map(rangee)) : '') + (panne && l.some(x => x.e === 'marche') ? `<p class="soft">${esc(panne)}</p>` : '') + carte('', ligne('nuitneuf', L`Confier un travail`))
      + heb.carte({ carte, choix, ligne, bouton })
      + (heb.prepare() ? '' : carte(heb.sien() ? L`Sur ce serveur` : L`Votre serveur`, ...heb.sien() ? [] : [choix(L`Chez l’hébergeur que vous payez déjà`, L`Un serveur Linux avec au moins 4 Go de mémoire, ouvert par une clé SSH. Un hébergeur français convient très bien. Votre projet reste entre cet ordinateur, votre serveur et l’IA que vous choisissez.`, ''),
        champ('nuith', L`Adresse`, L`Le nom d’utilisateur, puis l’adresse donnée par l’hébergeur.`, 'bob@203.0.113.10'), champ('nuitp', L`Port`, L`Laissez vide si l’hébergeur n’en donne pas.`, '22')],
        choix(L`Connexion`, v ? L`Connecté à ${esc(v.nom)}` + (v.mem && +v.mem < 3.6e6 ? ' · ' + L`moins de 4 Go de mémoire, l’IA peut s’arrêter` : '') : L`Vérifie l’accès et ce qui est installé.`, bouton('nuitverifie', occupe === 'verifie' ? L`Un instant…` : v ? L`Vérifier encore` : L`Vérifier`)),
        ...v ? [v.git ? '' : choix('Git', L`Pas installé sur ce serveur. Demandez-le à votre hébergeur, ou installez-le.`, ''), ia('claude'), ia('codex')] : []))
      + carte(L`Claude ou ChatGPT`, choix(L`Avec l’abonnement que vous avez déjà`, L`Le travail tourne chez Claude ou ChatGPT. Working Bob l’envoie avec Claude Code ou Codex, installé sur cet ordinateur. Vous le suivez ensuite chez eux, même depuis le téléphone. Le mieux est un projet rangé sur GitHub et relié à leur service.`, ''));
  }
  const ou = () => { const v = regl().nuitv, l = []; for (const k of ['claude', 'codex']) if (hote() && v?.git && v[k + 'ok']) l.push(['s-' + k, L`Votre serveur, avec ${IAS[k]}`]); return [...l, ['l-claude', L`Claude en ligne`], ['l-codex', L`ChatGPT en ligne`]]; };
  const dit = (z, t) => { const p = $('#nerr'); if (p) { p.textContent = t; p.hidden = false; } else toast(t); };

  const actions = {
    ...heb.actions,
    async nuitverifie() {
      const a = regl(); if (occupe) return; if (!hote()) return toast(L`Écrivez d’abord l’adresse du serveur.`);
      occupe = 'verifie'; delete a.nuitv; draw(1);
      try { const v = await pont('nuitvoir', hote(), a.nuitp || ''); if (v) a.nuitv = v; } catch (e) { console.error(e); dlg(`<h1 id="dt">${L`Le serveur n’a pas répondu`}</h1><p>${esc(e.dit).replace(/\n/g, '<br>')}</p>${fermerBtn(L`Fermer`)}`); }
      occupe = ''; draw(1);
    },
    /** Ouvre un terminal d'ici avec la commande déjà écrite : la personne la lit et la lance elle-même. */
    async nuitprepare(k) { const a = regl(); if (!libre()) return; o.X.rgferme?.(); o.aller('home'); await terminal({ ligne: commandeServeur(k, hote(), a.nuitp, await pont('hebconf', hote())) }); toast(L`Appuyez sur Entrée pour lancer la commande, puis revenez vérifier le serveur.`); },
    nuitneuf(id = '') {
      const d = conv()?.gh, l = liste(), ici = d?.local && !l.some(x => x.id === d.local) ? [{ id: d.local, nom: d.d }, ...l] : l;
      dlg(`<h1 id="dt">${L`Confier un travail`}</h1><label><b>${L`Projet`}</b><select id="np">${ici.map(x => `<option value="${esc(x.id)}" data-n="${esc(x.nom)}"${(id || d?.local) === x.id ? ' selected' : ''}>${esc(x.nom)}</option>`).join('')}</select></label>
<label><b>${L`Travail à faire`}</b><textarea id="nm" rows="5" maxlength="20000" placeholder="${L`Dites ce qui doit être prêt demain matin.`}"></textarea></label>
<label><b>${L`Qui travaille`}</b><select id="no">${ou().map(([k, n]) => `<option value="${k}"${regl().nuito === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
<p class="soft">${L`Une copie du projet part avec le message. Les fichiers de clés et de mots de passe que Git ne suit pas restent ici.`}</p><p class="err" id="nerr" role="alert" hidden></p>${btn('nuitok', L`Confier`)}${fermerBtn()}`);
    },
    async nuitok() {
      const a = regl(), s = $('#np').selectedOptions[0], m = $('#nm').value.trim(), qui = $('#no').value, k = qui.slice(2), z = document.querySelector('[data-a="nuitok"]');
      if (!s) return dit(0, L`Ouvrez d’abord un dossier de projet.`); if (!m) return dit(0, L`Dites ce qu’il y a à faire.`); if (occupe) return;
      const p = { id: s.value, d: s.dataset.n }; a.nuito = qui;
      if (qui[0] === 'l') {
        if (!libre()) return; shut(); o.X.rgferme?.(); ouvrir(p);
        return terminal({ id: p.id, tache: WIN ? m.replace(/"/g, "'") : m, outil: k, dir: a['clidir' + k] || '', ligne: commandeEnLigne(k, a['clicmd' + k] || '') + '\r' });
      }
      const x = { id: [...crypto.getRandomValues(new Uint8Array(6))].map(n => n.toString(16).padStart(2, '0')).join(''), n: m.split('\n')[0].slice(0, 80), m, o: k, p, h: hote(), pt: a.nuitp || '', le: Date.now(), e: 'marche' };
      occupe = x.id; z.disabled = true; z.textContent = L`Envoi du projet…`;
      try {
        if (!await pont('nuitconfier', x.h, x.pt, x.id, k, p.id, m, a['climod' + k] || '')) return;
        (a.nuit ||= []).unshift(x); vu = Date.now(); shut(); toast(L`C’est parti. Vous pouvez fermer l’ordinateur.`);
      } catch (e) { console.error(e); dit(0, e.dit); } finally { occupe = ''; if (z.isConnected) { z.disabled = false; z.textContent = L`Confier`; } draw(1); }
    },
    async nuitreprendre(id) {
      const x = un(id); if (!x || occupe || !libre()) return; let r = null; occupe = id; draw(1);
      try { r = x.change ? await pont('nuitrapporter', x.h, x.pt, id, x.p.id) : (await pont('nuiteffacer', x.h, x.pt, id, x.p.id).catch(e => console.error(e)), { l: [] }); }
      catch (e) { console.error(e); occupe = ''; draw(1); return toast(e.dit); }
      occupe = ''; if (!r) return draw(1);
      oter(id); o.X.rgferme?.(); ouvrir(x.p);
      const c = conv(), suite = r.branche ? L`Des fichiers ont changé ici pendant la nuit : le travail est rangé dans la branche « ${r.branche} », et vos fichiers n’ont pas bougé.` : r.l.length ? L`Les changements sont dans vos fichiers. Relisez-les avant d’enregistrer une version : ${r.l.slice(0, 12).join(', ')}${r.l.length > 12 ? '…' : ''}` : '';
      c.t = x.n; c.ms.push({ me: 1, t: x.m }, { t: [x.r, suite].filter(Boolean).join('\n\n') || L`C’est terminé.`, m: IAS[x.o] }); c.ts = Date.now();
      draw(); if (r.l.length && !r.branche) o.X.atvue?.('git');
    },
    nuitretire(id, ok) {
      const x = un(id); if (!x || occupe) return;
      if (!ok && x.e !== 'absent') return dlg(`<h1 id="dt">${x.e === 'marche' ? L`Arrêter ce travail ?` : L`Retirer ce travail ?`}</h1><p>${L`Ce que l’IA a fait sur le serveur est effacé. Votre projet, ici, ne change pas.`}</p>${btn(`nuitretire:${id}:1`, x.e === 'marche' ? L`Arrêter` : L`Retirer`)}${fermerBtn()}`);
      shut(); occupe = id;
      pont('nuiteffacer', x.h, x.pt, id, x.p.id).then(() => oter(id), e => { console.error(e); if (x.e === 'absent') oter(id); else toast(e.dit); }).finally(() => { occupe = ''; draw(1); });
    },
  };
  return { actions, page, suivre, /** À l'accueil : ce qui tourne et ce qui attend d'être repris. */ accueil: () => travaux().length ? `<h2>${L`Travail de nuit`}</h2><div class="rwc">${travaux().map(rangee).join('')}</div>` : '' };
}
