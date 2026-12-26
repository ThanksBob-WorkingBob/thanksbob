// Relais vers les grands modèles. La clé de l'hébergeur ne quitte jamais ce serveur.
// Chaque réponse est comptée ; au plafond du mois, le relais refuse. Rien n'est enregistré des messages.
import { abonnement, base, cors, env, personne, rep } from '../_commun/commun.ts';

// Prix en euros par million de jetons (OVHcloud AI Endpoints), donc en millionièmes d'euro par jeton.
const MODELES: Record<string, { e: number; s: number; vue?: boolean; plus?: Record<string, unknown> }> = {
  'gpt-oss-120b': { e: .08, s: .40, plus: { reasoning_effort: 'low' } },
  'DeepSeek-V4.1-Flash-1017': { e: .27, s: 1.08, vue: true },
  'Qwen3.5-397B-A17B': { e: .60, s: 3.60, vue: true },
};
const PLAFOND = Math.round(+env('PLAFOND_EUROS', '1.50') * 1e6);
const TVA = +env('TVA', '1.20');            // les prix de l'hébergeur sont hors taxe
const REPONSE = 4000, JETONS_IMAGE = 3000, ENTREE = 60000;

// Un jeton fait au moins un octet en théorie ; deux octets par jeton est déjà très prudent en pratique.
const jetons = (messages: any[], outils: unknown) => {
  let images = 0;
  const texte = JSON.stringify([messages, outils], (k, v) => k === 'image_url' ? (images++, 0) : v);
  return { images, n: Math.ceil(new TextEncoder().encode(texte).length / 2) + images * JETONS_IMAGE };
};

Deno.serve(async r => {
  if (r.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(r) });
  if (r.method !== 'POST') return rep(r, { erreur: 'methode' }, 405);
  let rendre: ((cout: number) => Promise<void>) | null = null;
  try {
    const p = await personne(r);
    if (!p) return rep(r, { erreur: 'connexion' }, 401);
    if (!(await abonnement(p.id))?.actif) return rep(r, { erreur: 'abonnement' }, 403);

    const brut = await r.text();
    if (brut.length > 6e6) return rep(r, { erreur: 'taille' }, 413);
    let d; try { d = JSON.parse(brut); } catch { return rep(r, { erreur: 'demande' }, 400); }
    const m = Object.hasOwn(MODELES, d.model) && MODELES[d.model];
    if (!m || !Array.isArray(d.messages) || !d.messages.length) return rep(r, { erreur: 'demande' }, 400);
    const j = jetons(d.messages, d.tools);
    if (j.n > ENTREE) return rep(r, { erreur: 'taille' }, 413);
    if (j.images > (m.vue ? 1 : 0)) return rep(r, { erreur: 'image' }, 400);
    // Une image doit être jointe : une adresse ferait télécharger n'importe quoi à l'hébergeur.
    if (/"image_url":\{[^}]*"url":"(?!data:image\/)/.test(brut)) return rep(r, { erreur: 'image' }, 400);

    const max = Math.min(REPONSE, Math.max(256, (Number(d.max_tokens) || 1000) + 800)); // marge pour la réflexion
    const cout = (e: number, s: number) => Math.ceil((e * m.e + s * m.s) * TVA);
    const reserve = cout(j.n, max);
    const mois = await base('/rest/v1/rpc/reserver', { method: 'POST', body: { p_user: p.id, p_cout: reserve, p_plafond: PLAFOND } });
    if (!mois) return rep(r, { erreur: 'plafond' }, 402);
    let fait = false;
    rendre = async reel => {
      if (fait) return; fait = true;
      await base('/rest/v1/rpc/ajuster', { method: 'POST', body: { p_user: p.id, p_mois: mois, p_ecart: reel - reserve } });
    };

    const arret = new AbortController();
    const h = await fetch(env('IA_URL', 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1') + '/chat/completions', {
      method: 'POST', signal: arret.signal,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env('IA_CLE') },
      body: JSON.stringify({
        model: d.model, messages: d.messages, max_tokens: max, stream: true, stream_options: { include_usage: true },
        temperature: Math.min(1.5, Math.max(0, Number(d.temperature) || 0)),
        ...Array.isArray(d.tools) && d.tools.length ? { tools: d.tools.slice(0, 16) } : {}, ...m.plus,
      }),
    });
    if (!h.ok || !h.body) {
      console.error('hébergeur', h.status, (await h.text()).slice(0, 300));
      await rendre(0);
      return rep(r, { erreur: 'hebergeur' }, h.status === 429 ? 429 : 502);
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
