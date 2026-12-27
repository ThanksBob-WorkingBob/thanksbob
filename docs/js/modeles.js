// Catalogue. Tailles en Mo relevées sur Hugging Face, licences Apache 2.0 (décembre 2026).
const HF = 'https://huggingface.co/';
const f = (depot, fichier) => HF + depot + '/resolve/main/' + fichier;

// Sans carte graphique, un modèle et son complément photo peuvent manquer de mémoire dans le navigateur vers 3,3 Go à eux deux.
// `ctx` : discussion plus courte, pour que cela tienne.
export const CATALOGUE = [
  { id: 'q08', n: 'Qwen3.5 0.8B', e: 'Alibaba', t: 'Petits téléphones', mo: 533, img: 205, ram: 2, url: f('unsloth/Qwen3.5-0.8B-GGUF', 'Qwen3.5-0.8B-Q4_K_M.gguf'), vue: f('unsloth/Qwen3.5-0.8B-GGUF', 'mmproj-F16.gguf') },
  { id: 'q2', n: 'Qwen3.5 2B', e: 'Alibaba', t: 'Léger', mo: 1281, img: 668, ram: 4, url: f('unsloth/Qwen3.5-2B-GGUF', 'Qwen3.5-2B-Q4_K_M.gguf'), vue: f('unsloth/Qwen3.5-2B-GGUF', 'mmproj-F16.gguf') },
  { id: 'v2', n: 'Qwen3-VL 2B', e: 'Alibaba', t: 'Photos, léger', mo: 1107, img: 445, ram: 4, url: f('Qwen/Qwen3-VL-2B-Instruct-GGUF', 'Qwen3VL-2B-Instruct-Q4_K_M.gguf'), vue: f('Qwen/Qwen3-VL-2B-Instruct-GGUF', 'mmproj-Qwen3VL-2B-Instruct-Q8_0.gguf') },
  { id: 'm3', n: 'Ministral 3 3B', e: 'Mistral AI', t: 'Léger, fait en France', mo: 2146, img: 448, ram: 6, url: f('unsloth/Ministral-3-3B-Instruct-2512-GGUF', 'Ministral-3-3B-Instruct-2512-Q4_K_M.gguf'), vue: f('ggml-org/Ministral-3-3B-Instruct-2512-GGUF', 'mmproj-Ministral-3-3B-Instruct-2512-Q8_0.gguf') },
  { id: 's3', n: 'SmolLM3 3B', e: 'Hugging Face', t: 'Textes', mo: 1915, ram: 6, url: f('unsloth/SmolLM3-3B-GGUF', 'SmolLM3-3B-Q4_K_M.gguf') },
  { id: 'v4', n: 'Qwen3-VL 4B', e: 'Alibaba', t: 'Photos et documents', mo: 2497, img: 454, ram: 8, ctx: 4096, url: f('Qwen/Qwen3-VL-4B-Instruct-GGUF', 'Qwen3VL-4B-Instruct-Q4_K_M.gguf'), vue: f('Qwen/Qwen3-VL-4B-Instruct-GGUF', 'mmproj-Qwen3VL-4B-Instruct-Q8_0.gguf') },
  { id: 'q4', n: 'Qwen3.5 4B', e: 'Alibaba', t: 'Polyvalent', mo: 2741, img: 367, ram: 8, url: f('unsloth/Qwen3.5-4B-GGUF', 'Qwen3.5-4B-Q4_K_M.gguf'), vue: f('ggml-org/Qwen3.5-4B-GGUF', 'mmproj-Qwen3.5-4B-Q8_0.gguf') },
  { id: 'e2b', n: 'Gemma 4 E2B', e: 'Google', t: 'Polyvalent', mo: 2841, img: 557, ram: 8, url: f('ggml-org/gemma-4-E2B-it-GGUF', 'gemma-4-E2B-it-Q4_0.gguf'), vue: f('ggml-org/gemma-4-E2B-it-GGUF', 'mmproj-gemma-4-E2B-it-Q8_0.gguf') },
  { id: 'e4b', n: 'Gemma 4 E4B', e: 'Google', t: 'Demandes difficiles', mo: 4591, img: 560, ram: 16, url: f('ggml-org/gemma-4-E4B-it-GGUF', 'gemma-4-E4B-it-Q4_0.gguf'), vue: f('ggml-org/gemma-4-E4B-it-GGUF', 'mmproj-gemma-4-E4B-it-Q8_0.gguf') },
  { id: 'v8', n: 'Qwen3-VL 8B', e: 'Alibaba', t: 'Photos détaillées', mo: 5028, img: 752, ram: 16, url: f('unsloth/Qwen3-VL-8B-Instruct-GGUF', 'Qwen3-VL-8B-Instruct-Q4_K_M.gguf'), vue: f('Qwen/Qwen3-VL-8B-Instruct-GGUF', 'mmproj-Qwen3VL-8B-Instruct-Q8_0.gguf') },
  { id: 'm8', n: 'Ministral 3 8B', e: 'Mistral AI', t: 'Demandes difficiles', mo: 5198, img: 857, ram: 16, url: f('unsloth/Ministral-3-8B-Instruct-2512-GGUF', 'Ministral-3-8B-Instruct-2512-Q4_K_M.gguf'), vue: f('unsloth/Ministral-3-8B-Instruct-2512-GGUF', 'mmproj-F16.gguf') },
  { id: 'l1', n: 'Luciole 1B', e: 'OpenLLM France', t: 'Recherche française', mo: 1016, ram: 4, url: f('OpenLLM-France/Luciole-1B-Instruct-1.1-GGUF', 'Luciole-1B-Instruct-1.1-Q4_K_M.gguf') },
  { id: 'eu', n: 'EuroLLM 1.7B', e: 'UTTER', t: 'Traduire entre 35 langues', mo: 1045, ram: 4, url: f('mradermacher/EuroLLM-1.7B-Instruct-GGUF', 'EuroLLM-1.7B-Instruct.Q4_K_M.gguf') },
  { id: 'c1', n: 'Qwen2.5 Coder 1.5B', e: 'Alibaba', t: 'Code, léger', mo: 1118, ram: 4, url: f('Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF', 'qwen2.5-coder-1.5b-instruct-q4_k_m.gguf') },
  { id: 'mc', n: 'MiniCPM5 2B', e: 'OpenBMB', t: 'Agile', mo: 1561, ram: 4, url: f('openbmb/MiniCPM5-2B-GGUF', 'MiniCPM5-2B-Q4_K_M.gguf') },
  { id: 'g3', n: 'Granite 4.1 3B', e: 'IBM', t: 'Travail de bureau', mo: 2099, ram: 6, url: f('unsloth/granite-4.1-3b-GGUF', 'granite-4.1-3b-Q4_K_M.gguf') },
  { id: 'p4', n: 'Phi-4 mini', e: 'Microsoft', t: 'Calcul et logique', mo: 2491, lic: 'MIT', ram: 8, url: f('unsloth/Phi-4-mini-instruct-GGUF', 'Phi-4-mini-instruct-Q4_K_M.gguf') },
  { id: 'ol', n: 'Olmo 3 7B', e: 'Ai2', t: 'Tout est public', mo: 4471, ram: 16, url: f('unsloth/Olmo-3-7B-Instruct-GGUF', 'Olmo-3-7B-Instruct-Q4_K_M.gguf') },
  { id: 'c7', n: 'Qwen2.5 Coder 7B', e: 'Alibaba', t: 'Code, projets', mo: 4683, ram: 16, url: f('Qwen/Qwen2.5-Coder-7B-Instruct-GGUF', 'qwen2.5-coder-7b-instruct-q4_k_m.gguf') },
  { id: 'l8', n: 'Luciole 8B', e: 'OpenLLM France', t: 'Recherche française', mo: 4961, ram: 16, url: f('OpenLLM-France/Luciole-8B-Instruct-1.1-GGUF', 'Luciole-8B-Instruct-1.1-Q4_K_M.gguf') },
  { id: 'ap', n: 'Apertus 8B', e: 'EPFL et ETH Zurich', t: 'Plus de 1 000 langues', mo: 5058, ram: 16, url: f('unsloth/Apertus-8B-Instruct-2509-GGUF', 'Apertus-8B-Instruct-2509-Q4_K_M.gguf') },
  { id: 'q9', n: 'Qwen3.5 9B', e: 'Alibaba', t: 'La plus forte', mo: 5680, img: 919, ram: 16, url: f('unsloth/Qwen3.5-9B-GGUF', 'Qwen3.5-9B-Q4_K_M.gguf'), vue: f('unsloth/Qwen3.5-9B-GGUF', 'mmproj-F16.gguf') },
];

