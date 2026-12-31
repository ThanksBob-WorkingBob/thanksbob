import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

// Claude et GPT, avec la clé de la personne. Même travail que docs/js/pro.js. La clé ne part que chez son fournisseur.

/// Envoie une demande et rend la réponse ligne par ligne. Les essais en donnent une fausse.
public typealias Transport = @Sendable (URLRequest) async throws -> (Int, AsyncThrowingStream<String, Error>)

public struct RefusIA: Error, Equatable {
    /// 0 : pas de réponse. `code` : refus, coupe, budget, ou le code du fournisseur.
    public var statut = 0, code = "", dit = ""
    public init(statut: Int = 0, code: String = "", dit: String = "") { self.statut = statut; self.code = code; self.dit = dit }
    public enum Sorte: Sendable { case refus, coupe, budget, cle, credit, trop, surcharge, autre, muette }
    public var sorte: Sorte {
        switch code { case "refus": return .refus; case "coupe": return .coupe; case "budget": return .budget; default: break }
        if statut == 401 { return .cle }
        if statut == 402 || R("credit balance|insufficient_quota|exceeded your current quota").trouve(dit + code) { return .credit }
        if statut == 429 { return .trop }
        return statut >= 500 ? .surcharge : statut > 0 ? .autre : .muette
    }
}

public struct IAOuverte: Codable, Hashable, Sendable { public var id: String, nom: String, fenetre: Int; public init(id: String, nom: String, fenetre: Int) { self.id = id; self.nom = nom; self.fenetre = fenetre } }

/// Un outil que l'IA peut demander. `schema` : noms des valeurs, et ce qu'elles disent.
public struct OutilIA: Sendable {
    public var nom: String, dit: String, valeurs: [(nom: String, type: String, dit: String)], voulues: [String]
    /// Le format donné par un serveur MCP, tel quel.
    var brut: J?
    public init(nom: String, dit: String, valeurs: [(nom: String, type: String, dit: String)], voulues: [String]) { self.nom = nom; self.dit = dit; self.valeurs = valeurs; self.voulues = voulues }
    public init(nom: String, dit: String, schema: J) { self.init(nom: nom, dit: dit, valeurs: [], voulues: []); brut = schema }
    var schema: J { brut ?? ["type": "object", "properties": .objet(valeurs.map { ($0.nom, ["type": .texte($0.type), "description": .texte($0.dit)]) }), "required": .liste(voulues.map { .texte($0) }), "additionalProperties": false] }
    func valide(_ a: J?) -> Bool { a?.estObjet == true && voulues.allSatisfy { k in a![k] != nil && (valeurs.first { $0.nom == k }?.type != "string" || a![k]!.string != nil) } }
}

public struct IAEnLigne: Sendable {
    let chez: Fournisseur, cle: String, envoyer: Transport
    /// L'adresse du serveur de la personne (Ollama, un hébergeur). Il parle comme GPT, et son IA porte son propre nom.
    var serveur: String?
    public init(serveur: String, cle: String, envoyer: @escaping Transport) { chez = .groq; self.cle = cle; self.envoyer = envoyer; self.serveur = ServeurIA.base(serveur) }
    public init(_ chez: Fournisseur, cle: String, envoyer: @escaping Transport) { self.chez = chez; self.cle = cle; self.envoyer = envoyer }

    private func demande(_ chemin: String, _ corps: J? = nil, betas: [String] = []) -> URLRequest {
        var r = URLRequest(url: URL(string: (chez == .anthropic ? "https://api.anthropic.com/v1" : serveur ?? chez.base ?? "https://api.openai.com/v1") + chemin)!, timeoutInterval: corps == nil ? 20 : 900)
        if chez == .anthropic {
            r.setValue(cle, forHTTPHeaderField: "x-api-key"); r.setValue("2026-10-21", forHTTPHeaderField: "anthropic-version")
            if !betas.isEmpty { r.setValue(betas.joined(separator: ","), forHTTPHeaderField: "anthropic-beta") }
        } else if !cle.isEmpty { r.setValue("Bearer " + cle, forHTTPHeaderField: "Authorization") }
        if let corps { r.httpMethod = "POST"; r.httpBody = Data(corps.ecrit.utf8); r.setValue("application/json", forHTTPHeaderField: "Content-Type") }
        return r
    }
    /// Réessaie deux fois quand le fournisseur est surchargé, avant que la réponse commence.
    private func lignes(_ q: URLRequest) async throws -> AsyncThrowingStream<String, Error> {
        for essai in 0... {
            let (s, l) = try await envoyer(q)
            if s == 200 { return l }
            if essai < 2, s == 408 || s == 409 || s == 429 || s >= 500 { try await Task.sleep(for: .milliseconds(600 << essai)); continue }
            var t = ""; for try await x in l { t += x + "\n"; if t.count > 100_000 { break } }
            let e = J.lire(t)?["error"]; throw RefusIA(statut: s, code: e?["code"]?.string ?? e?["type"]?.string ?? "", dit: e?["message"]?.string ?? "")
        }
        fatalError()
    }

