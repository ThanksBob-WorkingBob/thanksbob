// Fabrique la musique et les bruitages de la vidéo « Decouverte » avec ElevenLabs, dans public/sons/.
// Il faut une clé ElevenLabs :   ELEVENLABS_API_KEY=... node sons.mjs
// Un son déjà fabriqué est gardé. Pour en refaire un :   node sons.mjs rire   (ou plusieurs noms, ou « tout »)
import {mkdir, writeFile, access} from 'node:fs/promises';

const MUSIQUE = {
  nom: 'musique',
  duree: 20,
  texte:
    'Playful, warm and upbeat instrumental for a 20 second ad for a friendly app with a cute fluffy blue mascot. Bouncy marimba and pizzicato plucks, soft hand claps, light round synth bass, a little glockenspiel sparkle. Around 112 BPM, major key. Starts right away with the melody, lifts slightly in the middle, and ends cleanly on a bright final chord. No vocals.',
};

const BRUITAGES = [
  {nom: 'pop', duree: 0.5, texte: 'Single soft cute cartoon pop, a small plush toy bouncing into view, round and warm, no reverb'},
  {nom: 'coucou', duree: 1, texte: 'Tiny cute fluffy cartoon creature saying a short happy hello chirp, high pitched, adorable, one sound'},
  {nom: 'glisse', duree: 0.8, texte: 'Soft airy whoosh, a phone screen sliding up smoothly, short and clean'},
  {nom: 'touche', duree: 0.5, texte: 'Single gentle user interface tap, soft bubbly click, pleasant and short'},
  {nom: 'coupe', duree: 0.8, texte: 'Short descending synth blip, a connection switching off, soft power down, two notes going down'},
  {nom: 'surprise', duree: 0.8, texte: 'Tiny cute cartoon creature making a short surprised "ooh?" squeak, high pitched, adorable'},
  {nom: 'rire', duree: 1.3, texte: 'Tiny cute fluffy cartoon creature giggling happily, short high pitched laugh, adorable'},
  {nom: 'cadenas', duree: 0.8, texte: 'Satisfying small padlock click closing, followed by a soft bright confirmation chime'},
  {nom: 'vague', duree: 1.3, texte: 'Deep soft whoosh swelling up and washing over, a smooth cinematic transition, ends softly'},
  {nom: 'etoile', duree: 2.2, texte: 'Warm magical sparkle chime, bright bell shimmer for a logo reveal, gentle tail'},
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

await mkdir('public/sons', {recursive: true});
let rates = 0;
for (const son of [MUSIQUE, ...BRUITAGES]) {
  const fichier = `public/sons/${son.nom}.mp3`;
  const demande = tout || voulus.includes(son.nom);
  if (!demande && (voulus.length || (await existe(fichier)))) continue;
  try {
    const donnees =
      son === MUSIQUE
        ? await demander('music', {prompt: son.texte, music_length_ms: son.duree * 1000, force_instrumental: true})
        : await demander('sound-generation', {text: son.texte, duration_seconds: son.duree, prompt_influence: 0.5});
    await writeFile(fichier, donnees);
    console.log(`${son.nom} : fait (${Math.round(donnees.length / 1024)} Ko)`);
  } catch (e) {
    rates++;
    console.error(`${son.nom} : raté. ${e.message}`);
  }
}
process.exit(rates ? 1 : 0);
