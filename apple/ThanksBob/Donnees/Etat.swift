import Foundation
import Moteur
import Observation

struct Message: Identifiable, Codable, Hashable {
    var id = UUID()
    var deMoi: Bool
    var texte: String
    var modele: String?
    /// Texte du document joint.
    var piece: String?
    /// Vrai quand l'IA n'a pas pu répondre.
    var panne: Bool?
}

struct Discussion: Identifiable, Codable, Hashable {
    var id = UUID()
    var outil: Outil
    var messages: [Message] = []
    var titre: String { messages.first?.texte ?? String(localized: "Nouvelle discussion") }
}

struct Souvenir: Identifiable, Codable, Hashable {
    var id = UUID()
    var texte: String
}

enum Theme: String, Codable, CaseIterable, Identifiable {
    case automatique, clair, sombre
    var id: String { rawValue }
    var nom: String {
        switch self {
        case .automatique: String(localized: "Automatique")
        case .clair: String(localized: "Clair")
        case .sombre: String(localized: "Sombre")
        }
    }
}

enum Ecran: Hashable { case accueil, discussions, decouvrir, comparer, memoire, reglages, discussion(UUID) }

/// Ce qui est gardé sur l'appareil.
struct Sauvegarde: Codable, Equatable {
    var bienvenueVue = false
    var modele = Modele.conseille.id
    var memoireActive = true
    /// Litres d'eau économisés, estimation (voir Eau).
    var eau: Double?
    var theme = Theme.automatique
    /// Facultatifs : une ancienne sauvegarde ne les a pas.
    var sansAnimations: Bool?
    var lire: Bool?
    /// Working Bob : sur Mac, le mode pour coder. Sur iPhone, celui pour suivre, décider et confier.
    var workingBob: Bool?
    var logoWorking: Bool?
    var discussions: [Discussion] = []
    var souvenirs: [Souvenir] = []
}

@MainActor @Observable
final class Etat {
    var donnees: Sauvegarde { didSet { if donnees != oldValue { enregistrer() } } }
    #if os(macOS)
    /// Change de mode. Chaque mode arrive avec son logo. Depuis la bascule, on reste dans les réglages.
    func passer(working: Bool, reglages: Bool = false) {
        guard working != (donnees.workingBob == true) else { return }
        if !working { Delegue.actuel?.chantier?.enregistrer() }
        if reglages { if working { ouvreReglages = true } else { ecran = .reglages } }
        var d = donnees; d.workingBob = working ? true : nil; d.logoWorking = nil; donnees = d
    }
    #else
    /// Change de mode. Le logo ne suit pas : l'iPhone demande l'accord de la personne à chaque changement d'icône.
    func passer(working: Bool, reglages: Bool = false) {
        guard working != (donnees.workingBob == true) else { return }
        ouvreReglages = reglages
        donnees.workingBob = working ? true : nil
    }
    #endif
    var ecran: Ecran? = .accueil
    var chemin: [UUID] = []
    /// Discussion à laquelle l'IA répond, et sa réponse au fil de l'eau.
    private(set) var enCours: UUID?
    private(set) var enDirect = ""
    private(set) var installes: Set<String> = []
    private(set) var installation: (id: String, part: Double)?
    var panneInstallation: String?
    /// Vrai pour proposer d'installer une IA.
    var besoinIA = false
    /// Le mode où l'on arrive s'ouvre sur ses réglages : on vient de la bascule.
    var ouvreReglages = false
    /// Ouvre Découvrir sur les IA.
    var rayonIA = false

    /// Widgets de l'écran d'accueil, sur iPhone et iPad (voir EtatWidgets).
    var widgets = Coffre.widgets()
    var contenus: [UUID: Contenu] = [:]
    var widgetEnCours: UUID?
    var ouvreWidgets = false
    /// « Fais-moi un widget… » écrit dans une discussion.
    var demandeWidget: String?
    var ecriture: Task<Void, Never>?

