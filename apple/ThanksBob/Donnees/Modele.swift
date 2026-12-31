import Foundation
import Moteur

/// Une IA ouverte du catalogue. Les mêmes fichiers que la version web (docs/js/modeles.js), sauf les IA spécialisées dans les photos.
struct Modele: Identifiable, Hashable {
    let id: String
    let nom: String
    let editeur: String
    let usage: String
    /// Sa particularité, en une phrase.
    let plus: String
    let mo: Int
    /// Mémoire conseillée, en Go.
    let memoire: Int
    let gabarit: Gabarit
    let depot: String
    let fichier: String

    var licence = "Apache 2.0"
    var taille: String { mo < 1000 ? String(localized: "\(mo) Mo") : String(localized: "\((Double(mo) / 1000).formatted(.number.precision(.fractionLength(1)))) Go") }
    /// Seulement pour une IA ajoutée par la personne : le lien de son fichier.
    var lien: URL?
    var adresse: URL { lien ?? URL(string: "https://huggingface.co/\(depot)/resolve/main/\(fichier)")! }
    var place: URL { Self.dossier.appending(path: fichier) }
    var lourde: Bool { memoire > Self.memoireAppareil }

    static let dossier = URL.applicationSupportDirectory.appending(path: "IA")
    static let memoireAppareil = Int((Double(ProcessInfo.processInfo.physicalMemory) / 1_073_741_824).rounded())

    static let catalogue: [Modele] = [
        .init(id: "q08", nom: "Qwen3.5 0.8B", editeur: "Alibaba", usage: String(localized: "La plus petite"), plus: String(localized: "Tient sur un petit téléphone et répond vite."), mo: 533, memoire: 2, gabarit: .qwen, depot: "unsloth/Qwen3.5-0.8B-GGUF", fichier: "Qwen3.5-0.8B-Q4_K_M.gguf"),
        .init(id: "l1", nom: "Luciole 1B", editeur: "OpenLLM France", usage: String(localized: "Française, pour téléphone"), plus: String(localized: "Conçue par OpenLLM France et entraînée sur un supercalculateur public français."), mo: 1016, memoire: 4, gabarit: .chatml, depot: "OpenLLM-France/Luciole-1B-Instruct-1.1-GGUF", fichier: "Luciole-1B-Instruct-1.1-Q4_K_M.gguf"),
        .init(id: "q2", nom: "Qwen3.5 2B", editeur: "Alibaba", usage: String(localized: "Tous les jours"), plus: String(localized: "Le bon équilibre entre poids et qualité sur un téléphone."), mo: 1281, memoire: 4, gabarit: .qwen, depot: "unsloth/Qwen3.5-2B-GGUF", fichier: "Qwen3.5-2B-Q4_K_M.gguf"),
        .init(id: "mc", nom: "MiniCPM5 2B", editeur: "OpenBMB", usage: String(localized: "Conçue pour les petits appareils"), plus: String(localized: "Bonne en calcul et en code pour sa petite taille."), mo: 1561, memoire: 4, gabarit: .minicpm, depot: "openbmb/MiniCPM5-2B-GGUF", fichier: "MiniCPM5-2B-Q4_K_M.gguf"),
        .init(id: "s3", nom: "SmolLM3 3B", editeur: "Hugging Face", usage: String(localized: "Textes en six langues"), plus: String(localized: "Écrit en français, anglais, espagnol, allemand, italien et portugais."), mo: 1915, memoire: 6, gabarit: .smollm, depot: "unsloth/SmolLM3-3B-GGUF", fichier: "SmolLM3-3B-Q4_K_M.gguf"),
        .init(id: "g3", nom: "Granite 4.1 3B", editeur: "IBM", usage: String(localized: "Travail de bureau"), plus: String(localized: "Résume, classe et retrouve une information dans un texte."), mo: 2099, memoire: 6, gabarit: .granite, depot: "unsloth/granite-4.1-3b-GGUF", fichier: "granite-4.1-3b-Q4_K_M.gguf"),
        .init(id: "m3", nom: "Ministral 3 3B", editeur: "Mistral AI", usage: String(localized: "Légère, faite en France"), plus: String(localized: "Par Mistral AI, à Paris."), mo: 2146, memoire: 6, gabarit: .mistral, depot: "unsloth/Ministral-3-3B-Instruct-2512-GGUF", fichier: "Ministral-3-3B-Instruct-2512-Q4_K_M.gguf"),
        .init(id: "p4", nom: "Phi-4 mini", editeur: "Microsoft", usage: String(localized: "Calcul et logique"), plus: String(localized: "Entraînée surtout sur des raisonnements, pour les problèmes à étapes."), mo: 2491, memoire: 8, gabarit: .phi, depot: "unsloth/Phi-4-mini-instruct-GGUF", fichier: "Phi-4-mini-instruct-Q4_K_M.gguf", licence: "MIT"),
        .init(id: "q4", nom: "Qwen3.5 4B", editeur: "Alibaba", usage: String(localized: "Polyvalente"), plus: String(localized: "À l’aise partout : questions, textes et code."), mo: 2741, memoire: 8, gabarit: .qwen, depot: "unsloth/Qwen3.5-4B-GGUF", fichier: "Qwen3.5-4B-Q4_K_M.gguf"),
        .init(id: "e2b", nom: "Gemma 4 E2B", editeur: "Google", usage: String(localized: "Téléphones puissants"), plus: String(localized: "Pensée par Google pour tourner sur un téléphone récent haut de gamme."), mo: 2841, memoire: 8, gabarit: .gemma, depot: "ggml-org/gemma-4-E2B-it-GGUF", fichier: "gemma-4-E2B-it-Q4_0.gguf"),
        .init(id: "e4b", nom: "Gemma 4 E4B", editeur: "Google", usage: String(localized: "Demandes difficiles"), plus: String(localized: "La grande sœur de Gemma 4 E2B, pour les questions plus complexes."), mo: 4591, memoire: 16, gabarit: .gemma, depot: "ggml-org/gemma-4-E4B-it-GGUF", fichier: "gemma-4-E4B-it-Q4_0.gguf"),
        .init(id: "c7", nom: "Qwen2.5 Coder 7B", editeur: "Alibaba", usage: String(localized: "Programmation"), plus: String(localized: "Écrit, explique et corrige du code."), mo: 4683, memoire: 16, gabarit: .chatml, depot: "Qwen/Qwen2.5-Coder-7B-Instruct-GGUF", fichier: "qwen2.5-coder-7b-instruct-q4_k_m.gguf"),
        .init(id: "l8", nom: "Luciole 8B", editeur: "OpenLLM France", usage: String(localized: "Grande, recherche française"), plus: String(localized: "La grande sœur de Luciole 1B. Elle explique ses réponses en détail."), mo: 4961, memoire: 16, gabarit: .chatml, depot: "OpenLLM-France/Luciole-8B-Instruct-1.1-GGUF", fichier: "Luciole-8B-Instruct-1.1-Q4_K_M.gguf"),
        .init(id: "ap", nom: "Apertus 8B", editeur: "EPFL, ETH Zurich", usage: String(localized: "Plus de 1 000 langues"), plus: String(localized: "Créée par les écoles polytechniques suisses, avec des données ouvertes."), mo: 5058, memoire: 16, gabarit: .apertus, depot: "unsloth/Apertus-8B-Instruct-2509-GGUF", fichier: "Apertus-8B-Instruct-2509-Q4_K_M.gguf"),
        .init(id: "m8", nom: "Ministral 3 8B", editeur: "Mistral AI", usage: String(localized: "Grande, faite en France"), plus: String(localized: "La version la plus forte de Ministral dans cette liste."), mo: 5198, memoire: 16, gabarit: .mistral, depot: "unsloth/Ministral-3-8B-Instruct-2512-GGUF", fichier: "Ministral-3-8B-Instruct-2512-Q4_K_M.gguf"),
        .init(id: "eu", nom: "EuroLLM 9B", editeur: "UTTER", usage: String(localized: "Langues d’Europe"), plus: String(localized: "Créée en Europe, elle connaît les 24 langues officielles de l’Union."), mo: 5583, memoire: 16, gabarit: .chatml, depot: "mradermacher/EuroLLM-9B-Instruct-2512-GGUF", fichier: "EuroLLM-9B-Instruct-2512.Q4_K_M.gguf"),
        .init(id: "q9", nom: "Qwen3.5 9B", editeur: "Alibaba", usage: String(localized: "La plus grande"), plus: String(localized: "La plus complète pour un ordinateur avec beaucoup de mémoire."), mo: 5680, memoire: 16, gabarit: .qwen, depot: "unsloth/Qwen3.5-9B-GGUF", fichier: "Qwen3.5-9B-Q4_K_M.gguf"),
    ]

