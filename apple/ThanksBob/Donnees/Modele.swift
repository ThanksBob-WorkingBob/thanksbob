import Foundation

enum Genre: String, Codable { case texte, images, code }

/// Un modèle ouvert du catalogue. Tailles relevées sur Ollama, licences sur Hugging Face (décembre 2026).
struct Modele: Identifiable, Hashable {
    let id: String
    let nom: String
    let editeur: String
    let usage: String
    let go: Double
    var genre: Genre = .texte
    var litImages = false

    let licence = "Apache 2.0"
    var taille: String { go.formatted(.number.locale(Locale(identifier: "fr_FR"))) + " Go" }

    #if os(iOS)
    static let limite = 5.0
    static let conseille = "e2b"
    #else
    static let limite = 10.0
    static let conseille = "e4b"
    #endif

    /// Trop grand pour l'appareil : il ne fonctionne qu'en ligne.
    var enLigne: Bool { go > Self.limite }

    static let catalogue: [Modele] = [
        .init(id: "e4b", nom: "Gemma 4 E4B", editeur: "Google", usage: "Polyvalent", go: 6.6, genre: .images, litImages: true),
        .init(id: "e2b", nom: "Gemma 4 E2B", editeur: "Google", usage: "Léger", go: 4.3, genre: .images, litImages: true),
        .init(id: "12b", nom: "Gemma 4 12B", editeur: "Google", usage: "Longs documents", go: 7.7, genre: .images, litImages: true),
        .init(id: "q9", nom: "Qwen3.5 9B", editeur: "Alibaba", usage: "Polyvalent", go: 6.6, genre: .images, litImages: true),
        .init(id: "q2", nom: "Qwen3.5 2B", editeur: "Alibaba", usage: "Très léger", go: 2.7, genre: .images, litImages: true),
        .init(id: "m8", nom: "Ministral 3 8B", editeur: "Mistral AI", usage: "Polyvalent", go: 6, genre: .images, litImages: true),
        .init(id: "m3", nom: "Ministral 3 3B", editeur: "Mistral AI", usage: "Léger", go: 3, genre: .images, litImages: true),
        .init(id: "min", nom: "Ministral 3 14B", editeur: "Mistral AI", usage: "Demandes difficiles", go: 9.1, genre: .images, litImages: true),
        .init(id: "oss", nom: "gpt-oss 20B", editeur: "OpenAI", usage: "Raisonnement", go: 14),
        .init(id: "dev", nom: "Devstral Small 2 24B", editeur: "Mistral AI", usage: "Code", go: 15, genre: .code, litImages: true),
        .init(id: "qc", nom: "Qwen3-Coder 30B", editeur: "Alibaba", usage: "Code", go: 19, genre: .code),
        .init(id: "q4", nom: "Qwen4 35B", editeur: "Alibaba", usage: "Demandes difficiles", go: 37, genre: .images, litImages: true),
    ]

    static func trouver(_ id: String) -> Modele {
        catalogue.first { $0.id == id } ?? catalogue.first { $0.id == conseille }!
    }
}
