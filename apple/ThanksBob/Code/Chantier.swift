#if os(macOS)
import AppKit
import Atelier
import Observation

struct Projet: Codable, Identifiable, Hashable { var id = UUID(); var nom: String, chemin: String; var acces: String? = nil
    /// Une copie de travail : le dépôt d'où elle vient.
    var copieDe: UUID? = nil
    /// Réglages de ce seul projet : icône, IA de départ, consignes, scripts ajoutés. `sansGit` : son dossier n'a pas de branche.
    var icone: String? = nil, ia: String? = nil, consignes: String? = nil, scripts: [String]? = nil, sansGit: Bool? = nil
    /// Le dossier des discussions sans dépôt.
    var sans: Bool? = nil
    /// Son dépôt GitHub, « nom/dépôt ». Vide : il n'en a pas.
    var origine: String? = nil
    var image: String { icone ?? (sans == true ? "bubble.left" : loin != nil ? "cloud" : "folder") }
    /// Un dépôt GitHub ouvert sans copie, ou nil. Alors il n'y a pas de dossier : ni commande, ni terminal, ni version à enregistrer ici.
    var loin: DepotLointain? { DepotLointain(chemin) }
    var dossier: String? { loin == nil ? chemin : nil }
    /// Où il est, pour la personne.
    var lieu: String { loin.map { "GitHub · \($0.d) · \($0.b)" } ?? chemin }
    var nomDepart: String { loin?.court ?? (chemin as NSString).lastPathComponent }
}
/// Agent : lit et modifie. Question : répond sans rien changer. Plan : propose d'abord un plan.
enum Mode: String, Codable, CaseIterable { case agent, question, plan }

struct MessageCode: Codable, Identifiable, Hashable {
    enum Suite: String, Codable { case attente, ecrit, annule }
    /// Pourquoi le mode Auto a pris cette IA.
    struct Choix: Codable, Hashable { var n: Int, p: Auto.Raison; /// Ce que la même demande aurait coûté de plus avec l'IA la plus forte.
        var eco: Double?, contre: String?; /// La personne a pris elle-même cette IA pour ce niveau.
        var pris: Bool?; /// L'IA qui ne répondait pas, et que celle-ci a remplacée.
        var rel: String? }
    /// Ce que la réponse a consommé.
    struct Compte: Codable, Hashable { var u = Tokens(), dollars: Double? = 0, estime = false }
    var id = UUID()
    var deMoi: Bool, texte: String
    var modele: String?, piece: String?, nomPiece: String?
    /// Une IA de ce Mac mieux taillée : plus légère si celle-ci peine, plus maligne si elle va vite.
    var legere: String?, maligne: String?
    var etapes: [Etape]?, bilan: [Bilan]?, suite: Suite?, avant: [Ecriture]?
    var compte: Compte?, choix: Choix?, panne: Bool?
    /// L'état des dossiers juste avant cette demande, un point de retour par projet.
    var points: [String: String]?
    /// Ce qui attendait alors dans les dépôts GitHub ouverts sans copie.
    var pointsGH: [String: Attente]?
    /// Réponse d'un mode plan, ou demande partie vers plusieurs IA (leurs discussions).
    var plan: Bool?, lot: [UUID]?
    /// L'essai que la personne a gardé, sur la carte du lot, et la réponse qui en vient.
    var choisi: UUID?, garde: Bool?
    /// Ce que montrent les images prises par l'IA.
    var legendes: [String]?
    /// Les questions d'un plan, et s'il a été changé par la personne.
    var questions: [QuestionPlan]?, planChange: Bool?
    /// Les travaux proposés par le répartiteur, puis leurs discussions.
    var travaux: [TravailReparti]?
    /// Qui l'a écrit, dans un classeur partagé, et le message tel que les autres l'ont donné quand il en dit plus que nous.
    var par: String?, recu: String?
    /// Les skills qui ont servi à cette réponse, celle que la personne a voulue pour cette demande (« - » : aucune), et les agents proposés.
    var skills: [SkillServie]?, skill: String?, agents: [Agents.Propose]?
    /// Les images jointes, dans des fichiers à part.
    var images: [String]?
    /// Quand il est arrivé, s'il est épinglé, et le message auquel il répond.
    var quand: Date?, epingle: Bool?, repond: Citation?
    /// Écrit par l'IA d'une autre discussion, pas par la personne.
    var venu: Venu?
    /// La réponse s'est arrêtée avant la fin, avec la raison si ce n'est pas la personne ; et une demande qui en veut la suite.
    var coupee: String?, suivre: Bool?
    /// Les mots cherchés sur Internet pour cette demande ; et, sous la réponse, les pages trouvées.
    var cherche: String?, trouve: Trouve?
    /// Les notes de l'IA qui a préparé cette demande pendant qu'elle attendait, et son nom.
    var prepa: String?, prepaPar: String?
    /// Les étapes que l'IA a annoncées, telles que la réponse les a laissées.
    var avance: [EtapePlan]?
    /// Pour un agent : la donnée jointe (une pull request, un mail), et ce qu'un lancement repris avait déjà fait.
    var don: String?, dj: String?
    /// Les discussions ouvertes pendant cette réponse.
    var filles: [FilleVue]?
    struct Trouve: Codable, Hashable { var q: String, n: String, s: [Source] }
    struct Source: Codable, Hashable { var t: String, u: String, h: String }
}
/// Une discussion dans un projet.
struct Fil: Codable, Identifiable, Hashable {
    struct Contexte: Codable, Hashable { var consignes = 0, discussion = 0, fichiers = 0, reserve = 0, max = 1; /// L'abonnement qui a donné ces chiffres.
        var outil: Abonnement?; var part: Double { max > 1 ? Double(pris) / Double(max) : 0 }; var pris: Int { consignes + discussion + fichiers } }
    var id = UUID()
    var projet: UUID
    var messages: [MessageCode] = [], attente: [String: Attente] = [:]
    var contexte: Contexte?, resume: String?, resumeA: Int?, dernierModele: String?, dernierAppel: Date?, niveau: Int?
    /// Les autres dépôts de cette discussion, son mode, et la discussion d'où part un essai entre plusieurs IA.
    var plus: [UUID]?, mode: Mode?, essaiDe: UUID?, modele: String?
    /// Ce que Claude Code ou Codex a déjà vu de cette discussion.
    struct Memoire: Codable, Hashable { var id: String, jusqua: Int }
    var sessions: [String: Memoire]?
    /// Les modifications de chaque outil qui attendaient l'accord à la fin de sa dernière réponse.
    var attendus: [String: [String]]?
    /// Son nom choisi, son rangement, et quand elle revient si elle est reportée.
    var nom: String?, epingle: Bool?, range: Bool?, revient: Date?, groupe: String?
    /// La collection où elle a été mise sans passer par un classeur. Dans un classeur, c'est la sienne qui compte.
    var collection: String?
    /// L'adresse de sa pull request.
    var pr: String?, prEtat: Signe?
    /// Arrêtée par la personne ; finie sans avoir été ouverte ; la branche du dernier travail.
    var arret: Bool?, neuf: Bool?, surBranche: String?
    /// Sa largeur du panneau de droite, si la personne en veut une par discussion.
    var droite: Double?
    /// Le webhook qui écrit dans cette discussion.
    var hook: String?
    /// Les applications et serveurs MCP allumés ou éteints ici. Rien : un compte Google est éteint, un serveur MCP est allumé.
    var applis: [String: Bool]?
    /// Bob y répondait : vrai encore à l'ouverture, l'application s'est fermée en route.
    var travaille: Bool?
    /// Son classeur, la tâche planifiée qui l'a ouverte, la discussion qui l'a ouverte, et si elle répartit le travail entre plusieurs.
    var vu: [String: String]?
    var classeur: UUID?, tache: UUID?, pere: UUID?, repartit: Bool?
    /// Son numéro chez les autres, une fois partagée avec un classeur.
    var partagee: String?, genre: String?
    /// Quand elle a été ouverte.
    var cree: Date?, ouverte: Date?
    /// La discussion d'où elle est partie.
    var branche: Origine?
    /// Le lancement d'un agent et ses règles ; `inc` : la demande porte un texte écrit par des inconnus.
    var lan: Lancement?, rg: ReglesAgent?, inc: Bool?
    /// La discussion qui lui a confié un travail, celles qu'elle a ouvertes pendant sa réponse, le texte que la personne vient d'accepter, et si c'est l'élément d'un flux.
    var mere: UUID?, filles: [FilleVue]?, okLu: String?, etapeFlux: Bool?
    var titre: String { nom ?? messages.first?.texte ?? L("Nouvelle discussion") }
}

