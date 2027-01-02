# Les comptes

Le compte est le même pour Working Bob et pour Thanks Bob (dépôt `thanksbob-appPC`) : un seul projet Supabase, dont les fichiers sont ici, dans `supabase/`. Ses mails portent encore le nom « Thanks Bob » : c'est au propriétaire de décider du nom du compte.

Avec un compte, une personne se connecte par mail, ou avec Google ou Apple. Les comptes sont tenus par Supabase. Tant que `docs/js/config.js` est vide, l'application ne montre ni compte ni abonnement.

Le compte ne contient que l'adresse mail. Les discussions restent sur l'appareil, sauf si la personne active la synchronisation (partie 8).

Aucune clé secrète ne doit être écrite dans ce dépôt : il est public.

## 1. Créer le projet Supabase (gratuit)

1. Ouvrez https://supabase.com, créez un compte, puis un projet nommé « Thanks Bob », région **Europe**.
2. Dans « Project Settings », « API Keys », notez l'**adresse du projet** (`https://xxxx.supabase.co`) et la clé **publishable** (`sb_publishable_…`). Ces deux valeurs sont publiques.
3. Dans « Authentication », « URL Configuration » :
   - « Site URL » : `https://app.thanksbob.app/`
   - « Redirect URLs » : ajoutez la même adresse.
   - Pour l'application, ajoutez aussi `https://app.thanksbob.app/**`. Cette adresse reçoit la réponse et ouvre l'application (`HEBERGEMENT.md`).

Un projet gratuit se met en pause après une semaine sans visite. Pour un vrai lancement, comptez 25 $ par mois.

## 2. La connexion par mail

Le mail contient un code à 6 chiffres et un bouton : les deux marchent. Le bouton n'est accepté que dans le navigateur où le code a été demandé, pour cette adresse et pendant une heure : ailleurs, l'application demande le code.

