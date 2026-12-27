export const VERSION = '0.24';

// Identifiants publics de l'application chez Google et Microsoft. Ce ne sont pas des secrets.
// Marche à suivre : voir CONNEXIONS.md. Vide : l'écran Applications propose de coller un identifiant.
export const GOOGLE = '';
export const MICROSOFT = '';

// Abonnement aux grands modèles : projet Supabase. Adresse et clé « publishable », publiques toutes les deux.
// Marche à suivre : ABONNEMENT.md. Vide : l'abonnement n'apparaît pas dans l'application.
export const SUPABASE = '';
export const SUPABASE_CLE = '';
export const PRIX = '4,99 €';

// Vrai dans l'app Apple, qui embarque cette même version web (dossier apple/).
export const APPLE = !!window.webkit?.messageHandlers?.thanksbob;
export const SITE = 'https://mcofirty.github.io/thanksbob/';
