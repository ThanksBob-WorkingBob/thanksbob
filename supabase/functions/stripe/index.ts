// Stripe prévient ici à chaque paiement, renouvellement ou arrêt.
import { base, env, stripe } from '../_commun/commun.ts';

const enc = new TextEncoder();
async function signe(corps: string, entete: string) {
  const l = entete.split(',').map(x => x.split('=')), t = l.find(x => x[0] === 't')?.[1];
  if (!t || Math.abs(Date.now() / 1000 - +t) > 300) return false;
  const cle = await crypto.subtle.importKey('raw', enc.encode(env('STRIPE_SIGNATURE')), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  for (const [k, v] of l) {
    if (k !== 'v1' || !/^[0-9a-f]{64}$/.test(v)) continue;
    if (await crypto.subtle.verify('HMAC', cle, Uint8Array.from(v.match(/../g)!, x => parseInt(x, 16)), enc.encode(`${t}.${corps}`))) return true;
  }
  return false;
}

Deno.serve(async r => {
  const corps = await r.text();
  if (!env('STRIPE_SIGNATURE') || !await signe(corps, r.headers.get('stripe-signature') || '')) return new Response('signature', { status: 400 });
  const e = JSON.parse(corps);
  if (!/^customer\.subscription\.(created|updated|deleted)$/.test(e.type)) return new Response('ignoré');
  try {
    // On relit l'état actuel chez Stripe : les messages peuvent arriver dans le désordre.
    const s = await stripe('subscriptions/' + encodeURIComponent(e.data.object.id)), user_id = s.metadata?.user_id;
    if (!user_id) return new Response('sans compte');
    const [a] = await base(`/rest/v1/abonnements?user_id=eq.${encodeURIComponent(user_id)}&select=abonnement,statut`);
    // La fin d'un ancien abonnement n'efface pas le nouveau.
    if (a && a.abonnement !== s.id && !['active', 'trialing'].includes(s.status)) return new Response('ancien');
    const fin = s.items?.data?.[0]?.current_period_end ?? s.current_period_end;
    await base('/rest/v1/abonnements?on_conflict=user_id', {
      method: 'POST', prefer: 'resolution=merge-duplicates',
      body: { user_id, client: s.customer, abonnement: s.id, statut: s.status, formule: env('STRIPE_PRIX_INTENSIF') && s.items?.data?.[0]?.price?.id === env('STRIPE_PRIX_INTENSIF') ? 'intensif' : 'simple', fin: fin ? new Date(fin * 1000).toISOString() : null, arret: !!(s.cancel_at_period_end || s.cancel_at), maj: new Date().toISOString() },
    });
    return new Response('ok');
  } catch (x) {
    // Compte supprimé entre-temps : inutile que Stripe réessaie.
    if (/base 409/.test(String(x))) return new Response('compte absent');
    console.error(x); return new Response('erreur', { status: 500 });
  }
});
