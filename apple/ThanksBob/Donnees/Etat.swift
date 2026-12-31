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

/// Une discussion de l'ancien mode Thanks Bob. Elle ne s'affiche plus, mais elle reste dans le fichier : rien n'est effacé.
struct Discussion: Identifiable, Codable, Hashable {
    var id = UUID()
    var outil: String
    var messages: [Message] = []
}

struct Souvenir: Identifiable, Codable, Hashable {
    var id = UUID()
    var texte: String
    /// Le classeur où il sert. Rien : partout.
    var classeur: UUID?
}

/// Ce qui est gardé sur l'appareil.
struct Sauvegarde: Codable, Equatable {
    var bienvenueVue = false
    var modele = Modele.conseille.id
    var memoireActive = true
    /// Litres d'eau économisés, estimation (voir Eau).
    var eau: Double?
    var theme = "automatique"
    /// Facultatifs : une ancienne sauvegarde ne les a pas.
    var sansAnimations: Bool?
    var lire: Bool?
    var discussions: [Discussion] = []
    var souvenirs: [Souvenir] = []
    /// Les IA ajoutées par leur lien Hugging Face.
    var perso: [ModelePerso]?
}

@MainActor @Observable
final class Etat {
    var donnees: Sauvegarde { didSet { if donnees != oldValue { enregistrer() } } }
    private(set) var installes: Set<String> = []
    private(set) var installation: (id: String, part: Double)?
    var panneInstallation: String?
    /// Vrai pour proposer d'installer une IA.
    var besoinIA = false
    /// Vrai pour montrer toutes les IA à installer.
    var listeIA = false

    private var telechargement: Task<Void, Never>?
    private let fichier: URL

    init(fichier: URL = .applicationSupportDirectory.appending(path: "thanksbob.json")) {
        self.fichier = fichier
        donnees = (try? JSONDecoder().decode(Sauvegarde.self, from: Data(contentsOf: fichier))) ?? Sauvegarde()
        Modele.perso = (donnees.perso ?? []).map(\.modele)
        installes = Set(Modele.toutes.filter { FileManager.default.fileExists(atPath: $0.place.path(percentEncoded: false)) }.map(\.id))
    }

    private func enregistrer() {
        try? FileManager.default.createDirectory(at: fichier.deletingLastPathComponent(), withIntermediateDirectories: true)
        try? JSONEncoder().encode(donnees).write(to: fichier, options: .atomic)
    }

    // MARK: IA installées

    func installe(_ m: Modele) -> Bool { installes.contains(m.id) }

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
                besoinIA = false
                Humeur.commune.feter(); if Alerte.commune.chantier?.aise.nins == true { Alerte.commune.dire(L("IA installée"), m.nom, nil) }
            } catch PanneInstallation.place {
                panneInstallation = m.mo == 0 ? L("Il n’y a pas assez de place. Libérez de l’espace, puis réessayez.") : String(localized: "Il n’y a pas assez de place. Libérez \(m.taille), puis réessayez.")
            } catch {
                if !Task.isCancelled { panneInstallation = String(localized: "Le téléchargement s’est arrêté. Vérifiez votre connexion et réessayez. Il reprendra où il en était.") }
            }
        }
    }

    /// Rend l'IA ajoutée, ou rien si le lien ne mène pas à un fichier GGUF.
    func ajouter(lien: String) -> Modele? {
        guard let p = ModelePerso(lien) else { return nil }
        if Modele.trouver(p.id) == nil { donnees.perso = (donnees.perso ?? []) + [p]; Modele.perso = (donnees.perso ?? []).map(\.modele) }
        return Modele.trouver(p.id)
    }
    func oublier(_ m: Modele) { donnees.perso?.removeAll { $0.id == m.id }; Modele.perso = (donnees.perso ?? []).map(\.modele) }

    func annulerInstallation() { telechargement?.cancel() }

    func desinstaller(_ m: Modele) {
        Task {
            await Moteur.commun.fermer()
            try? FileManager.default.removeItem(at: m.place)
            installes.remove(m.id)
        }
    }

    static func dire(_ e: Error, _ m: Modele) -> String? {
        switch e {
        case is CancellationError: nil
        case Panne.tropLong: String(localized: "Ce texte est trop long pour être lu en une fois. Envoyez-en une partie.")
        default: String(localized: "\(m.nom) n’a pas pu répondre. Fermez d’autres applications ou choisissez une IA plus légère.")
        }
    }
}