// Compléments photo remplacés par de plus légers : effacés de l'appareil au démarrage.
export const ANCIENS = [f('unsloth/Qwen3.5-4B-GGUF', 'mmproj-F16.gguf'), f('unsloth/Ministral-3-3B-Instruct-2512-GGUF', 'mmproj-F16.gguf')];

/** Lit un lien Hugging Face vers un fichier GGUF. Renvoie null s'il ne convient pas. */
export function depuisLien(lien) {
  let u;
  try { u = new URL(lien.trim()); } catch { return null; }
  const p = u.pathname.split('/').filter(Boolean);
  if (u.protocol !== 'https:' || u.hostname !== 'huggingface.co' || p.length < 5 || !['blob', 'resolve'].includes(p[2]) || !/\.gguf$/i.test(u.pathname)) return null;
  const nom = decodeURIComponent(p.at(-1)).replace(/\.gguf$/i, '');
  return { id: 'x-' + nom.replace(/[^\w.-]/g, '_'), n: nom, e: decodeURIComponent(p[0]), t: 'Ajouté par vous', perso: 1, url: HF + [p[0], p[1], 'resolve', ...p.slice(3)].join('/') };
}

// Mistral 5, avec le compte de la personne : ces IA demandent un très gros serveur.
export const MISTRAL = 'https://api.mistral.ai';
const mis = (api, n, t) => ({ id: 'mi-' + api, api, n, e: 'Mistral AI', t, vue: true, chez: 'Mistral', effort: 'low' });
export const MISTRAL5 = [mis('mistral-5-nano', 'Mistral 5 Nano', 'Rapide'), mis('mistral-5-flash', 'Mistral 5 Flash', 'Le plus fort')];

// Logo d'une IA d'après son nom, aussi pour celles qu'on ajoute soi-même. Le premier nom reconnu l'emporte.
const LOGOS = { qwen: /qw[eq]n|qwq/, mistral: /mi(ni|x)?stral|devstral|magistral|nemochonk/, gemma: /gemma/, hf: /smollm|zephyr/, openai: /gpt-|\bo[134]\b/, deepseek: /deepseek/, meta: /llama/, microsoft: /\bphi-?\d/, kimi: /kimi/, zai: /\bglm/, cohere: /command-|\baya\b/, nvidia: /nemotron/, ibm: /granite/, minimax: /minimax/ };
export const famille = nom => Object.entries(LOGOS).map(([k, r]) => [nom.toLowerCase().search(r), k]).filter(x => x[0] >= 0).sort((a, b) => a[0] - b[0])[0]?.[1] || '';
