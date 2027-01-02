# Le back office des comptes

Adresse : https://app.thanksbob.app/admin/, tant que cette adresse sert la page. La page est dans ce dépôt (`docs/admin/`) ; depuis que ce dépôt ne publie plus rien en ligne, il lui faut un hébergement (`HEBERGEMENT.md`).

On y voit les comptes (adresse, date de création, dernière connexion, abonnement), on les cherche, et on peut les bloquer, les déconnecter partout ou les supprimer. Les discussions n'y sont pas : elles restent sur l'appareil de chaque personne.

## Mise en service (une seule fois)

Dans Supabase, « SQL Editor », « New query » :

1. Collez tout le contenu de [`supabase/installer.sql`](supabase/installer.sql), puis « Run ». Il installe aussi la synchronisation et la validation en deux étapes.
2. Dans une nouvelle requête, donnez-vous l'accès. Votre compte doit déjà exister :

       insert into public.admins (user_id)
       select id from auth.users where email = 'VOTRE@ADRESSE'
       returning user_id;

   Une ligne doit s'afficher. Aucune ligne : l'adresse n'a pas encore de compte.

La première étape fait aussi marcher « Supprimer mon compte » dans l'application.

## Ajouter ou retirer un administrateur

Seulement depuis « SQL Editor ». Pour retirer :

    delete from public.admins
    where user_id = (select id from auth.users where email = 'SON@ADRESSE');

## Sécurité

- La page est publique, pas les données. À chaque demande, la base vérifie que la personne connectée est administratrice.
- Sans autre réglage, l'accès tient à votre boîte mail. Activez la validation en deux étapes du back office (ci-dessous), et protégez aussi votre boîte mail.
- Un administrateur ne peut être ni bloqué ni supprimé depuis cette page.
- Un compte encore abonné ne peut pas être supprimé : arrêtez d'abord l'abonnement dans Stripe.

## Validation en deux étapes

Elle ajoute, après le code reçu par mail, le code d'une application d'authentification (Google Authenticator, 2FAS, 1Password…).

1. Elle est installée avec `supabase/installer.sql` (ci-dessus).
2. Dans Supabase, « Authentication », « Multi-Factor » : vérifiez que « TOTP » est activé.
3. Ouvrez le back office, connectez-vous, puis touchez « Activer la validation en deux étapes ». Scannez l'image et entrez le code.

À partir de là, la base refuse le back office à ce compte tant que le second code n'a pas été donné. Un administrateur qui ne l'a pas activée entre encore avec son seul mail : demandez-le à chacun.

Téléphone perdu : dans Supabase, « Authentication », « Users », ouvrez votre compte et supprimez son facteur d'authentification. Vous pourrez alors en activer un nouveau.

## Ce que fait « Bloquer »

La personne est déconnectée (sous une heure sur un appareil déjà ouvert) et ne peut plus entrer dans son compte. Elle garde l'IA installée sur son appareil, qui marche sans compte.