    private var reponse: Task<Void, Never>?
    private var telechargement: Task<Void, Never>?
    private var enAttente: (demande: String, piece: String?, id: UUID)?
    private let fichier: URL

    init(fichier: URL = .applicationSupportDirectory.appending(path: "thanksbob.json")) {
        self.fichier = fichier
        donnees = (try? JSONDecoder().decode(Sauvegarde.self, from: Data(contentsOf: fichier))) ?? Sauvegarde()
        installes = Set(Modele.catalogue.filter { FileManager.default.fileExists(atPath: $0.place.path(percentEncoded: false)) }.map(\.id))
    }

    private func enregistrer() {
        try? FileManager.default.createDirectory(at: fichier.deletingLastPathComponent(), withIntermediateDirectories: true)
        try? JSONEncoder().encode(donnees).write(to: fichier, options: .atomic)
    }

    // MARK: IA installées

    func installe(_ m: Modele) -> Bool { installes.contains(m.id) }
    var modele: Modele? {
        if let m = Modele.trouver(donnees.modele), installe(m) { return m }
        return Modele.catalogue.last(where: installe)
    }

    func utiliser(_ m: Modele) { if installe(m) { donnees.modele = m.id } }

    func installer(_ m: Modele) {
        guard installation == nil, !installe(m) else { return }
        installation = (m.id, 0)
        panneInstallation = nil
        telechargement = Task {
            let veille = ProcessInfo.processInfo.beginActivity(options: [.userInitiated, .idleSystemSleepDisabled], reason: String(localized: "Installation d’une IA"))
            defer { ProcessInfo.processInfo.endActivity(veille); installation = nil }
            do {
                var dossier = Modele.dossier
                try FileManager.default.createDirectory(at: dossier, withIntermediateDirectories: true)
                var r = URLResourceValues()
                r.isExcludedFromBackup = true
                try? dossier.setResourceValues(r)
                let libre = try dossier.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey]).volumeAvailableCapacityForImportantUsage ?? .max
                guard libre == 0 || libre > Int64(m.mo + 500) * 1_000_000 else { throw PanneInstallation.place }
                try await Telechargeur.telecharger(m.adresse, vers: m.place) { part in
                    Task { @MainActor in if self.installation?.id == m.id { self.installation?.part = part } }
                }
                installes.insert(m.id)
                donnees.modele = m.id
                besoinIA = false
                Humeur.commune.feter()
                if let a = enAttente { enAttente = nil; envoyer(a.demande, piece: a.piece, dans: a.id) }
                #if os(iOS)
                installation = nil
                rafraichirWidgets()
                #endif
            } catch PanneInstallation.place {
                panneInstallation = String(localized: "Il n’y a pas assez de place. Libérez \(m.taille), puis réessayez.")
            } catch {
                if !Task.isCancelled { panneInstallation = String(localized: "Le téléchargement s’est arrêté. Vérifiez votre connexion et réessayez. Il reprendra où il en était.") }
            }
        }
    }

    func annulerInstallation() { telechargement?.cancel() }

    func desinstaller(_ m: Modele) {
        guard enCours == nil else { return }
        Task {
            await Moteur.commun.fermer()
            try? FileManager.default.removeItem(at: m.place)
            installes.remove(m.id)
        }
    }

    // MARK: Discussions

    func discussion(_ id: UUID) -> Discussion? { donnees.discussions.first { $0.id == id } }
    var discussions: [Discussion] { donnees.discussions.filter { !$0.messages.isEmpty }.reversed() }

    func commencer(_ outil: Outil, demande: String? = nil, deja: [Message] = []) {
        donnees.discussions.removeAll { $0.messages.isEmpty }
        let d = Discussion(outil: outil, messages: deja)
        donnees.discussions.append(d)
        ecran = .discussion(d.id)
        chemin = [d.id]
        if let demande { envoyer(demande, dans: d.id) }
    }

    func reprendre(_ id: UUID) {
        ecran = .discussion(id)
        chemin = [id]
    }

    func supprimer(_ id: UUID) {
        if enCours == id { arreter() }
        if ecran == .discussion(id) { ecran = .accueil }
        chemin.removeAll { $0 == id }
        donnees.discussions.removeAll { $0.id == id }
    }

    /// Consigne donnée à l'IA avant chaque discussion.
    func consigne(_ outil: Outil) -> String {
        let jour = Date().formatted(.dateTime.day().month(.wide).year())
        var c = String(localized: "Tu es Bob, un assistant chaleureux et clair. Réponds en français, sauf si on te demande une autre langue. Vouvoie la personne. Utilise des mots simples et des phrases courtes. Va droit au but. Si tu n’es pas sûr, dis-le. N’utilise ni titre ni tableau. Nous sommes le \(jour).") + "\n\n" + outil.consigne
        if donnees.memoireActive, !donnees.souvenirs.isEmpty {
            c += "\n\n" + String(localized: "À savoir sur la personne, à utiliser seulement si c’est utile :") + "\n" + donnees.souvenirs.map { "- " + $0.texte }.joined(separator: "\n")
        }
        return c
    }

    #if os(iOS)
    nonisolated static let lecture = 4096
    #else
    nonisolated static let lecture = 8192
    #endif

    func demander(_ m: Modele, outil: Outil, echanges: [Echange]) -> AsyncThrowingStream<String, Error> {
        Moteur.commun.repondre(fichier: m.place, gabarit: m.gabarit, consigne: consigne(outil), echanges: echanges, taille: Self.lecture)
    }

    func envoyer(_ texte: String, piece: String? = nil, dans id: UUID) {
        let demande = texte.trimmingCharacters(in: .whitespacesAndNewlines)
        guard enCours == nil, !demande.isEmpty, let outil = discussion(id)?.outil else { return }
        #if os(iOS)
        if outil == .question, piece == nil, Comprendre.veutWidget(demande) { demandeWidget = demande; return }
        #endif
        guard let m = modele else { enAttente = (demande, piece, id); besoinIA = true; return }
        #if os(iOS)
        ecriture?.cancel() // la personne passe avant ses widgets
        #endif
        ajouter(Message(deMoi: true, texte: demande, piece: piece), a: id)
        let echanges = (discussion(id)?.messages ?? []).filter { $0.panne != true }.map { x in
            Echange(deMoi: x.deMoi, texte: x.piece.map { x.texte + "\n\n" + String(localized: "Document :") + "\n" + $0 } ?? x.texte)
        }
        enCours = id
        enDirect = ""
        reponse = Task {
            var panne: String?
            do {
                for try await t in demander(m, outil: outil, echanges: echanges) { enDirect = t }
                if enDirect.isEmpty, !Task.isCancelled { panne = String(localized: "\(m.nom) n’a rien répondu. Reformulez ou choisissez une autre IA.") }
            } catch { panne = Self.dire(error, m) }
            if !enDirect.isEmpty { donnees.eau = (donnees.eau ?? 0) + Eau.litres(pour: enDirect); ajouter(Message(deMoi: false, texte: enDirect, modele: m.nom), a: id) }
            if panne == nil, !Task.isCancelled { Humeur.commune.feter() }
            if let panne { ajouter(Message(deMoi: false, texte: panne, panne: true), a: id) }
            enCours = nil
            enDirect = ""
        }
    }

    func arreter() { reponse?.cancel() }

    static func dire(_ e: Error, _ m: Modele) -> String? {
        switch e {
        case is CancellationError: nil
        case Panne.tropLong: String(localized: "Ce texte est trop long pour être lu en une fois. Envoyez-en une partie.")
        default: String(localized: "\(m.nom) n’a pas pu répondre. Fermez d’autres applications ou choisissez une IA plus légère.")
        }
    }

    private func ajouter(_ m: Message, a id: UUID) {
        guard let i = donnees.discussions.firstIndex(where: { $0.id == id }) else { return }
        donnees.discussions[i].messages.append(m)
    }
}
