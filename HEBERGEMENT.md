# Hébergement

Working Bob est une application d'ordinateur : ce dépôt ne publie plus rien en ligne. Deux choses restent à héberger : quelques pages dont l'application a besoin, et, si vous le voulez, votre propre serveur pour les grands modèles.

## Ce que l'application attend d'une adresse en ligne

L'adresse est `SITE`, dans `docs/js/config.js` (et `bureau/principal.js`) : `https://app.thanksbob.app/`. Jusqu'à la séparation des deux applications, ce dépôt la servait avec GitHub Pages (dossier `docs/`). Elle est maintenant servie par le dépôt de Thanks Bob, `thanksbob-appPC`. Tant que `SITE` ne change pas, Working Bob dépend donc de ce que ce dépôt-là publie :

| Besoin | Ce qui doit répondre à cette adresse |
|---|---|
| Retour d'une connexion (compte par mail, Google, Apple, GitHub, applications reliées) | La page d'accueil : quand l'adresse porte `state=apple.…`, elle rouvre l'application par `thanksbob://retour…`. Les adresses de retour déclarées chez Supabase, Google et les autres sont celle-ci (`COMPTES.md`, `CONNEXIONS.md`). |
| Lien invité d'une discussion | `invite.html` et `js/invite.js`. Ceux de ce dépôt (`docs/invite.html`) sont aux couleurs de Working Bob, mais ne sont publiés nulle part. |
| Langues, en secours | `js/langues/en.js`… L'application les prend d'abord dans sa publication (`langue-en.js`). |
| Back office des comptes | `admin/` (`BACKOFFICE.md`). La page est dans ce dépôt (`docs/admin/`), avec `supabase/`, et n'est publiée nulle part non plus. |

À décider par le propriétaire : laisser ces pages au dépôt de Thanks Bob, ou leur donner une adresse propre à Working Bob (par exemple GitHub Pages de ce dépôt, dossier `docs/`, avec son nom de domaine), puis changer `SITE` et les adresses de retour déclarées chez chaque service. Sans cela, ne changez pas `SITE`.

# Votre propre serveur pour les grands modèles

Vous louez une machine avec carte graphique, vous y installez l'IA avec le dossier `hebergement/`, et les abonnés y passent. Personne d'autre que vous ne voit la machine.

## Comment ça tourne

Application → Supabase (compte, abonnement, plafond) → **votre serveur** → sinon l'hébergeur à l'usage (OVHcloud), s'il est configuré.

- L'application ne parle jamais à votre serveur directement. Sa clé reste dans Supabase.
- Votre serveur passe d'abord. Éteint, en panne, saturé ou muet pendant 12 secondes : la demande part chez l'autre hébergeur, pour les modèles qu'il propose aussi.
- Sans autre hébergeur, l'application dit que les grands modèles font une pause. Rien n'est compté à l'abonné.
- L'application affiche chez qui tourne chaque modèle. La liste vient du relais : pas besoin de republier l'application pour la changer.

## Confidentialité

- Aucun message n'est écrit sur le disque : vLLM n'enregistre pas les demandes (réglage d'origine, ne l'activez pas) et Caddy ne tient aucun journal.
- Le serveur ne reçoit ni l'adresse mail ni l'identifiant de l'abonné : seulement les messages.
- Seuls les ports 22, 80 et 443 sont ouverts. Tout passe en HTTPS. Sans la clé, le serveur refuse.
- Louez la machine en Europe. Vous êtes responsable de ces données : dites-le dans votre politique de confidentialité.
- Qui a le mot de passe de la machine peut tout voir. Gardez l'accès pour vous seul.

## Ce que ça coûte (prix relevés fin décembre 2026, à vérifier)

| Machine | Modèle | Prix hors taxe |
|---|---|---|
| 1 carte H100 de 80 Go | GPT-OSS 120B | environ 2,80 € l'heure, soit 2 050 € par mois sans l'éteindre |
| 2 cartes H100 | Qwen 3.5 122B, lit les photos | environ 5,60 € l'heure, soit 4 100 € par mois |

À comparer avec OVHcloud à l'usage : 0,53 € les 1 000 questions à GPT-OSS 120B.

| Abonnés (300 questions par mois chacun) | À l'usage | Votre serveur, 1 carte |
|---|---|---|
| 100 | 16 € | 2 050 € |
| 1 000 | 160 € | 2 050 € |
| 15 000 | 2 400 € | 2 050 € |

**Votre serveur coûte plus cher tant que vous n'avez pas environ 13 000 abonnés actifs.** Ses vraies raisons : garder les messages sur une machine que vous seul contrôlez, et proposer un modèle qu'aucun hébergeur ne vend à l'usage.

