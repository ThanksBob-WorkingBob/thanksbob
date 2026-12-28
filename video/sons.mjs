// Fabrique la musique et les bruitages de la vidéo « Decouverte » avec ElevenLabs, dans public/sons/.
// Il faut une clé ElevenLabs :   ELEVENLABS_API_KEY=... node sons.mjs
// Un son déjà fabriqué est gardé. Pour en refaire un :   node sons.mjs rire   (ou plusieurs noms, ou « tout »)
import {mkdir, writeFile, access} from 'node:fs/promises';

const MUSIQUE = {
  nom: 'musique',
  duree: 20,
  texte:
    'Calm, warm and premium instrumental for a 20 second film about a friendly, trustworthy app, in the style of a high-end tech product ad. Soft felt piano melody, gentle airy pads, a light muted pulse, a touch of warm strings. Around 84 BPM, major key, reassuring and elegant, never sad. Starts right away, opens up gently in the second half, and resolves on a soft final chord at the end. No vocals, no drums.',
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
  {nom: 'cadenas', duree: 0.8, texte: 'Satisfying small padlock click closing, followed by a soft warm confirmation chime'},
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
