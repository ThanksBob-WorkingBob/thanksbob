// Pièces jointes, photos, dictée et lecture à voix haute.
// Ce sont des actions de boutons (data-a). app.js les réunit dans X et leur passe `o`, ses fonctions,
// et `E`, ses variables qui changent (E.S : les données ; E.busy : la discussion qui répond…).
import { L, REGION } from './langue.js';
import { lire, sonDe, texteDe, wav } from './fichiers.js';
import { MAX_IMAGES, pieceEntiere } from './photo.js';
import { Coupe, force } from './voix-coupe.js';
import { microRate, parole, vraie } from './parole.js';
import { entend } from './pro.js';
import { bob } from './bob.js';
import { phrase } from './reglages.js';
import { dictionnaire, nettoyer, nu } from './texte.js';

export const actionsFichiers = (o, E) => { const { $, alerter, besoin, btn, choisir, conv, D, dlg, draw, fixe, hush, mod, post, Reco, shut, start, toast, transcrire, dicter, moteurDic, enligne, tu, X } = o;
  // Ce qui a été entendu, puis écrit comme la personne le veut (Paramètres, Voix et dictée).
  const entendu = t => { const p = E.S.people.find(p => p.id === E.S.cur) || {}; t = dictionnaire(t, p.dico); return p.net ? nettoyer(t) : t.trim(); }; o.entendu = entendu;
  const RIEN = () => L`Je n’ai rien entendu.`, RATE = () => L`La dictée n’a pas marché. Réessayez.`;
  /** Pourquoi le micro ne s'est pas ouvert. */
  const ditMicro = e => ({ absent: L`Aucun micro n’est branché à cet appareil.`, refuse: L`Autorisez le micro pour dicter.`, pris: L`Le micro est utilisé par une autre application.`, page: L`Le micro n’est permis que sur une adresse sûre (https).` })[microRate(e, isSecureContext)] || L`Le micro n’est pas disponible.`; o.ditMicro = ditMicro;
  /** Ce qui a été dicté se pose au bout de la zone d'écriture, sans partir. */
  const poser = (t, a) => {
    if (!$('#say')) { if (E.S.v !== 'chat') o.entamer(a); E.brouillon = (E.brouillon ? E.brouillon + ' ' : '') + t; draw(1); return $('#say')?.focus(); }
    const z = $('#say'), v = z.value; z.value = v + (v && !/\s$/.test(v) ? ' ' : '') + t; z.dispatchEvent(new Event('input', { bubbles: true })); z.focus(); z.scrollTop = z.scrollHeight;
  };
  let garde = null, ouvre = false;
  /** Le texte d'une dictée : il part s'il est court et sûr ; long, ou douteux, il attend dans la zone d'écriture. Une panne garde l'enregistrement. */
  const rendre = async (x, a, oral) => {
    try {
      if (x.rate) throw x.rate;
      let t = x.texte, doute = x.doute;
      if (t == null) { const i = {}; t = x.son && parole(x.son).parle ? await dicter(x.son.slice(), undefined, false, i) : ''; doute = i.doute; x.lent = i.lent && x.son.length < 15 * 16000; }
      $('#toast').hidden = true; garde = null; t = entendu(vraie(t));
      if (!t) return toast(RIEN());
      if (doute || x.son.length > 20 * 16000) { if (conv()) conv().oral = false; poser(t, a); return toast(L`Relisez avant d’envoyer.`); }
      if (E.S.v !== 'chat') o.entamer(a); conv().oral = !!oral; post(t);
      // Un appareil qui peine : on le dit une seule fois, avec de quoi aller plus vite.
      if (x.lent && !localStorage.getItem('thanksbob-voix-lent')) { localStorage.setItem('thanksbob-voix-lent', 1); toast(L`Cet appareil met du temps à écrire ce que vous dites.`, () => { E.S.dicm = 'tiny'; o.save(); toast(L`La dictée « Éclair » s’installera à la prochaine dictée.`); }, L`Passer à « Éclair »`); }
    } catch (e) {
      if (e.message === 'annule') return $('#toast').hidden = true;
      console.error(e); if (!x.son) return toast(e.dit || RATE());
      garde = { son: x.son, a, oral }; toast((e.dit || L`La dictée n’a pas marché.`) + ' ' + L`Votre enregistrement est gardé.`, () => X.redit(), L`Réessayer`);
    }
  };
  /** Une prise de son. Pendant qu'on parle, chaque phrase finie part déjà à l'écoute : à « Terminé », il ne reste que la fin.
   *  `entier` : un service en ligne reçoit l'enregistrement d'un seul tenant. */
  const prise = (oral, entier) => {
    const blocs = [], l = [], enr = [], coupe = new Coupe({ silence: .9, long: 10 }); let flux, ctx, m, finEnr, fini = false, annule = false, rate = null, doute = false, lent = false, file = Promise.resolve(), t0 = 0, h = 0, fort = 0;
    const couper = () => { clearInterval(h); flux?.getTracks().forEach(t => t.stop()); ctx?.close().catch(() => {}); ctx = null; };
    // Les phrases finies pendant que l'écoute travaillait partent ensemble, d'un seul passage : c'est plus rapide et mieux entendu.
    let retenu = null; const attente = [], joindre = l => { const s = new Float32Array(l.reduce((n, b) => n + b.length, 0)); let i = 0; for (const b of l) { s.set(b, i); i += b.length; } return s; };
    const morceau = s => { if (!parole(s).parle) return; attente.push(s); file = file.then(async () => { await o.ecouteLibre?.(); if (!attente.length || annule || rate) return; let n = retenu?.length || 0, k = 0; while (k < attente.length && (!k || n + attente[k].length <= 28 * 16000)) n += attente[k++].length; const repris = !!retenu, s = joindre([...repris ? [retenu] : [], ...attente.splice(0, k)]); retenu = null;
      const i = {}, t = vraie(await dicter(s.slice(), undefined, true, i)); lent ||= !!i.lent;
      // Un mot seul, que le moteur n'a pas su écrire : il sera réentendu avec la phrase qui suit, au lieu d'être perdu.
      if (!t) { if (!repris && s.length < 6 * 16000) retenu = s; return; } l.push(t); doute ||= !!i.doute; const p = document.getElementById('ouï'); if (p && !fini) p.textContent = l.join(' '); }).catch(e => { rate = e; }); };
    const entendre = b => { if (fini || annule) return; blocs.push(b); fort = Math.max(fort, force(b)); if (!entier) { const s = coupe.pousse(b); if (s) morceau(s); } };
    // Le niveau du micro et le temps qui passe : on voit que Bob entend.
    const tic = () => { const n = document.querySelector('#dlg .niv i'), d = document.getElementById('dur'), s = Math.floor((Date.now() - t0) / 1000); if (n) n.style.width = Math.round(Math.max(0, Math.min(1, (20 * Math.log10(fort + 1e-6) + 60) / 50)) * 100) + '%'; if (d) d.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); fort = 0; };
    const pret = (async () => {
      if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('micro'), { name: 'NotFoundError' });
      flux = await navigator.mediaDevices.getUserMedia({ audio: true }); if (annule) return couper();
      try {
        ctx = new AudioContext({ sampleRate: 16000 }); await ctx.audioWorklet.addModule(new URL('voix-micro.js', import.meta.url));
        const n = new AudioWorkletNode(ctx, 'micro'); n.port.onmessage = e => entendre(e.data); ctx.createMediaStreamSource(flux).connect(n).connect(ctx.destination);
      } catch (e) {
        // Sans ce fil du son, l'enregistrement se fait d'un bloc et s'écrit à la fin.
        ctx?.close().catch(() => {}); ctx = null; m = new MediaRecorder(flux); m.ondataavailable = e => enr.push(e.data); finEnr = new Promise(ok => { m.onstop = () => ok(new Blob(enr, { type: m.mimeType })); }); m.start();
      }
      if (annule) return couper();
      flux.getAudioTracks()[0].onended = () => { if (!fini && !annule) { toast(L`Le micro n’est plus branché.`); X.muet(); } };
      t0 = Date.now(); h = setInterval(tic, 100); const p = document.getElementById('ouï'); if (p) p.textContent = tu() ? L`Parle, puis touche Terminé.` : L`Parlez, puis touchez Terminé.`;
    })();
    pret.catch(() => {});
    const r = { oral, pret, stop() {}, abort() { annule = true; if (m && m.state !== 'inactive') m.stop(); couper(); if (E.ecoute === r) E.ecoute = null; },
      /** Arrête d'écouter et rend { son, texte, doute, rate } ; `texte` manque quand tout reste à écrire. */
      async ici() {
        await pret; fini = true;
        if (m) { if (m.state !== 'inactive') m.stop(); const b = await finEnr; couper(); return { son: await sonDe(new Uint8Array(await b.arrayBuffer())) || new Float32Array(0) }; }
        couper(); const son = joindre(blocs);
        if (entier) return { son };
        const s = coupe.finir(); if (s) morceau(s); await file;
        return { son, texte: l.join(' '), doute, rate, lent };
      } };
    return r;
  };
  const cote = () => { const n = o.wb() && +E.S.at?.img; return n || 1568; };   // réduite encore à l'envoi pour une IA de cet appareil (app.js)
  return {
  hear(i, oral) { try { if (speechSynthesis.speaking) { conv().oral = false; return hush(); } const u = phrase(nu(conv().ms[i].t), E.S); const c = conv(); if (oral === true) u.onend = () => { if (c.oral && !E.busy && !D.open && E.S.v === 'chat' && E.S.conv === c.id) X.mic(c.a, true); }; u.onerror = e => { if (!/cancel|interrupt/.test(e.error)) toast(L`La lecture à voix haute n’est pas disponible ici.`); }; speechSynthesis.speak(u); } catch { toast(L`La lecture à voix haute n’est pas disponible ici.`); } },
  parler() { if (!E.busy && !besoin()) X.mic('ask', true); },
  joindre() { shut(); choisir(); },
  photo() { shut(); choisir(true); },
  oter() { E.piece = null; draw(1); },
  async fichier(l) {
    // Avec la file d'attente, un fichier se joint aussi pendant une réponse, sauf si l'IA de cet appareil est au travail.
    const pris = E.busy && !(o.wb() && E.S.at?.relance !== 'non' && mod()?.serveur);
    if (E.lecture || pris) return toast(pris ? L`Attendez la fin de la réponse.` : L`Un fichier est déjà en cours de lecture.`);
    if (!l.length) return;
    E.lecture = true;
    const lus = [], ims = [], dits = [], dire = t => { if (t && !dits.includes(t)) dits.push(t); }, avant = pieceEntiere(E.piece), x = mod();
    let parle = false, son = '';
    // L'enregistrement part tel quel à l'IA si elle sait l'écouter et si la personne l'a choisi : dix minutes au plus, un seul.
    const brut = async s => { if (!son && o.wb() && E.S.at?.audio && entend(mod()) && s.length <= 16000 * 600) { son = wav(s); return L`(enregistrement joint)`; } return transcrire(s); };
    // Une IA en ligne regarde l'image elle-même. Une IA de cet appareil lit mal les petites lettres : le texte est lu ici, si l'image en contient.
    const opt = { photos: 1, ocr: !!x && !x.serveur };
    try {
      if (l.length > MAX_IMAGES) dire(L`${MAX_IMAGES} fichiers au plus à la fois : les autres n’ont pas été lus.`);
      for (const f of l.slice(0, MAX_IMAGES)) {
        const dit = E.partira ? t => t + ' ' + L`Le message partira ensuite.` : t => t;
        fixe(dit(L`Lecture de ${f.name}`));
        try {
          const d = await lire(f, cote(), brut, { ...opt, page: (n, m) => { if (m > 5) fixe(dit(L`Lecture de ${f.name} : page ${n} sur ${m}`)); } });
          if (d.texte?.trim()) { lus.push([f.name, d.texte.trim()]); parle ||= d.parle; }
          (d.images || []).forEach(b => ims.push({ nom: f.name, b, lu: d.lu || '' }));
          if (d.coupe) dire(L`${f.name} : pages 1 à ${d.coupe[0]} sur ${d.coupe[1]} jointes.`);
          if (!d.texte?.trim() && !d.images?.length) throw new Error('vide');
        } catch (e) { console.error(e); const n = f.name, m = e.message; if (m !== 'annule') dire(m === 'ancien' ? L`${n} est un ancien format. Enregistrez-le en PDF, .docx ou .xlsx.` : m === 'taille' ? L`${n} dépasse 600 Mo.` : m === 'muet' ? L`Aucune parole trouvée dans ${n}.` : m === 'zero' ? L`${n} est vide.`
          : m === 'mdp' ? L`${n} est protégé par un mot de passe. Enregistrez une copie sans mot de passe, puis joignez-la.` : m === 'abime' ? L`${n} est abîmé ou incomplet. Ouvrez-le sur votre appareil, puis enregistrez-le de nouveau.` : m === 'tiff' ? L`${n} est au format TIFF. Enregistrez l’image en PNG ou en JPEG.`
          : m === 'vide' ? L`${n} ne contient ni texte ni image à lire.` : m.startsWith('voix') ? L`L’écoute s’est arrêtée. Vérifiez votre connexion et réessayez.` : L`${n} ne peut pas être lu.`); }
      }
    } finally { E.lecture = false; }
    $('#toast').hidden = true;
    const envoyer = E.partira; E.partira = false;
    if (lus.length || ims.length) {
      const docs = [...avant.docs, ...lus], tout = [...avant.images, ...ims], noms = new Set([...docs.map(d => d[0]), ...tout.map(y => y.nom)]);
      if (tout.length > MAX_IMAGES) dire(L`${MAX_IMAGES} images au plus par message : les autres n’ont pas été jointes.`);
      const images = tout.slice(0, MAX_IMAGES), p = { nom: noms.size > 1 ? L`${noms.size} fichiers` : [...noms][0], parle: parle || avant.parle, docs, images, texte: docs.map(d => d[1]).join('\n\n'), ...images[0] ? { image: images[0].b } : {}, ...son || avant.son ? { son: son || avant.son } : {} };
      // Depuis l'accueil de Working Bob, le dépôt choisi au-dessus de la saisie reste celui de la discussion.
      if (E.S.v !== 'chat') o.wb() ? o.entamer('doc') : start('doc');
      E.piece = p; draw(1); $('#say')?.focus();
      if (envoyer && !dits.length) return X.send();
    }
    if (dits.length) toast(dits.slice(0, 3).join(' '));
  },
  /** L'IA choisie ne voit pas : la même demande part avec une autre, message et image compris. */
  voiravec(id) { shut(); o.me().model = id; X.send(); },
  /** Seulement le texte des images, lu sur cet appareil. */
  async voirtexte() {
    shut(); const p = E.piece = { ...E.piece, ...pieceEntiere(E.piece) }; if (E.lecture) return; E.lecture = true;
    try { for (const y of p.images) { fixe(L`Lecture de ${y.nom}`); y.lu ||= await texteDe(y.b); } } finally { E.lecture = false; $('#toast').hidden = true; }
    if (!p.images.some(y => y.lu)) return toast(L`Aucun texte lisible dans l’image.`);
    p.seul = 1; X.send();
  },
  /** La personne sait que cette IA voit les images : c'est retenu. */
  voirforce(id) { (E.S.sansvue ||= {})[id] = 0; shut(); X.send(); },
  mic(a, oral = false) {
    if (E.busy) return;
    if (E.S.dic === 'non') return toast(L`La dictée est désactivée. Réactivez-la dans Paramètres, Voix et dictée.`);
    if (moteurDic()) return X.micici(a, oral);
    const r = E.ecoute = new Reco(); let t = '';
    r.oral = oral; r.lang = REGION; r.interimResults = true; r.continuous = true;
    dlg(`${bob('grand listen')}<h1 id="dt">${tu() ? L`Je t’écoute` : L`Je vous écoute`}</h1><p id="ouï" aria-live="polite">${tu() ? L`Parle, puis touche Terminé.` : L`Parlez, puis touchez Terminé.`}</p><p class="soft">${L`La voix est transcrite par votre navigateur, qui peut l’envoyer à son éditeur.`}</p>${btn('dit:' + a, L`Terminé`)}${btn('muet', L`Annuler`, 'alt')}`);
    r.onresult = e => { t = [...e.results].map(x => x[0].transcript).join(' '); const p = document.getElementById('ouï'); if (p) p.textContent = t; r.dit = t; };
    r.onerror = e => { if (e.error === 'no-speech' || e.error === 'aborted') return; r.panne = e.error; E.ecoute = null; shut(); /network|service-not-allowed|language-not-supported/.test(e.error) ? X.dicici(a, L`La dictée du navigateur ne marche pas ici.`) : toast(e.error === 'not-allowed' ? L`Autorisez le micro dans votre navigateur.` : e.error === 'audio-capture' ? L`Aucun micro n’est branché à cet appareil.` : L`Le micro n’est pas disponible.`); };
    try { r.start(); } catch { E.ecoute = null; shut(); X.dicici(a, L`La dictée du navigateur ne marche pas ici.`); }
  },
  muet() { if (conv()) conv().oral = false; E.ecoute?.abort(); E.ecoute = null; shut(); },
  async micici(a, oral) {
    // Un seul micro à la fois : un deuxième appui, même très rapide, ne fait rien.
    if (ouvre || E.ecoute?.ici && D.open) return; ouvre = true;
    try {
      const k = moteurDic();
      // La première fois, la dictée s'installe avant d'écouter : rien de ce qui est dit ne peut se perdre.
      if (!enligne[k] && o.dicManque() === 'installer') {
        try { await dicter(null); } catch (e) { if (e.message === 'annule') $('#toast').hidden = true; else { console.error(e); toast(e.dit || RATE()); } return; }
        $('#toast').hidden = true; if (D.open || E.busy) return toast(L`Bob est prêt à vous écouter.`);
      } else o.chauffer?.();
      const r = E.ecoute = prise(oral, !!enligne[k]);
      dlg(`${bob('grand listen')}<h1 id="dt">${tu() ? L`Je t’écoute` : L`Je vous écoute`}</h1><p id="ouï" aria-live="polite">${L`J’ouvre le micro…`}</p><div class="niv" aria-hidden="true"><i></i></div><p class="soft"><span id="dur">0:00</span> · ${enligne[k] ? L`${enligne[k].n} reçoit l’enregistrement et le transcrit.` : L`Votre voix reste sur cet appareil.`}</p>${btn('dit:' + a, L`Terminé`)}${btn('muet', L`Annuler`, 'alt')}`);
      r.pret.catch(e => { if (E.ecoute !== r) return; if (!microRate(e, isSecureContext)) console.error(e); E.ecoute = null; r.abort(); shut(); toast(ditMicro(e)); });
    } finally { ouvre = false; }
  },
  async ditici(r, a) {
    E.ecoute = null; const p = r.ici().catch(e => ({ rate: e })); shut();
    if (besoin()) return r.abort();
    fixe(L`J’écris…`); const x = await p; if (x.rate && !x.son) { console.error(x.rate); return toast(ditMicro(x.rate)); }
    return rendre(x, a, r.oral);
  },
  /** « Réessayer » : l'enregistrement gardé se transcrit de nouveau, sans reparler. */
  redit() { const g = garde; if (!g || E.busy) return; garde = null; return rendre({ son: g.son }, g.a, g.oral); },
  /** Le navigateur n'a rien entendu, ou sa dictée ne marche pas : la dictée de cet appareil se propose, d'un bouton, et le choix est retenu. */
  dicici(a, t) { if (!o.enregistre) return toast(t); toast(t, () => { E.S.dic = 'ici'; o.save(); X.mic(a); }, L`Dicter sur cet appareil`); },
  dit(a) { if (E.ecoute?.ici) return X.ditici(E.ecoute, a); const r = E.ecoute; r?.stop(); shut(); setTimeout(() => { const t = entendu(vraie(r?.dit || '')); E.ecoute = null; if (!t) return r?.panne ? 0 : X.dicici(a, RIEN()); if (alerter(t) || besoin()) return; if (E.S.v !== 'chat') o.entamer(a); conv().oral = !!r.oral; post(t); }, 500); },
}; };