Pour réduire la facture : n'allumez la machine qu'aux heures chargées. Le reste du temps, l'autre hébergeur répond. Attention : chez la plupart des loueurs, une machine éteinte mais gardée reste facturée. Il faut la supprimer, puis la recréer.

Une carte H100 sert plusieurs dizaines de personnes en même temps avec GPT-OSS 120B. Les mesures publiées vont de 500 à plusieurs milliers de mots par seconde au total selon la longueur des discussions : mesurez avec vos propres abonnés.

## Quels modèles

| Profil | Modèle | Licence |
|---|---|---|
| `profils/1-carte-80go.env` | GPT-OSS 120B, d'OpenAI, 65 Go | Apache 2.0 : vente libre |
| `profils/2-cartes-80go.env` | Qwen 3.5 122B, d'Alibaba, 127 Go | Apache 2.0 : vente libre |

Mistral 5 n'y est pas : sa licence interdit de le vendre comme service sans contrat avec Mistral. Les plus gros (Qwen 3.5 397B, DeepSeek V4.1 Flash) demandent 4 à 8 cartes.

Pour un autre modèle, copiez un profil. Les options à mettre sont données sur la page du modèle chez Hugging Face, section vLLM.

## Mise en service

L'abonnement doit déjà être en place : [ABONNEMENT.md](ABONNEMENT.md). Aucune clé ne doit être écrite dans ce dépôt : il est public.

1. **Louez la machine** : Linux Ubuntu, image « GPU » avec pilotes NVIDIA et Docker, 1 carte H100, 200 Go de disque, en Europe (OVHcloud, Scaleway…).
2. **Donnez-lui un nom** : chez votre fournisseur de nom de domaine, créez par exemple `ia.votre-site.fr` vers l'adresse de la machine. Il sert au HTTPS.
3. **Installez**, connecté à la machine :

       git clone https://github.com/ThanksBob-WorkingBob/workingbob-appPC
       cd workingbob-appPC/hebergement
       ./installer.sh profils/1-carte-80go.env ia.votre-site.fr

   Le script vérifie la carte, crée la clé, ferme les autres ports, télécharge le modèle (20 à 60 minutes), puis essaie le serveur de l'extérieur.
4. **Reliez à Supabase** : le script affiche trois lignes. Mettez-les dans « Edge Functions », « Secrets » :

   | Nom | Valeur |
   |---|---|
   | `SERVEUR_URL` | `https://ia.votre-site.fr/v1` |
   | `SERVEUR_MODELES` | les noms servis, séparés par des virgules |
   | `SERVEUR_CLE` | la clé créée par le script |

   Facultatifs : `SERVEUR_NOM` (nom affiché aux abonnés ; sans lui, le relais dit « Thanks Bob », le nom du compte commun aux deux applications), `SERVEUR_DELAI` (secondes d'attente, 12 par défaut).
5. **Seulement votre serveur ?** Retirez le secret `IA_CLE` : plus rien ne part chez OVHcloud.
6. **Un modèle hors de la liste d'origine** (Qwen 3.5 122B par exemple) : décrivez toute la liste dans le secret `MODELES`. `e` et `s` sont des prix en euros par million de mots lus et écrits : sur votre serveur ils servent à répartir le plafond de chaque abonné. `"usage": true` dit que l'hébergeur à l'usage propose aussi ce modèle.

       {"gpt-oss-120b":{"n":"GPT-OSS 120B","t":"Rapide, pour tous les jours","e":0.08,"s":0.40,"usage":true,"plus":{"reasoning_effort":"low"}},
        "Qwen3.5-122B-A10B":{"n":"Qwen 3.5 122B","t":"Lit les photos","e":0.20,"s":0.80,"vue":true}}

## Au quotidien

| Besoin | Commande, dans `hebergement/` |
|---|---|
| Vérifier | `./essai.sh` |
| Voir l'état | `docker compose ps` |
| Arrêter | `docker compose down` |
| Mettre à jour vLLM | changez `VLLM_VERSION` dans `.env`, puis `docker compose up -d` |
| Changer de clé | effacez la ligne `CLE` de `.env`, relancez `installer.sh`, mettez la nouvelle dans Supabase |

## Ce qui n'a pas été essayé

Le relais est testé avec un faux serveur : priorité, secours, panne, comptage. Les fichiers d'installation sont vérifiés (syntaxe, options de vLLM 0.36), mais **jamais lancés sur une vraie machine à carte graphique**. Le premier lancement peut demander un réglage, surtout la mémoire (`--max-model-len`).
