# L'abonnement aux grands modèles

L'IA installée sur l'appareil reste gratuite. L'abonnement donne accès à de grands modèles, hébergés chez OVHcloud, sur votre propre serveur, ou les deux : voir [HEBERGEMENT.md](HEBERGEMENT.md). Il n'apparaît dans l'application qu'une fois la mise en service terminée.

## Comment ça tourne

Application → Supabase (compte, abonnement, plafond, clé cachée) → OVHcloud AI Endpoints, payé à l'usage. Le paiement passe par Stripe.

- Pas de serveur à louer : sans abonné, l'IA ne coûte rien.
- Deux formules : simple à 2,99 € et intensive à 49,99 €. Chacune a un plafond de dépense mensuel, 1,50 € et 25 € par défaut. Au-delà, le serveur refuse.
- Mistral 5 passe par le service payant de Mistral. Il n'apparaît que si `MISTRAL_CLE` est remplie : demandez d'abord à Mistral, par écrit, le droit de le proposer dans votre abonnement.
- La base contient l'adresse mail, l'état de l'abonnement et la dépense du mois. Aucune discussion.

## Coûts (tarifs relevés le 26 décembre 2026)

Hypothèse : 1 500 jetons lus et 800 écrits par question, TVA de 20 % comprise.

| Modèle | Lu / écrit, par million, hors taxe | 1 000 questions | Questions dans 1,50 € |
|---|---|---|---|
| gpt-oss-20b | 0,04 € / 0,15 € | 0,22 € | 6 900 |
| Mistral 5 Nano | 0,09 € / 0,26 € | 0,42 € | 3 600 |
| gpt-oss-120b | 0,08 € / 0,40 € | 0,53 € | 2 800 |
| Mistral 5 Flash, intensif | 0,18 € / 0,52 € | 0,83 € | 1 800 |
| Gemma 4 26B | 0,25 € / 0,50 € | 0,93 € | 1 600 |
| DeepSeek V4.1 Flash, intensif | 0,27 € / 1,08 € | 1,52 € | 980 |
| Qwen 3.5 397B, intensif | 0,60 € / 3,60 € | 4,54 € | 330 |

À vérifier avant d'ouvrir : ces prix viennent en partie de comparateurs. Celui de Gemma 4 est celui de Scaleway, celui d'OVHcloud est à confirmer, comme les noms exacts `gpt-oss-20b` et `gemma-4-26b-a4b-it` dans leur catalogue. Ceux de Mistral sont provisoires et convertis des dollars ; le relais compte un peu plus large. Prix et noms se règlent dans `supabase/functions/ia/index.ts`.

Sur un abonnement à 2,99 € :

| | Par abonné et par mois |
|---|---|
| TVA, si vous y êtes soumis | 0,50 € |
| Stripe (1,5 % + 0,25 €, puis 0,7 % pour l'abonnement) | 0,32 € |
| IA, au pire (plafond) | 1,50 € |
| **Reste au minimum** | **0,68 €** |

Sur la formule intensive à 49,99 € :

| | Par abonné et par mois |
|---|---|
| TVA, si vous y êtes soumis | 8,33 € |
| Stripe (1,5 % + 0,25 €, puis 0,7 % pour l'abonnement) | 1,35 € |
| IA, au pire (plafond) | 25,00 € |
| **Reste au minimum** | **15,31 €** |

25 €, c'est environ 5 500 questions à Qwen 3.5 397B, 16 000 à DeepSeek V4.1 Flash ou 47 000 à gpt-oss-120b. Une question longue compte davantage : jusqu'à 110 000 jetons lus et 16 000 écrits. Ce sont des IA ouvertes : ne promettez pas qu'elles égalent ChatGPT ou Claude.

Frais fixes : Supabase, 0 € pour essayer, puis 25 $ par mois, car un projet gratuit se met en pause après une semaine sans activité. Ils sont couverts vers 33 abonnés à 2,99 €, dans le pire des cas. Impôts, cotisations et cartes hors Europe non compris.

Louer sa propre carte graphique (une H100, environ 2 050 € par mois sans l'éteindre) ne devient intéressant que vers 13 000 abonnés posant 300 questions par mois à gpt-oss-120b. Le calcul est dans [HEBERGEMENT.md](HEBERGEMENT.md).

## Mise en service

Aucune clé secrète ne doit être écrite dans ce dépôt : il est public.

1. **Supabase** : créez un projet, région Europe.
2. **OVHcloud** : créez un projet Public Cloud, puis une clé AI Endpoints.
3. **Stripe** : créez un produit avec deux prix mensuels, 2,99 € et 49,99 €. Notez l'identifiant de chaque prix (`price_…`). Activez le portail client et le changement de formule entre ces deux prix. Commencez en mode test.
4. **Installer la base et les fonctions**, depuis ce dossier :

       npx supabase login
       npx supabase link --project-ref VOTRE_PROJET
       npx supabase db push
       npx supabase functions deploy

5. **Secrets** : dans Supabase, « Edge Functions », « Secrets » :

   | Nom | Valeur |
   |---|---|
   | `IA_CLE` | clé OVHcloud AI Endpoints |
   | `MISTRAL_CLE` | facultatif : clé Mistral, après leur accord |
   | `STRIPE_CLE` | clé secrète Stripe |
   | `STRIPE_PRIX` | identifiant du prix à 2,99 € |
   | `STRIPE_PRIX_INTENSIF` | identifiant du prix à 49,99 € |
   | `STRIPE_SIGNATURE` | secret du webhook, étape 6 |
   | `PLAFOND_EUROS`, `PLAFOND_INTENSIF_EUROS` | facultatifs, 1.50 et 25 par défaut |
   | `SERVEUR_URL`, `SERVEUR_MODELES`, `SERVEUR_CLE` | facultatifs : votre propre serveur, voir HEBERGEMENT.md |

6. **Webhook Stripe** : adresse `https://VOTRE_PROJET.supabase.co/functions/v1/stripe`, événements `customer.subscription.created`, `updated` et `deleted`.
7. **Mails de connexion** : dans Supabase, « Authentication » :
   - modèles « Magic Link » et « Confirm signup » : mettez le code `{{ .Token }}` dans le texte ;
   - reliez votre propre service d'envoi (SMTP). Sans lui, Supabase n'écrit qu'aux membres du projet.
8. Mettez l'adresse du projet et la clé `sb_publishable_…` dans `docs/js/config.js`. Ces deux valeurs sont publiques. Passez aussi `ABONNEMENT` à `true`. Si vous changez un prix, changez aussi `PRIX` et `PRIX_INTENSIF` ici. Les plafonds ne se règlent qu'à un endroit, `PLAFOND_EUROS` et `PLAFOND_INTENSIF_EUROS` : l'application les demande au relais.

Avant d'encaisser de vrais paiements, il faut un statut pour vendre (micro-entreprise ou société), des conditions de vente avec le droit de rétractation, et une politique de confidentialité.