    /// Les IA du serveur de la personne, sans celles qui ne discutent pas, et ce qu'il dit de leur vue.
    public func modelesServeur() async throws -> ServeurIA {
        var q = demande("/models"); q.timeoutInterval = 12; var t = ""; for try await x in try await lignes(q) { t += x + "\n" }
        guard let l = J.lire(t)?["data"]?.array else { throw Panne("pasuneia") }
        var r = ServeurIA(url: serveur ?? ""); let pasLa = R("embed|whisper|rerank|tts|bge")
        for m in l { guard let id = m["id"]?.string, !id.isEmpty, !pasLa.trouve(id) else { continue }; r.l.append(id); if let v = ServeurIA.vueDite(m) { r.vues[id] = v } }
        return r
    }
    /// Vérifie une clé et rend les IA qu'elle ouvre, la plus récente d'abord.
    public func verifier() async throws -> [IAOuverte] {
        if chez.base != nil { return try await listeAutre() }
        var t = ""; for try await x in try await lignes(demande(chez == .anthropic ? "/models?limit=100" : "/models")) { t += x + "\n" }
        let l = J.lire(t)?["data"]?.array ?? []
        if chez == .anthropic { return l.compactMap { m in m["id"]?.string.flatMap { id in id.hasPrefix("claude-") ? IAOuverte(id: id, nom: m["display_name"]?.string ?? id, fenetre: m["max_input_tokens"]?.int ?? 200_000) : nil } }.prefix(24).map { $0 } }
        let ouvertes = Set(l.compactMap { $0["id"]?.string })
        return Prix.liste.map(\.0).filter { $0.hasPrefix("gpt-") && ouvertes.contains($0) }.prefix(24).map { id in
            let m = id.dropFirst(4).split(separator: "-", maxSplits: 1).map(String.init)
            return IAOuverte(id: id, nom: "GPT-" + m[0] + (m.count > 1 ? " " + m[1].prefix(1).uppercased() + m[1].dropFirst() : ""), fenetre: id.hasPrefix("gpt-6") ? 1_050_000 : 272_000)
        }
    }

