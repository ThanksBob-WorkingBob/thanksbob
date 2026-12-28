import Foundation

enum Teinte: String, Codable, CaseIterable, Identifiable {
    case bleu, clair, nuit
    var id: String { rawValue }
}

/// Un widget inventé par la personne : une demande, et ce que Bob a écrit pour y répondre.
struct WidgetCree: Codable, Hashable, Identifiable {
    var id = UUID()
    var demande: String
    var teinte = Teinte.bleu
    var texte = ""
    var date: Date?

    /// Bob réécrit le texte une fois par jour, quand l'application s'ouvre : iOS ne laisse pas une IA tourner dans un widget.
    var aRefaire: Bool { date.map { !Calendar.current.isDateInToday($0) } ?? true }
    var adresse: URL { URL(string: "thanksbob://widget/\(id.uuidString)")! }
}

/// Le dossier que l'application et ses widgets se partagent. Il reste sur l'appareil.
enum Coffre {
    static let groupe = "group.app.thanksbob.ThanksBob"
    static var fichier: URL? {
        #if os(iOS)
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: groupe)?.appending(path: "widgets.json")
        #else
        nil
        #endif
    }

    static func lire() -> [WidgetCree] {
        guard let f = fichier, let d = try? Data(contentsOf: f) else { return [] }
        return (try? JSONDecoder().decode([WidgetCree].self, from: d)) ?? []
    }

    /// Faux si le dossier partagé manque : l'application n'a pas été signée avec son groupe.
    @discardableResult static func garder(_ l: [WidgetCree]) -> Bool {
        guard let f = fichier, let d = try? JSONEncoder().encode(l) else { return false }
        return (try? d.write(to: f, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])) != nil
    }
}
