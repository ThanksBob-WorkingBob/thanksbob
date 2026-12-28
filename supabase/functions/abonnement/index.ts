// S'abonner, gérer ou supprimer son compte. Le paiement se fait sur la page de Stripe.
import { abonnement, APP, base, cors, env, personne, rep, stripe } from '../_commun/commun.ts';

Deno.serve(async r => {
  if (r.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(r) });
  if (r.method !== 'POST') return rep(r, { erreur: 'methode' }, 405);
  try {
    const p = await personne(r);
    if (!p) return rep(r, { erreur: 'connexion' }, 401);
    const { action, formule } = await r.json().catch(() => ({})), a = await abonnement(p.id);
    const encours = a?.abonnement && !['aucun', 'canceled', 'incomplete_expired'].includes(a.statut);

    if (action === 'supprimer') {
      // Le paiement s'arrête d'abord : jamais de compte effacé encore débité.
      if (encours) await stripe('subscriptions/' + encodeURIComponent(a.abonnement), undefined, 'DELETE');
      await base('/auth/v1/admin/users/' + p.id, { method: 'DELETE' });
      return rep(r, { ok: true });
    }
    if (action === 'gerer' || action === 'abonner' && encours) {
      if (!a?.client) return rep(r, { erreur: 'abonnement' }, 404);
      return rep(r, { url: (await stripe('billing_portal/sessions', { customer: a.client, return_url: APP })).url });
    }
    if (action !== 'abonner') return rep(r, { erreur: 'demande' }, 400);
    const prix = env(formule === 'intensif' ? 'STRIPE_PRIX_INTENSIF' : 'STRIPE_PRIX');
    if (!prix) return rep(r, { erreur: 'formule' }, 400);
    const s = await stripe('checkout/sessions', {
      mode: 'subscription', locale: 'fr',
      'line_items[0][price]': prix, 'line_items[0][quantity]': '1',
      'subscription_data[metadata][user_id]': p.id,
      ...a?.client ? { customer: a.client } : { customer_email: p.email },
      success_url: APP + '?abonnement=ok', cancel_url: APP,
    });
    return rep(r, { url: s.url });
  } catch (e) { console.error(e); return rep(r, { erreur: 'serveur' }, 500); }
});