struct SauvegardeCode: Codable, Equatable {
    var projets: [Projet] = [], fils: [Fil] = [], modele = "auto", efforts: [String: Effort] = [:], favoris: [String] = []
    var ouvertes: [String: [IAOuverte]] = [:], limite: Double?, journal = Journal()
    var cote = true, droite = true, bas = false
    // Facultatifs : une sauvegarde d'avant ne les a pas.
    var couleurs: Couleurs?, phrase: Int?, visiteVue: Bool?, guide: Double?, compteGH: String?
    /// Règles de la personne, documentations (une par ligne), serveurs MCP sans leurs clés, demandes programmées.
    var regles: String?, docs: String?, mcp: [ServeurMCP]?, taches: [Tache]?
    /// La suite proposée dans l'éditeur, l'IA des petites demandes, et la lecture des réponses à voix haute.
    var completion: Bool?, petite: String?, voixHaute: Bool?
    /// Plusieurs Claude ensemble, avec Claude Code.
    var ultra: Bool?
    /// L'IA prise pour chaque niveau du mode Auto (« 0 » : simple), son nom pour le jour où elle n'est plus là, et le serveur d'IA de la personne.
    var autoChoix: [String: String]?, autoNoms: [String: String]?, serveur: ServeurIA?
    /// Chercher sur Internet sans demander, ou jamais. Rien : Bob demande.
    var web: Bool?
    /// La barre de voix et ce qui a été dit.
    var voix: ReglagesVoix?, yaps: [Yap]?
    var confort: Confort?
    /// Les autres services reliés : adresse et compte. Leur clé est dans le trousseau.
    var forges: [String: ClientForge.Acces]?
    /// Travail de nuit : les travaux confiés, l'adresse et le port du serveur.
    var suivi: [String: VueSujets]?, vues: [String: [VueSujets]]?
    var nuit: [Travail]?, nuitHote: String?, nuitPort: String?
    /// Les autres machines, en SSH, et le serveur loué d'ici.
    var distants: [Distant]?, loue: Loueur.Garde?
    /// La personne permet de lire les nombres de tokens dans les journaux de Claude Code et de Codex, et ce qui a été compté.
    var lectureUsage: Bool?, releves: [String: Releve]?
    /// Les classeurs, ceux que ce Mac ne suit plus, et les worktrees préparés d'avance qui n'ont pas encore servi.
    var classeurs: [Classeur]?, nonSuivis: [Classeur]?, prets: [CopiePrete]?
    /// L'accès complet a été donné sur ce Mac, et les commandes toujours autorisées, par dossier de dépôt.
    var accesComplet: Bool?, commandes: [String: [String]]?
    /// Les collections. Elles existent par elles-mêmes, même vides : un nom qui n'est plus ici ne compte plus sur un classeur ou une discussion.
    var collections: [String]?
    struct CopiePrete: Codable, Hashable { var de: String, ou: String }
}

/// Une IA que l'on peut choisir : installée sur ce Mac, ou branchée avec la clé de la personne.
struct IA: Identifiable, Hashable {
    let id: String, nom: String, api: String?, chez: Fournisseur?, mo: Int, fenetre: Int
    /// L'abonnement qui répond, et son modèle s'il est choisi.
    var abo: Abonnement?
    var modele: String?
    /// Ses niveaux de réflexion, quand l'outil les dit.
    var niveaux: [String]?
    /// Elle est sur le serveur de la personne (Ollama, un hébergeur), et si elle voit, quand il le dit.
    var serveur = false, vue: Bool?
    /// Ultracode : Claude Code partage le travail entre plusieurs Claude. Les petits Claude ne savent pas le faire.
    var ultra: Bool { abo == .claude && modele?.contains("haiku") != true }
    var surCeMac: Bool { chez == nil && abo == nil && !serveur }
    var candidate: Candidate { Candidate(id: id, nom: nom, api: abo == nil ? api : modele.map(Self.entier), chez: chez, mo: mo, fenetre: fenetre, abo: abo != nil, serveur: serveur, voit: voit) }
    /// Le nom entier d'un modèle de Claude Code : « opus » est le dernier Opus.
    static func entier(_ m: String) -> String { ["opus": "claude-opus-5-6", "sonnet": "claude-sonnet-5-6", "haiku": "claude-haiku-5-5"][m] ?? m }
    /// Elle lit les images. Un serveur le dit parfois lui-même.
    var voit: Bool { abo != nil || chez?.voit == true || serveur && vue != false }
    /// Ce qu'elle partage avec d'autres : son fournisseur, l'outil de son abonnement ou le serveur. Une panne met tout le groupe de côté.
    var ensemble: String? { abo.map { "cli-" + $0.rawValue } ?? chez?.rawValue ?? (serveur ? "@serveur" : nil) }
    /// Place de lecture, en tokens.
    var lecture: Int { surCeMac ? 8192 : serveur ? 32768 : min(fenetre > 0 ? fenetre : 200_000, 200_000) }
}

@MainActor @Observable
final class Chantier {
    enum Page: Hashable { case accueil, classeur(UUID), projets, github, applications, outils, usage, agents, reglages, fil(UUID)
        /// Une page ouverte par un logo du bas du menu : « Retour » en ramène.
        var enBas: Bool { switch self { case .github, .applications, .outils, .usage, .reglages: true; default: false } }
    }
    enum Volet: Hashable { case fichiers, modifications, navigateur }
    struct Question: Identifiable { let id = UUID(); let titre: String, dit: String, oui: String, danger: Bool, fil: UUID?, rendre: (Bool) -> Void; var toujours: (String, () -> Void)? = nil; /// Montrée en carte au-dessus de la saisie, pas en fenêtre.
        var carte = false, /// Pourquoi une commande se demande.
        pourquoi: String? = nil }
    /// Un message qui attend la fin de la réponse, avec ce qui y est joint.
    /// `pr` : ce qu'une autre IA prépare pour lui pendant qu'il attend.
    struct EnAttente { var t: String, piece: String?, nomPiece: String?, images: [Data] = [], repond: Citation?, net = false, pr: Preparation? }
    /// Les copies de discussion où une autre IA prépare un message : jamais gardées, jamais montrées dans le menu.
    var prepas: [UUID: Fil] = [:]
    /// Le message auquel la personne répond, dans chaque discussion.
    var cites: [UUID: Citation] = [:]
    /// Les messages d'une discussion à l'autre qui attendent leur tour.
    var plis: [PliFil] = []
    var livre = false
    var files = FileAttente<UUID, EnAttente>()
    /// Une réponse en train de se faire. Plusieurs discussions peuvent travailler en même temps.
    @MainActor @Observable final class Cours { var direct = "" { didSet { if !direct.isEmpty { ligne.sait(.repond, Self.ici) } } }; var gestes: [Etape] = [] { didSet { if gestes.count > oldValue.count { if let f = Fait.de(gestes) { ligne.sait(f, Self.ici) } else { songe() } } } }; var prevu: (ia: String, choix: MessageCode.Choix?)?; var surMac = false; var photos: [(String, String)] = []; /// Arrêtée pour laisser passer une autre demande.
        var skills: [SkillServie] = []; /// Ce que Bob joint à la demande : skills et agents.
        @ObservationIgnored var plus = ""
        /// Ce que la recherche sur Internet a trouvé : une autre IA qui reprend la demande ne cherche pas de nouveau.
        @ObservationIgnored var trouvee: Recherche.Trouvee?
        /// Un abonnement n'a pas répondu : jusqu'à quand il se repose, et s'il n'avait encore rien dit.
        @ObservationIgnored var tombe: Date?
        @ObservationIgnored var muet = false
        /// Les étapes que l'IA annonce, et le début de celle en cours.
        var avance: [EtapePlan]?
        var avanceDe: Date?
        /// Une préparation : rien ne se fête et rien ne se redemande plus tard.
        @ObservationIgnored var prepa = false
        /// Une panne qui peut passer toute seule : un lancement repart.
        @ObservationIgnored var passe = false
        var enchaine = false; /// L'IA a trop de demandes : la suite repart seule plus tard.
        var dort = false; @ObservationIgnored var tache: Task<Void, Never>?
        /// Ce que Bob fait, en une ligne (LigneBobVue).
        @ObservationIgnored var ligne = LigneBob()
        static var ici: TimeInterval { ProcessInfo.processInfo.systemUptime }
        /// Un geste est fini : l'IA réfléchit de nouveau.
        func songe() { ligne.songe(Self.ici) }
        /// Le dernier geste n'a pas marché.
        func rater() { if let i = gestes.indices.last { gestes[i].rate = true } }
    }

