// La barre de voix de Working Bob, sur l'ordinateur : parler sans s'arrêter, appeler Bob, l'écouter raconter, retrouver ses yaps.
// Que des boutons, avec un ruban entre eux : de toutes les couleurs quand la personne parle, bleu quand c'est Bob.
// Elle s'allume dans Paramètres, En cuisine (S.at.voix), où chaque option a son interrupteur.
// La voix écrit et demande. Elle ne donne jamais d'accord : une commande ou un fichier se valide toujours d'un clic.
import { L, REGION } from './langue.js';
import { ic } from './images.js';
import { esc, nu } from './texte.js';
import { phrase } from './reglages.js';
import { actionsVoix } from './actions-voix.js';
import { attend as accord, Coupe, force as mesure, phrases, recit, vraie } from './voix-coupe.js';

const dessin = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I = {
  mic: dessin('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21"/>'), pause: dessin('<path d="M9 5v14M15 5v14"/>'), suite: dessin('<path d="M8 5l11 7-11 7Z"/>'), ok: dessin('<path d="M5 12.500l4.500 4.500L19 7.500"/>'),
  tel: dessin('<path d="M5 4h3.500l1.800 4.500-2.300 1.500a11 11 0 0 0 6 6l1.500-2.300L20 15.500V19a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2Z"/>'), hp: dessin('<path d="M4 9.500v5h3.500l4.500 4v-13l-4.500 4ZM15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>'),
  yap: dessin('<path d="M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4"/>'), muet: dessin('<path d="M4 9.500v5h3.500l4.500 4v-13l-4.500 4ZM16 9.500l5 5M21 9.500l-5 5"/>'),
};
// ---------- Le ruban ----------
const MULTI = ['#353799', '#336cc7', '#57aeb1', '#9db98a', '#c9bd84', '#c97f95', '#7d58c9', '#3c9c96', '#205a7b'], BLEU = ['#24408f', '#336cc7', '#5a93d8', '#8ab8ff', '#4a7bd0', '#2f55b4', '#4287c6', '#79aee6', '#29479a'];
const meler = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const LARGE = 40;
/** Dessine le ruban debout, de `a` à `b`. `voix(t)` : la force de la voix à l'instant t ; `vif` : 0 à 1 ; `bob` : 0, la personne, à 1, Bob. */
const ruban = (c, H, a, b, t, voix, vif, bob) => {
  const r = 2, w = b - a; if (c.width !== LARGE * r || c.height !== Math.round(H * r)) { c.width = LARGE * r; c.height = Math.round(H * r); c.style.height = H + 'px'; }
  const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, c.width, c.height); if (w < 20) return;
  x.setTransform(0, r, r, 0, 0, a * r);
  // La voix part du milieu et gagne les deux bouts.
  const y = px => { const u = px / w, bord = Math.sin(Math.PI * Math.min(1, u)) ** .6, d = Math.sqrt(((u - .5) * w) ** 2 + 500), n = voix(t - d / 900); return LARGE / 2 + bord * (6.5 * n * (.6 * Math.sin(d / 24 - t * 10) + .4 * Math.sin(d / 57 - t * 6.1 + 1)) + 3.25 * Math.sin(u * 4.4 - t * .8) + 1.43 * Math.sin(u * 9 + t * .5)); };
  const T = MULTI.map((m, i) => meler(m, BLEU[i], bob)), g0 = -((t * .035) % 1) * w * 1.6, g = x.createLinearGradient(g0, 0, g0 + 3.2 * w, 0); [...T, ...T, T[0]].forEach((k, i, l) => g.addColorStop(i / (l.length - 1), k));
  const p = new Path2D(); for (let px = 0; px <= w; px += 2) p[px ? 'lineTo' : 'moveTo'](px, y(px));
  x.strokeStyle = g; x.lineCap = x.lineJoin = 'round';
  for (const [flou, alpha, trait] of [[20, .34, 26], [8, .42, 9], [0, 1, 2]]) { x.filter = flou ? `blur(${flou}px)` : 'none'; x.globalAlpha = alpha * vif; x.lineWidth = trait; x.stroke(p); }
  x.strokeStyle = '#fff'; x.globalAlpha = .22 * vif; x.lineWidth = .9; x.stroke(p);
  x.globalAlpha = 1; x.globalCompositeOperation = 'destination-in'; const m = x.createLinearGradient(0, 0, w, 0), f = Math.min(.3, 34 / w); m.addColorStop(0, '#0000'); m.addColorStop(f, '#000'); m.addColorStop(1 - f, '#000'); m.addColorStop(1, '#0000'); x.fillStyle = m; x.fillRect(-w, -LARGE, 3 * w, 3 * LARGE);
};

