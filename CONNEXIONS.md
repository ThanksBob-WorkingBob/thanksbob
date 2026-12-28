# Relier Google et Microsoft

Google et Microsoft demandent que l'application soit enregistrée une fois par la personne qui la publie. C'est gratuit. On obtient un « identifiant client », qui est public : ce n'est pas un mot de passe. Ne copiez jamais le « code secret » ici, l'application n'en a pas besoin.

Adresse de retour à donner aux deux, à l'identique :

    https://mcofirty.github.io/thanksbob/

## Google

1. Ouvrez https://console.cloud.google.com et créez un projet.
2. Dans « API et services », « Bibliothèque », activez **Gmail API**, **Google Calendar API** et **Google Drive API**.
3. Configurez l'écran de consentement : type « Externe ». Ajoutez les adresses des personnes qui vont essayer dans « Utilisateurs de test ».
4. Dans « Identifiants », créez un « ID client OAuth » de type **Application Web**.
5. Dans « URI de redirection autorisés », collez l'adresse de retour.
6. Copiez l'ID client, qui finit par `.apps.googleusercontent.com`.

Un seul bouton « Continuer avec Google » relie les trois. Tant que Google n'a pas validé l'application, elle est limitée à 100 personnes. Lire Gmail et Drive fait partie des accès les plus surveillés : la validation demande un contrôle de sécurité.

## Microsoft

1. Ouvrez https://entra.microsoft.com, puis « Inscriptions d'applications », « Nouvelle inscription ».
2. Choisissez les comptes professionnels **et personnels**.
3. Plateforme : **Application monopage (SPA)**, avec l'adresse de retour.
4. Copiez l'« ID d'application (client) ».

## GitHub

Sans rien régler, chaque personne crée une clé sur la page de GitHub que l'application ouvre, et la colle une fois. Pour que le bouton mène directement à la page de connexion de GitHub :

1. Ouvrez https://github.com/settings/developers, « OAuth Apps », « New OAuth App ».
2. Dans « Homepage URL », mettez l'adresse de retour ci-dessus. Dans « Authorization callback URL », collez l'adresse « Callback URL » que Supabase affiche dans « Authentication », « Sign In / Providers », « GitHub ».
3. Copiez le « Client ID » et le « Client secret » dans cette page de Supabase, jamais dans le dépôt ni dans une discussion. Activez GitHub.
4. Toujours dans Supabase, activez « Allow manual linking » : GitHub s'ajoute alors au compte Thanks Bob déjà ouvert.

Cette connexion donne accès à tous les projets de la personne. La clé, elle, peut se limiter à quelques projets.

## Où le mettre

- Pour tout le monde : dans `docs/js/config.js`.
- Pour essayer sur un seul appareil : dans l'application, Plus, Applications, Google ou Microsoft.
