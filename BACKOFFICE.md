# Le back office des comptes

Adresse : https://mcofirty.github.io/thanksbob/admin/

On y voit les comptes (adresse, date de création, dernière connexion, abonnement), on les cherche, et on peut les bloquer, les déconnecter partout ou les supprimer. Les discussions n'y sont pas : elles restent sur l'appareil de chaque personne.

## Mise en service (une seule fois)

Dans Supabase, « SQL Editor », « New query » :

1. Collez tout le contenu de [`supabase/migrations/20261227200000_administration.sql`](supabase/migrations/20261227200000_administration.sql), puis « Run ».
2. Dans une nouvelle requête, donnez-vous l'accès. Votre compte Thanks Bob doit déjà exister :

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
- L'accès tient à votre boîte mail : protégez-la avec la validation en deux étapes.
- Un administrateur ne peut être ni bloqué ni supprimé depuis cette page.
- Un compte encore abonné ne peut pas être supprimé : arrêtez d'abord l'abonnement dans Stripe.

## Ce que fait « Bloquer »

La personne est déconnectée (sous une heure sur un appareil déjà ouvert) et ne peut plus entrer dans son compte. Elle garde l'IA installée sur son appareil, qui marche sans compte.
