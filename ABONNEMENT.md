# L'abonnement aux grands modèles

L'IA installée sur l'appareil reste gratuite. L'abonnement donne accès à de grands modèles, hébergés chez OVHcloud, sur votre propre serveur, ou les deux : voir [HEBERGEMENT.md](HEBERGEMENT.md). Il n'apparaît dans l'application qu'une fois la mise en service terminée.

## Comment ça tourne

Application → Supabase (compte, abonnement, plafond, clé cachée) → OVHcloud AI Endpoints, payé à l'usage. Le paiement passe par Stripe.

- Pas de serveur à louer : sans abonné, l'IA ne coûte rien.
- Chaque abonné a un plafond de dépense mensuel, 1,50 € par défaut. Au-delà, le serveur refuse.
- La base contient l'adresse mail, l'état de l'abonnement et la dépense du mois. Aucune discussion.

## Coûts (tarifs relevés le 26 décembre 2026)

Hypothèse : 1 500 jetons lus et 800 écrits par question, TVA de 20 % comprise.

| Modèle | Lu / écrit, par million, hors taxe | 1 000 questions | Questions dans 1,50 € |
|---|---|---|---|
| gpt-oss-120b | 0,08 € / 0,40 € | 0,53 € | 2 800 |
| DeepSeek V4.1 Flash | 0,27 € / 1,08 € | 1,52 € | 980 |
| Qwen 3.5 397B | 0,60 € / 3,60 € | 4,54 € | 330 |

Sur un abonnement à 4,99 € :

| | Par abonné et par mois |
|---|---|
| TVA, si vous y êtes soumis | 0,83 € |
| Stripe (1,5 % + 0,25 €, puis 0,7 % pour l'abonnement) | 0,36 € |
| IA, au pire (plafond) | 1,50 € |
| **Reste au minimum** | **2,30 €** |

Frais fixes : Supabase, 0 € pour essayer, puis 25 $ par mois, car un projet gratuit se met en pause après une semaine sans activité. Ils sont couverts vers 11 abonnés, dans le pire des cas. Impôts, cotisations et cartes hors Europe non compris.

Louer sa propre carte graphique (une H100, environ 2 050 € par mois sans l'éteindre) ne devient intéressant que vers 13 000 abonnés posant 300 questions par mois à gpt-oss-120b. Le calcul est dans [HEBERGEMENT.md](HEBERGEMENT.md).

## Mise en service

Aucune clé secrète ne doit être écrite dans ce dépôt : il est public.

1. **Supabase** : créez un projet, région Europe.
2. **OVHcloud** : créez un projet Public Cloud, puis une clé AI Endpoints.
3. **Stripe** : créez un produit avec un prix mensuel de 4,99 €. Notez l'identifiant du prix (`price_…`). Activez le portail client. Commencez en mode test.
4. **Installer la base et les fonctions**, depuis ce dossier :

       npx supabase login
       npx supabase link --project-ref VOTRE_PROJET
       npx supabase db push
       npx supabase functions deploy

5. **Secrets** : dans Supabase, « Edge Functions », « Secrets » :

   | Nom | Valeur |
   |---|---|
   | `IA_CLE` | clé OVHcloud AI Endpoints |
   | `STRIPE_CLE` | clé secrète Stripe |
   | `STRIPE_PRIX` | identifiant du prix |
   | `STRIPE_SIGNATURE` | secret du webhook, étape 6 |
   | `PLAFOND_EUROS` | facultatif, 1.50 par défaut |
   | `SERVEUR_URL`, `SERVEUR_MODELES`, `SERVEUR_CLE` | facultatifs : votre propre serveur, voir HEBERGEMENT.md |

6. **Webhook Stripe** : adresse `https://VOTRE_PROJET.supabase.co/functions/v1/stripe`, événements `customer.subscription.created`, `updated` et `deleted`.
7. **Mails de connexion** : dans Supabase, « Authentication » :
   - modèles « Magic Link » et « Confirm signup » : mettez le code `{{ .Token }}` dans le texte ;
   - reliez votre propre service d'envoi (SMTP). Sans lui, Supabase n'écrit qu'aux membres du projet.
8. Mettez l'adresse du projet et la clé `sb_publishable_…` dans `docs/js/config.js`. Ces deux valeurs sont publiques. Passez aussi `ABONNEMENT` à `true`. Si vous changez le prix, changez aussi `PRIX` ici. Le plafond ne se règle qu'à un endroit, `PLAFOND_EUROS` : l'application le demande au relais.

Avant d'encaisser de vrais paiements, il faut un statut pour vendre (micro-entreprise ou société), des conditions de vente avec le droit de rétractation, et une politique de confidentialité.
