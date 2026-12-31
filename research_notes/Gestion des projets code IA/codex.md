# Codex (OpenAI) : les « projets » et leur gestion, état à fin décembre 2026

> **Méthode et limites (à lire avant d'utiliser ces notes).** Depuis cette session, seul `github.com` a pu être ouvert directement. `developers.openai.com`, `help.openai.com`, `community.openai.com`, `learn.chatgpt.com`, `news.ycombinator.com`, `en.wikipedia.org`, Reddit et les blogs tiers étaient hors du réseau autorisé : pour eux, les faits viennent des **extraits renvoyés par la recherche web** (résumés des pages, pas la page lue en entier). Chaque fait dit donc d'où il vient :
> - **[doc]** = documentation ou aide officielle OpenAI, vue par extrait de recherche (page non ouverte) ;
> - **[GitHub]** = page `openai/codex` ouverte et lue ;
> - **[tiers]** = blog, agrégateur de notes de version ou compte X, vu par extrait.
> Les nombres de réactions donnés pour une issue ouverte viennent de la page de l'issue. Dans les listes d'issues GitHub, le nombre affiché à droite est très probablement le **nombre de commentaires**, pas de 👍 (ex. #21803 : 24 dans la liste, 72 👍 sur la page) : il n'est pas repris comme « votes ».
> Aucun fil Reddit ni Hacker News n'a pu être retrouvé ni ouvert : voir « Gaps » de la dernière section.

## 1. Application Codex : qu'est-ce qu'un « projet », barre latérale, fils, plusieurs projets

### Takeaway
En décembre 2026, Codex n'est plus une application à part : depuis le 9 juillet 2026 il vit dans l'application de bureau ChatGPT (macOS, Windows, puis Linux), et un « projet » y est soit un groupe de discussions avec des sources partagées (projet ChatGPT), soit un ou plusieurs dossiers locaux (projet Codex), le dossier n'étant plus obligatoire. La barre latérale liste les projets avec leurs discussions dessous, avec épinglage, archivage, recherche, tri et filtres, mais le tri des projets, la recherche par nom de projet, les dossiers de projets et le mélange projets ChatGPT / projets locaux sont les points les plus critiqués.

### Cited Findings
**Définition**
- Glossaire officiel : un projet est « a group of related chats and shared sources, or a local folder used for file-based work » ; une discussion hors projet est « a Codex task that isn't grouped within a project » [doc] — [Glossary](https://developers.openai.com/codex/glossary)
- Glossaire : « Chat » = espace enregistré d'échange avec ChatGPT ou Codex, avec contexte, résultats et actions partagés [doc] — [Glossary](https://developers.openai.com/codex/glossary)
- Page « features » (version d'origine de l'app Codex) : on ajoute un projet par base de code et on passe de l'un à l'autre ; pour un dépôt qui contient plusieurs applications ou paquets, OpenAI conseille d'en faire des projets séparés « so the sandbox only includes that project's files » [doc] — [Codex app features](https://developers.openai.com/codex/app/features)
- Les projets n'ont pas besoin de dossier : « Projects don't need a folder, but you can attach folders as needed » ; les discussions peuvent être lancées sans choisir de dossier de projet [doc] — [Codex manual](https://developers.openai.com/codex/codex-manual.md)
- Un guide officiel distingue projets locaux (« work with files on your computer ») et projets distants (« work on a connected machine ») [doc] — [Codex lab : open a local project](https://developers.openai.com/training/codex-lab)
- Un projet ChatGPT n'accède pas directement à un dossier de l'ordinateur : on y téléverse ou on y relie les sources ; la discussion Codex, elle, garde sa transcription et son dossier de travail enregistré et lit les fichiers de l'arbre de travail courant [doc] — [Codex manual](https://developers.openai.com/codex/codex-manual.md)

**Création, modification, emplacement**
- Création « Start from scratch » (Projects → Start from scratch) : le dossier est créé d'office sous Documents (un commentaire parle d'un sous-dossier « ChatGPT »), sur macOS et Windows ; l'autre voie est « Use existing folder ». La demande d'un dossier parent réglable (ouverte le 28 avril 2026, ~45 👍) a été fermée « completed » le 19 décembre 2026 sans explication de ce qui a été livré [GitHub] — [issue #19913](https://github.com/openai/codex/issues/19913)
- Il existe un réglage distinct « Projectless task folder » pour les discussions sans projet (cité par un utilisateur le 11 oct. 2026) [GitHub] — [issue #19913](https://github.com/openai/codex/issues/19913)
- Modifier un projet : menu du projet → **Edit project** → **Add folder** ; **Make primary** sur un dossier pour changer le dossier de travail par défaut ; les nouvelles discussions démarrent dans le dossier principal [doc] — [Codex manual](https://developers.openai.com/codex/codex-manual.md)
- Commandes : `/project` « Choose a project for new chats », `/worktree` « Run the chat in a new Git worktree » [doc] — [Developer commands](https://developers.openai.com/codex/developer-commands)
- Les fils sont liés au **chemin absolu** du projet : déplacer le dossier donne « project folder was deleted or moved » et les fils deviennent inaccessibles ; aucun outil officiel pour re-pointer (issue ouverte depuis le 7 fév. 2026, 52 👍, toujours ouverte ; outils communautaires de migration) [GitHub] — [issue #11022](https://github.com/openai/codex/issues/11022)

**Barre latérale**
- « The sidebar is where you navigate between threads, projects, and tools » [doc] — [Codex app features](https://developers.openai.com/codex/app/features)
- Épingler : un projet épinglé reste en haut de la barre ; une discussion épinglée reste visible quand de plus récentes arrivent dans le projet ; « Pinning doesn't add context or change what ChatGPT can access. It only changes where the project or chat appears in the sidebar » [doc] — [Projects and chats](https://developers.openai.com/codex/projects)
- Archiver : une discussion finie s'archive ; le menu d'un projet archive toutes ses discussions d'un coup ; restauration dans Settings > Archived chats ; une discussion désarchivée revient à sa place d'origine [doc] — [Projects and chats](https://developers.openai.com/codex/projects), [Troubleshooting](https://developers.openai.com/codex/app/troubleshooting)
- Verrouiller une discussion derrière le code PIN du compte ; réinitialiser le PIN supprime définitivement les discussions verrouillées [doc] — [Projects and chats](https://developers.openai.com/codex/projects)
- Renommer : la doc conseille un titre court, tourné vers le résultat [doc] — [Projects and chats](https://developers.openai.com/codex/projects). Renommer un fil dans l'extension a été demandé (issue #12564, fermée le 30 mai 2026) [GitHub] — [liste d'issues](https://github.com/openai/codex/issues?q=is%3Aissue+project+sidebar+sort%3Areactions-%2B1-desc)
- Supprimer un fil : demandé (« Allow to delete threads in the Codex app », #13018), fermé le 7 juin 2026 [GitHub] — [liste d'issues](https://github.com/openai/codex/issues?q=is%3Aissue+project+sidebar+sort%3Areactions-%2B1-desc)
- Recherche : « Search chats » dans la barre latérale pour retrouver une discussion par une phrase ou un nom de branche ; Cmd/Ctrl+K ouvre aussi la recherche ; pas de raccourci par défaut pour Search chats, réglable dans Settings > Keyboard Shortcuts [doc] — [Projects and chats](https://developers.openai.com/codex/projects). La recherche des fils passés avec raccourci date de mars 2026 [tiers] — [codex.danielvaughan.com](https://codex.danielvaughan.com/2026/04/17/codex-app-workspace-pr-review-task-sidebar-artifact-viewer/)
- Deux modes d'organisation de la barre : par projet (défaut, « Sort by project ») ou chronologique ; le dépannage officiel conseille de passer en « Chronological » puis de regarder les archives si des discussions semblent manquer [doc] — [Troubleshooting](https://developers.openai.com/codex/app/troubleshooting) ; [GitHub] — [issue #26875 (via recherche)](https://github.com/openai/codex/issues/26875)
- Tri : le menu « Sort By » propose Priority, Last updated et Manual order ; « Last updated » ne trie que les tâches à l'intérieur de chaque projet, l'ordre des projets vient d'une liste enregistrée `project-order` [GitHub, analyse d'utilisateurs] — [issue #31836](https://github.com/openai/codex/issues/31836)
- Une vue « Projects » séparée existe avec tri A–Z par nom et tri « Updated », différent de l'ordre de la barre latérale [GitHub, commentaires du 26 sept. et du 7 nov. 2026] — [issue #31836](https://github.com/openai/codex/issues/31836), [issue #35124](https://github.com/openai/codex/issues/35124)
- Build 26.814 (17 août 2026) : les projets de la barre gardent leur ordre enregistré quand l'activité change [tiers] — [releases.sh](https://releases.sh/openai/codex)
- Décembre 2026 (build 26.1209, daté du 10 ou du 14 déc. selon la source) : « Collapse all projects » dans le menu Projects, qui cache les discussions sous chaque projet en gardant les noms visibles [tiers] — [CodexReleases sur X](https://x.com/CodexReleases/status/2131331274782711895), [releasebot.io](https://releasebot.io/updates/openai/codex)
- Filtres : clic droit sur l'en-tête Projects → « Filter by » → cases ChatGPT / Codex / « Local projects » ; une « Activity view » groupe par date ; une section « Pinned » [GitHub, rapports d'utilisateurs de déc. 2026] — [issue #67099](https://github.com/openai/codex/issues/67099), [issue #70138 (via recherche)](https://github.com/openai/codex/issues/70138)
- Panneau latéral du fil : résumé Git et section Sources [doc, changelog] — [Changelog app](https://developers.openai.com/codex/changelog?type=codex-app)
- Plusieurs fenêtres : ajouté dans la version 26.415 (16 avril 2026), sans détail [tiers] — [codex.danielvaughan.com](https://codex.danielvaughan.com/2026/04/17/codex-app-workspace-pr-review-task-sidebar-artifact-viewer/)

**Plusieurs projets, fils en parallèle**
- Au lancement (février 2026, macOS) : interface de bureau pour faire tourner des fils d'agents en parallèle, avec barre de projets, liste de fils et panneau de relecture pour suivre le travail entre projets ; Windows en mars 2026 [tiers] — [codex.danielvaughan.com](https://codex.danielvaughan.com/2026/04/17/codex-app-workspace-pr-review-task-sidebar-artifact-viewer/)
- Application Linux : la demande #11023 (207 dans la liste) est fermée le 11 août 2026 ; des rapports de bogues « [Linux] Codex Desktop 26.924 » existent fin septembre 2026 [GitHub] — [liste d'issues](https://github.com/openai/codex/issues?q=is%3Aissue+%28worktree+OR+worktrees%29+label%3Aapp+sort%3Areactions-%2B1-desc)
- Fusion avec ChatGPT : la nouvelle application de bureau ChatGPT réunit Chat, Work et Codex sur macOS et Windows, avec un sélecteur global ChatGPT / Codex ; « Codex will remain a separate experience in the ChatGPT desktop app » ; Chat et Work partagent une liste Recents ; les projets ChatGPT existants apparaissent dans l'app ; les projets, réglages et flux Codex existants sont repris [doc] — [Moving to the new ChatGPT desktop app](https://help.openai.com/en/articles/20001276-moving-to-the-new-chatgpt-desktop-app). Date du 9 juillet 2026 : [tiers] — [Wikipedia](https://en.wikipedia.org/wiki/OpenAI_Codex_(AI_agent))
- Codex n'est pas disponible sur le web ni sur mobile ; les discussions Codex de bureau prises en charge s'ouvrent depuis l'onglet Remote de l'app mobile ChatGPT [doc] — [Agentic tools in ChatGPT](https://help.openai.com/en/articles/20001275-chatgpt-work-and-codex)
- Synchronisation entre appareils des projets et discussions Codex : non fournie ; issue ouverte depuis le 8 mai 2026, 72 👍, aucune réponse d'OpenAI sur la feuille de route [GitHub] — [issue #21803](https://github.com/openai/codex/issues/21803)

### Inferences
- Le « projet » de Codex a glissé en 2026 de « un dossier = un projet » (février) vers un conteneur qui peut n'avoir aucun dossier ou en avoir plusieurs (juillet), et qui cohabite avec les projets ChatGPT dans la même barre : la notion est aujourd'hui double, et les utilisateurs s'y perdent.
- L'identité d'un projet local reste le chemin absolu du dossier : pas d'identifiant stable, d'où la perte des fils au déplacement et l'absence de synchronisation entre machines.
- L'ordre des projets est une liste manuelle enregistrée ; les tris « récents » ont été ajoutés par-dessus sans s'appliquer aux projets, ce qui explique les régressions répétées.

### Gaps
- La page officielle « Projects and chats » n'a pas pu être lue en entier : je n'ai pas le texte exact sur la suppression d'un projet (retirer de la barre sans toucher au dossier ?), sur les pastilles d'état (en cours, attend une réponse, non lu) ni sur le déplacement d'une discussion vers un projet.
- Badges « non lu » / « en cours » : aucune source officielle trouvée ; seules des demandes d'utilisateurs les évoquent (#67844).
- Le contenu exact de ce qui a fermé #19913 (dossier parent par défaut) n'est pas indiqué.

## 2. Modes d'exécution par fil (Local / Worktree / Cloud), worktrees, environnements locaux et cloud

### Takeaway
Chaque discussion choisit où elle travaille : Local (le dossier du projet), Worktree (un worktree Git géré par Codex) ou Cloud (une tâche distante), et un « Handoff » fait passer une discussion de Local à Worktree et retour. Les worktrees sont créés sous `$CODEX_HOME/worktrees` en HEAD détaché, limités aux 15 plus récents, supprimés à l'archivage avec un instantané restaurable ; un « environnement local » par projet porte les scripts de préparation et les boutons d'action.

### Cited Findings
**Modes**
- « Local: work directly in your current project directory. Worktree: isolate changes in a Git worktree. Cloud: run a remote task in its own workspace. » Local et Worktree tournent sur l'ordinateur ; le réglage « Work in » choisit « This computer » ou « Cloud » [doc] — [Codex environments](https://developers.openai.com/codex/environments/modes)
- Une tâche cloud n'a ni les fichiers locaux, ni les processus en cours, ni les connexions du navigateur, ni le VPN de l'ordinateur [doc] — [Codex environments](https://developers.openai.com/codex/environments/modes)
- Le sélecteur de branche à la création d'un fil ou d'un worktree a disparu dans le build 26.928 (30 sept. 2026) : 101 👍 ; aussi disparue pour certains, l'option « Create permanent worktree / Fork » du menu du projet ; revenu début octobre pour certains, encore absent pour d'autres ; rattaché à #51995 le 19 déc. 2026 [GitHub] — [issue #49532](https://github.com/openai/codex/issues/49532)

**Worktrees**
- Un worktree géré par Codex est « a temporary worktree that Codex creates and manages for a chat » ; il est créé depuis le dépôt local [doc] — [Glossary](https://developers.openai.com/codex/glossary), [Worktrees](https://developers.openai.com/codex/app/worktrees)
- Créés en HEAD détaché sous `$CODEX_HOME/worktrees` (par défaut `~/.codex/worktrees/`) [tiers + GitHub] — [enjoy.dev](https://enjoy.dev/blog/parallel-codex-sessions/), [issue #10599](https://github.com/openai/codex/issues/10599)
- Handoff : « moving a chat and its work between Local and Worktree » ; Codex fait les opérations Git nécessaires, car Git n'autorise une branche que dans un seul endroit à la fois ; chaque discussion garde son worktree associé ; les fichiers du `.gitignore` ne suivent pas, sauf si Codex les copie grâce à un fichier `.worktreeinclude` [doc] — [Worktrees](https://developers.openai.com/codex/app/worktrees), [Glossary](https://developers.openai.com/codex/glossary)
- Nettoyage : par défaut Codex garde les 15 worktrees gérés les plus récents ; limite réglable ou suppression automatique désactivable ; suppression quand la discussion est archivée ou pour rester sous la limite ; un instantané est enregistré avant suppression et la réouverture de la discussion propose de restaurer [doc] — [Worktrees](https://developers.openai.com/codex/app/worktrees)
- Changelog : réglage du nombre de worktrees gardés (février 2026) ; réglage pour activer ou non le nettoyage automatique (mars 2026) ; « Ask before deleting worktrees » (octobre 2026, désactivable) ; Handoff entre Local et Worktree ajouté [doc] — [Changelog app](https://developers.openai.com/codex/changelog?type=codex-app)
- Emplacement des worktrees : fixe au départ (demande du 4 fév. 2026, 78 👍 : dépôt sur un volume réseau, outils qui échouent sous un dossier caché, WSL 3 à 5 fois plus lent) ; d'après un utilisateur (23 déc. 2026), l'app Mac 26.1215 a un réglage « Worktree root » dans Settings > Worktrees, global et non par dépôt (le réglage par dépôt est suivi dans #48924) ; contournements : lien symbolique, `$CODEX_HOME` [GitHub] — [issue #10599](https://github.com/openai/codex/issues/10599)
- En mode WSL sous Windows, l'app utilise le `CODEX_HOME` de Windows et crée les worktrees sur `/mnt/c` (issue ouverte depuis le 6 mars 2026) [GitHub] — [liste d'issues](https://github.com/openai/codex/issues?q=is%3Aissue+%28worktree+OR+worktrees%29+label%3Aapp+sort%3Areactions-%2B1-desc)
- Dans la barre, les fils de worktree sont regroupés sous le projet du dépôt parent ; mais un fil créé par « fork » vers un nouveau worktree devient introuvable en mode « Sort by project » (défaut) et n'apparaît qu'en vue chronologique [GitHub via recherche + forum] — [issue #26875](https://github.com/openai/codex/issues/26875), [forum, fév. 2026](https://community.openai.com/t/codex-app-does-not-display-worktree-threads/1373261)
- CLI : `codex --worktree` donne à chaque session son worktree [tiers] — [enjoy.dev](https://enjoy.dev/blog/parallel-codex-sessions/)
- Limite soulignée par les comparatifs : les worktrees isolent le code, pas les ports, bases de données ni secrets [tiers] — [enjoy.dev](https://enjoy.dev/blog/parallel-codex-sessions/)

**Environnements locaux (par projet)**
- « Local environments let you configure setup steps for worktrees as well as common actions for a project » ; disponibles seulement dans Codex de l'application de bureau [doc] — [Local environments](https://developers.openai.com/codex/app/local-environments)
- Les scripts de préparation tournent automatiquement quand Codex crée un worktree au début d'une nouvelle discussion (installer les dépendances, lancer une construction) ; à la création d'un worktree on peut choisir l'environnement local [doc] — [Local environments](https://developers.openai.com/codex/app/local-environments), [Worktrees](https://developers.openai.com/codex/app/worktrees)
- Scripts distincts possibles pour macOS, Windows et Linux, qui remplacent le script par défaut ; sous Windows ils tournent dans WSL si l'agent utilise WSL, sinon dans PowerShell [doc] — [Local environments](https://developers.openai.com/codex/app/local-environments), [Codex manual](https://developers.openai.com/codex/codex-manual.md)
- Les « actions » (commandes courantes du projet) tournent dans l'environnement du terminal intégré [doc] — [Codex manual](https://developers.openai.com/codex/codex-manual.md)
- Depuis iOS (Remote) : choisir une branche, créer un worktree, lancer le script de préparation d'un environnement, gérer des objectifs, ajouter des commentaires de relecture [doc, note de version] — [Mastering remote engineering work from your phone](https://developers.openai.com/blog/mastering-codex-remote-for-engineering)

**Environnements cloud** : voir section 5.

### Inferences
- Le mode d'exécution est un attribut de la discussion, pas du projet : un même projet porte en même temps des fils locaux, des fils en worktree et des tâches cloud.
- Le cycle de vie du worktree est lié à celui de la discussion (créé au début, supprimé à l'archivage, instantané pour revenir) : c'est ce lien qui évite à l'utilisateur de gérer les worktrees à la main.

### Gaps
- Format et emplacement du fichier d'environnement local dans le projet (partagé par Git ou non) : non trouvé dans les extraits.
- Variables d'environnement passées aux scripts (ex. chemin du worktree) : non confirmées.
- La page Worktrees vue par la recherche portait un âge d'environ 325 jours : les libellés actuels de l'interface peuvent différer.

## 3. Configuration par projet : AGENTS.md, .codex/, confiance, compétences, MCP, tâches planifiées, mémoires, relecture, terminal, Git

### Takeaway
La configuration d'un projet Codex vit dans des fichiers du dépôt (AGENTS.md en cascade, `.codex/config.toml`, `.agents/skills`) qui ne sont chargés que si le projet est marqué « trusted » dans la configuration de l'utilisateur. L'application ajoute autour du projet : panneau de relecture avec commentaires sur les lignes, terminal intégré, actions Git jusqu'à la pull request, tâches planifiées liées au projet et mémoires locales.

### Cited Findings
**AGENTS.md**
- Global : dans `~/.codex` (ou `CODEX_HOME`) ; un fichier « override » est lu d'abord et seul le premier fichier non vide du niveau est gardé [doc] — [AGENTS.md](https://developers.openai.com/codex/guides/agents-md)
- Projet : la découverte part de la racine du projet (en général la racine Git) et descend jusqu'au dossier de travail, un fichier au plus par dossier ; les fichiers sont concaténés de la racine vers le bas, les plus proches l'emportent ; plafond 32 KiO (`project_doc_max_bytes`) ; autres noms de fichiers possibles (`project_doc_fallback_filenames`) [doc] — [AGENTS.md](https://developers.openai.com/codex/guides/agents-md)
- OpenAI recommande de mettre les consignes durables dans AGENTS.md ou dans des documents versionnés pour que les discussions futures les aient [doc] — [Codex manual](https://developers.openai.com/codex/codex-manual.md)

**`.codex/config.toml` et confiance**
- « Codex loads project-scoped config files only when you trust the project » ; ordre de priorité : options de la ligne de commande, puis fichiers du projet de confiance (de la racine au dossier courant, le plus proche gagne), puis profils et configuration utilisateur [doc] — [Config basics](https://developers.openai.com/codex/config-basic)
- `projects.<path>.trust_level` (dans la configuration utilisateur) marque un projet **ou un worktree** comme trusted ou untrusted ; un projet non approuvé saute les couches `.codex/` du projet : configuration locale, hooks et règles [doc] — [Configuration Reference](https://developers.openai.com/codex/config-reference)
- Un fichier de projet peut fixer `approval_policy`, `sandbox_mode`, `sandbox_workspace_write.*` ; certaines clés y sont ignorées avec un avertissement au démarrage (`model_provider`, `notify`, `profile`, `otel`) ; `approval_policy = "untrusted"` n'est plus pris en charge [doc] — [Configuration Reference](https://developers.openai.com/codex/config-reference)
- 16 décembre 2026 : « Approve for me » devient le réglage d'approbation par défaut de l'application de bureau, un relecteur IA vérifiant les actions [tiers] — [releasebot.io](https://releasebot.io/updates/openai/codex)
- Bogue signalé : l'application de bureau ignore un serveur MCP déclaré dans le `.codex/config.toml` du projet et ne charge que `~/.codex/config.toml` (ouvert depuis le 27 fév. 2026) [GitHub] — [liste d'issues](https://github.com/openai/codex/issues?q=is%3Aissue+label%3Aapp+%28project+OR+sidebar+OR+thread+OR+worktree+OR+workspace+OR+archive+OR+folder%29+is%3Aopen+sort%3Areactions-%2B1-desc)

**Compétences (skills)**
- Dépôt : Codex lit `.agents/skills` dans chaque dossier du dossier courant jusqu'à la racine du dépôt ; utilisateur : `$HOME/.agents/skills` ; administrateur : `/etc/codex/skills` ; plus des compétences système fournies ; deux compétences du même nom ne sont pas fusionnées, les deux apparaissent [doc] — [Build skills](https://developers.openai.com/codex/skills)

**Tâches planifiées (ex-« automations »)**
- Pour un dépôt Git, chaque tâche planifiée tourne soit dans le projet local, soit dans un worktree d'arrière-plan dédié ; le worktree évite de toucher au travail local non fini [doc] — [Scheduled tasks](https://developers.openai.com/codex/app/automations)
- Pour une tâche liée à un projet, l'ordinateur doit rester allumé et l'application ouverte ; sur le web, une tâche planifiée n'a pas de dossier local persistant entre deux passages [doc] — [Scheduled tasks](https://developers.openai.com/codex/app/automations)
- Les passages qui ont trouvé quelque chose arrivent dans une boîte de réception (vue « Scheduled » ; le glossaire parle de « Triage » : la doc n'est pas cohérente) [doc] — [Scheduled tasks](https://developers.openai.com/codex/app/automations), [Glossary](https://developers.openai.com/codex/glossary)
- Des planifications fréquentes en worktree accumulent des worktrees : la doc conseille d'archiver les passages inutiles [doc] — [Scheduled tasks](https://developers.openai.com/codex/app/automations)
- Août 2026 : déclenchement par événements Gmail, Slack, GitHub ; ces déclencheurs ne sont pas disponibles dans l'app de bureau, le CLI ni l'extension [doc] — [Changelog app](https://developers.openai.com/codex/changelog?type=codex-app), [Scheduled tasks](https://developers.openai.com/codex/app/automations)

**Mémoires**
- Les mémoires sont du contexte stocké localement que Codex réutilise d'une session à l'autre ; désactivées par défaut (et dans l'EEE, au Royaume-Uni et en Suisse) ; `/memories` les active ou non par discussion ; Chronicle (aperçu de recherche, sur inscription, abonnés Pro sur macOS) construit des mémoires à partir de l'écran récent [doc] — [Configuration Reference](https://developers.openai.com/codex/config-reference), [Changelog](https://developers.openai.com/codex/changelog?type=codex-cli)

**Relecture, terminal, Git**
- Le panneau de relecture montre les changements de Codex, ceux de la personne et tout autre changement non validé du dépôt ; portée par défaut « Unstaged », réglable sur staged, un commit, un diff de branche ou le dernier tour [doc] — [Code review](https://developers.openai.com/codex/app/review)
- Commentaires sur des lignes du diff (survol, bouton +) que Codex traite comme consignes de relecture ; les constats d'une relecture apparaissent en commentaires dans le panneau ; relecture dans la discussion courante par défaut, ou dans une discussion à part (Settings > General > Code review) [doc] — [Code review](https://developers.openai.com/codex/app/review)
- Indexer et annuler au niveau du diff entier, du fichier ou du bloc ; valider, pousser une branche et créer une pull request sans quitter l'app ; le reste passe par le terminal intégré [doc] — [Code review](https://developers.openai.com/codex/app/review)
- Bogue de sept. 2026 : « Missing button for git commit and push » (#47511, ouvert) [GitHub] — [liste d'issues](https://github.com/openai/codex/issues?q=is%3Aissue+label%3Aapp+%28sidebar+OR+%22project%22+OR+threads+OR+chats%29+in%3Atitle+created%3A%3E2026-08-01+sort%3Areactions-%2B1-desc)
- Visionneuse d'artefacts dans le panneau latéral : PDF, tableurs, documents, présentations générés [doc] — [Codex manual](https://developers.openai.com/codex/codex-manual.md) ; panneau de relecture de PR, barre des tâches et visionneuse ajoutés dans la plateforme 26.415 (16 avril 2026) [tiers] — [codex.danielvaughan.com](https://codex.danielvaughan.com/2026/04/17/codex-app-workspace-pr-review-task-sidebar-artifact-viewer/)
- Décembre 2026 : liste « Recents » dans Code Review pour rouvrir les PR vues (26.1209) ; autorisations de téléchargement du navigateur par site (4 déc.) [tiers] — [releasebot.io](https://releasebot.io/updates/openai/codex)
- Un navigateur intégré existe (étiquette `browser` et « Codex built-in browser plugin » dans des issues d'août 2026) [GitHub] — [liste d'issues](https://github.com/openai/codex/issues?q=is%3Aissue+label%3Aapp+%28sidebar+OR+%22project%22+OR+threads+OR+chats%29+in%3Atitle+created%3A%3E2026-08-01+sort%3Areactions-%2B1-desc)

**Projets distants (SSH) et extension IDE**
- Settings > Connections : ajouter ou activer un hôte SSH puis choisir un dossier de projet distant ; l'app lit les alias du fichier de configuration SSH ; elle lance le serveur d'application Codex à distance (`codex` doit être dans le PATH distant) ; fichiers et commandes viennent de l'hôte, bac à sable et approbations s'appliquent ; alpha depuis avril 2026, puis hôtes Windows [doc] — [Remote connections](https://developers.openai.com/codex/remote-connections)
- Extension VS Code : l'historique est une seule liste commune à tous les projets ; demande de le limiter à l'espace de travail courant, ouverte le 30 mai 2026 (163 👍, ~229 réactions) ; réponse d'OpenAI le 8 déc. 2026 (nickveenhof-oai) : la demande « current-workspace chats by default » avec avertissement avant de reprendre une discussion d'un autre projet est enregistrée en interne [GitHub] — [issue #25319](https://github.com/openai/codex/issues/25319)
- CLI : `codex resume` et `--last` se limitent au dossier de travail courant ; `--all` montre tout ; `--include-non-interactive` ajoute les sessions `exec` ; le filtre par défaut de `/resume` (Cwd ou All) a changé selon les versions (régression signalée en v0.178.0) [doc + GitHub via recherche] — [CLI reference](https://developers.openai.com/codex/cli/reference), [issue #68385](https://github.com/openai/codex/issues/68385)
- Les fils créés par `codex exec -C` n'apparaissaient pas dans la barre de l'application [GitHub via recherche] — [issue #25818](https://github.com/openai/codex/issues/25818)

### Inferences
- Tout ce qui est « réglage de projet » est porté par des fichiers du dépôt, donc par dossier : un projet sans dossier, ou les dossiers secondaires d'un projet à plusieurs dossiers, n'ont pas de réglages propres. Il n'y a pas de page « réglages du projet » dans l'application (c'est d'ailleurs une demande, #70053).
- La confiance est accordée par chemin, y compris pour un worktree : c'est un point à prévoir pour toute application qui crée des copies de travail.

### Gaps
- Aperçu d'une page locale (localhost) dans le navigateur intégré : non documenté dans les extraits obtenus.
- Portée exacte des mémoires (par projet ou globales) : non trouvée.
- Serveurs MCP par projet : la doc MCP n'a pas été lue ; seul le bogue #13025 indique que la portée projet est attendue mais pas fiable dans l'app.

## 4. Travail sur plusieurs dépôts ou plusieurs dossiers

### Takeaway
Depuis le build 26.715 (23 juillet 2026), un projet local peut contenir plusieurs dossiers, mais un seul est « principal » : lui seul porte Git, les nouvelles discussions et la découverte d'AGENTS.md, des compétences et de `config.toml`. Ce n'est donc pas un vrai projet à plusieurs dépôts : relecture, worktrees et actions Git ne suivent pas les autres dépôts, et la demande « Multi-repo support » reste ouverte.

### Cited Findings
- Annonce : « Local projects can now include related code, docs, and reference files from multiple folders. Codex can read and write across them while one primary folder remains the Git root. » [tiers : compte X OpenAI Developers] — [OpenAIDevs sur X](https://x.com/OpenAIDevs/status/2080390328880951299)
- Détail : « From a project's menu, select Edit project to add folders and designate the primary folder. New chats, Git operations, and automatic discovery of AGENTS.md, skills, and config.toml use the primary folder; secondary folders remain available for file search, reading, and editing » (build 26.715) [tiers] — [CodexReleases sur X](https://x.com/CodexReleases/status/2080374815760789985)
- Doc : « Select Add folder to attach multiple folders… point to a folder and select Make primary. New chats start in the primary folder » ; Codex ne découvre pas automatiquement les fichiers de projet des dossiers secondaires [doc] — [Codex manual](https://developers.openai.com/codex/codex-manual.md)
- Ajouter des dossiers ne fusionne pas leurs dépôts ; un seul dossier principal [tiers] — [aijiten.com](https://aijiten.com/en/codex-project-multiple-folders/), [codex.danielvaughan.com](https://codex.danielvaughan.com/2026/07/24/codex-multi-folder-projects-primary-folder-writable-roots-cross-repo-workspace-configuration/)
- CLI : `--add-dir` donne l'accès en écriture à des dossiers en plus de l'espace principal [doc] — [CLI reference](https://developers.openai.com/codex/cli/reference) ; `sandbox_workspace_write.*` règle les racines inscriptibles [doc] — [Configuration Reference](https://developers.openai.com/codex/config-reference)
- Avant juillet 2026 : « Each directory must be its own project, and threads don't appear in subdirectories » (evelant, 12 juin 2026) [GitHub] — [issue #11956](https://github.com/openai/codex/issues/11956)
- « Multi-repo support » : ouverte le 17 fév. 2026, 57 👍 et 31 ❤️, toujours ouverte ; demande un `/add-dir` ou « Add folder… » avec dossiers visibles, retirables, éventuellement en lecture seule ; les +1 continuent après juillet (« main reason they're holding off migrating from Cursor », 2 oct. 2026) ; demande aussi côté cloud : une tâche sur plusieurs dépôts avec branches et PR séparées (2 mars 2026) [GitHub] — [issue #11956](https://github.com/openai/codex/issues/11956)
- « Support parent workspaces containing multiple Git repositories » : ouverte le 4 juin 2026, 50 👍 ; attendu : détecter les dépôts enfants, état Git par dépôt, diffs groupés par dépôt, fils rattachés à des dépôts précis, dépôt par défaut. Après la sortie des dossiers multiples : la relecture native est « unusable with multiple repos or worktrees » (8 sept.) ; sous Windows le panneau Review tourne ou dit « No matching files » même en attachant les dossiers enfants (28 sept.) ; l'annulation n'est pas fiable (1er août) ; `create_worktree` refuse un dépôt enfant comme source (31 oct., 3 nov.) [GitHub] — [issue #26338](https://github.com/openai/codex/issues/26338)
- Une source tierce parle d'une version ultérieure où l'on relit les changements de plusieurs dépôts dans une seule vue de projet [tiers, non confirmé] — [releases.sh](https://releases.sh/openai/codex) ; contredit par les rapports d'utilisateurs de sept. à nov. 2026 de [#26338](https://github.com/openai/codex/issues/26338)
- Monorepos : OpenAI conseille un projet par application ou paquet pour que le bac à sable ne contienne que ses fichiers [doc] — [Codex app features](https://developers.openai.com/codex/app/features)
- Demandes voisines ouvertes : « Support multiple workspace folders in the Codex app » (#27943), « Workspaces inside the Codex app » (#18329), projets locaux imbriqués (#33304), worktrees Jujutsu (#26648) [GitHub] — [liste d'issues](https://github.com/openai/codex/issues?q=is%3Aissue+label%3Aapp+label%3Aenhancement+%28project+OR+projects+OR+sidebar+OR+folder+OR+group+OR+pin+OR+archive+OR+search%29+in%3Atitle+sort%3Areactions-%2B1-desc)

### Inferences
- Codex a choisi le modèle « un dossier principal + des dossiers en plus » plutôt que « plusieurs dépôts à égalité ». Tout ce qui dépend de Git (diff, worktree, commit, PR, points de retour) reste attaché à un seul dépôt : c'est exactement ce que les utilisateurs de plusieurs dépôts réclament encore.
- Pour une application où un projet n'est pas un dépôt, la liste des attentes non couvertes chez Codex est directement utilisable : état Git par dépôt, diffs groupés par dépôt, worktree par dépôt, PR par dépôt, dossier en lecture seule, dépôt par défaut.

### Gaps
- Le texte officiel du changelog pour 26.715 n'a pas été lu ; les détails viennent de comptes X et de blogs.
- Comportement des worktrees pour un projet à plusieurs dossiers (seul le principal est-il copié ?) : non documenté dans les extraits ; les rapports d'utilisateurs suggèrent que oui.

## 5. Codex cloud : environnements, tâches, branches, essais multiples, PR, lien avec les projets de l'application

### Takeaway
Dans le cloud, l'unité n'est pas le projet mais l'« environnement », lié à un dépôt : script de préparation, accès à Internet coupé par défaut pendant le travail de l'agent, secrets retirés avant cette phase. Une tâche part d'une branche, peut être lancée en 1 à 4 essais parallèles et finit en PR ou en patch appliqué localement ; la doc classe une partie de ces pages en « Codex Cloud (Legacy) ».

### Cited Findings
- Codex crée un conteneur, récupère le dépôt puis lance le script de préparation ; celui-ci tourne dans une session Bash distincte de l'agent (les `export` ne passent pas) [doc] — [Codex Cloud (Legacy) : environments](https://developers.openai.com/codex/cloud/environments)
- Internet : bloqué par défaut pendant la phase agent ; les scripts de préparation ont Internet pour installer les dépendances ; accès de l'agent réglable par environnement, limité ou sans restriction [doc] — [Codex Cloud (Legacy) : internet access](https://developers.openai.com/codex/cloud/internet-access/)
- Secrets : chiffrés, disponibles seulement pendant la préparation et retirés avant la phase agent ; « network secrets » à part : le programme reçoit une valeur de remplacement et le proxy met la vraie valeur pour les destinations permises [doc] — [Codex Cloud (Legacy) : environments](https://developers.openai.com/codex/cloud/environments), [Agent approvals & security](https://developers.openai.com/codex/agent-approvals-security)
- Chaque environnement est lié à un dépôt ; Codex clone et se place sur la branche indiquée ou la branche par défaut ; scripts de préparation et de maintenance ; `--branch` par défaut sur la branche courante [tiers] — [gptmap.org](https://www.gptmap.org/en/posts/codex-cloud-setup), [codex.danielvaughan.com](https://codex.danielvaughan.com/2026/05/31/codex-cloud-environments-setup-scripts-caching-secrets-codex-universal/)
- Essais multiples : `codex cloud exec --attempts` de 1 à 4 ; tous partent du même commit et du même environnement ; l'aperçu web montre les essais côte à côte, sans choix automatique du meilleur ; `codex cloud diff --attempt 2` [tiers] — [codex.danielvaughan.com](https://codex.danielvaughan.com/2026/04/01/codex-cloud-exec-best-of-n-attempts/)
- Liste des tâches : `codex cloud` ouvre un sélecteur des tâches récentes ; `codex cloud list` avec JSON et pagination (`--limit` 1 à 20, `--cursor`) ; sous-commande dite expérimentale [tiers] — [aq.dev](https://aq.dev/guides/codex-cloud-tasks-explained/)
- PR : on crée une PR depuis le cloud ou on récupère les changements en local ; option de copie du patch Git après l'envoi d'une PR [doc] — [Prompting / workflows](https://developers.openai.com/codex/workflows), [Changelog](https://developers.openai.com/codex/changelog/)
- Relecture automatique des PR GitHub par Codex [doc] — [Review GitHub pull requests with Codex](https://developers.openai.com/codex/integrations/github)
- Dans l'app, le cloud est un choix du réglage « Work in » d'une discussion [doc] — [Codex environments](https://developers.openai.com/codex/environments/modes) ; dans le terminal, tâches cloud épinglées (mise à jour TUI de déc. 2026) et demande de filtres Local / Cloud / Both pour `/resume` [tiers + GitHub via recherche] — [releasebot.io](https://releasebot.io/updates/openai/codex), [issue #71176](https://github.com/openai/codex/issues/71176)
- Seules les discussions « Cloud Work » sont décrites comme synchronisées entre appareils ; un article tiers qui annonce la synchronisation de tous les projets contredit l'aide officielle [doc vs tiers] — [Moving to the new ChatGPT desktop app](https://help.openai.com/en/articles/20001276-moving-to-the-new-chatgpt-desktop-app) ; contredit par [cryptobriefing.com](https://cryptobriefing.com/openai-project-chat-sync-across-platforms/)

### Inferences
- Le cloud de Codex range par dépôt (environnement), l'application par projet (dossier) : le pont entre les deux est le dépôt Git du dossier principal. Un projet sans dépôt, ou à plusieurs dépôts, n'a pas d'équivalent cloud clair.

### Gaps
- Comment une tâche cloud apparaît dans la liste d'un projet de l'application (pastille, groupe, filtre) : non trouvé dans une source officielle.
- Limites exactes (tâches en parallèle par environnement : « jusqu'à six » selon un blog) et « relance de septembre 2026 » du cloud : non vérifiées.
- État de `chatgpt.com/codex` fin 2026 : l'aide dit que Codex n'est « pas disponible sur le web », alors que la doc garde des pages cloud « Legacy » et une page « Codex Cloud » ; je n'ai pas pu lire ces pages pour trancher.

## 6. Projets ChatGPT (bref) et lien avec Codex

### Takeaway
Un projet ChatGPT regroupe des discussions, des fichiers (5 à 40 selon l'offre), des consignes et une mémoire qui peut être limitée au projet ; il se partage (5 à 100 personnes). Depuis la fusion, ces projets apparaissent dans la même barre latérale que les projets Codex locaux, un projet local peut être « lié » à un projet ChatGPT, mais les fichiers, consignes et sources ne passent pas d'un monde à l'autre.

### Cited Findings
- Un projet a une liste Chats et une zone Sources (fichiers téléversés, contexte relié) ; les consignes du projet valent pour toutes ses discussions ; conseillé quand le travail dure, produit plusieurs résultats ou dépend des mêmes fichiers [doc] — [Codex manual](https://developers.openai.com/codex/codex-manual.md)
- Mémoire : mode par défaut ou « project-only » ; en project-only, les discussions se réfèrent aux autres discussions du projet mais pas aux mémoires enregistrées ; un projet partagé est toujours en project-only [doc] — [Projects in ChatGPT](https://help.openai.com/en/articles/10169521-projects-in-chatgpt)
- Limites : Free 5 fichiers et 5 collaborateurs ; Go et Plus 25 fichiers et 10 collaborateurs ; Pro 40 fichiers et 100 collaborateurs ; Edu, Business, Enterprise 40 fichiers ; dans un projet partagé on crée des discussions et on en fait des branches, sans édition simultanée [doc] — [Projects in ChatGPT](https://help.openai.com/en/articles/10169521-projects-in-chatgpt)
- « Projects in the desktop app: Your existing ChatGPT Projects now appear in the app » [doc] — [Moving to the new ChatGPT desktop app](https://help.openai.com/en/articles/20001276-moving-to-the-new-chatgpt-desktop-app)
- Un projet local peut porter un lien enregistré vers un projet ChatGPT (`hasSavedChatGptLink`, vu par inspection d'un utilisateur) ; le filtre « Codex seul » cache alors ce projet local [GitHub via recherche] — [issue #70887](https://github.com/openai/codex/issues/70887)
- Les projets locaux Codex ne sont pas visibles dans ChatGPT sur le web [GitHub] — [issue #67099](https://github.com/openai/codex/issues/67099)
- Demande ouverte (7 mars 2026, ~23 👍) : des projets « à la ChatGPT » dans Codex, avec discussions déplaçables après coup, mémoire de projet, fichiers téléversés une fois pour tout le projet, consignes ; « painful to create a chat and then find it cannot be added to a project later » (20 👍) ; déplacement dans les deux sens et entre projets, le glisser-déposer ne marche pas (30 juil. 2026) [GitHub] — [issue #13836](https://github.com/openai/codex/issues/13836)
- Pourtant, un contournement cité en oct. 2026 consiste à « déplacer une discussion sans projet dans le projet » : le déplacement d'une discussion sans projet vers un projet existe donc au moins dans ce sens [GitHub] — [issue #49532](https://github.com/openai/codex/issues/49532)
- Demande ouverte (10 juil. 2026) : un seul point d'entrée au lieu de choisir Chat / Work / Codex, et les projets ChatGPT (discussions, fichiers, consignes, sources) utilisables partout sans rien recréer [GitHub] — [issue #32130](https://github.com/openai/codex/issues/32130)
- 14 déc. 2026 : ChatGPT et Codex fusionnent les points d'entrée des conversations et partagent les limites d'usage [tiers] — [releasebot.io](https://releasebot.io/updates/openai/codex)

### Inferences
- OpenAI converge vers un seul objet « projet » pour ChatGPT et Codex, mais la fusion est faite par l'affichage (même barre) avant de l'être par le fond (sources, consignes, mémoire partagées) : c'est la cause directe des plaintes de décembre 2026.

### Gaps
- Ce que fait exactement le lien projet local ↔ projet ChatGPT (quelles données passent) : aucune documentation trouvée.
- Mémoire limitée au projet pour les discussions Codex : non documenté dans les extraits.

## 7. Ce qui a changé en 2026 (chronologie)

### Takeaway
L'année va d'une application macOS « un dossier = un projet » (février) à une application ChatGPT unifiée sur trois systèmes, avec projets sans dossier ou à plusieurs dossiers, hôtes distants, pilotage depuis le téléphone et tâches planifiées. Les changements de barre latérale ont souvent cassé des habitudes (tri, sélecteur de branche, mélange des projets).

### Cited Findings
- Février 2026 : lancement de l'app Codex pour macOS (barre de projets, fils en parallèle, panneau de relecture) ; réglage du nombre de worktrees gardés [tiers + doc] — [codex.danielvaughan.com](https://codex.danielvaughan.com/2026/04/17/codex-app-workspace-pr-review-task-sidebar-artifact-viewer/), [Changelog app](https://developers.openai.com/codex/changelog?type=codex-app)
- Mars 2026 : version Windows ; recherche dans les fils passés ; réglage du nettoyage automatique des worktrees [tiers + doc] — [codex.danielvaughan.com](https://codex.danielvaughan.com/2026/04/17/codex-app-workspace-pr-review-task-sidebar-artifact-viewer/), [Changelog app](https://developers.openai.com/codex/changelog?type=codex-app)
- Avril 2026 : 26.415 (16 avril) : panneau de relecture de PR, barre des tâches, visionneuse d'artefacts, plusieurs fenêtres ; connexions SSH en alpha ; Mac Intel (demande fermée le 16 avril) ; `/compact` manuel (fermée le 17 avril) [tiers + doc + GitHub] — [codex.danielvaughan.com](https://codex.danielvaughan.com/2026/04/17/codex-app-workspace-pr-review-task-sidebar-artifact-viewer/), [Remote connections](https://developers.openai.com/codex/remote-connections), [liste d'issues](https://github.com/openai/codex/issues?q=is%3Aissue+label%3Aapp+label%3Aenhancement+%28project+OR+projects+OR+sidebar+OR+folder+OR+group+OR+pin+OR+archive+OR+search%29+in%3Atitle+sort%3Areactions-%2B1-desc)
- Mai 2026 : « Remote Development in Codex Desktop App » et « Codex Remote Control » fermées le 14 mai [GitHub] — [liste d'issues](https://github.com/openai/codex/issues?q=is%3Aissue+label%3Aapp+label%3Aenhancement+%28project+OR+projects+OR+sidebar+OR+folder+OR+group+OR+pin+OR+archive+OR+search%29+in%3Atitle+sort%3Areactions-%2B1-desc)
- Mai-juin 2026 : renommer un fil (fermée le 30 mai) ; supprimer un fil (fermée le 7 juin) [GitHub] — [liste d'issues](https://github.com/openai/codex/issues?q=is%3Aissue+project+sidebar+sort%3Areactions-%2B1-desc)
- 9 juillet 2026 : Codex entre dans l'application de bureau ChatGPT (Chat, Work, Codex) [doc + tiers] — [Moving to the new ChatGPT desktop app](https://help.openai.com/en/articles/20001276-moving-to-the-new-chatgpt-desktop-app), [Wikipedia](https://en.wikipedia.org/wiki/OpenAI_Codex_(AI_agent))
- 23 juillet 2026 (26.715) : projets à plusieurs dossiers avec dossier principal ; ChatGPT Voice pour coordonner Chat, Work et Codex [tiers] — [CodexReleases sur X](https://x.com/CodexReleases/status/2080374810895331450)
- Août 2026 : app Linux (demande fermée le 11 août) ; 26.814 (17 août) ordre des projets conservé ; tâches planifiées déclenchées par Gmail, Slack, GitHub [GitHub + tiers + doc] — [liste d'issues](https://github.com/openai/codex/issues?q=is%3Aissue+%28worktree+OR+worktrees%29+label%3Aapp+sort%3Areactions-%2B1-desc), [releases.sh](https://releases.sh/openai/codex), [Changelog app](https://developers.openai.com/codex/changelog?type=codex-app)
- Fin sept.-oct. 2026 : disparition puis retour partiel du sélecteur de branche (26.928) ; « Ask before deleting worktrees » [GitHub + doc] — [issue #49532](https://github.com/openai/codex/issues/49532), [Changelog app](https://developers.openai.com/codex/changelog?type=codex-app)
- Décembre 2026 : « Collapse all projects », Recents dans Code Review (26.1209) ; « Approve for me » par défaut (16 déc.) ; points d'entrée ChatGPT et Codex fusionnés et limites partagées (14 déc.) ; projets ChatGPT affichés dans la barre en mode Codex (rapports à partir du 11 déc.) ; « Worktree root » dans les réglages (26.1215, selon un utilisateur) ; vague de fermetures d'issues le 19 déc. (dont dossier parent par défaut) [tiers + GitHub] — [releasebot.io](https://releasebot.io/updates/openai/codex), [issue #67099](https://github.com/openai/codex/issues/67099), [issue #10599](https://github.com/openai/codex/issues/10599), [issue #19913](https://github.com/openai/codex/issues/19913)
- CLI en v0.179.0 au 17 déc. 2026 [tiers] — [airesetalert.com](https://airesetalert.com/en/changelog/)

### Inferences
- Les numéros de build de l'app suivent la date (26.MMJJ) : 26.715, 26.814, 26.928, 26.1209.
- Le rythme (une version par semaine environ) s'accompagne de régressions répétées sur la navigation : la stabilité de la barre latérale est devenue un sujet en soi.

### Gaps
- Le changelog officiel n'a pas été lu directement : les dates de décembre varient selon les agrégateurs (4 ou 8 déc. ; 10 ou 14 déc.).
- Rien trouvé de fiable sur novembre 2026.

## 8. Ce que les utilisateurs demandent ou reprochent (organisation des projets et des fils)

### Takeaway
Les demandes les plus soutenues : limiter l'historique au projet courant (163 👍), choisir la branche de départ (101 👍), choisir où vont les worktrees (78 👍), synchroniser entre appareils (72 👍), trier les projets par activité récente (58 👍), plusieurs dépôts (57 👍 et 50 👍), re-pointer un projet déplacé (52 👍). Viennent ensuite : dossiers ou groupes de projets, recherche par nom de projet, séparation des projets ChatGPT et Codex, déplacement des discussions entre projets, vue « en cours / à traiter / fini ». OpenAI répond très peu par écrit sur ces sujets.

### Cited Findings
**Tri et ordre des projets**
- « Projects Sort By Last updated only sorts tasks within project groups, not projects » : ouverte le 9 juil. 2026, 58 👍, toujours ouverte ; « this regression has happened about five times » (alexeichhorn, 11 juil.) ; « 30+ projects », travail récent difficile à retrouver (dcw312, 19 déc.) ; l'app iOS, elle, remonte les projets récents (jaded33, 5 nov.) ; 173 jours sans correction (SigmaPJ, 29 déc.) [GitHub] — [issue #31836](https://github.com/openai/codex/issues/31836)
- Demande de tris : actifs récemment (par défaut), modifiés, créés, alphabétique, manuel ; plus favoris ; « 20+ active projects » ; un utilisateur à 30+ projets demande un tri explicite et persistant, « Last active » fondé sur l'activité des conversations, des groupes repliables, des filtres cloud / local, et des essais avec 30 à 50 projets (7 nov. 2026) [GitHub] — [issue #35124](https://github.com/openai/codex/issues/35124)
- Forum : tri par dernière activité au lieu de la date de création, avec réglage visible ; tri A–Z persistant ; couleur et tri par fréquence d'usage ; couleurs rouge / orange / vert sur les fils par clic droit ; ordre manuel des discussions dans un projet par glisser-déposer [forum, via recherche] — [Sort Projects by Last Chat Activity](https://community.openai.com/t/codex-desktop-sort-projects-by-last-chat-activity-add-sort-control/1410776), [Add A–Z sorting](https://community.openai.com/t/add-a-z-sorting-to-the-codex-project-sidebar/1423553), [Color-code and sort](https://community.openai.com/t/feature-request-color-code-and-sort-codex-projects-by-usage-frequency/1405129), [coloured threads](https://community.openai.com/t/codex-feature-request-for-coloured-threads/1395548)

**Dossiers, groupes, espaces de travail**
- « We really need a way to organise life/projects better than just a sidebar with 500 project/folders » : espaces de travail à la Arc / Zen ; ouverte le 17 avril 2026, 11 👍 ; OpenAI y a rattaché « folders and subfolders » (#19131) et « Add groups » (#19248) ; un utilisateur demande des groupes de sessions définis par la personne, indépendants des projets (créer, renommer, ordonner, replier, glisser-déposer, groupe « Ungrouped »), purement visuels (10 août 2026) [GitHub] — [issue #18329](https://github.com/openai/codex/issues/18329)
- Forum : dossiers dans la barre pour grouper les projets sans toucher au système de fichiers ; d'après l'extrait, le personnel d'OpenAI a répondu qu'il transmettait les demandes d'organisation et de migration, sans date [forum, via recherche] — [Ability to organize projects in sidebar in folders](https://community.openai.com/t/codex-desktop-feature-request-ability-to-organize-projects-in-sidebar-in-folders/1384911)
- Un outil communautaire ajoute des dossiers imbriqués de projets (codex-project-tree) [GitHub via recherche] — [prophet-asd/codex-project-tree](https://github.com/prophet-asd/codex-project-tree)

**Recherche et vue de projet**
- Recherche par nom de projet absente de la barre : filtre en ligne à côté de « Projects » (#41756), recherche et filtres dans la liste des projets (#38218) ; forum : « Project search belongs in the Codex Desktop sidebar » (dizaines de dépôts) [GitHub + forum, via recherche] — [issue #41756](https://github.com/openai/codex/issues/41756), [issue #38218](https://github.com/openai/codex/issues/38218), [forum](https://community.openai.com/t/project-search-belongs-in-the-codex-desktop-sidebar/1393713)
- Demande d'une vraie page de projet (22 déc. 2026) : répertoire de projets stable et cherchable ; vue d'ensemble dans le panneau principal avec toutes les conversations, les réglages du projet, les fichiers liés et la recherche dans le projet ; liste complète sans omission des anciens fils ; l'activité récente séparée de la navigation, pour qu'ouvrir un fil ne réordonne ni ne replie les projets [GitHub] — [issue #70053](https://github.com/openai/codex/issues/70053)
- Trois onglets sous la recherche (14 déc. 2026) : « In Progress » (fils en cours de tous les projets, avec marque pour ceux qui attendent une réponse ou une approbation), « Completed », « Projects » [GitHub] — [issue #67844](https://github.com/openai/codex/issues/67844)
- Note d'un utilisateur (début 2026) : « need a search bar, for projects and chats, and all sessions have to be synced… I'd like a separate section that shows currently running tasks vs older ones, it's quite fiddly now » [tiers] — [note Substack](https://substack.com/@strangeloopcanon/note/c-209971637) ; « you do find yourself digging around to find a thread » [tiers] — [thecartine.substack.com](https://thecartine.substack.com/p/codex-app-doesnt-suck)

**Mélange projets ChatGPT / projets Codex (décembre 2026)**
- « ChatGPT projects and chats appear in the Codex sidebar » : ouverte le 11 déc. 2026, 30 👍, 8 😕 ; demandes : filtre « Codex seul » qui tient après redémarrage, filtre à trois choix (ChatGPT, Codex, tout), marque d'origine et de lieu d'exécution, risque pour la vie privée en partage d'écran ; le support aurait reconnu que le comportement contredit la documentation [GitHub] — [issue #67099](https://github.com/openai/codex/issues/67099)
- « Stop forcing local Codex projects and cloud ChatGPT projects into the same sidebar » (11 déc. 2026, 10 👍) : sections repliables séparées, choix « Local Only / Cloud Only / All Projects », icônes différentes, préférences persistantes ; un commentaire propose trois cases indépendantes Local, Remote, ChatGPT [GitHub] — [issue #67100](https://github.com/openai/codex/issues/67100)
- Projets ou épingles disparus après mise à jour, projet affichant « No chats » alors que les fils existent sur le disque [GitHub + forum, via recherche] — [issue #57578](https://github.com/openai/codex/issues/57578), [forum](https://community.openai.com/t/codex-desktop-bug-workaround-project-shows-no-chats-but-local-threads-still-exist/1382166)

**Projets déplacés, synchronisation, déplacement de discussions**
- Projet déplacé = fils perdus (52 👍) : attendu, détection automatique avec offre de migration, dialogue « Project Path Changed », ou « Update Project Location » dans les réglages du projet ; « Frustrated that moving a project detaches its history » (15 👍, 1er avril 2026) [GitHub] — [issue #11022](https://github.com/openai/codex/issues/11022)
- Synchronisation entre appareils (72 👍) : historique, métadonnées du projet, état des tâches ; chemins et approbations restant locaux ; à défaut, import / export officiel ; au moins sept outils communautaires cités [GitHub] — [issue #21803](https://github.com/openai/codex/issues/21803)
- Déplacer une discussion vers un projet, hors d'un projet, entre projets ; changer le dossier de travail d'une discussion existante [GitHub] — [issue #13836](https://github.com/openai/codex/issues/13836)

**Extension, branches, worktrees, plusieurs dépôts**
- Historique de l'extension non limité au projet : risque de reprendre le mauvais fil, changements faits dans le mauvais dépôt, confidentialité en partage d'écran [GitHub] — [issue #25319](https://github.com/openai/codex/issues/25319)
- Sélecteur de branche retiré (101 👍) [GitHub] — [issue #49532](https://github.com/openai/codex/issues/49532)
- Emplacement des worktrees (78 👍), aussi par dépôt et avec choix de la structure des dossiers [GitHub] — [issue #10599](https://github.com/openai/codex/issues/10599)
- Plusieurs dépôts (57 👍 et 50 👍) : « Only blocker for switching from Cursor » (3 juin 2026) ; « Codex needs a workspace concept like Cursor's » (4 juin) ; « Claude Code Desktop's "add a folder" feature would make them consider switching » (18 août) [GitHub] — [issue #11956](https://github.com/openai/codex/issues/11956), [issue #26338](https://github.com/openai/codex/issues/26338)

**Comparatifs**
- L'app officielle est décrite comme le choix le plus simple si l'on n'utilise que Codex ; Conductor (macOS, payant, pilote Claude Code, Codex, Cursor) et T3 Code (libre, MIT, plusieurs agents, six plateformes, « very early stage ») sont les autres options citées [tiers, sites proches des éditeurs] — [agentastic.dev](https://www.agentastic.dev/compare/best-codex-gui), [continuumcode.ai](https://continuumcode.ai/guides/t3-code-vs-codex/), [enjoy.dev](https://enjoy.dev/blog/parallel-codex-sessions/)

### Inferences
Liste de fonctions qui ressort des demandes (non livrées ou livrées à moitié chez Codex, donc occasions pour une autre application) :
1. Identité de projet stable, indépendante du chemin ; re-pointer un dossier déplacé ; lier un clone à un autre chemin sur une autre machine.
2. Tri des projets au choix (activité récente, A–Z, création, manuel), persistant, qui ne change pas tout seul.
3. Épingles, dossiers ou groupes de projets, couleurs ou étiquettes.
4. Recherche par nom de projet dans la barre, et recherche dans un projet.
5. Page de projet : toutes les discussions (y compris archivées), réglages, fichiers, consignes.
6. Vue transversale par état : en cours, attend une réponse, fini, non lu.
7. Déplacer une discussion entre projets, et promouvoir une discussion libre en projet.
8. Projet à plusieurs dépôts à égalité : Git, diff, worktree, PR par dépôt ; dossiers en lecture seule.
9. Choix clair de la branche de départ et de l'emplacement des copies de travail.
10. Filtres d'origine persistants (local, distant, cloud) et marque visible du lieu d'exécution.
11. Historique limité au projet courant par défaut, avec avertissement avant de reprendre un fil d'un autre projet.
12. Synchronisation ou export / import des projets et discussions entre appareils.
13. Contexte partagé du projet : fichiers téléversés une fois, consignes, mémoire limitée au projet.

### Gaps
- **Reddit (r/codex, r/OpenAI, r/ChatGPTCoding) et Hacker News : aucun fil retrouvé ni ouvert.** Les recherches n'ont rien renvoyé de ces sites et ils n'étaient pas joignables ; il n'y a donc ni citations ni nombres de votes de ces sources.
- Forum OpenAI : les fils sont connus par leur titre et un extrait ; dates exactes, nombres de « likes » et texte des réponses du personnel non vérifiés.
- Les numéros d'issues cités « via recherche » (#26875, #70887, #70138, #57578, #41756, #38218, #68385, #25818, #71176) n'ont pas été ouverts : dates, état et réactions non vérifiés.
- Les réponses écrites d'OpenAI sont rares : sur les issues ouvertes, seule #25319 a une réponse de fond (8 déc. 2026).
