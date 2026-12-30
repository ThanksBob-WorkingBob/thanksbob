// Faux Codex pour les essais : il lit sa ligne de commande comme le vrai (`codex exec`, d'après son code : `--image` prend tous les mots qui suivent à la racine,
// un seul après `resume`, et une virgule sépare deux fichiers), lit la demande sur l'entrée, et répond en JSON. `FAUX_DIR` : où il note ce qu'il a reçu.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const a = process.argv.slice(2), DIR = process.env.FAUX_DIR || '', note = x => { if (DIR) fs.appendFileSync(path.join(DIR, 'journal-codex'), JSON.stringify(x) + '\n'); };
if (a.includes('--version')) { console.log('codex-cli 7.7.7'); process.exit(0); }
if (a.join(' ') === 'login status') { console.log('Logged in using ChatGPT'); process.exit(0); }
const o = x => console.log(JSON.stringify(x)), rate = m => { o({ type: 'error', message: m }); o({ type: 'turn.failed', error: { message: m } }); process.exit(2); };
if (a[0] !== 'exec') rate('unknown command');
const VALEUR = ['--sandbox', '-s', '--add-dir', '-m', '--model', '-c', '--config', '-C', '--cd'], SEULS = ['--json', '--skip-git-repo-check'];
const images = [], libres = []; let reprise = false, session = '';
for (let i = 1; i < a.length; i++) {
  const x = a[i];
  if (x === '--image' || x === '-i') {
    // À la racine, tous les mots jusqu'au prochain drapeau ; après `resume`, un seul.
    const l = []; while (i + 1 < a.length && !(a[i + 1].startsWith('-') && a[i + 1] !== '-') && (!reprise || !l.length)) l.push(a[++i]);
    if (!l.length) rate("a value is required for '--image <FILE>'");
    images.push(...l.flatMap(v => v.split(',')));
  } else if (x.startsWith('--image=')) images.push(...x.slice(8).split(','));
  else if (VALEUR.includes(x)) i++;
  else if (SEULS.includes(x)) continue;
  else if (x === 'resume' && !reprise && !libres.length) reprise = true;
  else if (x.startsWith('-') && x !== '-') rate('unexpected argument ' + x);
  else libres.push(x);
}
if (reprise) session = libres.shift() || '';
if (libres.length > 1) rate('unexpected argument ' + libres[1]);
if (libres[0] !== '-') rate('no prompt: ' + JSON.stringify(libres));
let t = ''; process.stdin.setEncoding('utf8'); process.stdin.on('data', d => t += d).on('end', () => {
  const vues = images.map(f => { try { const b = fs.readFileSync(f); return { f, octets: b.length, sha: crypto.createHash('sha256').update(b).digest('hex'), b64: b.toString('base64'), dans: path.resolve(f).startsWith(process.cwd() + path.sep) }; } catch (e) { return { f, erreur: e.code }; } });
  note({ args: a, cwd: process.cwd(), session, texte: t, images: vues });
  o({ type: 'thread.started', thread_id: session || 't-456' });
  o({ type: 'item.completed', item: { type: 'agent_message', text: `Codex a reçu ${vues.length} image(s)${vues.map(v => v.erreur ? ` [illisible ${v.erreur}]` : ` [${v.octets} octets]`).join('')}` + (session ? ', reprise ' + session : ', première fois') } });
  o({ type: 'turn.completed', usage: { input_tokens: 9, cached_input_tokens: 1, output_tokens: 2 } });
});
