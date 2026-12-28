// Fabrique la musique et les bruitages de la vidéo « Decouverte » avec ElevenLabs, dans public/sons/.
// Il faut une clé ElevenLabs :   ELEVENLABS_API_KEY=... node sons.mjs
// Un son déjà fabriqué est gardé. Pour en refaire un :   node sons.mjs rire   (ou plusieurs noms, ou « tout »)
import {spawnSync} from 'node:child_process';
import {mkdir, writeFile, access, rm} from 'node:fs/promises';

// ElevenLabs laisse souvent un silence au début de la musique et la termine avant la fin demandée :
// on en demande plus (« demande », en secondes), puis on garde les 20 premières secondes après le silence.
const MUSIQUE = {
  nom: 'musique',
  duree: 20,
  demande: 30,
  texte:
    'Calm, warm and premium instrumental for a 20 second film about a friendly, trustworthy app, in the style of a high-end tech product ad. Soft felt piano melody, gentle airy pads, a light muted pulse, a touch of warm strings. Around 84 BPM, major key, reassuring and elegant, never sad. The piano melody starts immediately on the very first second, with no silent intro and no slow fade in. It keeps playing steadily for the whole length and opens up gently in the second half. No vocals, no drums.',
};

// Bruitages doux, pour rester sous une musique calme. Les voix sont les petits sons de Bob, sans mots.
const BRUITAGES = [
  {nom: 'pop', duree: 0.5, texte: 'Single soft round pop, a small plush toy bouncing into view, warm and gentle, no reverb'},
  {nom: 'coucou', duree: 1, texte: 'Tiny cute fluffy cartoon creature making a short happy hello chirp, soft high pitched, adorable, one sound, no words'},
  {nom: 'glisse', duree: 0.8, texte: 'Soft airy whoosh, a phone screen sliding smoothly, short, clean and subtle'},
  {nom: 'touche', duree: 0.5, texte: 'Single gentle user interface tap, soft glassy click, pleasant and short'},
  {nom: 'envoi', duree: 0.6, texte: 'Soft message sent sound, a short gentle upward bubble swoosh, clean and modern'},
  {nom: 'ecrit', duree: 2.2, texte: 'Very soft delicate ticking of text appearing word by word on a screen, light quick taps, subtle and quiet'},
  {nom: 'papier', duree: 0.8, texte: 'A single sheet of paper sliding through the air and landing softly, light paper swish'},
  {nom: 'coupe', duree: 0.8, texte: 'Short soft descending two note tone, a connection switching off, gentle power down'},
  {nom: 'surprise', duree: 0.8, texte: 'Tiny cute cartoon creature making a short surprised "ooh?" squeak, soft high pitched, adorable, no words'},
  {nom: 'rire', duree: 1.3, texte: 'Tiny cute fluffy cartoon creature giggling happily, short soft high pitched laugh, adorable, no words'},
  {nom: 'cadenas', duree: 1.2, texte: 'A small metal padlock clicking shut with a clear mechanical click, immediately followed by one soft warm bell ding'},
  {nom: 'vague', duree: 1.3, texte: 'Deep soft whoosh swelling up and washing over, a smooth cinematic transition, ends softly'},
  {nom: 'etoile', duree: 2.2, texte: 'Warm soft sparkle chime, gentle bell shimmer for a logo reveal, elegant, long soft tail'},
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
function nettoyer(brut, fichier, duree) {
  const silence = /silence_start: (-?[\d.]+)[\s\S]*?silence_end: ([\d.]+)/.exec(ffmpeg('-i', brut, '-af', 'silencedetect=noise=-45dB:d=0.02', '-f', 'null', '-'));
  const debut = silence && Number(silence[1]) <= 0.01 ? Number(silence[2]) : 0;
  const morceau = ['-ss', String(debut), '-t', String(duree), '-i', brut];
  const sommet = Number(/"input_tp"\s*:\s*"(-?[\d.]+)"/.exec(ffmpeg(...morceau, '-af', 'loudnorm=print_format=json', '-f', 'null', '-'))?.[1] ?? -2);
  ffmpeg(...morceau, '-af', `volume=${(-2 - sommet).toFixed(1)}dB`, '-b:a', '160k', fichier);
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
      nettoyer(brut, fichier, son.duree);
      await rm(brut);
      console.log(`${son.nom} : fait`);
    }
  } catch (e) {
    rates++;
    console.error(`${son.nom} : raté. ${e.message}`);
  }
}
process.exit(rates ? 1 : 0);