    /// Celles que la personne a ajoutées. Changées seulement par Etat, sur le fil principal.
    nonisolated(unsafe) static var perso: [Modele] = []
    static var toutes: [Modele] { catalogue + perso }
    static func trouver(_ id: String) -> Modele? { toutes.first { $0.id == id } }

    /// Celle proposée au premier lancement : Mistral dès que la mémoire suffit.
    static var conseille: Modele {
        { id in catalogue.first { $0.id == id }! }(memoireAppareil < 8 ? "q2" : memoireAppareil < 16 ? "m3" : "m8")
    }
}

/// Une IA ajoutée par son lien Hugging Face, telle qu'elle est gardée.
struct ModelePerso: Codable, Hashable {
    var id: String, nom: String, editeur: String, lien: URL

    /// Même travail que `depuisLien` (docs/js/modeles.js) : seulement un fichier GGUF de Hugging Face.
    init?(_ t: String) {
        guard let u = URL(string: t.trimmingCharacters(in: .whitespacesAndNewlines)), u.scheme == "https", u.host == "huggingface.co" else { return nil }
        let p = u.path.split(separator: "/").map(String.init)
        guard p.count >= 5, ["blob", "resolve"].contains(p[2]), let f = p.last, f.lowercased().hasSuffix(".gguf"), !p.contains("..") else { return nil }
        var c = URLComponents(); c.scheme = "https"; c.host = "huggingface.co"; c.path = "/" + ([p[0], p[1], "resolve"] + p.dropFirst(3)).joined(separator: "/")
        guard let l = c.url else { return nil }
        nom = String(f.dropLast(5)); editeur = p[0]; lien = l
        id = "x-" + nom.replacingOccurrences(of: "[^A-Za-z0-9_.-]", with: "_", options: .regularExpression)
    }
    var modele: Modele {
        var m = Modele(id: id, nom: nom, editeur: editeur, usage: L("Ajoutée par vous"), plus: "", mo: 0, memoire: 0, gabarit: .fichier, depot: "", fichier: id + ".gguf")
        m.lien = lien; return m
    }
}