    let etat: Etat
    var donnees: SauvegardeCode { didSet { if donnees != oldValue { garder(); if donnees.couleurs != oldValue.couleurs { TeinteMac.commun.poser(donnees.couleurs ?? Couleurs()) }; if donnees.confort != oldValue.confort { TeinteMac.commun.poser(aise) } } } }
    var page = Page.accueil { didSet { if page != oldValue { if !oldValue.enBas { dAvant = oldValue }; montrerQuestion() } } }
    /// La page d'où l'on venait avant d'ouvrir une page du bas.
    @ObservationIgnored var dAvant = Page.accueil
    var partieOutils = OutilsVue.Partie.regles
    var rubrique = Rubrique.general
    /// Le panneau de droite prend toute la place, le temps de lire un fichier.
    var grand = false
    /// Les petites fenêtres : réglages d'un projet, adresse à cloner, sens des logos.
    var regle: Projet?
    var clone = false
    var legende = false
    /// La carte des étapes ne montre que son titre.
    var avancePliee = false
    @ObservationIgnored var menageLe = Date.distantPast
    /// Les dépôts déjà mis à jour depuis l'ouverture de l'application.
    @ObservationIgnored var tires: Set<UUID> = []
    var volet = Volet.fichiers
    /// Les questions passent l'une après l'autre : deux discussions peuvent en poser en même temps.
    private(set) var questions: [Question] = []
    /// Une fenêtre d'abord, puis la carte de la discussion ouverte. Celle d'un lancement ne se montre que chez lui et sur la page des agents.
    var question: Question? { questions.first { !$0.carte } ?? questions.first { questionIci($0) } ?? questions.first { !questionAilleurs($0) } }
    /// Quand la demande du haut est arrivée : un clic déjà parti ne vaut pas accord.
    /// Un accord donné vaut pour la même commande dans le même dépôt, jusqu'à la fermeture.
    @ObservationIgnored var sures: Set<String> = []
    @ObservationIgnored private var questionVue = Date.distantPast
    @ObservationIgnored private var questionMontree: UUID?
    var annonce: String? { didSet { defaire = nil; defaireNom = nil } }
    /// Le bouton « Annuler » de l'annonce. À poser après elle.
    var defaire: (() -> Void)?
    /// Le mot de son bouton, si ce n'est pas « Annuler ».
    var defaireNom: String?
    /// Le mode de la prochaine discussion, choisi à l'accueil, et ses autres dépôts.
    var modeNeuf = Mode.agent
    var plusNeuf: [UUID] = []
    /// Les applications choisies avant que la discussion existe.
    var applisNeuves: [String: Bool] = [:]
    /// Le classeur de la prochaine discussion, et si la personne a choisi elle-même ses autres dépôts.
    var classeurNeuf: UUID?
    @ObservationIgnored var preparees: [UUID: (cle: String, t: Task<Copies, Never>)] = [:]
    struct Copies { var l: [UUID: String] = [:], rate: String? }
    /// L'onglet de la page d'un classeur, et ses petites fenêtres.
    var ongletClasseur = OngletClasseur.discussions
    var feuilleClasseur: FeuilleClasseur?
    /// Les skills lues : celles de ce Mac, celles de chaque dépôt, celles qu'on vient de choisir et qui attendent d'être relues.
    var skillsMac: [Skill]?
    var skillsDepots: [UUID: (lu: Date, l: [Skill])] = [:]
    var skillsNeuves: [(v: Skill, f: DossierSkills.Contenu)] = []
    var feuilleSkill: FeuilleSkill?
    @ObservationIgnored var reprendSkills = false
    /// L'agent en cours d'écriture, et la liste ouverte de partout.
    /// L'agent en cours d'écriture : le poser ouvre sa page.
    var feuilleAgent: AgentNeuf? { didSet { if let a = feuilleAgent, a.id != oldValue?.id { ouvrirAgent(a) } } }
    /// « Agents », demandé de n'importe où : la page s'ouvre, et ceci revient à faux.
    var listeAgents = false { didSet { if listeAgents { listeAgents = false; ouvrirAgents() } } }
    var vueAgents = VueAgents()
    @ObservationIgnored let vieAgents = VieAgents()
    /// Les classeurs où l'IA cherche des instructions à proposer.
    var cherchent: Set<UUID> = []
    /// Entrer dans un classeur partagé avec un code.
    var rejoindre = false
    /// Les dépôts dont le dossier a disparu, et les travaux du répartiteur en train de s'ouvrir.
    var perdus: Set<UUID> = []
    @ObservationIgnored var lancesTravaux: Set<UUID> = []
    /// Le dépôt montré dans Modifications, quand la discussion en tient plusieurs.
    var depotGit: UUID?
    var relier: Fournisseur?
    /// L'étape montrée par la visite guidée, et si elle montre le panneau de droite.
    var visite: Int?
    var visitePanneau = false
    /// Elle ne montre que les nouveautés.
    var visiteNeuve = false
    var feuilleCommandes = false
    /// Le projet choisi à l'accueil, pour la prochaine demande.
    private(set) var lieu: UUID?
    /// La phrase de Bob, la même tant que l'application est ouverte.
    @ObservationIgnored private(set) var phrase = 0
    // Le projet ouvert.
    private(set) var fichiers: [Fichier] = [] { didSet { noms = Set(fichiers.map(\.p)) } }
    private(set) var noms: Set<String> = []
    private(set) var plein = false
    private(set) var git: EtatGit?
    private(set) var suivi = false
    var onglets: [String] = []
    var actif: String?
    /// Le dernier fichier demandé, le temps qu'il se lise : un fichier plus lent ne prend pas sa place.
    @ObservationIgnored private var voulu: String?
    var textes: [String: Texte] = [:]
    var deplies: Set<String> = []
    /// Ce qui est choisi dans l'éditeur : première ligne, dernière ligne, texte.
    @ObservationIgnored var selection: (a: Int, b: Int, t: String)?
    @ObservationIgnored var choisi: (r: NSRange, t: String)?
    // Les réponses en cours, une par discussion.
    var cours: [UUID: Cours] = [:] { didSet { veiller(); if cours.count < oldValue.count { avancerTravaux() } } }
    /// Le Mac ne s'endort pas pendant que Bob travaille.
    @ObservationIgnored private var veille: NSObjectProtocol?
    private func veiller() { if cours.isEmpty { if let v = veille { ProcessInfo.processInfo.endActivity(v); veille = nil } } else if veille == nil, donnees.confort?.sanseveil != true { veille = ProcessInfo.processInfo.beginActivity(options: [.userInitiated, .idleSystemSleepDisabled], reason: "Bob travaille") } }
    var enCours: UUID? { cours.keys.first }
    func occupe(_ id: UUID?) -> Bool { id.map { cours[$0] != nil } ?? false }
    /// Les discussions montrées à côté de celle qui est ouverte.
    var cotes: [UUID] = []
    /// Le choix des discussions montrées côte à côte.
    var choixCotes = false
    /// La demande à plusieurs IA que la personne compare.
    var compare: UUID?
    var relecture: Relecture?
    var retour: Retour?
    var concours: Bool = false
    let dehors = Dehors()
    let github = GitHubMac()
    let serveurs = ServeursMac()
    let cles = ClesMac()
    let portail = PortailMac()
    let appareils = AppareilsMac()
    let loueur = Loueur()
    let compte = CompteMac()
    /// Claude Code ou Codex ont une version plus neuve.
    var outilsNeufs: [Abonnement] = []
    var pause: Pause?
    @ObservationIgnored var nettoyeLe = Date.distantPast
    @ObservationIgnored var presentDepuis = Date()
    @ObservationIgnored var presentVu = Date()
    /// Le passage que l'IA modifie sur place, dans l'éditeur.
    struct Retouche: Equatable { var p: String, r: NSRange, avant: String, consigne = "", apres: String? = nil, attend = false }
    var retouche: Retouche?
    /// Les erreurs lues dans ce qu'écrivent les commandes, une liste par commande.
    var fautes: [String: [Proposer.Faute]] = [:]
    /// La ligne à montrer dans l'éditeur.
    var ligne: Ligne?
    struct Ligne: Equatable { var p: String, n: Int }
    var reprises: Reprises?
    var abonnements: [Abonnement.Etat] = []
    @ObservationIgnored var verifie: (ligne: String, fil: UUID, n: Int)?
    @ObservationIgnored var index: [String: Indexe] = [:]
    @ObservationIgnored var docsLues: [String: (le: Date, pages: [String: String], index: Indexe)] = [:]
    // Le terminal et les commandes.
    var sessions: [Session] = []
    var session: UUID?
    var commandes: [Commande] = []
    /// Les onglets du navigateur, et celui qui est montré.
    private(set) var pages = [Navigateur()]
    var ongletPage = 0
    var navigateur: Navigateur { pages[min(ongletPage, pages.count - 1)] }
    func nouvellePage(_ a: String? = nil) { guard pages.count < 12 else { return }; let n = Navigateur(); n.chantier = self; pages.append(n); ongletPage = pages.count - 1; if let a { n.aller(a) } }
    /// Un autre profil, ou plus aucune trace : les onglets se rouvrent avec les bonnes connexions.
    func renouvelerPages() { let a = navigateur.vue.url?.absoluteString ?? navigateur.adresse; for p in pages { p.vue.stopLoading() }; let n = Navigateur(); n.chantier = self; pages = [n]; ongletPage = 0; if !a.isEmpty { n.aller(a) } }
    func fermerPage(_ i: Int) { guard pages.indices.contains(i) else { return }; pages.remove(at: i).vue.stopLoading(); if pages.isEmpty { nouvellePage() }; if ongletPage > i || ongletPage >= pages.count { ongletPage = max(0, ongletPage - 1) } }

