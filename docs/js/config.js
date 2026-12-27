export const VERSION = '0.26';

// Identifiants publics de l'application chez Google et Microsoft. Ce ne sont pas des secrets.
// Marche à suivre : voir CONNEXIONS.md. Vide : l'écran Applications propose de coller un identifiant.
export const GOOGLE = '';
export const MICROSOFT = '';

// Comptes Thanks Bob et abonnement aux grands modèles : projet Supabase. Adresse et clé « publishable », publiques toutes les deux.
// Marche à suivre : COMPTES.md. Vide : ni compte ni abonnement dans l'application.
export const SUPABASE = '';
export const SUPABASE_CLE = '';
export const PRIX = '4,99 €';
// Les comptes marchent dès que Supabase est rempli (COMPTES.md). L'abonnement demande en plus Stripe et un hébergeur
// (ABONNEMENT.md) : passez à true une fois que c'est fait.
export const ABONNEMENT = false;

// Vrai dans l'app Apple, qui embarque cette même version web (dossier apple/).
export const APPLE = !!window.webkit?.messageHandlers?.thanksbob;
export const SITE = 'https://mcofirty.github.io/thanksbob/';
