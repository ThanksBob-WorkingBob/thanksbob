// Fabrique la musique et les bruitages de la vidéo « Decouverte » avec ElevenLabs, dans public/sons/.
// Il faut une clé ElevenLabs :   ELEVENLABS_API_KEY=... node sons.mjs
// Un son déjà fabriqué est gardé. Pour en refaire un :   node sons.mjs cadenas   (ou plusieurs noms, ou « tout »)
import {spawnSync} from 'node:child_process';
import {mkdir, writeFile, access, rm, stat} from 'node:fs/promises';

// ElevenLabs laisse souvent un silence au début de la musique et la termine avant la fin demandée :
// on en demande plus (« demande », en secondes), puis on garde les 20 premières secondes après le silence.
const MUSIQUE = {
  nom: 'musique',
  duree: 20,
  demande: 30,
  texte:
    'Calm, warm and premium instrumental for a 20 second film about a friendly, trustworthy app, in the style of a high-end tech product ad. Soft felt piano melody, gentle airy pads, a light muted pulse, a touch of warm strings. Around 84 BPM, major key, reassuring and elegant, never sad. The piano melody starts immediately on the very first second, with no silent intro and no slow fade in. It keeps playing steadily for the whole length and opens up gently in the second half. No vocals, no drums.',
};

// Bruitages de publicité haut de gamme : souffles soyeux, verre, basses feutrées. Pas de voix ni de sons de dessin animé.
const BRUITAGES = [
  {nom: 'apparition', duree: 1.2, texte: 'Soft deep sub bass bloom with a gentle airy shimmer on top, premium tech product reveal, smooth and warm, no harsh attack'},
  {nom: 'glisse', duree: 0.9, texte: 'Smooth silky airy whoosh, premium tech commercial transition, soft and low, no harshness'},
  {nom: 'touche', duree: 0.5, texte: 'Single soft glassy tap, minimal premium smartphone interface click, very subtle and clean'},
  {nom: 'envoi', duree: 0.6, texte: 'Soft minimal message sent tone, a gentle rising two note glass chime, premium phone interface, quiet and elegant'},
  {nom: 'ecrit', duree: 2.2, texte: 'Very soft subtle digital texture, delicate tiny glassy ticks like text appearing on a premium interface, quiet and smooth'},
  {nom: 'accord', duree: 0.9, texte: 'Soft warm two note confirmation chime, glass and felt, premium tech interface, gentle and reassuring'},
  {nom: 'coupe', duree: 0.8, texte: 'Soft low muted synth tone gently dropping in pitch, a subtle power down, premium tech interface, smooth, not harsh'},
  {nom: 'cadenas', duree: 0.6, texte: 'Soft precise mechanical click with a subtle low thud, premium product sound design, clean and satisfying'},
  {nom: 'vague', duree: 1.5, texte: 'Smooth cinematic airy riser swelling into a soft deep impact, premium tech commercial transition, warm, no harshness'},
  {nom: 'etoile', duree: 2.5, texte: 'Soft warm sub bass hit with a gentle glassy shimmer tail, elegant logo reveal for a premium tech brand'},
];

const cle = process.env.ELEVENLABS_API_KEY;
const voulus = process.argv.slice(2);
const tout = voulus.includes('tout');

const existe = (f) => access(f).then(() => true, () => false);

async function demander(chemin, corps) {
  const r = await fetch(`https://api.elevenlabs.io/v1/${chemin}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: {'content-type': 'application/json', ...(cle ? {'xi-api-key': cle} : {})},
    body: JSON.stringify(corps),
  });
  if (!r.ok) throw new Error(`ElevenLabs a répondu ${r.status} : ${(await r.text()).slice(0, 300)}`);
  return Buffer.from(await r.arrayBuffer());
}

// Le ffmpeg fourni avec Remotion. Il écrit ses mesures dans sa sortie d'erreur.
function ffmpeg(...args) {
  const r = spawnSync('npx', ['remotion', 'ffmpeg', '-hide_banner', '-y', ...args], {encoding: 'utf8'});
  if (r.status !== 0) throw new Error(`ffmpeg a échoué : ${r.stderr.slice(-300)}`);
  return r.stderr;
}

// Nettoie un son : coupe le silence du début, garde la durée voulue, puis règle le volume pour que le son
// le plus fort arrive à 2 dB sous le maximum. Tous les sons ont ainsi la même force avant le mixage de src/Sons.tsx.
async function nettoyer(brut, fichier, duree) {
  const silence = /silence_start: (-?[\d.]+)[\s\S]*?silence_end: ([\d.]+)/.exec(ffmpeg('-i', brut, '-af', 'silencedetect=noise=-45dB:d=0.02', '-f', 'null', '-'));
  const debut = silence && Number(silence[1]) <= 0.01 ? Number(silence[2]) : 0;
  const morceau = ['-ss', String(debut), '-t', String(duree), '-i', brut];
  const sommet = Number(/"input_tp"\s*:\s*"(-?[\d.]+)"/.exec(ffmpeg(...morceau, '-af', 'loudnorm=print_format=json', '-f', 'null', '-'))?.[1] ?? -2);
  ffmpeg(...morceau, '-af', `volume=${(-2 - sommet).toFixed(1)}dB`, '-b:a', '160k', fichier);
  // ElevenLabs rend parfois un son entièrement silencieux : il ne reste alors rien après la coupe.
  if ((await stat(fichier)).size < 2000) {
    await rm(fichier);
    throw new Error('le son rendu est vide, redemandez-le');
  }
}

await mkdir('public/sons', {recursive: true});
let rates = 0;
for (const son of [MUSIQUE, ...BRUITAGES]) {
  const fichier = `public/sons/${son.nom}.mp3`;
  // Le son tel qu'ElevenLabs l'a rendu. S'il est resté là après une panne, il est nettoyé sans être redemandé.
  const brut = `public/sons/${son.nom}.brut.mp3`;
  const demande = tout || voulus.includes(son.nom) || (!voulus.length && !(await existe(fichier)) && !(await existe(brut)));
  try {
    if (demande) {
      await writeFile(
        brut,
        son === MUSIQUE
          ? await demander('music', {prompt: son.texte, music_length_ms: son.demande * 1000, force_instrumental: true})
          : await demander('sound-generation', {text: son.texte, duration_seconds: son.duree, prompt_influence: 0.5}),
      );
    }
    if (await existe(brut)) {
      try {
        await nettoyer(brut, fichier, son.duree);
      } finally {
        await rm(brut);
      }
      console.log(`${son.nom} : fait`);
    }
  } catch (e) {
    rates++;
    console.error(`${son.nom} : raté. ${e.message}`);
  }
}
process.exit(rates ? 1 : 0);