    // MARK: Les onglets de droite (demande du propriétaire) : un par document et par page, chacun avec sa croix

    enum OngletDroit: Hashable { case doc(String), page(Navigateur) }
    /// Les fichiers du dossier, puis les pages. Une page vide n'a son onglet que si elle est devant.
    var rangee: [OngletDroit] { onglets.map(OngletDroit.doc) + pages.filter { !$0.adresse.isEmpty || $0 === navigateur && volet == .navigateur }.map(OngletDroit.page) }
    func devant(_ o: OngletDroit) -> Bool { switch o { case .doc(let p): volet == .fichiers && actif == p; case .page(let x): volet == .navigateur && x === navigateur } }
    func aller(_ o: OngletDroit) {
        switch o { case .doc(let p): Task { await montrer(p) }; case .page(let x): if let i = pages.firstIndex(where: { $0 === x }) { ongletPage = i; donnees.droite = true; volet = .navigateur } }
    }
    func fermer(_ o: OngletDroit) {
        switch o {
        case .doc(let p): fermer(p)
        case .page(let x):
            guard let i = pages.firstIndex(where: { $0 === x }) else { return }; let l = rangee, la = devant(o), a = x.vue.url?.scheme?.hasPrefix("http") == true ? x.vue.url?.absoluteString ?? x.adresse : x.adresse
            fermerPage(i); if !a.isEmpty { noterFerme(.page(adresse: a, place: i), L("« \(Self.nomPage(x)) » est fermée")) }; if la { suite(l, o) }
        }
    }
    /// L'onglet qui était devant vient de partir : son voisin prend la place. Il n'y en a plus : le panneau se ferme.
    private func suite(_ l: [OngletDroit], _ o: OngletDroit) { if let i = l.firstIndex(of: o), let x = MenuCourt.releve(l, i) { aller(x) } else { donnees.droite = false; grand = false; volet = .fichiers } }
    private func noterFerme(_ f: Ferme, _ dit: String) { fermes.append(f); if fermes.count > 30 { fermes.removeFirst() }; annonce = dit; defaire = { [weak self] in self?.rouvrir() }; defaireNom = L("Rouvrir") }
    func rouvrir() {
        switch fermes.popLast() {
        case .doc(let p, let i): if !onglets.contains(p) { onglets.insert(p, at: min(i, onglets.count)) }; Task { await montrer(p) }
        case .page(let a, let i): ouvrirPage(a); let x = navigateur; if let j = pages.firstIndex(where: { $0 === x }), i < pages.count, i != j { pages.remove(at: j); pages.insert(x, at: i); ongletPage = i }
        case nil: break
        }
    }
    /// Une page s'ouvre à côté de ce qui est déjà ouvert : dans son onglet si elle en a un, sinon dans un onglet vide ou neuf.
    func ouvrirPage(_ a: String) {
        donnees.droite = true; volet = .navigateur
        if let i = pages.firstIndex(where: { $0.adresse == a || $0.vue.url?.absoluteString == a }) { ongletPage = i } else if let i = pages.firstIndex(where: { $0.adresse.isEmpty }) { ongletPage = i; navigateur.aller(a) } else if pages.count < 12 { nouvellePage(a) } else { navigateur.aller(a) }
    }
    /// Un onglet de plus : la page d'accueil choisie, sinon une page vide où écrire une adresse.
    func pageNeuve() { donnees.droite = true; volet = .navigateur; if let i = pages.firstIndex(where: { $0.adresse.isEmpty }) { ongletPage = i } else { nouvellePage() }; if let a = aise.accueil, navigateur.adresse.isEmpty { navigateur.aller(a) } }
    static func nomPage(_ x: Navigateur) -> String { let n = !x.titre.isEmpty ? x.titre : x.adresse.isEmpty ? L("Nouvelle page") : x.adresse; return n.count > 40 ? String(n.prefix(39)) + "…" : n }
    /// L'IA travaille dans son onglet : elle ne prend pas la place d'un site que la personne lit.
    func agirPage(_ n: String, _ a: J, _ f: UUID) async throws -> String? {
        var q = pages.first { $0.bob } ?? navigateur
        if n == "page_ouvrir" { if !q.bob, !q.adresse.isEmpty, !Navigateur.ici(q.vue.url) { nouvellePage(); q = navigateur }; q.bob = true }
        if n == "page_ouvrir" || n == "page_photo", let i = pages.firstIndex(where: { $0 === q }) { ongletPage = i }
        return try await q.agir(n, a, f)
    }
    /// Les vrais sites que la personne a permis ou refusés à l'IA, tant que l'application est ouverte.
    @ObservationIgnored var sites: [String: Bool] = [:]
    @ObservationIgnored var origine = false
    /// L'accord pour l'outil de Cursor vaut jusqu'à la fermeture de l'application.
    func accordOrigine() async -> Bool { if !origine { origine = await demander(L("Utiliser votre compte Cursor Origin ?"), L("Working Bob lira vos pull requests avec l’outil « origin » de cet ordinateur, et fusionnera celles que vous choisissez, jusqu’à sa fermeture."), oui: L("Utiliser")) }; return origine }
    /// Le message de la version qui attend un nom et une adresse mail.
    var signe: String?
    func signer(_ nom: String, _ mel: String) async -> Bool {
        guard let c = projetGit?.chemin, let m = signe else { return false }
        do { try await Liaison.commune.faire(.signer(c, nom, mel)) } catch { return false }
        signe = nil; return await version(m)
    }
    /// Un fichier changé par un autre programme pendant que la personne l'écrivait.
    var ecart: String?
    func trancher(_ p: String, garder: Bool) async {
        ecart = nil; guard let (c, q) = ou(p) else { return }
        do {
            let l: [Lecture] = try await Liaison.commune.faire(.lire(c, [q])); guard let h = l.first?.h else { annonce = L("Ce fichier n’existe plus."); return }
            textes[p]?.garde = h; if garder { await enregistrer(p) } else { textes[p]?.h = h }
        } catch { dire(error) }
    }
    /// La demande proposée après une réponse, par discussion.
    var proposees: [UUID: String] = [:]
    /// Pour les essais : leur fausse IA ne répond qu'aux demandes prévues.
    @ObservationIgnored var sansPropositions = false
    /// Les petites fenêtres : renommer, nouveau groupe, toutes les commandes.
    var nomme: UUID?
    var groupeNeuf: UUID?
    /// Le groupe qu'on règle, et son classeur.
    var groupeRegle: (g: String, k: UUID?)?
    /// Les IA qui ne répondent pas en ce moment, ou leur fournisseur : le mode Auto les évite jusque-là.
    @ObservationIgnored var enPanne: [String: Date] = [:]
    var palette = false
    var sens = false
    var listeFautes = false
    @ObservationIgnored var vit = false
    var copiesVues = false
    /// Le raccourci en train d'être choisi : la prochaine touche lui revient. Et la liste des IA ouverte, qui garde les chiffres.
    var prise: String?
    var details = false
    var reprendVS = false
    var partageDe: Fil?
    var reporte: UUID?
    var periode = BilanUsage.Periode.mois
    @ObservationIgnored var choixOuvert = false
    @ObservationIgnored var guet: Any?
    @ObservationIgnored var endroit = "ecrire"
    /// Ce qui vient d'être fermé à droite, et sa place : « Rouvrir » le remet où il était.
    enum Ferme { case doc(String, Int), page(adresse: String, place: Int) }
    @ObservationIgnored var fermes: [Ferme] = []
    @ObservationIgnored var ouvrirFenetre: ((UUID) -> Void)?
    @ObservationIgnored private var ecriture: Task<Void, Never>?
    @ObservationIgnored private var charge: UUID?
    @ObservationIgnored private let place: URL
    /// Pour les essais : de quoi répondre sans Internet.
    @ObservationIgnored var transport: Transport = IAEnLigne.internet
    /// Vers le moteur de recherche. `webDit` : le compte demandé pour chercher n'est rappelé qu'une fois.
    @ObservationIgnored var envoiWeb: GitHub.Envoi = GitHub.internet
    @ObservationIgnored var webDit = false

    /// Un fichier ouvert dans l'éditeur. `garde` : le texte sur le disque.
    @ObservationIgnored private var ecrits: [String: Task<Void, Never>] = [:]
    struct Texte { var h: String, garde: String, panne: String? = nil; var change: Bool { h != garde } }

