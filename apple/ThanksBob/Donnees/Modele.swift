import Foundation
import Moteur

/// Une IA ouverte du catalogue. Les mêmes fichiers que la version web (docs/js/modeles.js), tous sous licence Apache 2.0.
struct Modele: Identifiable, Hashable {
    let id: String
    let nom: String
    let editeur: String
    let usage: String
    let mo: Int
    /// Mémoire conseillée, en Go.
    let memoire: Int
    let gabarit: Gabarit
    let depot: String
    let fichier: String

    let licence = "Apache 2.0"
    var taille: String { mo < 1000 ? "\(mo) Mo" : (Double(mo) / 1000).formatted(.number.precision(.fractionLength(1)).locale(Locale(identifier: "fr_FR"))) + " Go" }
    var adresse: URL { URL(string: "https://huggingface.co/\(depot)/resolve/main/\(fichier)")! }
    var place: URL { Self.dossier.appending(path: fichier) }
    var lourde: Bool { memoire > Self.memoireAppareil }

    static let dossier = URL.applicationSupportDirectory.appending(path: "IA")
    static let memoireAppareil = Int((Double(ProcessInfo.processInfo.physicalMemory) / 1_073_741_824).rounded())

    static let catalogue: [Modele] = [
        .init(id: "q08", nom: "Qwen3.5 0.8B", editeur: "Alibaba", usage: "Très léger", mo: 533, memoire: 2, gabarit: .qwen, depot: "unsloth/Qwen3.5-0.8B-GGUF", fichier: "Qwen3.5-0.8B-Q4_K_M.gguf"),
        .init(id: "q2", nom: "Qwen3.5 2B", editeur: "Alibaba", usage: "Léger", mo: 1281, memoire: 4, gabarit: .qwen, depot: "unsloth/Qwen3.5-2B-GGUF", fichier: "Qwen3.5-2B-Q4_K_M.gguf"),
        .init(id: "m3", nom: "Ministral 3 3B", editeur: "Mistral AI", usage: "Léger, fait en France", mo: 2146, memoire: 6, gabarit: .mistral, depot: "unsloth/Ministral-3-3B-Instruct-2512-GGUF", fichier: "Ministral-3-3B-Instruct-2512-Q4_K_M.gguf"),
        .init(id: "s3", nom: "SmolLM3 3B", editeur: "Hugging Face", usage: "Textes", mo: 1915, memoire: 6, gabarit: .smollm, depot: "unsloth/SmolLM3-3B-GGUF", fichier: "SmolLM3-3B-Q4_K_M.gguf"),
        .init(id: "q4", nom: "Qwen3.5 4B", editeur: "Alibaba", usage: "Polyvalent", mo: 2741, memoire: 8, gabarit: .qwen, depot: "unsloth/Qwen3.5-4B-GGUF", fichier: "Qwen3.5-4B-Q4_K_M.gguf"),
        .init(id: "e2b", nom: "Gemma 4 E2B", editeur: "Google", usage: "Polyvalent", mo: 2841, memoire: 8, gabarit: .gemma, depot: "ggml-org/gemma-4-E2B-it-GGUF", fichier: "gemma-4-E2B-it-Q4_0.gguf"),
        .init(id: "e4b", nom: "Gemma 4 E4B", editeur: "Google", usage: "Demandes difficiles", mo: 4591, memoire: 16, gabarit: .gemma, depot: "ggml-org/gemma-4-E4B-it-GGUF", fichier: "gemma-4-E4B-it-Q4_0.gguf"),
        .init(id: "m8", nom: "Ministral 3 8B", editeur: "Mistral AI", usage: "Demandes difficiles", mo: 5198, memoire: 16, gabarit: .mistral, depot: "unsloth/Ministral-3-8B-Instruct-2512-GGUF", fichier: "Ministral-3-8B-Instruct-2512-Q4_K_M.gguf"),
    ]

    static func trouver(_ id: String) -> Modele? { catalogue.first { $0.id == id } }

    /// Celle proposée au premier lancement, selon la mémoire de l'appareil.
    static var conseille: Modele {
        #if os(iOS)
        trouver(memoireAppareil < 6 ? "q08" : "q2")!
        #else
        trouver(memoireAppareil < 8 ? "q2" : memoireAppareil < 16 ? "q4" : "e4b")!
        #endif
    }
}
