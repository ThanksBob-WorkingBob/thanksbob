// Relais vers les grands modèles. La clé de l'hébergeur ne quitte jamais ce serveur.
// Chaque réponse est comptée ; au plafond du mois, le relais refuse. Rien n'est enregistré des messages.
import { abonnement, base, cors, env, personne, rep } from '../_commun/commun.ts';

// Deux hébergeurs possibles : votre propre serveur (dossier hebergement/), et un hébergeur payé à l'usage.
// Le vôtre passe d'abord ; s'il est éteint ou saturé, l'autre prend le relais pour les modèles qu'il propose.
// Prix en euros par million de jetons, hors taxe. Sur votre serveur, ils servent seulement à partager l'usage entre abonnés.
type Modele = { n: string; t: string; e: number; s: number; vue?: boolean; usage?: boolean; mistral?: boolean; formule?: 'intensif'; plus?: Record<string, unknown> };
const DEFAUT: Record<string, Modele> = {
  // Mistral 5 : seulement chez Mistral, et seulement si MISTRAL_CLE est remplie (accord de Mistral nécessaire, voir ABONNEMENT.md).
  'mistral-5-nano': { n: 'Mistral 5 Nano', t: 'Pour tous les jours', e: .10, s: .27, vue: true, mistral: true, plus: { reasoning_effort: 'low' } },
  'gpt-oss-20b': { n: 'GPT-OSS 20B', t: 'Réponses rapides', e: .04, s: .15, plus: { reasoning_effort: 'low' } },
  'gpt-oss-120b': { n: 'GPT-OSS 120B', t: 'Questions difficiles', e: .08, s: .40, plus: { reasoning_effort: 'low' } },
  'gemma-4-26b-a4b-it': { n: 'Gemma 4 26B', t: 'Lit les photos', e: .25, s: .50, vue: true },
  // Réservées à la formule intensive.
  'mistral-5-flash': { n: 'Mistral 5 Flash', t: 'Travailler et rédiger', e: .19, s: .53, vue: true, mistral: true, formule: 'intensif', plus: { reasoning_effort: 'low' } },
  'DeepSeek-V4.1-Flash-1017': { n: 'DeepSeek V4.1 Flash', t: 'Raisonner, lit les photos', e: .27, s: 1.08, vue: true, formule: 'intensif' },
  'Qwen3.5-397B-A17B': { n: 'Qwen 3.5 397B', t: 'Le plus difficile, lit les photos', e: .60, s: 3.60, vue: true, formule: 'intensif' },
};
const lus = (() => { try { return JSON.parse(env('MODELES', 'null')) as Record<string, Modele> | null; } catch { console.error('MODELES illisible'); return null; } })();
const SERVEUR = env('SERVEUR_URL').replace(/\/+$/, ''), CHEZ_MOI = SERVEUR ? env('SERVEUR_MODELES').split(',').map(x => x.trim()).filter(Boolean) : [];
const USAGE = env('IA_CLE') ? env('IA_URL', 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1') : '';
const NOMS = { moi: env('SERVEUR_NOM', 'Thanks Bob'), usage: env('IA_NOM', 'OVHcloud'), mistral: 'Mistral' };
const MISTRAL = env('MISTRAL_CLE') ? env('MISTRAL_URL', 'https://api.mistral.ai/v1') : '';
type Lieu = keyof typeof NOMS;
// Où un modèle peut tourner. Un modèle ajouté par MODELES n'existe chez l'hébergeur à l'usage que s'il le dit ("usage": true).
const lieux = (id: string, m: Modele) => [CHEZ_MOI.includes(id) && 'moi', MISTRAL && m.mistral && 'mistral', USAGE && !m.mistral && (m.usage ?? Object.hasOwn(DEFAUT, id)) && 'usage'].filter(Boolean) as Lieu[];
const MODELES = Object.fromEntries(Object.entries(lus || DEFAUT).filter(([id, m]) => m && m.e >= 0 && m.s >= 0 && lieux(id, m).length));
const DELAI = +env('SERVEUR_DELAI', '12') * 1000;   // attente du premier signe de votre serveur
// Par formule : dépense du mois, longueur d'une réponse et d'une demande (en jetons).
const FORMULES = {
  simple: { plafond: Math.round(+env('PLAFOND_EUROS', '1.50') * 1e6), reponse: 4000, entree: 60000 },
  intensif: { plafond: Math.round(+env('PLAFOND_INTENSIF_EUROS', '25') * 1e6), reponse: 16000, entree: 110000 },
};
const TVA = +env('TVA', '1.20');            // les prix de l'hébergeur sont hors taxe
const JETONS_IMAGE = 3000;

// Un jeton fait au moins un octet en théorie ; deux octets par jeton est déjà très prudent en pratique.
const jetons = (messages: any[], outils: unknown) => {
  let images = 0;
  const texte = JSON.stringify([messages, outils], (k, v) => k === 'image_url' ? (images++, 0) : v);
  return { images, n: Math.ceil(new TextEncoder().encode(texte).length / 2) + images * JETONS_IMAGE };
};

Deno.serve(async r => {
  if (r.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(r) });
  // Liste publique : ce que l'application propose, et à qui partent les messages.
  if (r.method === 'GET') return rep(r, { modeles: Object.entries(MODELES).map(([api, m]) => ({ api, n: m.n, t: m.t, vue: !!m.vue, formule: m.formule || 'simple', chez: lieux(api, m).map(l => NOMS[l]).join(', ou ') })) });
  if (r.method !== 'POST') return rep(r, { erreur: 'methode' }, 405);
  let rendre: ((cout: number) => Promise<void>) | null = null;
  try {
    const p = await personne(r);
    if (!p) return rep(r, { erreur: 'connexion' }, 401);
    const a = await abonnement(p.id);
    if (!a?.actif) return rep(r, { erreur: 'abonnement' }, 403);
    const f = FORMULES[a.formule as keyof typeof FORMULES] || FORMULES.simple;

    const brut = await r.text();
    if (brut.length > 6e6) return rep(r, { erreur: 'taille' }, 413);
    let d; try { d = JSON.parse(brut); } catch { return rep(r, { erreur: 'demande' }, 400); }
    const m = Object.hasOwn(MODELES, d.model) && MODELES[d.model];
    if (!m || !Array.isArray(d.messages) || !d.messages.length) return rep(r, { erreur: 'demande' }, 400);
    if (m.formule && a.formule !== m.formule) return rep(r, { erreur: 'formule' }, 403);
    const j = jetons(d.messages, d.tools);
    if (j.n > f.entree) return rep(r, { erreur: 'taille' }, 413);
    if (j.images > (m.vue ? 1 : 0)) return rep(r, { erreur: 'image' }, 400);
    // Du texte, ou une image jointe. Une adresse ferait télécharger n'importe quoi à l'hébergeur.
    const sain = (x: any) => x?.type === 'text' ? typeof x.text === 'string' : x?.type === 'image_url' && typeof x.image_url?.url === 'string' && x.image_url.url.startsWith('data:image/');
    if (!d.messages.every((x: any) => x && (x.content == null || typeof x.content === 'string' || Array.isArray(x.content) && x.content.every(sain)))) return rep(r, { erreur: 'image' }, 400);

    const max = Math.min(f.reponse, Math.max(256, (Number(d.max_tokens) || 1000) + 800)); // marge pour la réflexion
    const cout = (e: number, s: number) => Math.ceil((e * m.e + s * m.s) * TVA);
    const reserve = cout(j.n, max);
    const mois = await base('/rest/v1/rpc/reserver', { method: 'POST', body: { p_user: p.id, p_cout: reserve, p_plafond: f.plafond } });
    if (!mois) return rep(r, { erreur: 'plafond' }, 402);
    let fait = false;
    rendre = async reel => {
      if (fait) return; fait = true;
      await base('/rest/v1/rpc/ajuster', { method: 'POST', body: { p_user: p.id, p_mois: mois, p_ecart: reel - reserve } });
    };

    let arret = new AbortController();
    // Mistral donne toujours la mesure à la fin : l'option n'est demandée qu'aux autres.
    const corps = (l: Lieu) => JSON.stringify({
      model: d.model, messages: d.messages, max_tokens: max, stream: true, ...l === 'mistral' ? {} : { stream_options: { include_usage: true } },
      temperature: Math.min(1.5, Math.max(0, Number(d.temperature) || 0)),
      ...Array.isArray(d.tools) && d.tools.length ? { tools: d.tools.slice(0, 16) } : {}, ...m.plus,
    });
    const appeler = async (l: Lieu, dernier: boolean) => {
      // Votre serveur doit répondre vite : sinon la demande part chez l'autre hébergeur.
      const trop = dernier ? 0 : setTimeout(() => arret.abort('lent'), DELAI);
      try {
        return await fetch(({ moi: SERVEUR, usage: USAGE, mistral: MISTRAL })[l] + '/chat/completions', {
          method: 'POST', signal: arret.signal, body: corps(l),
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env({ moi: 'SERVEUR_CLE', usage: 'IA_CLE', mistral: 'MISTRAL_CLE' }[l]) },
        });
      } finally { clearTimeout(trop); }
    };
    let h: Response | null = null;
    const ou = lieux(d.model, m);
    for (const [i, l] of ou.entries()) {
      const dernier = i === ou.length - 1;
      try { h = await appeler(l, dernier); } catch (e) {
        console.error(l, 'injoignable', String(e).slice(0, 120)); h = null;
        arret = new AbortController();
        continue;
      }
      // Éteint, en panne ou saturé : on essaie l'hébergeur suivant.
      if (h.ok || dernier || ![408, 429, 500, 502, 503, 504].includes(h.status)) break;
      console.error(l, h.status); await h.body?.cancel(); h = null;
    }
    if (!h) { await rendre(0); return rep(r, { erreur: 'pause' }, 503); }
    if (!h.ok || !h.body) {
      console.error('hébergeur', h.status, (await h.text()).slice(0, 300));
      await rendre(0);
      return rep(r, { erreur: 'hebergeur' }, h.status === 429 ? 429 : [502, 503, 504].includes(h.status) ? 503 : 502);
    }

    const lecteur = h.body.getReader(), dec = new TextDecoder();
    let reste = '', octets = 0, usage: { prompt_tokens: number; completion_tokens: number } | null = null;
    const lireUsage = (x: string) => {
      const l = (reste + x).split('\n'); reste = l.pop()!;
      for (const y of l) if (y.startsWith('data:')) {
        try { const z = JSON.parse(y.slice(5)); if (z.usage) usage = z.usage; for (const c of z.choices || []) octets += JSON.stringify(c.delta || {}).length; } catch { /* [DONE] */ }
      }
    };
    // Sans mesure de l'hébergeur (arrêt en cours de route), on compte large à partir du texte reçu.
    const compter = () => rendre!(usage ? cout(usage.prompt_tokens, usage.completion_tokens) : Math.min(reserve, cout(j.n, octets / 3)))
      .catch(e => console.error('compte', e));
    const garder = (x: Promise<unknown>) => (globalThis as any).EdgeRuntime?.waitUntil?.(x);
    return new Response(new ReadableStream({
      async pull(c) {
        try {
          const { done, value } = await lecteur.read();
          if (done) { await compter(); return c.close(); }
          lireUsage(dec.decode(value, { stream: true })); c.enqueue(value);
        } catch (e) { await compter(); c.error(e); }
      },
      cancel() { arret.abort(); const x = compter(); garder(x); return x; },
    }), { headers: { ...cors(r), 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error(e);
    await rendre?.(0).catch(() => {});
    return rep(r, { erreur: 'serveur' }, 500);
  }
});