    init(_ etat: Etat, place: URL = .applicationSupportDirectory.appending(path: "workingbob.json")) {
        self.etat = etat; self.place = place
        let (lu, cote) = Abime.lire(place, SauvegardeCode.self); donnees = lu ?? SauvegardeCode()
        pages[0].chantier = self; Alerte.commune.chantier = self; github.chantier = self; Liaison.commune.nuage = Nuage { [weak g = github] in guard let g else { throw Atelier.Panne("cle") }; return try await g.client() }; serveurs.chantier = self; cles.chantier = self; CataloguesMac.charger(); portail.c = self; appareils.c = self; loueur.c = self; compte.c = self; Dictee.commune.c = self; portail.reprendre()
        TeinteMac.commun.poser(donnees.couleurs ?? Couleurs()); TeinteMac.commun.poser(aise)
        menageCopiesPretes(); phrase = PhrasesBob.autre(donnees.phrase); donnees.phrase = phrase
        if let p = donnees.projets.last { choisir(p.id) }
        if let cote { demander(L("Vos discussions n’ont pas pu être lues"), L("Le fichier qui les garde est abîmé. Bob repart avec un fichier neuf et n’a rien effacé : l’ancien est mis de côté."), oui: L("Montrer l’ancien fichier")) { if $0 { NSWorkspace.shared.activateFileViewerSelecting([cote]) } } }
        // Les mots du mode Auto se préparent d'avance : la première demande n'attend pas.
        Task.detached(priority: .utility) { Auto.chauffer() }
    }
    private func garder() {
        ecriture?.cancel()
        ecriture = Task { try? await Task.sleep(for: .milliseconds(300)); if !Task.isCancelled { enregistrer() } }
    }
    func enregistrer() {
        try? FileManager.default.createDirectory(at: place.deletingLastPathComponent(), withIntermediateDirectories: true)
        try? JSONEncoder().encode(donnees).write(to: place, options: .atomic)
    }

    // MARK: Projets et discussions

    var fil: Fil? { if case .fil(let id) = page { donnees.fils.first { $0.id == id } } else { nil } }
    var projet: Projet? { let id = fil?.projet ?? (page == .accueil ? lieu : nil); return donnees.projets.first { $0.id == id } }
    func changer(_ id: UUID, _ f: (inout Fil) -> Void) { if let i = donnees.fils.firstIndex(where: { $0.id == id }) { f(&donnees.fils[i]) } else if prepas[id] != nil { f(&prepas[id]!) } }
    func changerProjet(_ id: UUID, _ f: (inout Projet) -> Void) { if let i = donnees.projets.firstIndex(where: { $0.id == id }) { f(&donnees.projets[i]) } }

    func ouvrirDossier() {
        let p = NSOpenPanel(); p.canChooseDirectories = true; p.canChooseFiles = false; p.canCreateDirectories = true; p.prompt = L("Ouvrir"); p.message = L("Choisissez le dossier de votre dépôt."); p.directoryURL = depart ?? p.directoryURL
        guard p.runModal() == .OK, let u = p.url else { return }
        Task { await ouvrir(dossier: u.path(percentEncoded: false)) }
    }
    /// Le dossier de départ choisi dans les réglages.
    var depart: URL? { aise.depart.flatMap { let p = ($0 as NSString).expandingTildeInPath; return p.hasPrefix("/") ? URL(filePath: p.replacingOccurrences(of: NSHomeDirectory(), with: Self.maison), directoryHint: .isDirectory) : nil } }
    /// Le vrai dossier personnel : celui de l'application fermée est ailleurs.
    static let maison = getpwuid(getuid()).flatMap { String(validatingCString: $0.pointee.pw_dir) } ?? NSHomeDirectory()
    func ouvrir(dossier: String) async {
        do {
            let c: String = try await Liaison.commune.faire(.racine(dossier.count > 1 && dossier.hasSuffix("/") ? String(dossier.dropLast()) : dossier))
            let p = donnees.projets.first { $0.chemin == c } ?? { let p = Projet(nom: (c as NSString).lastPathComponent, chemin: c); donnees.projets.append(p); return p }()
            if visite == nil, !donnees.fils.contains(where: { $0.projet == p.id }), page == .accueil { choisir(p.id) } else { nouveau(p.id) }
        } catch { dire(error) }
    }
    func nouveau(_ projet: UUID) {
        donnees.fils.removeAll { $0.messages.isEmpty && $0.attente.isEmpty && !cotes.contains($0.id) }
        var f = Fil(projet: projet); f.cree = Date(); if let k = classeur(classeurNeuf) { f.classeur = k.id } else { f.collection = colPortee }; f.surBranche = self.projet(projet)?.loin?.b; donnees.fils.append(f)
        if let x = ia(classeur(f.classeur)?.ia) ?? ia(donnees.projets.first { $0.id == projet }?.ia) ?? ia(aise.iadef) { donnees.modele = x.id }
        if let e = aise.effdef.flatMap(Effort.init(rawValue:)), let x = ia, x.api.map({ Prix.efforts($0).contains(e) }) ?? (x.abo != nil) { donnees.efforts[x.id] = e }
        aller(f.id)
    }
    func aller(_ id: UUID) {
        guard let f = donnees.fils.first(where: { $0.id == id }) else { return }
        changer(id) { $0.neuf = nil; $0.ouverte = Date() }; Task { await github.suivre(id) }
        cotes.removeAll { $0 == id }; page = .fil(id); lieu = f.projet; changerDossier(f.projet)
        Task { await tirer(f.projet); await relire(); if actif == nil, voulu == nil, donnees.droite, let d = ["README.md", "index.html", "package.json", "src/index.js", "main.py"].first(where: { p in fichiers.contains { $0.p == p } }) { await montrer(d) } }
    }
    /// Reprend les dernières versions à l'ouverture, si la personne l'a choisi et si rien n'a changé ici.
    private func tirer(_ id: UUID) async {
        guard aise.tirer == true, tires.insert(id).inserted, let p = donnees.projets.first(where: { $0.id == id }) else { return }
        guard let g: EtatGit = try? await Liaison.commune.faire(.git(p.chemin)), g.fichiers.isEmpty else { return }
        let a: String? = try? await Liaison.commune.faire(.point(p.chemin), String?.self)
        guard (try? await Liaison.commune.faire(.tirer(p.chemin, github.cle))) != nil else { return }
        if let a, let l: [EtatGit.F] = try? await Liaison.commune.faire(.pointVoir(p.chemin, a)), !l.isEmpty { annonce = L("Dépôt mis à jour avec les dernières versions.") }
    }
    private func changerDossier(_ p: UUID) { if charge != p { charge = p; fichiers = []; onglets = []; fermes.removeAll { if case .doc = $0 { true } else { false } }; actif = nil; textes = [:]; deplies = []; fautes = [:]; retouche = nil; ligne = nil; choisi = nil; git = nil; depotGit = nil; suivi = false; selection = nil } }
    /// Le projet de la prochaine demande, choisi à l'accueil.
    func choisir(_ p: UUID) { lieu = p; changerDossier(p); if page == .accueil { Task { await relire() } } }
    /// « Retour », en bas du menu : la page d'avant, si elle existe encore.
    func revenir() {
        switch dAvant { case .fil(let i): if filDe(i) != nil { aller(i) } else { accueillir() }; case .classeur(let k) where classeur(k) == nil: accueillir(); default: page = dAvant }
    }
    func accueillir() { classeurNeuf = nil; page = .accueil; if let lieu { choisir(lieu) } }
    /// La première demande, écrite à l'accueil : une nouvelle discussion dans le projet choisi.
    /// Une application sert dans une discussion si la personne l'y a mise. Sans discussion ouverte, le choix vaut pour la suivante.
    func sert(_ s: ServeurMCP, _ f: Fil?) -> Bool { (f == nil ? applisNeuves : f?.applis ?? [:])[s.id.uuidString] ?? (Google(s) == nil) }
    func poser(_ s: ServeurMCP, _ v: Bool, _ f: Fil?) { let k = s.id.uuidString; if let f { changer(f.id) { $0.applis = ($0.applis ?? [:]).merging([k: v]) { $1 } } } else { applisNeuves[k] = v } }
    func commencer(_ t: String, piece: String? = nil, nomPiece: String? = nil, images: [Data] = [], net: Bool = false) {
        guard let p = projet else {
            // Un classeur sans dépôt, ou rien de choisi : une simple discussion.
            guard classeurNeuf != nil else { return ouvrirDossier() }
            Task { if let s = await lieuSans(), let q = projet(s) { commencer(t, dans: q, piece: piece, nomPiece: nomPiece, images: images, net: net) } }; return
        }
        guard !ias.isEmpty else { relier = .anthropic; return }
        // Le classeur demande un worktree par discussion : il est souvent déjà prêt.
        if let k = classeur(classeurNeuf), k.worktree == true, p.sans != true {
            let l = plusNeuf; Task { let r = await copiesPour(k, [p] + l.compactMap { projet($0) }); if let e = r.rate { annonce = e }; plusNeuf = l.map { x in r.l[x].flatMap { adopter($0) } ?? x }; let q = r.l[p.id].flatMap { adopter($0) }.flatMap { projet($0) } ?? p; commencer(t, dans: q, piece: piece, nomPiece: nomPiece, images: images) }
            return
        }
        // Une copie neuve : Bob travaille sur sa propre branche, le dossier ouvert ne bouge pas.
        if aise.lieudef == "copie", git != nil, p.copieDe == nil {
            let mots = Preferences.mot(String(t.prefix(40))).split(separator: "-").prefix(4).joined(separator: "-"), b = (aise.prefixe ?? "") + (mots.isEmpty ? "bob" : mots) + "-" + UUID().uuidString.prefix(4).lowercased(), avant = donnees.projets.count
            Task { await copie(de: p, branche: b); if donnees.projets.count > avant, let q = donnees.projets.last { commencer(t, dans: q, piece: piece, nomPiece: nomPiece, images: images) } }
            return
        }
        commencer(t, dans: p, piece: piece, nomPiece: nomPiece, images: images)
    }
    private func commencer(_ t: String, dans p: Projet, piece: String?, nomPiece: String?, images: [Data], net: Bool = false) {
        let m = modeNeuf, l = plusNeuf.filter { $0 != p.id }; plusNeuf = []; let q = applisNeuves; applisNeuves = [:]; nouveau(p.id)
        if let f = fil { changer(f.id) { $0.mode = m == .agent ? nil : m; $0.plus = l.isEmpty ? nil : l; $0.applis = q.isEmpty ? nil : q } }
        envoyer(t, piece: piece, nomPiece: nomPiece, images: images, net: net)
    }
    func supprimer(_ id: UUID) {
        viderFile(id); arreter(id); cotes.removeAll { $0 == id }; Images.jeter(donnees.fils.first { $0.id == id }?.messages.flatMap { $0.images ?? [] } ?? [])
        filleSupprimee(id)
        for e in donnees.fils where e.essaiDe == id { arreter(e.id); donnees.fils.removeAll { $0.id == e.id } }
        if page == .fil(id) { page = .accueil }
        donnees.fils.removeAll { $0.id == id }; cles.retirer("fil/" + id.uuidString + "/"); serveurs.proposees[id] = nil
    }
    /// Le retire de la liste. Le dossier du Mac ne bouge pas.
    func oublier(_ p: Projet) {
        for f in donnees.fils where f.projet == p.id { supprimer(f.id) }
        donnees.projets.removeAll { $0.id == p.id }; for k in classeurs where k.depots.contains(p.id) { changerClasseur(k.id) { $0.depots.removeAll { $0 == p.id } } }
        if charge == p.id { charge = nil }
        if lieu == p.id { lieu = nil; if let d = donnees.projets.last { choisir(d.id) } }
    }

