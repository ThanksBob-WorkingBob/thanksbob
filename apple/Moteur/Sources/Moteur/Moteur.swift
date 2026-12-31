import Foundation
import llama

/// La façon dont chaque famille d'IA attend une discussion. Relevé dans les gabarits publiés par leurs auteurs.
public enum Gabarit: String, Sendable { case qwen, minicpm, smollm, mistral, gemma, chatml, phi, granite, apertus, llama, gemma3, inst, fichier }

public struct Echange: Sendable {
    public let deMoi: Bool, texte: String
    public init(deMoi: Bool, texte: String) { self.deMoi = deMoi; self.texte = texte }
}

public enum Panne: Error { case ouverture, tropLong, calcul }

/// Fait tourner une IA sur l'appareil. Une seule est ouverte à la fois.
public actor Moteur {
    public static let commun = Moteur()

    private var modele: OpaquePointer?
    private var contexte: OpaquePointer?
    private var ouvert: URL?

    /// Réponse au fil de l'eau : chaque valeur est la réponse complète jusque-là. Arrêter la lecture arrête le calcul.
    public nonisolated func repondre(fichier: URL, gabarit: Gabarit, consigne: String, echanges: [Echange], taille: Int = 8192, max: Int = 1024) -> AsyncThrowingStream<String, Error> {
        AsyncThrowingStream { suite in
            let tache = Task.detached(priority: .userInitiated) {
                do {
                    try await self.calculer(fichier, gabarit, consigne, echanges, taille, max) { suite.yield($0) }
                    suite.finish()
                } catch { suite.finish(throwing: error) }
            }
            suite.onTermination = { _ in tache.cancel() }
        }
    }

    public func fermer() {
        if let contexte { llama_free(contexte) }
        if let modele { llama_model_free(modele) }
        contexte = nil; modele = nil; ouvert = nil
    }

    private func ouvrir(_ fichier: URL, _ taille: Int) throws {
        if ouvert == fichier { return }
        fermer()
        llama_backend_init()
        var p = llama_model_default_params(); let sansCarte = ProcessInfo.processInfo.environment["THANKSBOB_CPU"] != nil
        var aucune: [ggml_backend_dev_t?] = [nil]
        modele = aucune.withUnsafeMutableBufferPointer { b in
            if sansCarte { p.n_gpu_layers = 0; p.devices = b.baseAddress }
            return llama_model_load_from_file(fichier.path(percentEncoded: false), p)
        }
        guard let modele else { throw Panne.ouverture }
        var c = llama_context_default_params()
        c.n_ctx = UInt32(taille)
        c.n_threads = Int32(Swift.max(2, ProcessInfo.processInfo.activeProcessorCount - 2))
        c.n_threads_batch = c.n_threads
        contexte = llama_init_from_model(modele, c)
        if contexte == nil { fermer(); throw Panne.ouverture }
        ouvert = fichier
    }

    private func calculer(_ fichier: URL, _ gabarit: Gabarit, _ consigne: String, _ echanges: [Echange], _ taille: Int, _ max: Int, _ recu: (String) -> Void) throws {
        try ouvrir(fichier, taille)
        guard let modele, let contexte, let mots = llama_model_get_vocab(modele) else { throw Panne.ouverture }
        // Les plus vieux échanges sont oubliés quand la discussion dépasse ce que l'IA peut lire.
        let place = Int(llama_n_ctx(contexte)) - max
        // Une IA ajoutée par la personne : son fichier dit comment lui parler.
        let gabarit = gabarit == .fichier ? Self.reconnaitre(llama_model_chat_template(modele, nil).map { String(cString: $0) } ?? "") : gabarit
        var gardes = echanges, jetons = Self.jetons(mots, gabarit, consigne, gardes)
        while jetons.count > place, gardes.count > 1 {
            gardes.removeFirst()
            while gardes.count > 1, gardes.first?.deMoi == false { gardes.removeFirst() }
            jetons = Self.jetons(mots, gabarit, consigne, gardes)
        }
        guard jetons.count <= place else { throw Panne.tropLong }

        llama_memory_clear(llama_get_memory(contexte), true)
        var i = 0
        while i < jetons.count {
            try Task.checkCancellation()
            var bloc = Array(jetons[i..<min(i + 512, jetons.count)])
            try Self.lire(&bloc, contexte)
            i += bloc.count
        }

        guard let choix = llama_sampler_chain_init(llama_sampler_chain_default_params()) else { throw Panne.calcul }
        defer { llama_sampler_free(choix) }
        llama_sampler_chain_add(choix, llama_sampler_init_penalties(llama_vocab_n_tokens(mots), 64, 1.05, 0, 0))
        llama_sampler_chain_add(choix, llama_sampler_init_top_k(40))
        llama_sampler_chain_add(choix, llama_sampler_init_top_p(0.95, 1))
        llama_sampler_chain_add(choix, llama_sampler_init_temp(0.6))
        llama_sampler_chain_add(choix, llama_sampler_init_dist(.random(in: 0...UInt32.max)))

        var octets: [UInt8] = []
        for _ in 0..<max {
            try Task.checkCancellation()
            let j = llama_sampler_sample(choix, contexte, -1)
            if llama_vocab_is_eog(mots, j) { break }
            octets += Self.morceau(mots, j)
            // Une lettre accentuée ou un emoji peut arriver en plusieurs fois.
            if let t = String(bytes: octets, encoding: .utf8) { recu(Self.sansReflexion(t)) }
            var bloc = [j]
            try Self.lire(&bloc, contexte)
        }
        recu(Self.sansReflexion(String(decoding: octets, as: UTF8.self)))
    }

    private static func lire(_ jetons: inout [llama_token], _ contexte: OpaquePointer) throws {
        let r = jetons.withUnsafeMutableBufferPointer { llama_decode(contexte, llama_batch_get_one($0.baseAddress, Int32($0.count))) }
        guard r == 0 else { throw Panne.calcul }
    }

    private static func morceau(_ mots: OpaquePointer, _ j: llama_token) -> [UInt8] {
        var b = [CChar](repeating: 0, count: 256)
        let n = llama_token_to_piece(mots, j, &b, Int32(b.count), 0, true)
        return n > 0 ? b.prefix(Int(n)).map { UInt8(bitPattern: $0) } : []
    }

    /// Le texte de la personne n'est jamais lu comme une balise : il ne peut pas se faire passer pour la consigne.
    private static func jetons(_ mots: OpaquePointer, _ gabarit: Gabarit, _ consigne: String, _ echanges: [Echange]) -> [llama_token] {
        morceaux(gabarit, consigne, echanges).enumerated().flatMap { i, m -> [llama_token] in
            let n = Int32(m.texte.utf8.count)
            var l = [llama_token](repeating: 0, count: Int(n) + 8)
            let k = llama_tokenize(mots, m.texte, n, &l, Int32(l.count), i == 0, m.balise)
            return k > 0 ? Array(l.prefix(Int(k))) : []
        }
    }

    /// La famille d'une IA, d'après le gabarit écrit dans son fichier. Inconnu : le format le plus répandu.
    static func reconnaitre(_ t: String) -> Gabarit {
        for (s, g) in [("<|turn>", Gabarit.gemma), ("<start_of_turn>", .gemma3), ("<|start_header_id|>", .llama), ("<|start_of_role|>", .granite), ("[SYSTEM_PROMPT]", .mistral), ("[INST]", .inst), ("<|user_start|>", .apertus)] where t.contains(s) { return g }
        if t.contains("<|im_start|>") { return t.contains("enable_thinking") ? .qwen : .chatml }
        return t.contains("<|user|>") && t.contains("<|end|>") ? .phi : .chatml
    }

    static func morceaux(_ gabarit: Gabarit, _ consigne: String, _ echanges: [Echange]) -> [(texte: String, balise: Bool)] {
        var l: [(texte: String, balise: Bool)] = []
        func b(_ t: String) { l.append((t, true)) }
        func t(_ t: String) { l.append((t.trimmingCharacters(in: .whitespacesAndNewlines), false)) }
        switch gabarit {
        case .qwen, .minicpm, .smollm:
            let vide = gabarit == .smollm ? "<think>\n\n</think>\n" : "<think>\n\n</think>\n\n"
            b("<|im_start|>system\n" + (gabarit == .smollm ? "## Metadata\n\nReasoning Mode: /no_think\n\n## Custom Instructions\n\n" : "")); t(consigne); b("<|im_end|>\n")
            for e in echanges { b(e.deMoi ? "<|im_start|>user\n" : "<|im_start|>assistant\n" + (gabarit == .qwen ? "" : vide)); t(e.texte); b("<|im_end|>\n") }
            b("<|im_start|>assistant\n" + vide)
        case .llama:
            b("<|start_header_id|>system<|end_header_id|>\n\n"); t(consigne); b("<|eot_id|>")
            for e in echanges { b("<|start_header_id|>" + (e.deMoi ? "user" : "assistant") + "<|end_header_id|>\n\n"); t(e.texte); b("<|eot_id|>") }
            b("<|start_header_id|>assistant<|end_header_id|>\n\n")
        case .gemma3: // sans place pour une consigne : elle ouvre la première demande
            for (i, e) in echanges.enumerated() { b(e.deMoi ? "<start_of_turn>user\n" : "<start_of_turn>model\n"); if i == 0 { t(consigne); b("\n\n") }; t(e.texte); b("<end_of_turn>\n") }
            b("<start_of_turn>model\n")
        case .inst:
            for (i, e) in echanges.enumerated() { if e.deMoi { b("[INST] "); if i == 0 { t(consigne); b("\n\n") }; t(e.texte); b(" [/INST]") } else { t(e.texte); b("</s>") } }
        case .chatml, .fichier:
            b("<|im_start|>system\n"); t(consigne); b("<|im_end|>\n")
            for e in echanges { b(e.deMoi ? "<|im_start|>user\n" : "<|im_start|>assistant\n"); t(e.texte); b("<|im_end|>\n") }
            b("<|im_start|>assistant\n")
        case .phi:
            b("<|system|>"); t(consigne); b("<|end|>")
            for e in echanges { b(e.deMoi ? "<|user|>" : "<|assistant|>"); t(e.texte); b("<|end|>") }
            b("<|assistant|>")
        case .granite:
            b("<|start_of_role|>system<|end_of_role|>"); t(consigne); b("<|end_of_text|>\n")
            for e in echanges { b("<|start_of_role|>" + (e.deMoi ? "user" : "assistant") + "<|end_of_role|>"); t(e.texte); b("<|end_of_text|>\n") }
            b("<|start_of_role|>assistant<|end_of_role|>")
        case .apertus:
            b("<|system_start|>"); t(consigne); b("<|system_end|><|developer_start|>Deliberation: disabled\nTool Capabilities: disabled<|developer_end|>")
            for e in echanges { b(e.deMoi ? "<|user_start|>" : "<|assistant_start|>"); t(e.texte); b(e.deMoi ? "<|user_end|>" : "<|assistant_end|>") }
            b("<|assistant_start|>")
        case .mistral:
            b("[SYSTEM_PROMPT]"); t(consigne); b("[/SYSTEM_PROMPT]")
            for e in echanges { if e.deMoi { b("[INST]"); t(e.texte); b("[/INST]") } else { t(e.texte); b("</s>") } }
        case .gemma:
            b("<|turn>system\n"); t(consigne); b("<turn|>\n")
            for e in echanges { b(e.deMoi ? "<|turn>user\n" : "<|turn>model\n"); t(e.texte); b("<turn|>\n") }
            b("<|turn>model\n<|channel>thought\n<channel|>")
        }
        return l
    }

    static func sansReflexion(_ t: String) -> String {
        t.replacingOccurrences(of: #"(?s)<think>.*?(</think>|$)|<\|channel>.*?(<channel\|>|$)"#, with: "", options: .regularExpression)
            .trimmingCharacters(in: .whitespacesAndNewlines)
    }
}
