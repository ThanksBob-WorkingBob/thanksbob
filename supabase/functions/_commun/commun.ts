export const env = (n: string, defaut = '') => Deno.env.get(n) || defaut;
const cles = (n: string) => { try { return JSON.parse(env(n)).default as string; } catch { return ''; } };
const URL_ = env('SUPABASE_URL');
const SECRETE = cles('SUPABASE_SECRET_KEYS') || env('SUPABASE_SERVICE_ROLE_KEY');
const PUBLIQUE = cles('SUPABASE_PUBLISHABLE_KEYS') || env('SUPABASE_ANON_KEY');

const ORIGINES = env('ORIGINES', 'https://thanksbob.app,https://mcofirty.github.io').split(',');
export const APP = env('APP', 'https://thanksbob.app/');
export const cors = (r: Request) => ({
  'Access-Control-Allow-Origin': ORIGINES.includes(r.headers.get('origin') || '') ? r.headers.get('origin')! : ORIGINES[0],
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  Vary: 'Origin',
});
export const rep = (r: Request, corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { ...cors(r), 'Content-Type': 'application/json' } });

// Les anciennes clés sont des jetons, les nouvelles (sb_secret_) vont seulement dans « apikey ».
const secretes = () => ({ apikey: SECRETE, ...SECRETE.startsWith('sb_') ? {} : { Authorization: 'Bearer ' + SECRETE } });
export async function base(chemin: string, o: { method?: string; body?: unknown; prefer?: string } = {}) {
  const r = await fetch(URL_ + chemin, {
    method: o.method || 'GET',
    headers: { ...secretes(), 'Content-Type': 'application/json', ...o.prefer ? { Prefer: o.prefer } : {} },
    body: o.body === undefined ? undefined : JSON.stringify(o.body),
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`base ${r.status} ${chemin.split('?')[0]} ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : null;
}

/** Personne connectée, vérifiée par Supabase, ou null. */
export async function personne(r: Request): Promise<{ id: string; email: string } | null> {
  const a = r.headers.get('authorization') || '';
  if (!/^Bearer .+/.test(a)) return null;
  const u = await fetch(URL_ + '/auth/v1/user', { headers: { apikey: PUBLIQUE, Authorization: a } });
  if (!u.ok) { await u.body?.cancel(); return null; }
  const p = await u.json();
  return p?.id ? { id: p.id, email: p.email } : null;
}

export async function abonnement(id: string) {
  const [a] = await base(`/rest/v1/abonnements?user_id=eq.${encodeURIComponent(id)}&select=*`);
  // Un jour de marge, le temps que Stripe confirme le renouvellement.
  return a ? { ...a, actif: ['active', 'trialing'].includes(a.statut) && Date.parse(a.fin) + 864e5 > Date.now() } : null;
}

export async function stripe(chemin: string, corps?: Record<string, string>, method = corps ? 'POST' : 'GET') {
  const r = await fetch(env('STRIPE_URL', 'https://api.stripe.com') + '/v1/' + chemin, {
    method, headers: { Authorization: 'Bearer ' + env('STRIPE_CLE'), ...corps ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {} },
    body: corps && new URLSearchParams(corps),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`stripe ${r.status} ${j.error?.code || j.error?.type || ''}`);
  return j;
}