    // MARK: Fichiers

    func relire() async {
        guard let p = projet else { return }
        do {
            let l: Liste = try await Liaison.commune.faire(.liste(p.chemin)); guard projet?.id == p.id else { return }
            var tous = l.l
            if let f = fil { for x in lieux(f).dropFirst() { if let r: Liste = try? await Liaison.commune.faire(.liste(x.projet.chemin)) { tous += r.l.map { Fichier(p: x.pre + $0.p, t: $0.t) } } } }
            guard projet?.id == p.id else { return }; fichiers = tous; plein = l.plein
            await relireGit()
            // Un fichier changé ailleurs se met à jour, sauf si la personne est en train de l'écrire.
            for o in onglets where textes[o]?.change != true { await charger(o) }
        } catch { dire(error) }
    }
    /// Le dépôt dont on regarde les modifications.
    var projetGit: Projet? { if let f = fil, let d = depotGit, let x = lieux(f).first(where: { $0.projet.id == d }) { return x.projet }; return projet }
    /// Le début des chemins de ce dépôt dans la discussion.
    var preGit: String { fil.flatMap { f in lieux(f).first { $0.projet.id == projetGit?.id }?.pre } ?? "" }
    func relireGit() async {
        guard let p = projetGit else { git = nil; return }
        suivi = (try? await Liaison.commune.faire(.suivi(p.chemin))) ?? false
        var g: EtatGit?; if suivi { g = try? await Liaison.commune.faire(.git(p.chemin)) }
        if projetGit?.id == p.id { git = g }
        if (p.sansGit == true) == suivi { let non = !suivi; changerProjet(p.id) { $0.sansGit = non ? true : nil } }
    }
    func lire(_ p: String) async throws -> Lecture {
        guard let (c, q) = ou(p) else { throw Atelier.Panne("absent") }
        let l: [Lecture] = try await Liaison.commune.faire(.lire(c, [q])); return l.first ?? Lecture(e: "absent")
    }
    private func charger(_ p: String) async {
        guard let l = try? await lire(p) else { return }
        if let h = l.h { textes[p] = Texte(h: h, garde: h) } else { textes[p] = Texte(h: "", garde: "", panne: Self.motif(l.e ?? "")) }
    }
    func montrer(_ p: String, ligne n: Int? = nil) async {
        donnees.droite = true; volet = .fichiers; voulu = p
        var d = (p as NSString).deletingLastPathComponent; while !d.isEmpty { deplies.insert(d); d = (d as NSString).deletingLastPathComponent }
        if !onglets.contains(p) { onglets.append(p) }
        if textes[p] == nil { await charger(p) }
        guard voulu == p else { return }; voulu = nil
        actif = p; if let n { ligne = Ligne(p: p, n: n) }
    }
    func fermer(_ p: String) {
        let f = { [self] in
            guard let i = onglets.firstIndex(of: p) else { return }; let l = rangee, la = devant(.doc(p))
            if actif == p { actif = MenuCourt.releve(onglets, i) }; onglets.remove(at: i); textes[p] = nil
            noterFerme(.doc(p, i), L("« \((p as NSString).lastPathComponent) » est fermé")); if la { suite(l, .doc(p)) }
        }
        guard textes[p]?.change == true else { return f() }
        demander(L("Fermer sans enregistrer ?"), L("Vos changements dans \(p) seront perdus."), oui: L("Fermer"), danger: true) { if $0 { f() } }
    }
    /// Ce que la personne écrit s'enregistre tout seul, un instant après la dernière lettre.
    func ecritBientot(_ p: String) {
        ecrits[p]?.cancel(); ecrits[p] = Task { try? await Task.sleep(for: .milliseconds(900)); if !Task.isCancelled, retouche?.p != p, ecart == nil { await enregistrer(p) } }
    }
    func enregistrer(_ p: String, encore: Int = 2) async {
        ecrits[p]?.cancel()
        guard let (c, q) = ou(p), let t = textes[p], t.change else { return }
        if DepotLointain(c) != nil { if await poserLoin(p, t.h) { textes[p]?.h = t.garde }; return }
        do {
            let r: Ecrits = try await Liaison.commune.faire(.ecrire(c, [Ecriture(p: q, h: t.h, s: Machine.empreinte(t.garde))]))
            guard r.change.isEmpty else {
                // Quelqu'un d'autre a écrit dans ce fichier : à des lignes différentes, les deux versions se réunissent.
                if encore > 0, let y = try? await lire(p), let eux = y.h, let ici = textes[p]?.h, let m = Depot.reunir(t.garde, ici, eux) {
                    textes[p] = Texte(h: m, garde: eux); annonce = L("\((p as NSString).lastPathComponent) a aussi changé ailleurs : ces changements et les vôtres sont réunis."); return await enregistrer(p, encore: encore - 1)
                }
                ecart = p; return
            }
            textes[p]?.garde = t.h; direCodage(r); await relireGit()
        } catch { dire(error) }
    }
    func direCodage(_ r: Ecrits) { if let p = r.convertis?.first { let n = (p as NSString).lastPathComponent; annonce = L("\(n) contient un caractère que son codage ne sait pas écrire : il est maintenant enregistré en UTF-8.") } }
    func nouveauFichier(_ p: String) async {
        guard let (c, q) = ou(p), Depot.correct(q) else { annonce = L("Ce nom n’est pas possible."); return }
        if DepotLointain(c) != nil { if fichiers.contains(where: { $0.p == p }) { annonce = L("Ce fichier existe déjà.") } else if await poserLoin(p, "") { await montrer(p) }; return }
        do {
            let r: Ecrits = try await Liaison.commune.faire(.ecrire(c, [Ecriture(p: q, h: "", s: "")]))
            guard r.change.isEmpty else { annonce = L("Ce fichier existe déjà."); return }
            await relire(); await montrer(p)
        } catch { dire(error) }
    }
    func renommer(_ a: String, _ b: String) async {
        guard let (c, x) = ou(a), let (d, y) = ou(b), a != b, Depot.correct(y) else { return }
        guard c == d else { annonce = L("Ce nom n’est pas possible."); return }
        if DepotLointain(c) != nil { do { let h = try await lire(a).h; guard let t = fil?.attente[a]?.h ?? h, !fichiers.contains(where: { $0.p == b }), await poserLoin(b, t), await poserLoin(a, nil) else { annonce = L("Ce nom n’est pas possible."); return }; await montrer(b) } catch { dire(error) }; return }
        do { try await Liaison.commune.faire(.renommer(c, x, y)); let o = actif == a; onglets.removeAll { $0 == a }; textes[a] = nil; if o { actif = nil }; await relire(); if o { await montrer(b) } } catch { dire(error) }
    }
    func jeter(_ p: String) {
        guard let (c, q) = ou(p) else { return }
        if DepotLointain(c) != nil { Task { _ = await poserLoin(p, nil) }; return }
        demander(L("Mettre \(p) à la corbeille ?"), L("Vous pourrez le reprendre dans la corbeille du Mac."), oui: L("Mettre à la corbeille"), danger: true) { oui in
            guard oui else { return }
            Task { do { try await Liaison.commune.faire(.jeter(c, q)); self.onglets.removeAll { $0 == p }; self.textes[p] = nil; if self.actif == p { self.actif = nil }; await self.relire() } catch { self.dire(error) } }
        }
    }
    /// Dans un dépôt GitHub sans dossier, rien ne s'écrit ici : le changement rejoint ceux que la personne enregistrera sur GitHub. Le dossier du Mac ne bouge pas.
    private func poserLoin(_ p: String, _ h: String?) async -> Bool {
        guard let f = fil, !occupe(f.id) else { annonce = fil == nil ? Self.motif("lointain") : L("Attendez la fin de la réponse."); return false }
        do { let l = try await lire(p); if l.e == "gros" || l.e == "binaire" , h != nil { throw Atelier.Panne(l.e ?? "") }
            let s = f.attente[p]?.s ?? l.s ?? ""; changer(f.id) { $0.attente[p] = (h == nil && s.isEmpty) || (h != nil && h == l.h) ? nil : Attente(h: h, s: s) }
            if h == nil { onglets.removeAll { $0 == p }; textes[p] = nil; if actif == p { actif = nil } }; annonce = L("À enregistrer sur GitHub"); return true
        } catch { dire(error); return false }
    }
    func chercher(_ q: String) async -> [Trouve] {
        guard let p = projet else { return [] }; var l: [Trouve] = []
        for (pre, x) in fil.map(lieux) ?? [("", p)] { let r: [Trouve] = (try? await Liaison.commune.faire(.chercher(x.chemin, q))) ?? []; l += r.map { Trouve(p: pre + $0.p, n: $0.n, t: $0.t) } }
        return l
    }

