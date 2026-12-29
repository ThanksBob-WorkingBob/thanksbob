// Traduction en direct : on parle (ou on écrit) dans une langue, l'IA traduit, le téléphone le dit dans l'autre.
// Rien n'est gardé. Ce sont des actions de boutons (data-a), réunies dans X par app.js.
import { L, LANGUE } from './langue.js';
import { ic } from './images.js';
import { esc, nu } from './texte.js';
import { lire } from './fichiers.js';
import * as moteur from './moteur.js';
import { economiser } from './eau.js';

// Chaque langue : son nom (écrit comme ses lecteurs l'écrivent), sa région pour le micro et la voix, son nom pour la transcription sur l'appareil.
const LG = {
  fr: ['Français', 'fr-FR', 'french'], en: ['English', 'en-US', 'english'], es: ['Español', 'es-ES', 'spanish'], de: ['Deutsch', 'de-DE', 'german'],
  it: ['Italiano', 'it-IT', 'italian'], pt: ['Português', 'pt-PT', 'portuguese'], ar: ['العربية', 'ar-SA', 'arabic'], zh: ['中文', 'zh-CN', 'chinese'],
  ja: ['日本語', 'ja-JP', 'japanese'], ko: ['한국어', 'ko-KR', 'korean'],
};

export const actionsTraduction = (o, E) => { const { $, alerter, besoin, btn, D, dlg, enligne, local, me, mod, dicter, moteurDic, Reco, toast } = o;
  let de = LANGUE, vers = LANGUE === 'en' ? 'fr' : 'en';
  let dit = '', rendu = '', sens = 0, message = '', phase = '', ecoute = null, arret = null;   // phase : '', 'ecoute', 'traduit'
  const enregistre = !!(navigator.mediaDevices && window.MediaRecorder);
  // Le nom d'une langue dans celle de l'application : « anglais », « Englisch »…
  const noms = new Intl.DisplayNames([LANGUE], { type: 'language' }), nomIci = k => noms.of(k);
  const ouvert = () => D.open && !!D.querySelector('.trad');
  const langues = () => sens ? [vers, de] : [de, vers];
  const choix = (id, v, n) => `<select id="${id}" aria-label="${n}">${Object.entries(LG).map(([k, x]) => `<option value="${k}"${k === v ? ' selected' : ''}>${x[0]}</option>`).join('')}</select>`;

  const montrer = () => {
    const tape = $('#tt')?.value || '', [, dst] = langues();
    const boutons = phase === 'ecoute' ? btn('tradfin', L`Terminé`) : phase === 'traduit' ? btn('tradstop', L`Arrêter`, 'alt')
      : Reco || enregistre ? `<div class="micros">${[de, vers].map((k, i) => `<button class="btn" data-a="tradmic:${i}">${ic('mic')}${LG[k][0]}</button>`).join('')}</div>` : '';
    dlg(`<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${L`Traduction en direct`}</h1></div><div class="langues">${choix('tde', de, L`Première langue`)}<button class="sq0" data-a="tradinverse" aria-label="${L`Inverser les langues`}">${ic('swap')}</button>${choix('tvers', vers, L`Seconde langue`)}</div>
<div class="trad" aria-live="polite"><p class="soft" id="tdit">${dit ? esc(dit) : phase === 'ecoute' ? L`Parlez.` : L`Touchez une langue, puis parlez.`}</p><p id="trendu" lang="${dst}" dir="auto">${esc(rendu) || (phase === 'traduit' ? '…' : '')}</p></div>
${message ? `<p class="err">${message}</p>` : ''}${rendu && !phase ? btn('tradredire', L`Écouter`, 'alt') : ''}${boutons}<textarea id="tt" rows="2" aria-label="${L`Texte à traduire`}" placeholder="${L`Ou écrivez ici`}">${esc(tape)}</textarea>${btn('tradtexte', L`Traduire en ${nomIci(vers)}`, 'alt')}<p class="soft">${!moteurDic() ? L`La voix est transcrite par votre navigateur, qui peut l’envoyer à son éditeur.` : enligne[moteurDic()] ? L`${enligne[moteurDic()].n} reçoit l’enregistrement et le transcrit.` : ''} ${L`Rien n’est gardé.`}</p>`, 'feuille');
    const t = $('#dt'); t.tabIndex = -1; t.focus();
  };

  const dire = () => {
    try {
      const [, dst] = langues(), u = new SpeechSynthesisUtterance(nu(rendu)), v = speechSynthesis.getVoices().find(x => x.lang.toLowerCase().startsWith(dst));
      speechSynthesis.cancel(); u.lang = LG[dst][1]; if (v) u.voice = v; u.rate = +E.S.vit || .95; speechSynthesis.speak(u);
    } catch {}
  };
  // Sur iPhone, la voix ne part après coup que si elle a été ouverte par un toucher.
  const deverrouiller = () => { try { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance('')); } catch {} };
  const arreter = () => { arret?.abort(); arret = null; const e = ecoute; ecoute = null; e?.abandon(); phase = ''; };
  const rate = m => { phase = ''; message = m; if (ouvert()) montrer(); };

  const traduire = async texte => {
    dit = texte; rendu = ''; message = '';
    if (alerter(texte) || besoin()) return;
    if (E.travail) return rate(L`Attendez la fin de la réponse.`);
    const [src, dst] = langues(), s = arret = new AbortController(), x = mod();
    phase = 'traduit'; montrer();
    try {
      const r = await moteur.repondre({
        modele: x, max: 500, temperature: .2, gpu: E.S.gpu, ctx: local(x), signal: s.signal, etat: () => {},
        messages: [{ role: 'system', content: L`Tu es interprète. Traduis ce que dit la personne, de la langue « ${LG[src][0]} » vers la langue « ${LG[dst][0]} ». Réponds seulement par la traduction, sans guillemets ni explication.` }, { role: 'user', content: texte }],
        texte: t => { rendu = t; const p = $('#trendu'); if (p) p.textContent = t; },
      });
      if (s.signal.aborted) return;
      rendu = r.trim(); phase = '';
      if (!rendu) return rate(L`Je n’ai pas trouvé de traduction. Réessayez.`);
      if (!x.serveur) economiser(me(), rendu);
      montrer(); dire();
    } catch (e) { if (s.signal.aborted) return; console.error(e); await moteur.fermer(); rate(L`La traduction n’a pas marché. Réessayez.`); }
  };

  // Le micro du navigateur : il s'arrête tout seul à la fin de la phrase.
  const parNavigateur = () => {
    const r = new Reco(); let t = '', erreur = '', annule = false;
    r.lang = LG[langues()[0]][1]; r.interimResults = true; r.continuous = false;
    r.onresult = e => { t = [...e.results].map(x => x[0].transcript).join(' '); dit = t; const p = $('#tdit'); if (p) p.textContent = t; };
    r.onerror = e => { if (e.error !== 'no-speech' && e.error !== 'aborted') erreur = e.error === 'not-allowed' ? L`Autorisez le micro dans votre navigateur.` : L`Le micro n’est pas disponible.`; };
    r.onend = () => { if (annule) return; ecoute = null; phase = ''; if (t.trim()) traduire(t.trim()); else rate(erreur || L`Je n’ai rien entendu.`); };
    ecoute = { fin: () => r.stop(), abandon: () => { annule = true; r.abort(); } };
    try { r.start(); } catch { ecoute = null; rate(L`Le micro n’est pas disponible.`); }
  };
  // Transcription sur l'appareil, si elle a été choisie ou si le navigateur n'a pas de micro dicté.
  const surAppareil = async () => {
    let flux; try { flux = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return rate(L`Autorisez le micro pour dicter.`); }
    const m = new MediaRecorder(flux), morceaux = [], parlee = LG[langues()[0]][2]; let annule = false;
    m.ondataavailable = e => morceaux.push(e.data);
    m.onstop = async () => {
      flux.getTracks().forEach(t => t.stop());
      if (annule) return;
      ecoute = null; phase = ''; const installe = localStorage.getItem('thanksbob-voix');
      try {
        const son = new File(morceaux, /mp4/.test(m.mimeType) ? 'voix.m4a' : 'voix.webm', { type: m.mimeType.split(';')[0] });
        const d = await lire(son, 320, s => dicter(s, parlee));
        $('#toast').hidden = true;
        if (installe && !ouvert()) return;
        if (!d.texte?.trim()) throw new Error('muet');
        traduire(d.texte.trim());
      } catch (e) { $('#toast').hidden = true; if (e.message !== 'annule') { console.error(e); rate(e.dit || (e.message === 'muet' ? L`Je n’ai rien entendu.` : L`La dictée n’a pas marché. Réessayez.`)); } }
    };
    ecoute = { fin: () => m.state !== 'inactive' && m.stop(), abandon: () => { annule = true; if (m.state !== 'inactive') m.stop(); } };
    m.start();
  };

  D.addEventListener('close', () => { if (!D.open) arreter(); });
  D.addEventListener('change', e => {
    const { id, value } = e.target;
    if (id !== 'tde' && id !== 'tvers') return;
    // Choisir la langue de l'autre côté revient à les échanger.
    if (id === 'tde') { if (value === vers) vers = de; de = value; } else { if (value === de) de = vers; vers = value; }
    dit = rendu = message = ''; montrer();
  });

  return {
    traduction() { if (besoin()) return; arreter(); dit = rendu = message = ''; sens = 0; montrer(); },
    tradinverse() { arreter(); [de, vers] = [vers, de]; dit = rendu = message = ''; montrer(); },
    tradmic(i) { if (E.S.dic === 'non') return toast(L`La dictée est désactivée. Réactivez-la dans Paramètres, Voix et dictée.`); arreter(); deverrouiller(); sens = +i; dit = rendu = message = ''; phase = 'ecoute'; montrer(); if (!moteurDic()) parNavigateur(); else surAppareil(); },
    tradfin() { ecoute?.fin(); },
    tradstop() { arreter(); montrer(); },
    tradtexte() { const t = $('#tt').value.trim(); if (!t) return $('#tt').focus(); arreter(); deverrouiller(); sens = 0; $('#tt').value = ''; traduire(t); },
    tradredire() { dire(); },
  };
};
