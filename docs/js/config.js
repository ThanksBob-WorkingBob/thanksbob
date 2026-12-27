export const VERSION = '0.36';

// Identifiants publics de l'application chez Google et Microsoft. Ce ne sont pas des secrets.
// Marche à suivre : voir CONNEXIONS.md. Vide : l'écran Applications propose de coller un identifiant.
export const GOOGLE = '565861730093-lv00sj1klovp7cn93blu6lgjanhjk5rc.apps.googleusercontent.com';
export const MICROSOFT = '';

// Comptes Thanks Bob et abonnement aux grands modèles : projet Supabase. Adresse et clé « publishable », publiques toutes les deux.
// Marche à suivre : COMPTES.md. Vide : ni compte ni abonnement dans l'application.
export const SUPABASE = 'https://caztpugtctkskksrxgxv.supabase.co';
export const SUPABASE_CLE = 'sb_publishable_gFSPiTSnv_hwTtYf5FD4AA_wAopCFs-';
export const PRIX = '4,99 €';
// Les comptes marchent dès que Supabase est rempli (COMPTES.md). L'abonnement demande en plus Stripe et un hébergeur
// (ABONNEMENT.md) : passez à true une fois que c'est fait.
export const ABONNEMENT = false;
// true : impossible d'utiliser l'application sans compte. false : la page de connexion propose « Plus tard ».
export const COMPTE_OBLIGATOIRE = false;

// Vrai dans l'app Apple, qui embarque cette même version web (dossier apple/).
export const APPLE = !!window.webkit?.messageHandlers?.thanksbob;
document.documentElement.classList.toggle('apple', APPLE);
export const SITE = 'https://mcofirty.github.io/thanksbob/';
