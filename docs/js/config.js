// A.B.C : A grand changement, B nouvelle fonction, C corrections seulement (voir CLAUDE.md).
// Thanks Bob et Working Bob ont chacune la leur, et chacune avance de son côté.
export const VERSION = '3.1.1';
export const VERSION_WB = '7.0.0';
/** Les deux applications sont en bêta (demande du propriétaire) : ce mot suit leur nom dans « À propos », sur les fichiers à télécharger et les raccourcis (bureau/version.js). Vide, il disparaît partout. */
export const BETA = 'Beta';

// Identifiants publics de l'application chez Google et Microsoft. Ce ne sont pas des secrets.
// Marche à suivre : voir CONNEXIONS.md. Vide : l'écran Applications propose de coller un identifiant.
export const GOOGLE = '565861730093-lv00sj1klovp7cn93blu6lgjanhjk5rc.apps.googleusercontent.com';
export const MICROSOFT = '';

// Comptes Thanks Bob et abonnement aux grands modèles : projet Supabase. Adresse et clé « publishable », publiques toutes les deux.
// Marche à suivre : COMPTES.md. Vide : ni compte ni abonnement dans l'application.
export const SUPABASE = 'https://caztpugtctkskksrxgxv.supabase.co';
export const SUPABASE_CLE = 'sb_publishable_gFSPiTSnv_hwTtYf5FD4AA_wAopCFs-';
export const PRIX = '2,99 €', PRIX_INTENSIF = '49,99 €';
// Les comptes marchent dès que Supabase est rempli (COMPTES.md). L'abonnement demande en plus Stripe et un hébergeur
// (ABONNEMENT.md) : passez à true une fois que c'est fait.
export const ABONNEMENT = false;
// true : impossible d'utiliser l'application sans compte. false : le compte n'est demandé que pour les fonctions qui l'exigent.
export const COMPTE_OBLIGATOIRE = false;

// Vrai seulement dans une application Apple qui afficherait cette version web. Celle du dossier apple/ est native : elle ne le fait pas.
export const APPLE = !!window.webkit?.messageHandlers?.thanksbob;
// Vrai dans l'application de bureau (dossier bureau/), qui embarque aussi cette version web.
export const BUREAU = !!window.thanksbobBureau;
// Dans une application, les services renvoient vers le site, qui fait suivre la réponse à l'application.
export const NATIF = APPLE || BUREAU;
// L'application en ligne, et le site qui la présente (publié par le dépôt thanksbob-site).
export const SITE = 'https://app.thanksbob.app/', VITRINE = 'https://thanksbob.app/';
// Adresse mail du support, publique : elle s'affiche dans Paramètres, « Contacter le support ». Vide : la ligne n'apparaît pas.
export const SUPPORT = '';

/** Le guide change avec l'application : qui l'a vu avant la version `GUIDE` se voit proposer les nouveautés, et elles seules. */
export const GUIDE = 7;
export const aVoir = v => !v ? 'visite:0' : v < GUIDE ? 'visiteneuf' : '';