    // MARK: Git

    func branche(_ b: String, neuve: Bool) async { guard let c = projetGit?.chemin else { return }; do { try await Liaison.commune.faire(.branche(c, b, neuve)); await relire() } catch { dire(error) } }
    func version(_ m: String) async -> Bool {
        let m = aise.sanscredit == true ? Preferences.sansCredit(m) : m
        guard let c = projetGit?.chemin else { return false }
        do { try await Liaison.commune.faire(.version(c, m)); await relire(); annonce = L("Version enregistrée"); return true } catch { if (error as? Atelier.Panne)?.code == "identite" { signe = m } else { dire(error) }; return false }
    }

    // MARK: Modifications proposées

    /// Écrit sur le Mac ce que l'IA propose, tout ou rien.
    func accepter(_ id: UUID) async {
        guard let f = donnees.fils.first(where: { $0.id == id }), !f.attente.isEmpty else { return }
        do {
            // Ce qui est sur GitHub ne s'écrit pas ici : la personne l'enregistre là-bas, à part.
            let ici = f.attente.filter { loinDe($0.key, f) == nil }; guard !ici.isEmpty else { return }
            let r = try await ecrire(f, ici.map { Ecriture(p: $0.key, h: $0.value.h, s: $0.value.s) })
            guard r.change.isEmpty else { annonce = L("Changé entre-temps : \(r.change.joined(separator: ", ")). Redemandez la modification."); return }
            changer(id) { f in
                f.attente = f.attente.filter { ici[$0.key] == nil }; var garde = false; let fini = f.attente.isEmpty
                for i in f.messages.indices.reversed() where f.messages[i].suite == .attente { if fini { f.messages[i].suite = .ecrit }; if !garde { f.messages[i].avant = r.avant; garde = true } }
            }
            await relire(); voirNaitre(Array(ici.keys).sorted()); if let g = donnees.fils.first(where: { $0.id == id }) { verifier(g) }
        } catch { dire(error) }
    }
    func refuser(_ id: UUID) { changer(id) { f in f.attente = [:]; for i in f.messages.indices where f.messages[i].suite == .attente { f.messages[i].suite = .annule } } }
    /// Remet les fichiers comme avant une réponse.
    func revenir(_ id: UUID, _ m: MessageCode) async {
        guard let l = m.avant, let f = donnees.fils.first(where: { $0.id == id }) else { return }
        do {
            let r = try await ecrire(f, l)
            guard r.change.isEmpty else { annonce = L("Impossible de revenir en arrière : \(r.change.joined(separator: ", ")) a changé depuis."); return }
            changer(id) { f in if let i = f.messages.firstIndex(where: { $0.id == m.id }) { f.messages[i].avant = nil; f.messages[i].suite = .annule } }
            await relire()
        } catch { dire(error) }
    }

    // MARK: Terminal

    /// Une discussion qui ne touche à aucun de vos dossiers.
    func sansDossier() async { if let p = await lieuSans() { nouveau(p) } }
    /// Le dossier des discussions sans dépôt.
    func lieuSans() async -> UUID? {
        do { let d: String = try await Liaison.commune.faire(.sansProjet); let p = donnees.projets.first { $0.chemin == d } ?? { let p = Projet(nom: L("Sans dépôt"), chemin: d, sans: true); donnees.projets.append(p); return p }(); if p.sans != true { changerProjet(p.id) { $0.sans = true; $0.nom = L("Sans dépôt") } }; return p.id } catch { dire(error); return nil }
    }
    func terminal() { donnees.bas = true; let s = Session(self, projet?.dossier); sessions.append(s); session = s.id }
    func fermer(_ s: Session, sur: Bool = false) { if !sur, aise.cterm == true, s.fin == nil { return demander(L("Arrêter ce terminal ?"), L("Ce qui tourne dedans s’arrête avec lui."), oui: L("Arrêter"), danger: true) { if $0 { self.fermer(s, sur: true) } } }; s.arreter(); sessions.removeAll { $0.id == s.id }; if session == s.id { session = sessions.last?.id } }
    /// Lance une commande dans le projet et garde ce qu'elle dit. Rend nil si la personne refuse.
    func lancer(_ c: String, dossier: String, deBob: Bool = false, fil: UUID? = nil, cles: [String: String] = [:]) async throws -> Sortie? {
        guard Machine.commandeSure(c) else { throw Atelier.Panne("This command must be a single visible line, 2000 characters at most.") }
        var vraie = c
        if deBob {
            // Le service refuse lui-même ce qui montrerait un secret, à tous les niveaux d'accès.
            let avis: Accords.Avis = try await Liaison.commune.faire(.avis("Bash", (["command": .texte(c)] as J).ecrit, [dossier], false, false, true))
            if case .non(let m) = avis { throw Atelier.Panne(m) }; guard case .commande(_, let v, let r) = avis else { return nil }
            vraie = v; let f = filDe(fil); if case .non(let m) = ReglesAgent.trancher(f?.rg, c, r) { throw Atelier.Panne(m) }; let p = projet(f?.projet) ?? donnees.projets.first { $0.chemin == dossier }
            // Un programme qui reçoit des clés se demande à chaque fois, à tous les niveaux d'accès.
            if !cles.isEmpty {
                let noms = cles.keys.sorted().joined(separator: ", "), dit = c + (v == c ? "" : "\n\n" + L("Ce qui sera vraiment lancé :") + "\n" + v)
                guard await demander(L("Lancer cette commande avec vos clés ?"), dit, oui: L("Lancer"), toujours: nil, pourquoi: L("Le programme lancé recevra \(noms) en vrai : il pourra lire cette clé, la garder ou l’envoyer. Acceptez seulement si vous savez ce qu’il fait."), fil: fil, carte: true).0 else { return nil }
            } else {
            guard await laisserLancer(L("Bob veut lancer cette commande dans « \((dossier as NSString).lastPathComponent) »."), c, vraie: v, r, f.map { acces($0) } ?? acces(classeur: nil, p), dans: p, dossier: dossier, fil: fil) else { return nil }
            }
        }
        let k = Commande(c, deBob); if !cles.isEmpty { k.masque = Masque(Array(cles.values)) }; commandes.append(k); if commandes.count > 60 { commandes.removeFirst() }
        donnees.bas = true; session = nil
        do {
            k.n = try await Liaison.commune.terminal(dossier: dossier, commande: vraie, colonnes: 160, lignes: 40, cles: cles, recu: { [weak self] d in k.ajouter(d); self?.serveurVu(k); Liaison.commune.dire(.lu(k.n, d.count)) }, fini: { k.fin = $0; Task { await self.relire(); self.lireFautes(k) } })
        } catch { k.fin = -1; k.texte = Self.motif((error as? Atelier.Panne)?.code ?? ""); throw error }
        // Un programme qui ne s'arrête pas, comme un serveur, continue ; Bob n'attend pas plus de deux minutes.
        let debut = Date(); while k.fin == nil, Date().timeIntervalSince(debut) < 120 {
            do { try await Task.sleep(for: .milliseconds(100)) } catch { Liaison.commune.dire(.arreter(k.n)); throw error }
        }
        return Sortie(fin: k.fin, t: k.texte)
    }