    /// Les IA des autres fournisseurs, sans celles qui ne discutent pas (images, voix, tri). Leur nom commence par « fournisseur~ ».
    private func listeAutre() async throws -> [IAOuverte] {
        var q = demande(chez == .openrouter ? "/models/user" : "/models")
        if chez == .google { q = URLRequest(url: URL(string: "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000")!, timeoutInterval: 20); q.setValue(cle, forHTTPHeaderField: "x-goog-api-key") }
        var t = ""; do { for try await x in try await lignes(q) { t += x + "\n" } } catch let e as RefusIA where R("api key").trouve(e.dit) { throw RefusIA(statut: 401, dit: e.dit) }
        let pasLa = R("embed|image|banana|tts|audio|live|voice|voxtral|whisper|orpheus|guard|moderation|ocr|robotics|computer|video|transcri|translate"), l = J.lire(t)?[chez == .google ? "models" : "data"]?.array ?? []
        let version = { (id: String) in Double(R(#"\d+(\.\d+)?"#).parts(id)?[0] ?? "") ?? 0 }
        func beau(_ id: String) -> String { (id.split(separator: "/").last.map(String.init) ?? id).split(separator: "-").map { R(#"^(gpt|oss|glm|\d+b)$"#).trouve(String($0)) ? $0.uppercased() : $0.prefix(1).uppercased() + $0.dropFirst() }.joined(separator: " ").replacingOccurrences(of: "Deepseek", with: "DeepSeek") }
        var r: [(id: String, nom: String, fenetre: Int)] = [], vus: Set<String> = []
        for m in l {
            let id = (m["id"]?.string ?? m["name"]?.string ?? "").replacingOccurrences(of: "models/", with: ""); guard !id.isEmpty, !pasLa.trouve(id), m["active"]?.bool != false else { continue }
            switch chez {
            case .google: guard id.hasPrefix("gemini-"), !R(#"-latest$|-\d{3}$|customtools"#).trouve(id), m["supportedGenerationMethods"]?.array?.contains("generateContent") == true else { continue }
            case .openrouter: guard m["supported_parameters"]?.array?.contains("tools") == true, !id.hasSuffix(":batch") else { continue }
            case .mistral: // la même IA porte plusieurs noms : on garde le premier, « latest » de préférence
                guard m["capabilities"]?["completion_chat"]?.bool == true, m["capabilities"]?["function_calling"]?.bool == true else { continue }
                let noms = ([id] + (m["aliases"]?.array ?? []).compactMap(\.string)).sorted(), k = noms.joined(separator: ","); guard vus.insert(k).inserted else { continue }
                if let x = noms.first(where: { $0.hasSuffix("-latest") }) { r.append((x, beau(String(x.dropLast(7))), m["max_context_length"]?.int ?? 128_000)); continue }
            default: break
            }
            let nom = m["displayName"]?.string ?? (chez == .openrouter ? m["name"]?.string.map { R("^[^:]+: ").remplacer($0, par: "") } : nil) ?? beau(id)
            r.append((id, nom, m["inputTokenLimit"]?.int ?? m["max_context_length"]?.int ?? m["context_window"]?.int ?? m["context_length"]?.int ?? 128_000))
        }
        if chez == .google || chez == .xai { r.sort { a, b in let x = Prix.de(chez.rawValue + "~" + a.id) != nil, y = Prix.de(chez.rawValue + "~" + b.id) != nil; return x != y ? x : version(a.id) > version(b.id) } }
        return r.prefix(chez == .openrouter ? 400 : 24).map { IAOuverte(id: chez.rawValue + "~" + $0.id, nom: $0.nom, fenetre: $0.fenetre) }
    }

    struct Appel { var id: String, nom: String, args: J? }
    struct Tour { var texte = "", appels: [Appel] = [], suite = false, fin = "", par = "", u = Tokens(), estime = false }
    /// Un échange coupé en route a quand même coûté.
    struct Coupure: Error { let e: Error, u: Tokens }

    static func compte(_ u: J?) -> Tokens { Tokens(i: u?["input_tokens"]?.int ?? 0, c: u?["cache_read_input_tokens"]?.int ?? 0, w: u?["cache_creation_input_tokens"]?.int ?? 0, o: u?["output_tokens"]?.int ?? 0) }
    static func donnees(_ l: String) -> J? { l.hasPrefix("data:") ? J.lire(String(l.dropFirst(5)).trimmingCharacters(in: .whitespaces)) : nil }

    /// Un échange avec Claude. `fil` ne fait que s'allonger : les réflexions déjà reçues restent valables.
    private func tourClaude(_ api: String, _ systeme: String, _ fil: inout [J], _ outils: [OutilIA], max: Int, _ effort: Effort, _ texte: @Sendable (String) -> Void, _ note: @Sendable (String) -> Void) async throws -> Tour {
        var c: J = ["model": .texte(api), "max_tokens": .nombre(String(max)), "stream": true, "cache_control": ["type": "ephemeral"], "system": .texte(systeme), "messages": .liste(fil)]
        if !outils.isEmpty { c["tools"] = .liste(outils.map { ["name": .texte($0.nom), "description": .texte($0.dit), "input_schema": $0.schema] }) }
        if Prix.reflechit.trouve(api) { c["output_config"] = ["effort": .texte(effort.rawValue)] }
        var betas: [String] = []
        if Prix.secours.trouve(api) { c["fallbacks"] = "default"; betas.append("server-side-fallback-2026-07-01") }
        if Prix.nouvelles.trouve(api) { c["thinking"] = ["type": "adaptive", "display": "updates"]; betas.append("thinking-display-updates-2026-08-18") }
        let flux = try await lignes(demande("/messages", c, betas: betas))
        var blocs: [J] = [], json = "", r = Tour(), usage: J = [:], fini = false, raison = ""
        do {
            for try await l in flux {
                guard let e = Self.donnees(l), let type = e["type"]?.string else { continue }
                switch type {
                case "message_start": r.par = e["message"]?["model"]?.string ?? api; usage = e["message"]?["usage"] ?? [:]
                case "content_block_start": if let b = e["content_block"] { blocs.append(b); json = "" }
                case "content_block_delta":
                    guard let d = e["delta"], var b = blocs.last else { continue }
                    func ajouter(_ k: String) { b[k] = .texte((b[k]?.string ?? "") + (d[k]?.string ?? "")) }
                    switch d["type"]?.string {
                    case "text_delta": ajouter("text"); r.texte += d["text"]?.string ?? ""; texte(r.texte)
                    case "thinking_delta": ajouter("thinking")
                    case "signature_delta": b["signature"] = d["signature"]
                    case "input_json_delta": json += d["partial_json"]?.string ?? ""
                    case "citations_delta": if let x = d["citation"] { b["citations"] = .liste((b["citations"]?.array ?? []) + [x]) }
                    default: break
                    }
                    blocs[blocs.count - 1] = b
                case "content_block_stop":
                    guard var b = blocs.last else { continue }
                    if !json.isEmpty { b["input"] = J.lire(json) ?? .texte(json); blocs[blocs.count - 1] = b; json = "" }
                    if b["type"]?.string == "thinking", let t = b["thinking"]?.string?.trimmingCharacters(in: .whitespacesAndNewlines), !t.isEmpty { note(t) }
                case "message_delta":
                    raison = e["delta"]?["stop_reason"]?.string ?? raison
                    if case .objet(let o)? = e["usage"] { for (k, v) in o where v != .nul { usage[k] = v } }
                case "message_stop": fini = true
                case "error": throw RefusIA(statut: 529, code: e["error"]?["type"]?.string ?? "", dit: e["error"]?["message"]?.string ?? "")
                default: break
                }
            }
            if !fini { throw RefusIA() }
        } catch {
            var u = Self.compte(usage); u.o = Swift.max(u.o, blocs.reduce(json.count) { $0 + $1.ecrit.count } * 2 / 7); throw Coupure(e: error, u: u)
        }
        // Un texte vide est refusé quand on le renvoie.
        blocs.removeAll { $0["type"]?.string == "text" && ($0["text"]?.string ?? "").isEmpty }
        if !blocs.isEmpty { fil.append(["role": "assistant", "content": .liste(blocs)]) }
        r.u = Self.compte(usage); r.suite = raison == "pause_turn"
        r.fin = raison == "refusal" ? "refus" : ["max_tokens", "model_context_window_exceeded"].contains(raison) ? "coupe" : ""
        if raison == "tool_use" { r.appels = blocs.filter { $0["type"]?.string == "tool_use" }.map { Appel(id: $0["id"]?.string ?? "", nom: $0["name"]?.string ?? "", args: $0["input"]) } }
        return r
    }

    /// Un échange avec GPT. `store: false` : OpenAI ne garde pas la discussion pour la reprendre.
    private func tourGPT(_ api: String, _ systeme: String, _ fil: inout [J], _ outils: [OutilIA], max: Int, _ effort: Effort, _ texte: @Sendable (String) -> Void) async throws -> Tour {
        var c: J = ["model": .texte(api), "instructions": .texte(systeme), "input": .liste(fil), "max_output_tokens": .nombre(String(max)), "reasoning": ["effort": .texte(effort.rawValue)], "store": false, "include": ["reasoning.encrypted_content"], "stream": true]
        if !outils.isEmpty { c["tools"] = .liste(outils.map { ["type": "function", "name": .texte($0.nom), "description": .texte($0.dit), "parameters": $0.schema, "strict": false] }) }
        let flux = try await lignes(demande("/responses", c)); var r = Tour(), fin: J?
        do {
            for try await l in flux {
                guard let e = Self.donnees(l) else { continue }
                switch e["type"]?.string {
                case "response.output_text.delta": r.texte += e["delta"]?.string ?? ""; texte(r.texte)
                case "response.completed", "response.incomplete": fin = e["response"]
                case "response.failed", "error": let x = e["response"]?["error"] ?? e; throw RefusIA(statut: 500, code: x["code"]?.string ?? "", dit: x["message"]?.string ?? "")
                default: break
                }
            }
            if fin == nil { throw RefusIA() }
        } catch { throw Coupure(e: error, u: Tokens(i: (systeme.count + fil.reduce(0) { $0 + $1.ecrit.count }) * 2 / 7, o: r.texte.count * 2 / 7)) }
        let sortie = fin!["output"]?.array ?? [], u = fin!["usage"], lus = u?["input_tokens_details"]?["cached_tokens"]?.int ?? 0
        fil += sortie
        r.par = fin!["model"]?.string ?? api; r.u = Tokens(i: Swift.max(0, (u?["input_tokens"]?.int ?? 0) - lus), c: lus, o: u?["output_tokens"]?.int ?? 0)
        let refus = sortie.contains { $0["content"]?.array?.contains { $0["type"]?.string == "refusal" } == true }
        r.fin = refus && r.texte.isEmpty ? "refus" : fin!["status"]?.string == "incomplete" ? "coupe" : ""
        if fin!["status"]?.string == "completed" { r.appels = sortie.filter { $0["type"]?.string == "function_call" }.map { Appel(id: $0["call_id"]?.string ?? "", nom: $0["name"]?.string ?? "", args: $0["arguments"]?.string.flatMap(J.lire)) } }
        return r
    }

    /// Un échange avec une IA qui parle comme GPT. Ce qu'elle ajoute à ses appels (signatures, réflexions) lui est rendu tel quel.
    private func tourAutre(_ api: String, _ systeme: String, _ fil: inout [J], _ outils: [OutilIA], max: Int, _ texte: @Sendable (String) -> Void) async throws -> Tour {
        var c: J = ["model": .texte(serveur == nil ? String(api.dropFirst(chez.rawValue.count + 1)) : api), "messages": .liste([["role": "system", "content": .texte(systeme)]] + fil), "stream": true]
        if serveur != nil { c["max_tokens"] = .nombre(String(max)) }
        if chez != .mistral { c["stream_options"] = ["include_usage": true] }; if chez == .openrouter { c["usage"] = ["include": true] }
        if !outils.isEmpty { c["tools"] = .liste(outils.map { ["type": "function", "function": ["name": .texte($0.nom), "description": .texte($0.dit), "parameters": $0.schema]] }); c["tool_choice"] = "auto" }
        let flux = try await lignes(demande("/chat/completions", c)), pense = R(#"^\s*<think>[\s\S]*?(</think>\s*|$)"#)
        var t = "", usage: J?, fin = "", appels: [J] = [], places: [Int: Int] = [:], reflexion = "", details: [J] = []
        let estime = Tokens(i: (systeme.count + fil.reduce(0) { $0 + $1.ecrit.count }) * 2 / 7)
        do {
            for try await l in flux {
                guard let e = Self.donnees(l) else { continue }
                if let x = e["error"], x != .nul { throw RefusIA(statut: x["code"]?.int ?? 500, dit: x["message"]?.string ?? "") }
                if let u = e["usage"] ?? e["x_groq"]?["usage"], u.estObjet { usage = u }
                guard let k = e["choices"]?.array?.first else { continue }; let d = k["delta"] ?? [:]
                let z = d["content"]?.string ?? d["content"]?.array?.compactMap { $0["type"]?.string == "text" ? $0["text"]?.string : nil }.joined() ?? ""
                if !z.isEmpty { t += z; texte(pense.remplacer(t, par: "")) }
                reflexion += d["reasoning_content"]?.string ?? ""; details += d["reasoning_details"]?.array ?? []
                for a in d["tool_calls"]?.array ?? [] {
                    let n = a["index"]?.int ?? 0; var i = places[n]
                    if i == nil || a["id"]?.string.map({ x in !x.isEmpty && appels[i!]["id"]?.string != "" && appels[i!]["id"]?.string != x }) == true { appels.append(["id": "", "type": "function", "function": ["name": "", "arguments": ""]]); i = appels.count - 1; places[n] = i }
                    var o = appels[i!]; if case .objet(let p) = a { for (k, v) in p where !["index", "function"].contains(k) && v != .nul && v != "" { o[k] = v } }
                    if var f = o["function"] { for k in ["name", "arguments"] { f[k] = .texte((f[k]?.string ?? "") + (a["function"]?[k]?.string ?? "")) }; o["function"] = f }
                    appels[i!] = o
                }
                if let f = k["finish_reason"]?.string { fin = f }
            }
            if fin.isEmpty { throw RefusIA() }
        } catch { var u = estime; u.o = t.count * 2 / 7; throw Coupure(e: error, u: u) }
        for i in appels.indices where appels[i]["id"]?.string == "" { appels[i]["id"] = .texte("appel\(fil.count)-\(i)") }
        var r = Tour(); r.texte = pense.remplacer(t, par: ""); r.par = api; r.fin = fin == "length" ? "coupe" : fin == "content_filter" ? "refus" : ""
        var m: J = ["role": "assistant", "content": r.texte.isEmpty && !appels.isEmpty ? .nul : .texte(r.texte)]
        if !appels.isEmpty { m["tool_calls"] = .liste(appels); if !reflexion.isEmpty { m["reasoning_content"] = .texte(reflexion) }; if !details.isEmpty { m["reasoning_details"] = .liste(details) } }
        fil.append(m)
        if let u = usage {
            let e = u["prompt_tokens"]?.int ?? estime.i, lus = min(e, u["prompt_tokens_details"]?["cached_tokens"]?.int ?? u["prompt_cache_hit_tokens"]?.int ?? 0)
            // La réflexion est facturée comme du texte reçu, même quand elle est comptée à part.
            r.u = Tokens(i: e - lus, c: lus, o: Swift.max(u["completion_tokens"]?.int ?? t.count * 2 / 7, (u["total_tokens"]?.int ?? 0) - e)); if chez == .openrouter { r.u.d = u["cost"].flatMap { if case .nombre(let n) = $0 { Double(n) } else { nil } } }
        } else { r.u = estime; r.u.o = t.count * 2 / 7; r.estime = true }
        if fin != "length" { r.appels = appels.map { Appel(id: $0["id"]?.string ?? "", nom: $0["function"]?["name"]?.string ?? "", args: J.lire({ $0.isEmpty ? "{}" : $0 }($0["function"]?["arguments"]?.string ?? ""))) } }
        return r
    }

    private func image(_ d: Data) -> J {
        // Un enregistrement voyage avec les images : son début le dit.
        if d.starts(with: Data("RIFF".utf8)) { let b = d.base64EncodedString(); return chez == .openai ? ["type": "input_audio", "audio_url": .texte("data:audio/wav;base64," + b)] : ["type": "input_audio", "input_audio": ["data": .texte(b), "format": "wav"]] }
        let k = d.first == 0xFF ? "image/jpeg" : "image/png", b = d.base64EncodedString()
        return chez == .anthropic ? ["type": "image", "source": ["type": "base64", "media_type": .texte(k), "data": .texte(b)]] : chez == .openai ? ["type": "input_image", "image_url": .texte("data:\(k);base64,\(b)")] : ["type": "image_url", "image_url": ["url": .texte("data:\(k);base64,\(b)")]]
    }
    private func ecrit(_ t: String) -> J { ["type": chez == .openai ? "input_text" : "text", "text": .texte(t)] }

    /// Répond, en se servant d'outils tant qu'il le faut. `mesure` reçoit les tokens de chaque échange (vrai : estimés), `permis` dit si le budget suffit.
    public func repondre(_ api: String, systeme: String, messages: [(deMoi: Bool, texte: String)], max maxi: Int, effort: Effort = .medium, images: [Data] = [], outils: [OutilIA] = [], vue: @Sendable (String) async -> Data? = { _ in nil },
                         executer: @Sendable (String, J) async throws -> String = { _, _ in "" }, texte: @Sendable (String) -> Void, note: @Sendable (String) -> Void = { _ in }, mesure: @Sendable (String, Tokens, Bool) -> Void, permis: @Sendable () -> Bool = { true }) async throws -> String {
        let max = effort == .xhigh || effort == .max ? Swift.max(maxi, 64000) : maxi // la réflexion compte dans la longueur de la réponse
        var fil: [J] = messages.map { ["role": $0.deMoi ? "user" : "assistant", "content": .texte($0.texte)] }
        if !images.isEmpty, let d = messages.last { fil[fil.count - 1]["content"] = .liste(images.map(image) + [ecrit(d.texte)]) }
        for _ in 0..<60 {
            try Task.checkCancellation()
            guard permis() else { throw RefusIA(code: "budget") }
            let r: Tour
            do { r = chez == .anthropic ? try await tourClaude(api, systeme, &fil, outils, max: max, effort, texte, note) : chez.base != nil ? try await tourAutre(api, systeme, &fil, outils, max: max, texte) : try await tourGPT(api, systeme, &fil, outils, max: max, effort, texte) }
            catch let c as Coupure { mesure(api, c.u, true); try Task.checkCancellation(); throw c.e }
            mesure(chez.base == nil ? Prix.sansDate(r.par) : r.par, r.u, r.estime)
            if !r.fin.isEmpty { throw RefusIA(code: r.fin) }
            if r.appels.isEmpty { if r.suite { continue }; return r.texte }
            let dit = r.texte.trimmingCharacters(in: .whitespacesAndNewlines); if !dit.isEmpty { note(dit) }
            texte("")
            var faits: [J] = [], vues: [Data] = []
            for a in r.appels { // l'un après l'autre : deux modifications du même fichier ne se croisent pas
                try Task.checkCancellation()
                var t: String, rate = false
                if let o = outils.first(where: { $0.nom == a.nom }), o.valide(a.args) {
                    do { t = try await executer(a.nom, a.args!); if t.isEmpty { t = "(empty)" } } catch is CancellationError { throw CancellationError() } catch { t = (error as? Panne)?.errorDescription ?? "\(error)"; rate = true }
                } else { t = "Invalid arguments."; rate = true }
                // Un outil peut montrer une image en plus de son texte.
                let v = rate ? nil : await vue(a.nom), dit: J = v.map { .liste([image($0), ecrit(t)]) } ?? .texte(t)
                if chez == .anthropic { var x: J = ["type": "tool_result", "tool_use_id": .texte(a.id), "content": dit]; if rate { x["is_error"] = true }; faits.append(x) }
                else if chez == .openai { faits.append(["type": "function_call_output", "call_id": .texte(a.id), "output": dit]) }
                else { faits.append(["role": "tool", "tool_call_id": .texte(a.id), "content": .texte(t)]); if let v { vues.append(v) } }
            }
            if chez == .anthropic { fil.append(["role": "user", "content": .liste(faits)]) } else { fil += faits; if !vues.isEmpty { fil.append(["role": "user", "content": .liste([ecrit("The image given by the tool:")] + vues.map(image))]) } }
        }
        throw RefusIA(code: "coupe")
    }

    #if !canImport(FoundationNetworking)
    /// Internet, sans rien garder sur le disque.
    public static let internet: Transport = { q in
        let (o, r) = try await URLSession.sansTrace.bytes(for: q)
        return ((r as? HTTPURLResponse)?.statusCode ?? 0, AsyncThrowingStream { s in
            let t = Task { do {
                    // Pas « o.lines » : il coupe aussi sur des signes rares, permis au milieu d'un texte.
                    var l: [UInt8] = []
                    for try await b in o { if b == 10 { s.yield(String(decoding: l, as: UTF8.self)); l.removeAll(keepingCapacity: true) } else { l.append(b) } }
                    if !l.isEmpty { s.yield(String(decoding: l, as: UTF8.self)) }
                    s.finish()
                } catch { s.finish(throwing: error) } }
            s.onTermination = { _ in t.cancel() }
        })
    }
    #endif
}
#if !canImport(FoundationNetworking)
private extension URLSession { static let sansTrace: URLSession = { let c = URLSessionConfiguration.ephemeral; c.httpCookieStorage = nil; c.urlCache = nil; c.timeoutIntervalForRequest = 600; return URLSession(configuration: c) }() }
#endif
