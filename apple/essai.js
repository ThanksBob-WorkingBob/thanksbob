(() => { if (window !== top) return; const dit = (...a) => webkit.messageHandlers.essai.postMessage(a.join(' '));
addEventListener('error', e => dit('ERREUR', e.message)); addEventListener('unhandledrejection', e => dit('REJET', e.reason?.message || e.reason));
const ce = console.error; console.error = (...a) => { dit('console', ...a.map(x => x?.message || x)); ce(...a); };
const at = ms => new Promise(r => setTimeout(r, ms)), qd = async (f, ms = 15000, n = '') => { const t = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t > ms) throw new Error('attente ' + n + ' ' + document.body.innerText.slice(0, 150).replace(/\n/g, ' | ')); await at(150); } };
const B = a => document.querySelector(`[data-a="${a}"]`), cl = async a => (await qd(() => B(a), 15000, a)).click();
addEventListener('load', async () => { try {
  if (sessionStorage.suite) { await at(1200); dit('ok retour de connexion :', document.querySelector('#toast').innerText, location.href); return dit('FIN'); }
  dit('sûr', isSecureContext, '| origine', location.origin, '| isolé', crossOriginIsolated, '| subtle', !!crypto.subtle, '| caches', !!window.caches, '| micro', !!navigator.mediaDevices, '| gpu', !!navigator.gpu, '| dictée', !!window.webkitSpeechRecognition, '| cœurs', navigator.hardwareConcurrency);
  try { const a = await navigator.gpu?.requestAdapter(); dit('carte graphique', !!a, a?.info?.vendor); } catch (e) { dit('gpu KO', e.message); }
  try { const d = await navigator.storage.getDirectory(), f = await d.getFileHandle('t', { create: true }); dit('ok disque', f.name, JSON.stringify(await navigator.storage.estimate())); } catch (e) { dit('disque KO', e.message); }
  try { await (await caches.open('x')).put('https://exemple.fr/a', new Response('b')); dit('ok cache'); } catch (e) { dit('cache KO', e.message); }
  await qd(() => window.top.document.querySelector('.bob'), 15000, 'bob'); await at(3000); dit('PHOTO bienvenue'); await at(4000);
  await cl('next'); if (!B('choix:q08')) await cl('tout'); await cl('choix:q08'); await at(500); dit('PHOTO choix'); await at(4000);
  let t = Date.now(); await cl('dl:q08'); const suivi = setInterval(() => dit('installation', document.querySelector('#pb')?.style.width), 10000);
  await qd(() => /Votre IA est prête/.test(document.body.innerText), 400000, 'installation'); clearInterval(suivi); dit('ok installée en', (Date.now() - t) / 1000 | 0, 's');
  await cl('entrer'); if (!B('app:notion')) await cl('entrer'); await qd(() => B('app:notion'), 9000, 'applis'); await at(500); dit('PHOTO applis'); await at(4000); await cl('entrer');
  await qd(() => document.querySelector('#say'), 9000, 'say'); await at(2500); dit('PHOTO accueil'); await at(4000);
  const s = document.querySelector('#say'); s.value = 'Pourquoi le ciel est bleu ? Réponds en une phrase.'; s.dispatchEvent(new Event('input', { bubbles: true })); await at(200); t = Date.now(); (B('send') || {}).click?.();
  await at(1500); if (B('web:0') || document.querySelector('#dlg[open]')) dit('dialogue', document.querySelector('#dlg').innerText.replace(/\n/g, ' | '));
  await qd(() => document.querySelector('.ai')?.innerText.trim(), 240000, 'premiers mots'); dit('premiers mots en', (Date.now() - t) / 1000 | 0, 's');
  await qd(() => !document.querySelector('#vif') && !B('stop'), 240000, 'fin'); dit('ok réponse en', (Date.now() - t) / 1000 | 0, 's :', document.querySelector('.ai').innerText); await at(800); dit('PHOTO reponse'); await at(4000);
  await cl('go:par').catch(async () => { await cl('menu'); await at(400); await cl('go:par'); }); await qd(() => B('rg:appli'), 9000, 'réglages'); await at(600); dit('PHOTO parametres'); await at(3000);
  await cl('rg:appli'); await at(400); dit('application :', document.querySelector('main').innerText.replace(/\n/g, ' | '), '| sw', !!navigator.serviceWorker?.controller);
  await cl('go:cx').catch(() => 0); webkit.messageHandlers.thanksbob.postMessage({ notifier: 'Votre réponse est prête' }); await at(2500); dit('PHOTO notification'); await at(3000);
  // enregistrement d'un fichier
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['<h1>ok</h1>'], { type: 'text/html' })); a.download = 'projet.html'; a.click(); await at(5000); dit('PHOTO fichier'); await at(4000);
  // aller-retour complet par le site, comme après un refus sur la page d'un service
  localStorage.setItem('thanksbob-retour', JSON.stringify({ id: 'notion', etat: 'apple.essai', profil: 1, le: Date.now() })); sessionStorage.suite = 1;
  webkit.messageHandlers.thanksbob.postMessage({ connexion: 'https://mcofirty.github.io/thanksbob/?error=access_denied&state=apple.essai' }); await at(30000); dit('retour KO'); dit('PHOTO retour'); await at(4000); dit('FIN');
} catch (e) { dit('ARRET', e.message); dit('PHOTO arret'); await at(4000); dit('FIN'); } }); })();