1. « Authentication », « Emails » : ouvrez le modèle **Confirm signup** (premier mail, à l'inscription).
   - « Subject » : `Bienvenue chez Bob : votre code`
   - « Body » : remplacez tout par le contenu de [`supabase/mails/inscription.html`](supabase/mails/inscription.html).
2. Ouvrez le modèle **Magic Link** (les connexions suivantes).
   - « Subject » : `Votre code Thanks Bob`
   - « Body » : remplacez tout par le contenu de [`supabase/mails/connexion.html`](supabase/mails/connexion.html).

   Les images de ces mails sont sur le site (`site/img/mail/`, dépôt `thanksbob-site`).
3. Pour que tout le monde reçoive ce mail, reliez votre propre service d'envoi (« SMTP Settings ») : Brevo ou Resend ont une offre gratuite. Vous y choisissez aussi le nom et l'adresse de l'expéditeur. Sans lui, Supabase n'écrit qu'aux membres du projet, et très peu par heure.

## 3. Installer la suppression de compte et le back office

Un seul collage dans Supabase : voir [BACKOFFICE.md](BACKOFFICE.md).

## 4. Mettre les deux valeurs dans l'application

Dans `docs/js/config.js`, remplissez `SUPABASE` et `SUPABASE_CLE`. À partir de là, « Paramètres », « Compte » propose « Se connecter » et « Créer un compte ».

À la première ouverture, l'application fait d'abord choisir une IA, puis montre une page de connexion : se connecter, créer un compte, ou « Continuer sans compte ».

| | Sans compte (mode limité) | Avec un compte |
|---|---|---|
| IA installées, documents, photos, voix, mémoire | Oui | Oui |
| Recherche sur Internet, comparaison de produits | Non | Oui |
| Applications reliées (Google, Notion…) | Non | Oui |
| Votre propre serveur d'IA (Ollama, vLLM…) | Oui | Oui |
| Mistral 5 avec votre clé, autre IA de Hugging Face | Non | Oui |
| Comparer deux IA | Non | Oui |

Ce partage est dans `docs/js/app.js` (`limite`, `RESERVE`, `GARDES`). C'est un choix d'affichage, sur l'appareil : il ne protège rien de secret. Un accès déjà relié est gardé, et resert dès la connexion.

Avant de publier, vérifiez que n'importe qui reçoit le mail de connexion (partie 2) : sinon personne ne peut sortir du mode limité.

 Pour rendre le compte obligatoire, passez `COMPTE_OBLIGATOIRE` à `true` dans ce même fichier. Les profils enfants ne voient jamais cette page.

## 5. Google (facultatif)

Le bouton « Continuer avec Google » apparaît tout seul une fois Google activé dans Supabase.

1. Dans https://console.cloud.google.com, créez un « ID client OAuth » de type **Application Web** (le même projet que dans CONNEXIONS.md convient).
2. Dans « URI de redirection autorisés », collez l'adresse que Supabase affiche dans « Authentication », « Sign In / Providers », « Google » : `https://xxxx.supabase.co/auth/v1/callback`.
3. Dans cette même page de Supabase, activez Google et collez l'ID client et le **code secret**. Ici le code secret est nécessaire : il va dans Supabase, jamais dans ce dépôt ni dans une discussion.

Se connecter demande seulement le nom et l'adresse mail : Google ne réclame pas de contrôle de sécurité pour cela.

## 6. Apple (facultatif)

Il faut un compte développeur Apple, 99 $ par an. Dans Supabase, « Sign In / Providers », « Apple » : suivez le guide affiché (Services ID, clé de connexion). La clé d'Apple est à refaire tous les 6 mois.

## 7. Microsoft (facultatif)

« Sign In / Providers », « Azure » : même principe que Google, avec une inscription dans https://entra.microsoft.com.

## 8. La synchronisation entre appareils

Chaque personne peut l'activer dans « Paramètres », « Compte », « Synchronisation ». Elle est éteinte au départ, et la ligne n'apparaît qu'une fois la table installée.

Pour l'installer : dans Supabase, « SQL Editor », collez le contenu de [`supabase/installer.sql`](supabase/installer.sql) (il installe aussi la suppression de compte et le back office), puis « Run ».

- Voyagent : souvenirs, discussions, textes des documents joints et réglages de Bob. Restent sur l'appareil : IA installées, photos, clés, accès aux applications, profils des enfants.
- L'appareil chiffre tout (AES-256-GCM) avec un code de 20 caractères tiré au hasard. Supabase ne reçoit jamais ce code : ni vous ni Supabase ne pouvez lire la copie, ni la rouvrir si le code est perdu.
- Supabase voit seulement le compte, la taille de la copie et le moment où elle change.
- Une discussion continuée sur deux appareils en même temps est gardée en double. Une discussion effacée s'efface partout.
- La base gratuite de Supabase est limitée en taille : surveillez-la dans « Reports » si beaucoup de personnes l'activent.

Le code est dans `docs/js/synchro.js`. `node essais/synchro.mjs` le vérifie.

## 9. Mot de passe et double authentification

Tout se passe dans « Paramètres », « Compte ». Les deux sont facultatifs : la connexion par mail reste.

- **Mot de passe** : la personne en choisit un une fois connectée, dix caractères au moins. Dans Supabase, « Authentication », « Sign In / Providers », « Email » : laissez le fournisseur activé, mettez « Minimum password length » à 10, et activez « Secure password change » (un code par mail est alors demandé si la connexion a plus de 24 heures). Pour ce code, le modèle de mail **Reauthentication** doit contenir `{{ .Token }}`.
- **Double authentification** : le code d'une application du téléphone. Dans « Authentication », « Multi-Factor », activez « TOTP ».
- Pour que la base refuse aussi une session sans ce code, collez de nouveau [`supabase/installer.sql`](supabase/installer.sql) dans « SQL Editor », puis « Run ».
- Une personne a perdu son téléphone et sa clé : vérifiez que c'est bien elle, puis, dans « SQL Editor » : `delete from auth.mfa_factors where user_id = (select id from auth.users where email = '…');`. Elle se reconnecte par mail et peut réactiver la protection.

## 10. Partager un classeur

Dans Working Bob, une personne peut inviter d'autres personnes dans un classeur, avec le droit de lire ou de modifier. La ligne « Partager ce classeur » n'apparaît qu'une fois les tables installées.

Pour l'installer : dans Supabase, « SQL Editor », collez à nouveau le contenu de [`supabase/installer.sql`](supabase/installer.sql), puis « Run ». Ce qui était déjà installé ne change pas.

- Voyagent : nom, instructions, souvenirs du classeur, dépôts GitHub, textes des fichiers de référence, et les discussions partagées une à une. Restent sur l'appareil : dossiers, images, documents joints, réglages et coûts.
- L'appareil chiffre tout. La clé est dans le code d'invitation, que la personne donne elle-même : Supabase ne la reçoit jamais. Il voit seulement qui est dans quel classeur, avec quel droit.
- Une invitation sert une fois, pendant 7 jours. 30 personnes par classeur, 50 classeurs partagés par personne.
- Une personne retirée ne reçoit plus rien, mais garde ce qu'elle avait déjà reçu.

Le code est dans `docs/js/partage-classeur.js`. `essais/partages.sql` vérifie les droits dans une base à jeter.

## L'abonnement

Il reste caché tant que `ABONNEMENT` vaut `false` dans `docs/js/config.js`. Pour le vendre : [ABONNEMENT.md](ABONNEMENT.md).

## Ce qui manque encore

- Dans l'app Apple, le compte n'apparaît pas encore.
- Dans l'app Apple, la synchronisation n'existe pas encore, puisque le compte n'y est pas.
