// Pièces jointes, photos, dictée et lecture à voix haute.
// Ce sont des actions de boutons (data-a). app.js les réunit dans X et leur passe `o`, ses fonctions,
// et `E`, ses variables qui changent (E.S : les données ; E.busy : la discussion qui répond…).
import { L, REGION } from './langue.js';
import { lire, wav } from './fichiers.js';
import { entend } from './pro.js';
import { bob } from './bob.js';
import { phrase } from './reglages.js';
import { dictionnaire, nettoyer, nu } from './texte.js';

export const actionsFichiers = (o, E) => { const { $, alerter, besoin, btn, choisir, conv, D, dlg, draw, fixe, hush, mod, post, Reco, shut, start, toast, transcrire, dicter, moteurDic, enligne, tu, X } = o;
  // Ce qui a été entendu, puis écrit comme la personne le veut (Paramètres, Voix et dictée).
  const entendu = t => { const p = E.S.people.find(p => p.id === E.S.cur) || {}; t = dictionnaire(t, p.dico); return p.net ? nettoyer(t) : t.trim(); }; o.entendu = entendu;
  const cote = () => { const n = o.wb() && +E.S.at?.img; return n || (E.puce && E.S.gpu || mod()?.serveur ? 1280 : 320); };
  return {
  hear(i, oral) { try { if (speechSynthesis.speaking) { conv().oral = false; return hush(); } const u = phrase(nu(conv().ms[i].t), E.S); const c = conv(); if (oral === true) u.onend = () => { if (c.oral && !E.busy && !D.open && E.S.v === 'chat' && E.S.conv === c.id) X.mic(c.a, true); }; u.onerror = e => { if (!/cancel|interrupt/.test(e.error)) toast(L`La lecture à voix haute n’est pas disponible ici.`); }; speechSynthesis.speak(u); } catch { toast(L`La lecture à voix haute n’est pas disponible ici.`); } },
  parler() { if (!E.busy && !besoin()) X.mic('ask', true); },
  joindre() { shut(); choisir(); },
  photo() { shut(); choisir(true); },
  oter() { E.piece = null; draw(1); },
  async fichier(l) {
    if (E.lecture || E.busy) return toast(E.busy ? L`Attendez la fin de la réponse.` : L`Un fichier est déjà en cours de lecture.`);
    E.lecture = true;
    const lus = [], rates = [];
    let image, parle = false, son = '';
    // L'enregistrement part tel quel à l'IA si elle sait l'écouter et si la personne l'a choisi : dix minutes au plus, un seul.
    const brut = async s => { if (!son && o.wb() && E.S.at?.audio && entend(mod()) && s.length <= 16000 * 600) { son = wav(s); return L`(enregistrement joint)`; } return transcrire(s); };
    for (const f of l.slice(0, 10)) {
      fixe(L`Lecture de ${f.name}`);
      try {
        const d = await lire(f, cote(), brut);
        if (d.image) image ||= [f.name, d.image]; else if (d.texte?.trim()) { lus.push([f.name, d.texte.trim()]); parle ||= d.parle; } else throw new Error('vide');
        if (d.image && image[1] !== d.image) rates.push([f.name, 'une']);
      } catch (e) { console.error(e); if (e.message !== 'annule') rates.push([f.name, e.message]); }
    }
    E.lecture = false; $('#toast').hidden = true;
    const n = lus.length + (image ? 1 : 0);
    if (n) {
      E.piece = { nom: n > 1 ? n + ' fichiers' : lus[0]?.[0] || image[0], parle, ...son ? { son } : {} };
      if (lus.length) E.piece.texte = lus.length > 1 ? lus.map(x => `${L`Fichier « ${x[0]} »\n`}${x[1]}`).join('\n\n') : lus[0][1];
      if (image) E.piece.image = image[1];
      if (E.S.v !== 'chat') { const p = E.piece; start('doc'); E.piece = p; }
      draw(1); $('#say')?.focus();
    }
    const [r] = rates;
    if (r) toast(r[1] === 'une' ? L`Une seule photo sans texte peut être lue à la fois.` : r[1] === 'ancien' ? L`${r[0]} est un ancien format. Enregistrez-le en PDF, .docx ou .xlsx.` : r[1] === 'taille' ? L`${r[0]} dépasse 600 Mo.` : r[1] === 'muet' ? L`Aucune parole trouvée dans ${r[0]}.` : r[1] === 'vide' ? L`${r[0]} ne contient pas de texte.` : r[1].startsWith('voix') ? L`L’écoute s’est arrêtée. Vérifiez votre connexion et réessayez.` : L`${r[0]} ne peut pas être lu.`);
  },
  mic(a, oral = false) {
    if (E.busy) return;
    if (E.S.dic === 'non') return toast(L`La dictée est désactivée. Réactivez-la dans Paramètres, Voix et dictée.`);
    if (moteurDic()) return X.micici(a, oral);
    const r = E.ecoute = new Reco(); let t = '';
    r.oral = oral; r.lang = REGION; r.interimResults = true; r.continuous = true;
    dlg(`${bob('grand listen')}<h1 id="dt">${tu() ? L`Je t’écoute` : L`Je vous écoute`}</h1><p id="ouï" aria-live="polite">${tu() ? L`Parle, puis touche Terminé.` : L`Parlez, puis touchez Terminé.`}</p><p class="soft">${L`La voix est transcrite par votre navigateur, qui peut l’envoyer à son éditeur.`}</p>${btn('dit:' + a, L`Terminé`)}${btn('muet', L`Annuler`, 'alt')}`);
    r.onresult = e => { t = [...e.results].map(x => x[0].transcript).join(' '); const p = document.getElementById('ouï'); if (p) p.textContent = t; r.dit = t; };
    r.onerror = e => { if (e.error === 'no-speech' || e.error === 'aborted') return; shut(); toast(e.error === 'not-allowed' ? L`Autorisez le micro dans votre navigateur.` : L`Le micro n’est pas disponible.`); };
    try { r.start(); } catch { shut(); }
  },
  muet() { if (conv()) conv().oral = false; E.ecoute?.abort(); E.ecoute = null; shut(); },
  async micici(a, oral) {
    let flux; try { flux = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return toast(L`Autorisez le micro pour dicter.`); }
    const m = new MediaRecorder(flux), l = [], couper = () => flux.getTracks().forEach(t => t.stop());
    m.ondataavailable = e => l.push(e.data);
    const fin = new Promise(ok => { m.onstop = () => { couper(); ok(new Blob(l, { type: m.mimeType })); }; });
    E.ecoute = { oral, ici: () => { if (m.state !== 'inactive') m.stop(); return fin; }, stop() {}, abort() { if (m.state !== 'inactive') m.stop(); } };
    dlg(`${bob('grand listen')}<h1 id="dt">${tu() ? L`Je t’écoute` : L`Je vous écoute`}</h1><p>${tu() ? L`Parle, puis touche Terminé.` : L`Parlez, puis touchez Terminé.`}</p><p class="soft">${enligne[moteurDic()] ? L`${enligne[moteurDic()].n} reçoit l’enregistrement et le transcrit.` : L`Votre voix reste sur cet appareil.`}</p>${btn('dit:' + a, L`Terminé`)}${btn('muet', L`Annuler`, 'alt')}`);
    m.start();
  },
  async ditici(r, a) {
    E.ecoute = null; const b = await r.ici(); shut();
    if (besoin()) return;
    try {
      const d = await lire(new File([b], /mp4/.test(b.type) ? 'voix.m4a' : 'voix.webm', { type: b.type.split(';')[0] }), 320, dicter);
      $('#toast').hidden = true;
      if (!d.texte?.trim()) throw new Error('muet');
      if (E.S.v !== 'chat') o.entamer(a); conv().oral = !!r.oral; post(entendu(d.texte));
    } catch (e) { console.error(e); if (e.message === 'annule') $('#toast').hidden = true; else toast(e.dit || (e.message === 'muet' ? L`Je n’ai rien entendu.` : L`La dictée n’a pas marché. Réessayez.`)); }
  },
  dit(a) { if (E.ecoute?.ici) return X.ditici(E.ecoute, a); const r = E.ecoute; r?.stop(); shut(); setTimeout(() => { const t = entendu(r?.dit || ''); E.ecoute = null; if (!t) return toast(L`Je n’ai rien entendu.`); if (alerter(t) || besoin()) return; if (E.S.v !== 'chat') o.entamer(a); conv().oral = !!r.oral; post(t); }, 500); },
}; };
