// Les voix gratuites à télécharger. Chacune parle sa langue maternelle, et seulement elle : un accent juste passe avant le nombre de voix.
/** Un modèle par langue. `mo` : ce qui se télécharge, une fois. */
export const MODELES = {
  fr: { n: 'Pocket TTS', par: 'Kyutai', licence: 'CC BY 4.0', mo: 121, racine: 'https://huggingface.co/Vincweb/pocket-tts-french-onnx/resolve/84541283b060685dbc7f9f9d8066f4b00235820c/', f: {
    principal: ['flow_lm_main_int8.onnx', 76063417, 'fbdafb5f3f004565114aca628ebf96c4c5c6e861d953f293351c2c585fbc211f'], flux: ['flow_lm_flow_int8.onnx', 9966003, 'edee960ed0d3783bc31c9d3ae182884562193d78bbc3ab28fefa23bd2949e0e4'], decodeur: ['mimi_decoder_int8.onnx', 22688110, 'b7fd081d6ee991521553a32ffc19981bc40a68042c3219cd1b6845c983c84e21'],
    table: ['text_embeddings.f16', 8194048, '00cbfe5ea0e0a93689e07917750cc99193af02800e35190333dbbcef50a6d2af'], mots: ['tokenizer.json', 246403, '6211acffe9cb95172f71f0051f18e26ea305b2b32ea00b331ee976551c70887f'], plan: ['manifest.json', 5318, 'feeefe94c2accd81f4f4d87901dc0fe2d318bab5c073ff4fd38bed1b6aa584d8'] } },
  en: { n: 'Phonon', par: 'Gradium', licence: 'Apache 2.0', mo: 65, racine: 'https://huggingface.co/onnx-community/phonon-31m-en-ONNX/resolve/56191e76bdb2564dc2e3eef862504172abf748a4/', f: {
    principal: ['onnx/model_int8.onnx', 771209, '58b6cdf0b79a10ad426d960258ef8017083f2eaa0a430985bdf0297070566d66'], principal2: ['onnx/model_int8.onnx_data', 38322176, '35582f56a6e78e49e03bd21f5adc5581a0ea9b111caf5f691ae3e5d3618cf91b'], decodeur: ['onnx/mimi_decoder_int8.onnx', 90402, '3594e7fce7b57d561b7e81816e2eb2b7fe7b3561cafcf58678f713065d1981b6'], decodeur2: ['onnx/mimi_decoder_int8.onnx_data', 24796112, '89a98f731f14acf6d17874dfdf706f90cfa5d44279e7249986aeb643147831e5'],
    mots: ['tokenizer.json', 169734, 'bb2fb782d5a88704e224b6cb23663b44e60a29dc7c15fde71a2991a3efd0bdf0'] } },
};
/** g : femme ou homme. a : l'accent, quand la langue en a plusieurs. */
export const VOIX = {
  estelle: { l: 'fr', n: 'Estelle', g: 'f', f: ['voices/estelle.f16', 3784704, '24b8fed0f9b0b959960c05008b77c1df7d436bd269121dc235b1cc8bd48b26f1'] },
  harper: { l: 'en', n: 'Harper', g: 'f', a: 'us', f: ['voices/4SZHfMpw-p46Ywgs.bin', 256000, '331b969dbe31746edfdff9937fa8c27029d21c1fb3f41a6aa3dee6def0d17ce2'] },
  miles: { l: 'en', n: 'Miles', g: 'h', a: 'us', f: ['voices/d9XCyhjo4JhkHF1d.bin', 256000, 'ab542932f553e16be04d530ea2cddf1fbfc655d13074343d416bb76efaee86ae'] },
  maeve: { l: 'en', n: 'Maeve', g: 'f', a: 'gb', f: ['voices/6PWnV0Nq4wu7RVBT.bin', 256000, 'f00756d86bcd873c0ab3c240a52a7470ac7f02e8cb12718e86d7563ecd9fa932'] },
};
export const CACHE = 'bob-voix';
/** Les langues dont le modèle est installé sur cet appareil. */
export const posees = () => { try { return Object.keys(MODELES).filter(l => localStorage.getItem('thanksbob-voix-' + l)); } catch { return []; } };
const MOTS = { fr: 'le la les des une est dans pour que qui vous je il elle sur avec pas ne et au ce cette sont plus', en: 'the is are to of and in for that you it with on not this was have be your from can all' };
/** La langue d'une phrase, français ou anglais, d'après ses petits mots. Dans le doute, `sinon`. */
export function langueDite(t, sinon) {
  if (!MOTS[sinon]) return sinon;   // « la », « que », « in » sont aussi d'autres langues
  const m = t.toLowerCase().match(/[a-zà-ÿœ]+/g) || [], n = l => { const s = new Set(MOTS[l].split(' ')); return m.filter(x => s.has(x)).length; }, f = n('fr') + (/[àâçéèêëîïôùûœ]/i.test(t) ? 1 : 0), e = n('en');
  return f >= e + 2 ? 'fr' : e >= f + 2 ? 'en' : sinon;
}