export const voixWb = (o, E) => {
  const { $, D, toast, conv, draw, X } = o, H = document.documentElement;
  const barre = document.createElement('div'); barre.id = 'vx'; barre.hidden = true; barre.setAttribute('role', 'toolbar'); barre.setAttribute('aria-orientation', 'vertical'); barre.setAttribute('aria-label', L`Voix`);
  barre.innerHTML = '<canvas aria-hidden="true"></canvas><i class="mes"></i><i class="mes"></i><div></div>'; document.body.append(barre);
  const toile = barre.firstChild, [mesT, mesS] = barre.querySelectorAll('.mes'), boite = barre.lastChild;

  // mode : 'repos', 'yap' (la personne parle, le texte s'écrit), 'appel' (chacun son tour) ou 'lit' (Bob raconte).
  let mode = 'repos', pause = false, bob = false, pense = false, sansVoix = false, arret = false, fil = null, tour = 0;
  const commande = actionsVoix(o, E);
  let coupe = null, dits = [], file = Promise.resolve(), reste = 0, prise = null, ouvre = false;

  // ---------- Dessin ----------
  const b = (a, i, t, k = '', plus = '') => `<button data-a="vx:${a}"${k ? ` class="${k}"` : ''} aria-label="${t}" title="${t}"${plus}>${I[i]}</button>`;
  const reg = () => E.S.at || {};
  const ETATS = {
    repos: () => [b('yap', 'mic', L`Parler sans s’arrêter`), [reg().sansappel ? '' : b('appel', 'tel', L`Appeler Bob`), reg().sansraconte ? '' : b('lire', 'hp', L`Raconte-moi`), reg().sansyaps ? '' : b('boite', 'yap', L`Mes yaps`, '', ' aria-haspopup="dialog"')].filter(Boolean)],
    yap: () => [b('fin', 'mic', L`J’ai fini`, pause ? '' : 'vif', ' aria-pressed="true"'), [pause ? b('pause', 'suite', L`Continuer`) : b('pause', 'pause', L`Pause`), b('fin', 'ok', L`J’ai fini`, 'oui')]],
    appel: () => [bob || pense ? b('coupe', 'mic', L`Reprendre la parole`) : b('pause', 'mic', pause ? L`Rouvrir le micro` : L`Couper le micro`, pause ? '' : 'vif', ` aria-pressed="${!pause}"`),
      [bob || pense ? b('coupe', 'muet', L`Couper Bob`, 'bleu') : b('sansvoix', 'muet', sansVoix ? L`Laisser Bob parler` : L`Bob répond sans parler`, sansVoix ? 'bleu' : '', ` aria-pressed="${sansVoix}"`), b('raccroche', 'tel', L`Raccrocher`, 'non')]],
    lit: () => [b('coupe', 'hp', L`Terminer`, 'bleu', ' aria-pressed="true"'), [pause ? b('pause', 'suite', L`Continuer`) : b('pause', 'pause', L`Pause`), b('coupe', 'ok', L`Terminer`)]],
  };
  let vu = '';
  const peindre = () => {
    const [haut, bas] = ETATS[mode](), h = haut + '<i></i>' + bas.join('');
    if (h !== vu) {
      // Le bouton remplacé rend sa place au clavier : on peut enchaîner sans la souris.
      const l = [...boite.querySelectorAll('button')], n = l.indexOf(document.activeElement); vu = h; boite.innerHTML = h;
      if (n >= 0) { const m = boite.querySelectorAll('button'); m[Math.min(n, m.length - 1)].focus({ preventScroll: true }); }
    }
    barre.dataset.mode = mode; animer();
  };

  // Où elle se pose : sous la barre du haut, qu'elle ne coupe jamais, au bord gauche de la zone d'écriture, et jusqu'au-dessus d'elle quand tout est ouvert.
  const ECART = 12, MIN = 156, BAS = 162;
  let haute = 0;
  const la = () => o.wb() && reg().voix && o.pc() && o.enregistre && E.S.dic !== 'non' && ['chat', 'home'].includes(E.S.v);
  const placer = () => {
    const sc = la() && $('main .sc'), z = sc && sc.getBoundingClientRect();
    H.classList.remove('vxs');
    if (!z || z.width < 340) return cacher();
    barre.hidden = false;   // avant de mesurer : une barre cachée n'a pas de taille
    const y = Math.round(Math.max($('main .top')?.getBoundingClientRect().bottom || 40, z.top)) + ECART, x = z.left + 32, say = E.S.v === 'chat' && $('.say')?.getBoundingClientRect(), t = $('#atb')?.offsetHeight || mesT.offsetHeight;
    // La même taille que les sections soient ouvertes ou fermées. Une longue dictée agrandit la zone d'écriture : la barre lui laisse la place.
    const place = innerHeight - t - BAS - (mesS.offsetHeight - 56) - y - ECART; if (place < MIN) return cacher();
    haute = Math.round(Math.max($('#toast').hidden ? MIN : MIN - 48, Math.min(place, say ? say.top - y - ECART - (o.rep?.besoin() || 0) : place)));
    H.classList.add('vx'); barre.style.cssText = `left:${x}px;top:${y}px;height:${haute}px`;
    // Le texte ne se décale que là où il passerait dessous.
    const e = [...sc.querySelectorAll('.wrap,.ex,.ouv .saisie,.ouv h1,h1')].find(e => e.offsetWidth); if (e && e.getBoundingClientRect().left < x + LARGE + 24) H.classList.add('vxs');
    if (say) oeil.observe($('.say'), { box: 'border-box' });
    if (mode === 'appel' && fil && (E.S.v !== 'chat' || E.S.conv !== fil)) raccrocher();
    peindre();
  };
  const oeil = new ResizeObserver(() => { if (!barre.hidden) placer(); });
  // Jamais de micro ouvert sans la barre pour le dire : sur un autre écran, tout s'arrête.
  const cacher = () => { oeil.disconnect(); barre.hidden = true; H.classList.remove('vx'); if (mode === 'yap') finir(); else if (mode === 'appel') raccrocher(); else if (mode === 'lit') taire(); };
  addEventListener('resize', placer);

  // ---------- Mouvement : le ruban suit la voix en direct ----------
  const niv = new Float32Array(120); let nt = 0, cible = 0, dernier = 0, vif = .45, bleu = 0, fond = 0, image = 0, battement = 0;
  const voixA = t => niv[Math.max(0, Math.round(t * 60)) % 120], doucement = () => E.S.calme || matchMedia('(prefers-reduced-motion:reduce)').matches;
  // La voix de l'ordinateur ne se mesure pas : le ruban bat à chaque mot qu'elle annonce, et entre deux.
  const parole = t => Math.max(.12, Math.max(0, Math.sin(t * 27)) ** 1.3 * (.55 + .25 * Math.sin(t * 1.7)) * (t - battement < .5 ? 1 : .7));
  const pas = ms => {
    image = 0; if (barre.hidden) return;
    const t = ms / 1000, dt = Math.min(.1, t - dernier || .016), k = 1 - Math.exp(-dt * 7); dernier = t;
    const parle = bob && !pause, actif = mode !== 'repos' && !pause, force = actif && !pense ? parle ? parole(t) : cible : 0;
    for (const n = Math.floor(t * 60); nt < n; nt++) { if (n - nt > 120) nt = n - 120; const avant = niv[(nt + 119) % 120]; niv[nt % 120] = avant + (force - avant) * (force > avant ? .45 : .14); }
    const v = actif ? pense ? .7 : 1 : .45, c = bob || pense || mode === 'lit' ? 1 : 0, bas = haute - 36 * ETATS[mode]()[1].length - 8;
    vif += (v - vif) * k; bleu += (c - bleu) * k; fond = fond && !doucement() ? fond + (bas - fond) * k : bas;
    ruban(toile, haute, 44, Math.min(fond, haute - 8), doucement() ? 1.3 : t, voixA, vif, Math.round(bleu * 40) / 40);
    if (actif && !doucement() || Math.abs(v - vif) > .01 || Math.abs(c - bleu) > .01 || Math.abs(bas - fond) > .5) animer(); else dernier = 0;
  };
  const animer = () => { image ||= requestAnimationFrame(pas); };

  // ---------- Le micro ----------
  const fermer = () => { const p = prise; prise = null; cible = 0; p?.flux.getTracks().forEach(t => t.stop()); p?.son?.close().catch(() => {}); };
  const ouvrir = async () => {
    const flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }), p = prise = { flux };
    try {
      p.son = new AudioContext({ sampleRate: 16000 }); await p.son.audioWorklet.addModule(new URL('voix-micro.js', import.meta.url));
      if (prise !== p) return;
      const n = new AudioWorkletNode(p.son, 'micro'); n.port.onmessage = e => { if (prise === p) entendre(e.data); };
      p.son.createMediaStreamSource(flux).connect(n).connect(p.son.destination);   // sans la sortie, le fil du son s'arrête ; il n'y envoie que du silence
      flux.getAudioTracks()[0].onended = () => { if (prise === p) { toast(L`Le micro n’est plus branché.`); arreter(); } };
    } catch (e) { fermer(); flux.getTracks().forEach(t => t.stop()); throw e; }
  };
  const entendre = bloc => {
    // Pendant que Bob réfléchit ou parle, et devant une fenêtre qui demande un choix, rien n'est écouté.
    if (pause || mode === 'appel' && (bob || pense || D.open)) { cible = 0; coupe.vider(); return; }
    cible = Math.min(1, Math.max(0, (mesure(bloc) - coupe.seuil * .5) * 9)) ** .7;
    const m = coupe.pousse(bloc); if (m) morceau(m);
  };
  // Une IA de cet appareil et l'écoute ne tiennent pas ensemble en mémoire : on attend qu'elle ait fini de répondre.
  const libre = async () => { while (E.travail && !o.mod()?.serveur) await new Promise(ok => setTimeout(ok, 300)); };
  // Un yap sur un appareil lent : les phrases qui se suivent de près, en attente, s'écrivent d'un seul passage. Après une vraie pause
  // (une seconde et demie), une phrase reste à part : c'est là qu'on dit « Bob, … ».
  const attente = [];
  const morceau = son => {
    const t0 = tour, m = mode, l = dits, moi = { son, l, fin: performance.now(), dur: son.length / 16 }; reste++; if (m === 'appel') { pense = true; peindre(); } else attente.push(moi);
    file = file.then(async () => {
      if (t0 !== tour) return;
      await libre();
      if (m === 'yap') {
        await o.ecouteLibre?.(); const i = attente.indexOf(moi); if (i < 0) return; let k = i + 1, n = son.length;
        while (k < attente.length && attente[k].l === l && attente[k].fin - attente[k].dur - attente[k - 1].fin < 1500 && n + attente[k].son.length <= 28 * 16000) n += attente[k++].son.length;
        const pris = attente.splice(0, k).slice(i); if (pris.length > 1) { son = new Float32Array(n); let j = 0; for (const x of pris) { son.set(x.son, j); j += x.son.length; } }
      }
      const t = o.entendu(vraie(await o.dicter(son, undefined, true)));
      if (t0 !== tour) return;
      // « Bob, … » commande l'application. En appel, une nouvelle session devient celle de l'appel, et Bob répond en un mot.
      if (t) {
        const f0 = fil; if (m === 'appel') fil = null; const r = await commande(t);
        if (r) { if (m === 'appel' && mode === 'appel') { fil = E.S.v === 'chat' ? E.S.conv : null; pense = E.occupe(fil); if (typeof r === 'string' && !sansVoix && !pense) parler(r).then(() => { if (mode === 'appel') { coupe.vider(); peindre(); } }); else peindre(); } return; }
        if (m === 'appel') fil = f0; if (t0 !== tour) return;
      }
      if (m === 'yap') { if (t) { l.push(t); ecrire(t); } } else if (t) envoyer(t); else { pense = false; peindre(); }
    }).catch(e => { if (t0 !== tour) return; console.error(e); if (e.message !== 'annule') toast(e.dit || L`La dictée n’a pas marché. Réessayez.`); arreter(true); tour++; }).finally(() => { reste--; });
  };
  /** Ce qui est dit arrive au bout de ce qui est déjà écrit. Rien ne part : la personne relit et envoie. */
  const ecrire = t => {
    const z = $('#say'), v = z ? z.value : E.brouillon, n = v + (v && !/\s$/.test(v) ? ' ' : '') + t; if (!z) { E.brouillon = n; return; }
    const [a, f] = [z.selectionStart, z.selectionEnd], bout = a === v.length; z.value = n; z.dispatchEvent(new Event('input', { bubbles: true }));
    if (document.activeElement === z) z.setSelectionRange(bout ? n.length : a, bout ? n.length : f); z.scrollTop = z.scrollHeight;
  };
  /** Prêt à écouter ? La première fois, l'écoute s'installe (elle demande avant) ; la personne touche ensuite le bouton une nouvelle fois. */
  const pret = async () => {
    const m = o.dicManque(); if (!m) return true;
    if (m !== 'installer') { toast(m); return false; }
    try { await libre(); await o.dicter(new Float32Array(16000), undefined, true); toast(L`Bob est prêt à vous écouter.`); } catch (e) { if (e.message === 'annule') $('#toast').hidden = true; else { console.error(e); toast(e.dit || L`La dictée n’a pas marché. Réessayez.`); } }
    return false;
  };
  const commencer = async m => {
    if (mode !== 'repos' || ouvre || barre.hidden) return; ouvre = true;
    try {
      if (m === 'appel' && o.besoin() || !await pret()) return;
      o.hush(); o.chauffer?.(); coupe = new Coupe(m === 'appel' ? { silence: 1.2 } : { silence: .6, long: 8 }); if (m === 'yap') dits = [];
      // Le texte d'un yap qui vient de finir s'écrit encore : le suivant attend son tour dans la même file.
      await ouvrir(); mode = m; pause = bob = pense = false; fil = m === 'appel' && E.S.v === 'chat' ? E.S.conv : null;
      if (barre.hidden) return arreter(true); peindre(); o.annoncer(m === 'appel' ? L`Bob vous écoute. Parlez, il répond quand vous vous arrêtez.` : L`Bob écoute. Parlez sans vous arrêter.`);
      // La voix de l'ordinateur met un instant à donner sa liste : on la demande avant d'en avoir besoin.
      try { speechSynthesis.getVoices(); } catch {}
    } catch (e) { console.error(e); fermer(); toast(o.ditMicro(e)); peindre(); } finally { ouvre = false; }
  };
  const arreter = panne => mode === 'appel' ? raccrocher() : mode === 'yap' ? finir(panne) : taire();

  // ---------- Yap ----------
  const finir = panne => {
    if (mode !== 'yap') return;
    const m = coupe.finir(); fermer(); if (m) morceau(m); mode = 'repos'; pause = false; peindre();
    const l = dits, qui = E.S.cur; if (reste && panne !== true) o.fixe(L`J’écris la fin…`); const attendu = reste;
    file = file.then(() => {
      if (panne !== true && attendu && mode === 'repos') $('#toast').hidden = true;
      const t = l.join(' '); if (!t) return panne !== true && mode === 'repos' && toast(L`Je n’ai rien entendu.`);
      const s = E.S; if (!reg().sansyaps) s.yaps = [{ id: o.nid(), who: qui, t, le: Date.now() }, ...(s.yaps || []).filter(y => y.t !== t || y.who !== qui)].slice(0, 60); o.save();
      if (mode === 'repos' && !D.open) $('#say')?.focus();
    });
  };
  const miens = () => (E.S.yaps || []).filter(y => y.who === E.S.cur);
  const boiteYaps = () => {
    const quand = t => new Date(t).toLocaleString(REGION, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    o.dlg(`<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${L`Mes yaps`}</h1></div>${miens().map(y => `<div class="yp"><button data-a="vx:reprendre:${y.id}" title="${L`Remettre dans la zone d’écriture`}"><span>${esc(y.t)}</span><small>${esc(quand(y.le))}</small></button><button class="sq0" data-a="vx:oter:${y.id}" aria-label="${L`Supprimer`}" title="${L`Supprimer`}">${ic('del')}</button></div>`).join('') || `<p class="sous">${L`Touchez le micro et parlez sans vous arrêter. Chaque yap est gardé ici, sur cet appareil.`}</p>`}`, 'feuille');
  };

  // ---------- Appel ----------
  const raccrocher = () => { if (mode !== 'appel') return; tour++; lecture++; fermer(); mode = 'repos'; pause = bob = pense = false; fil = null; o.hush(); peindre(); o.annoncer(L`Appel terminé.`); };
  const envoyer = t => {
    // Une réponse encore en cours, demandée au clavier : ce qui vient d'être dit attend dans la zone d'écriture.
    if (E.busy || D.open) { pense = false; ecrire(t); return peindre(); }
    if (o.besoin()) return raccrocher();
    const garde = E.brouillon; E.brouillon = '';
    if (E.S.v !== 'chat') { fil = null; o.entamer('code'); }
    fil = E.S.conv; arret = false; const n = conv().ms.length; o.post(t); if (garde && !E.brouillon) { E.brouillon = garde; draw(1); }
    pense = conv()?.ms.length > n; peindre();   // rien n'est parti : une fenêtre demande un choix
  };
  /** Bob a fini de répondre. Vrai si l'appel s'en charge : il dit la réponse, puis écoute de nouveau. */
  const repondu = (c, g) => {
    if (mode !== 'appel' || c.id !== fil) return false;
    const t = g.e || sansVoix || arret ? '' : [nu(g.t).trim(), g.fait ? '' : accord(c)].filter(Boolean).join('\n');
    pense = false; if (t) parler(t).then(() => { if (mode === 'appel') { pense = !!E.busy; coupe.vider(); peindre(); } }); else peindre();
    return true;
  };

  // ---------- La voix de Bob ----------
  let lecture = 0;
  const parler = async t => {
    const n = ++lecture; bob = true; pause = false; peindre(); let muette = false;
    const fini = () => n !== lecture;
    try {
      o.hush(); for (let i = 0; i < 10 && !speechSynthesis.getVoices().length; i++) await new Promise(ok => setTimeout(ok, 100));
      muette = !speechSynthesis.getVoices().length;
      for (const p of muette ? [] : phrases(t)) {
        if (fini()) return;
        // Certaines voix ne disent jamais qu'elles ont fini : passé un temps large, on continue.
        const r = await new Promise(ok => {
          const u = phrase(p, E.S); let s = 0; const h = setInterval(() => { if (!pause && (s += .5) > 6 + p.length * .16) fin('long'); if (fini()) fin('coupe'); }, 500), fin = x => { clearInterval(h); ok(x); };
          u.onstart = u.onboundary = () => { battement = performance.now() / 1000; }; u.onend = () => fin(''); u.onerror = e => fin(/cancel|interrupt/.test(e.error) ? 'coupe' : 'panne'); speechSynthesis.speak(u);
        });
        if (r === 'long') o.hush(); if (r === 'panne') { muette = true; break; } if (r === 'coupe') break;
      }
    } catch (e) { console.error(e); muette = true; }
    if (fini()) return; bob = false; if (muette) toast(L`La lecture à voix haute n’est pas disponible ici.`);
  };
  const taire = () => { lecture++; bob = false; pause = false; try { speechSynthesis.resume(); } catch {} o.hush(); if (mode === 'lit') mode = 'repos'; if (coupe) coupe.vider(); peindre(); };
  const raconter = () => {
    if (mode !== 'repos' || barre.hidden) return;
    const c = E.S.v === 'chat' && conv()?.ms.length ? conv() : E.S.chats.filter(c => c.who === E.S.cur && !c.ar && c.ms.length).sort((a, b) => (b.ts || 0) - (a.ts || 0))[0];
    const t = E.busy && E.busy === c?.id ? L`Je travaille encore. Je vous raconte dès que j’ai fini.` : recit(c); if (!t) return toast(L`Rien à raconter pour l’instant.`);
    mode = 'lit'; const n = lecture + 1; parler(t).then(() => { if (mode === 'lit' && n === lecture) { mode = 'repos'; peindre(); } });
  };

  const FAIRE = {
    yap: () => commencer('yap'), fin: () => finir(), appel: () => commencer('appel'), raccroche: raccrocher, lire: raconter, boite: boiteYaps,
    pause() { pause = !pause; if (mode === 'lit') speechSynthesis[pause ? 'pause' : 'resume'](); else if (pause) { const m = mode === 'yap' ? coupe.finir() : coupe.vider(); if (m) morceau(m); } peindre(); },
    coupe() { if (pense && !bob) { if (E.busy === fil) { arret = true; X.stop(); } else { tour++; pense = false; peindre(); } } else taire(); },
    sansvoix() { sansVoix = !sansVoix; peindre(); },
    reprendre(id) { const y = miens().find(y => y.id == id); if (!y) return; o.shut(); ecrire(y.t); $('#say')?.focus(); },
    oter(id) { const l = E.S.yaps; E.S.yaps = l.filter(y => y.id != id); o.save(); boiteYaps(); toast(L`Yap supprimé`, () => { E.S.yaps = l; o.save(); if (D.open) boiteYaps(); }); },
  };
  return { placer, repondu, montree: () => !barre.hidden, enAppel: c => mode === 'appel' && c === fil, actions: { vx: (a, x) => FAIRE[a]?.(x), ordresvoix: () => commande('Bob, aide') },
    /** Le raccourci du clavier : commencer un yap, ou le finir. Faux si la barre n'est pas là. */
    dicter() { if (barre.hidden) return false; mode === 'yap' ? finir() : commencer('yap'); return true; }, faire: (a, sans) => { if (reg().voix && !reg()[sans]) { if (!barre.hidden) FAIRE[a](); } else toast(L`Cette option s’allume dans Paramètres, En cuisine.`, () => X.rg('labo'), L`Ouvrir`, 'toque'); } };
};