    // MARK: IA

    var ias: [IA] {
        var l = Modele.toutes.filter(etat.installe).map { IA(id: $0.id, nom: $0.nom, api: nil, chez: nil, mo: $0.mo, fenetre: 0) }
        for f in Fournisseur.allCases { l += (donnees.ouvertes[f.rawValue] ?? []).map { IA(id: "p-" + $0.id, nom: $0.nom, api: $0.id, chez: f, mo: 0, fenetre: $0.fenetre) } }
        return l + iasServeur + iasAbonnees
    }
    var auto: Bool { donnees.modele == "auto" && !ias.isEmpty }
    func ia(_ id: String?) -> IA? { id.flatMap { i in ias.first { $0.id == i } } }
    /// Celle qui est choisie, hors mode Auto.
    var ia: IA? { let l = ias; return l.first { $0.id == donnees.modele } ?? Prix.conseillee(l.compactMap(\.api)).flatMap { a in l.first { $0.api == a } } ?? l.last }
    func effort(_ x: IA) -> Effort { donnees.efforts[x.id] ?? .medium }
    /// Les niveaux d'une IA, reliée par une clé ou par un abonnement.
    func efforts(_ x: IA) -> [Effort] {
        if x.serveur { return [] }; if let a = x.api { return Prix.efforts(a) }; guard let o = x.abo else { return [] }
        if let l = x.niveaux { return Effort.allCases.filter { l.contains($0.rawValue) } }
        return Prix.efforts(o == .codex ? x.modele ?? "gpt-6.2-sol" : IA.entier(x.modele ?? "opus"))
    }
    /// Le niveau choisi pour un abonnement. Rien : l'outil garde son propre réglage.
    func effortVoulu(_ x: IA) -> Effort? { donnees.efforts[x.id].flatMap { efforts(x).contains($0) ? $0 : nil } }
    func brancher(_ f: Fournisseur, _ cle: String) async -> String? {
        guard f.forme(cle) else { return L("Cette clé n’a pas la bonne forme.") }
        do {
            let l = try await IAEnLigne(f, cle: cle, envoyer: transport).verifier()
            guard !l.isEmpty else { return L("Cette clé ne donne accès à aucune IA.") }
            guard Trousseau.poser(f, cle) else { return L("Le trousseau du Mac n’a pas pu garder la clé.") }
            donnees.ouvertes[f.rawValue] = l; annonce = L("\(f.famille) est prêt"); return nil
        } catch { return Self.panne(error, f) }
    }
    func debrancher(_ f: Fournisseur) { Trousseau.poser(f, nil); donnees.ouvertes[f.rawValue] = nil; annonce = L("Clé retirée de ce Mac") }
    var reste: Bool { donnees.limite.map { donnees.journal.depense < $0 } ?? true }

    // MARK: Dire et demander

    func demander(_ titre: String, _ dit: String, oui: String, danger: Bool = false, fil: UUID? = nil, carte: Bool = false, _ f: @escaping (Bool) -> Void) { questions.append(Question(titre: titre, dit: dit, oui: oui, danger: danger, fil: fil, rendre: carte ? attendreLan(fil, dit.isEmpty ? titre : dit, f) : f, carte: carte)); montrerQuestion(); Alerte.commune.dire(L("Bob a besoin de vous"), titre, fil) }
    /// Avec un troisième choix, qui accepte et se retient. `pourquoi` : la raison de la demande.
    func demander(_ titre: String, _ dit: String, oui: String, toujours: String?, pourquoi: String? = nil, fil: UUID? = nil, carte: Bool = false) async -> (Bool, Bool) {
        var retenu = false; let r = await withCheckedContinuation { c in demander(titre, dit, oui: oui, fil: fil, carte: carte) { c.resume(returning: $0) }; if let i = questions.indices.last { questions[i].pourquoi = pourquoi; if let toujours { questions[i].toujours = (toujours, { retenu = true; self.repondre(true) }) } } }; return (r, retenu)
    }
    func demander(_ titre: String, _ dit: String, oui: String, fil: UUID? = nil, carte: Bool = false) async -> Bool { await withCheckedContinuation { c in demander(titre, dit, oui: oui, fil: fil, carte: carte) { c.resume(returning: $0) } } }
    /// Une discussion s'arrête : ses questions n'attendent plus de réponse.
    func taire(_ id: UUID) { cles.taire(id); let l = questions.filter { $0.fil == id }; questions.removeAll { $0.fil == id }; montrerQuestion(); l.forEach { $0.rendre(false) } }
    /// Chaque question reçoit une seule réponse.
    func repondre(_ oui: Bool) { guard let n = question?.id, let i = questions.firstIndex(where: { $0.id == n }) else { return }; let q = questions.remove(at: i); montrerQuestion(); q.rendre(oui) }
    /// Une autre question vient de prendre la place : la carte ne répond pas à un clic déjà parti.
    private func montrerQuestion() { let n = question?.id; if n != questionMontree { questionMontree = n; questionVue = Date() } }
    /// La réponse donnée sur la carte. Seul un clic ou une touche de la personne arrive ici : ni la voix, ni l'IA.
    func repondreCarte(_ oui: Bool, toujours: Bool = false) {
        if let e = NSApp.currentEvent, e.type == .keyDown, e.isARepeat { return }
        guard let q = question, q.carte, Date().timeIntervalSince(questionVue) >= 0.4 else { return }
        if oui, toujours, let t = q.toujours { t.1() } else { repondre(oui) }
    }
    func dire(_ e: Error) { if !(e is CancellationError) { let p = e as? Atelier.Panne; annonce = p.map { ["git", "github"].contains($0.code) && !$0.dit.isEmpty ? $0.dit : Self.motif($0.code) } ?? Self.motif("") } }

    static func motif(_ code: String) -> String {
        switch code {
        case "absent": L("Ce fichier ou ce dossier n’existe plus.")
        case "large": L("Choisissez le dossier d’un dépôt, pas tout votre dossier personnel.")
        case "gros": L("Ce fichier est trop gros pour être affiché.")
        case "binaire": L("Ce fichier n’est pas du texte.")
        case "chemin": L("Ce fichier est hors du projet.")
        case "existe": L("Ce fichier existe déjà.")
        case "ecriture", "refuse": L("Le Mac a refusé. Vérifiez que vous avez le droit de modifier ce dossier.")
        case "lointain": L("Ce dépôt est sur GitHub, sans dossier sur ce Mac. Clonez-le pour faire cela ici.")
        case "sansgit": L("Ce dépôt n’utilise pas Git, ou Git n’est pas installé.")
        case "nom": L("Ce nom n’est pas possible.")
        case "trop": L("Trop de terminaux sont ouverts. Fermez-en un.")
        case "point": L("Ce point de retour n’est plus gardé.")
        case "cle": L("GitHub a refusé la connexion. Reliez votre compte à nouveau.")
        case "outil": L("Cet outil n’est plus installé sur ce Mac.")
        case "mcp": L("Ce serveur ne répond pas.")
        case "mcpcle": L("Ce service demande de vous connecter.")
        case "attendre": L("GitHub reçoit trop de demandes de votre compte. Attendez une minute.")
        default: L("Le Mac n’a pas pu le faire.")
        }
    }
    static func panne(_ e: Error, _ f: Fournisseur) -> String {
        guard let r = e as? RefusIA else { return L("\(f.nom) ne répond pas. Vérifiez votre connexion.") }
        return switch r.sorte {
        case .refus: L("\(f.famille) a refusé cette demande. Reformulez-la.")
        case .coupe: L("La réponse était trop longue et s’est arrêtée. Demandez quelque chose de plus petit.")
        case .budget: L("Votre limite du mois est atteinte. Changez-la dans Utilisation.")
        case .cle: L("\(f.nom) a refusé cette clé.")
        case .credit: L("Votre compte \(f.nom) n’a plus de crédit. Ajoutez-en sur son site.")
        case .trop: L("\(f.nom) reçoit trop de demandes de votre compte. Attendez une minute.")
        case .surcharge: L("\(f.nom) a un problème en ce moment. Réessayez dans quelques minutes.")
        case .autre: r.dit.isEmpty ? L("\(f.nom) a refusé la demande.") : "\(f.nom) : \(r.dit)"
        case .muette: L("\(f.nom) ne répond pas. Vérifiez votre connexion.")
        }
    }
}
#endif
