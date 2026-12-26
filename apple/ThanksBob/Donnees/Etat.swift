import Foundation
import Observation

struct Message: Identifiable, Codable, Hashable {
    var id = UUID()
    var deMoi: Bool
    var texte: String
    var modele: String?
}

struct Discussion: Identifiable, Codable, Hashable {
    var id = UUID()
    var outil: Outil
    var messages: [Message] = []
    var titre: String { messages.first?.texte ?? "Nouvelle discussion" }
}

struct Souvenir: Identifiable, Codable, Hashable {
    var id = UUID()
    var texte: String
}

enum Theme: String, Codable, CaseIterable, Identifiable {
    case automatique, clair, sombre
    var id: String { rawValue }
    var nom: String { rawValue.capitalized }
}

enum Ecran: Hashable { case accueil, discussions, decouvrir, comparer, memoire, reglages, discussion(UUID) }

/// Ce qui est gardé sur l'appareil.
struct Sauvegarde: Codable, Equatable {
    var bienvenueVue = false
    var modele = Modele.conseille
    var installes: Set<String> = ["q9", "q2"]
    var enLigne = false
    var memoireActive = true
    var theme = Theme.automatique
    var discussions: [Discussion] = []
    var souvenirs: [Souvenir] = []
}

@MainActor @Observable
final class Etat {
    var donnees: Sauvegarde { didSet { if donnees != oldValue { enregistrer() } } }
    var ecran: Ecran? = .accueil
    var chemin: [UUID] = []
    private(set) var enCours: UUID?
    private(set) var installation: (id: String, part: Double)?

    private let fichier: URL
    private let attente: Duration

    init(fichier: URL = .applicationSupportDirectory.appending(path: "thanksbob.json"), attente: Duration = .seconds(1.5)) {
        self.fichier = fichier
        self.attente = attente
        donnees = (try? JSONDecoder().decode(Sauvegarde.self, from: Data(contentsOf: fichier))) ?? Sauvegarde()
    }

    private func enregistrer() {
        try? FileManager.default.createDirectory(at: fichier.deletingLastPathComponent(), withIntermediateDirectories: true)
        try? JSONEncoder().encode(donnees).write(to: fichier, options: .atomic)
    }

    // MARK: Modèles

    func installe(_ m: Modele) -> Bool { !m.enLigne && (m.id == Modele.conseille || donnees.installes.contains(m.id)) }
    func utilisable(_ m: Modele) -> Bool { m.enLigne ? donnees.enLigne : installe(m) }
    var modele: Modele {
        let m = Modele.trouver(donnees.modele)
        return utilisable(m) ? m : Modele.trouver(Modele.conseille)
    }

    func utiliser(_ m: Modele) {
        if m.enLigne { donnees.enLigne = true }
        guard utilisable(m) else { return }
        donnees.modele = m.id
    }

    func installer(_ m: Modele) async {
        guard installation == nil, !m.enLigne else { return }
        for pas in 0...20 {
            installation = (m.id, Double(pas) / 20)
            try? await Task.sleep(for: attente / 15)
        }
        installation = nil
        donnees.installes.insert(m.id)
        donnees.modele = m.id
    }

    func desinstaller(_ m: Modele) { donnees.installes.remove(m.id) }

    // MARK: Discussions

    func discussion(_ id: UUID) -> Discussion? { donnees.discussions.first { $0.id == id } }
    var discussions: [Discussion] { donnees.discussions.filter { !$0.messages.isEmpty }.reversed() }

    func commencer(_ outil: Outil, demande: String? = nil) {
        donnees.discussions.removeAll { $0.messages.isEmpty }
        let d = Discussion(outil: outil)
        donnees.discussions.append(d)
        ecran = .discussion(d.id)
        chemin = [d.id]
        if let demande { Task { await envoyer(demande, dans: d.id) } }
    }

    func supprimer(_ id: UUID) {
        if ecran == .discussion(id) { ecran = .accueil }
        chemin.removeAll { $0 == id }
        donnees.discussions.removeAll { $0.id == id }
    }

    func envoyer(_ texte: String, dans id: UUID, courte: Bool = false) async {
        let demande = texte.trimmingCharacters(in: .whitespacesAndNewlines)
        guard enCours == nil, !demande.isEmpty, let d = discussion(id) else { return }
        let origine = courte ? d.messages.last { $0.deMoi && $0.texte != "Plus court" }?.texte ?? demande : demande
        let nom = modele.nom
        ajouter(Message(deMoi: true, texte: demande), a: id)
        enCours = id
        try? await Task.sleep(for: attente)
        enCours = nil
        ajouter(Message(deMoi: false, texte: d.outil.reponse(a: origine, courte: courte), modele: nom), a: id)
    }

    private func ajouter(_ m: Message, a id: UUID) {
        guard let i = donnees.discussions.firstIndex(where: { $0.id == id }) else { return }
        donnees.discussions[i].messages.append(m)
    }
}
