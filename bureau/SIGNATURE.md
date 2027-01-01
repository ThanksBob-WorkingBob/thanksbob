# Signer les applications de bureau

Sans signature, Windows affiche un message bleu et macOS bloque l'ouverture : la personne doit insister pour installer. Avec une signature, l'installation se fait sans avertissement sur Mac, et avec de moins en moins d'avertissements sur Windows.

La version Mac se fabrique à chaque version, avec Windows et Linux. Tant que le compte Apple Developer n'est pas payé, elle n'est ni signée ni validée par Apple : la première ouverture se confirme dans Réglages Système, « Confidentialité et sécurité ». Ne retirez pas la ligne `if` du travail « mac » dans `.github/workflows/bureau.yml` : elle évite seulement de fabriquer un Mac pour une avant-première.

Tout est prêt dans `.github/workflows/bureau.yml` : dès que les secrets ci-dessous existent, la version suivante est signée toute seule. Sans eux, rien ne change. Cette partie n'a pas pu être essayée, faute de certificat : surveillez le premier passage.

Les secrets se posent sur GitHub : le dépôt, puis Settings, Secrets and variables, Actions. Ne mettez jamais ces fichiers ni ces mots de passe dans le dépôt : il est public.

## Mac

1. Inscrivez-vous à l'Apple Developer Program (99 dollars par an) : https://developer.apple.com/programs/
2. Dans votre compte développeur, créez un certificat « Developer ID Application ». Exportez-le depuis Trousseaux d'accès en fichier `.p12`, avec un mot de passe.
3. Dans App Store Connect, Utilisateurs et accès, Intégrations, créez une clé d'API (rôle Développeur). Vous obtenez un fichier `.p8`, un identifiant de clé et un identifiant d'émetteur.
4. Créez six secrets :

| Secret | Contenu |
| --- | --- |
| `MAC_CERTIFICAT` | le fichier `.p12`, en base64 : `base64 -i certificat.p12` |
| `MAC_CERTIFICAT_MDP` | son mot de passe |
| `MAC_EQUIPE` | l'identifiant de votre équipe Apple (10 caractères) |
| `APPLE_CLE` | le fichier `.p8`, en base64 |
| `APPLE_CLE_ID` | l'identifiant de la clé |
| `APPLE_EMETTEUR` | l'identifiant de l'émetteur |

L'application est alors signée, envoyée à Apple pour validation (« notarisation »), et le `.dmg` porte la preuve.

### Mises à jour du Mac

Un secret à part, `SPARKLE_CLE`, signe les mises à jour. Il est gratuit et ne dépend pas d'Apple. Sans lui, les Mac installés ne voient pas les nouvelles versions : voir [LISEZMOI](LISEZMOI.md).

## Windows

Depuis 2023, un certificat de signature n'est plus livré en simple fichier : il est sur une clé USB ou dans un service en ligne. Deux voies.

**Azure Artifact Signing** (l'ancien « Trusted Signing » de Microsoft), la moins chère. Microsoft vérifie d'abord votre identité. En mars 2026, une réponse du forum de Microsoft disait que les particuliers en France ne pouvaient pas s'inscrire, mais qu'une société le pouvait : à vérifier au moment de la demande. Une fois le compte créé :

| Nom | Où | Contenu |
| --- | --- | --- |
| `AZURE_TENANT_ID`, `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET` | secrets | l'accès créé dans Azure (« App registration ») |
| `AZURE_COMPTE` | variable | le nom du compte de signature |
| `AZURE_PROFIL` | variable | le nom du profil de certificat |
| `AZURE_ADRESSE` | variable | l'adresse du service, par exemple `https://weu.codesigning.azure.net` |
| `AZURE_EDITEUR` | variable | le nom exact inscrit sur le certificat |

**Un certificat d'une autorité** (Certum, Sectigo, DigiCert, SSL.com…), quelques centaines d'euros par an. Il ne peut servir ici que si l'autorité fournit un fichier `.pfx` : posez-le alors en base64 dans le secret `WINDOWS_CERTIFICAT`, et son mot de passe dans `WINDOWS_CERTIFICAT_MDP`. Avec une clé USB, la signature ne peut pas se faire sur GitHub.

Même signée, une application nouvelle peut encore déclencher le message bleu quelque temps : Windows accorde sa confiance à un éditeur au fil des téléchargements.

## Linux

Rien à faire : le paquet `.deb` s'installe sans signature.
