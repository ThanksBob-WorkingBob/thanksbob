import Foundation

enum Teinte: String, Codable, CaseIterable, Identifiable {
    case bleu, clair, nuit
    var id: String { rawValue }
}

/// D'où vient ce que montre un widget.
enum Sorte: String, Codable, CaseIterable, Identifiable {
    case mails, agenda, rappels, scores, actus, meteo, bourse, jours, recherche, texte
    var id: String { rawValue }

    var nom: String {
        switch self {
        case .mails: String(localized: "Mes mails")
        case .agenda: String(localized: "Mes rendez-vous")
        case .rappels: String(localized: "Mes rappels")
        case .scores: String(localized: "Résultats sportifs")
        case .actus: String(localized: "Actualités")
        case .meteo: String(localized: "Météo")
        case .bourse: String(localized: "Bourse et cryptos")
        case .jours: String(localized: "Compte à rebours")
        case .recherche: String(localized: "Recherche sur Internet")
        case .texte: String(localized: "Texte écrit par Bob")
        }
    }

    /// Le widget va chercher ses informations tout seul. Les autres demandent une IA, qui ne tourne que dans l'application.
    var directe: Bool { self != .recherche && self != .texte }
    var privee: Bool { [.mails, .agenda, .rappels].contains(self) }
    var delai: TimeInterval { self == .recherche ? 3 * 3600 : self == .scores ? 900 : 1800 }
}

struct Ligne: Codable, Hashable {
    var titre: String
    var detail = ""
    var fin = ""
    var fort = false
    var lien: URL?
}

struct Contenu: Codable, Hashable {
    var grand = ""
    var texte = ""
    var lignes: [Ligne] = []
    var date = Date()

    var enTexte: String { ([grand, texte] + lignes.map { [$0.titre, $0.detail, $0.fin].filter { !$0.isEmpty }.joined(separator: ", ") }).filter { !$0.isEmpty }.joined(separator: "\n") }
}

/// Un widget inventé par la personne.
struct WidgetCree: Codable, Hashable, Identifiable {
    var id = UUID()
    var demande: String
    var teinte = Teinte.bleu
    var sorte = Sorte.texte
    /// L'équipe, la ville, l'action, le thème…
    var sujet = ""
    /// Ce que la source a reconnu : numéro d'équipe, position, symbole boursier.
    var cle = ""
    var jour: Date?

    var titre: String { sorte == .texte || sorte == .recherche ? demande : sujet.isEmpty ? sorte.nom : sujet.prefix(1).uppercased() + sujet.dropFirst() }
    var adresse: URL { URL(string: "thanksbob://widget/\(id.uuidString)")! }
}

extension WidgetCree {
    /// Un widget créé avec une version plus ancienne n'a pas tout.
    init(from d: Decoder) throws {
        let c = try d.container(keyedBy: CodingKeys.self)
        self.init(id: try c.decode(UUID.self, forKey: .id), demande: try c.decode(String.self, forKey: .demande))
        teinte = (try? c.decode(Teinte.self, forKey: .teinte)) ?? .bleu
        sorte = (try? c.decode(Sorte.self, forKey: .sorte)) ?? .texte
        sujet = (try? c.decode(String.self, forKey: .sujet)) ?? ""
        cle = (try? c.decode(String.self, forKey: .cle)) ?? ""
        jour = try? c.decode(Date.self, forKey: .jour)
    }
}

/// Le dossier que l'application et ses widgets se partagent. Il reste sur l'appareil.
enum Coffre {
    static let groupe = "group.app.thanksbob.ThanksBob"
    static var dossier: URL? {
        #if os(iOS)
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: groupe)
        #else
        nil
        #endif
    }

    private static func lire<T: Decodable>(_ nom: String) -> T? {
        guard let f = dossier?.appending(path: nom), let d = try? Data(contentsOf: f) else { return nil }
        return try? JSONDecoder().decode(T.self, from: d)
    }

    private static func ecrire(_ x: some Encodable, _ nom: String) -> Bool {
        guard let f = dossier?.appending(path: nom), let d = try? JSONEncoder().encode(x) else { return false }
        #if os(iOS)
        return (try? d.write(to: f, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])) != nil
        #else
        return (try? d.write(to: f, options: .atomic)) != nil
        #endif
    }

    static func widgets() -> [WidgetCree] { lire("widgets.json") ?? [] }
    /// Faux si le dossier partagé manque : l'application n'a pas été signée avec son groupe.
    @discardableResult static func garder(_ l: [WidgetCree]) -> Bool { ecrire(l, "widgets.json") }

    /// Le dernier contenu reçu, montré quand Internet manque.
    static func contenu(_ id: UUID) -> Contenu? { lire("contenu-\(id.uuidString).json") }
    static func garder(_ c: Contenu, _ id: UUID) { _ = ecrire(c, "contenu-\(id.uuidString).json") }
    static func oublier(_ id: UUID) { if let f = dossier?.appending(path: "contenu-\(id.uuidString).json") { try? FileManager.default.removeItem(at: f) } }
}
