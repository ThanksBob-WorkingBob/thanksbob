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
    var schema: J { ["type": "object", "properties": .objet(valeurs.map { ($0.nom, ["type": .texte($0.type), "description": .texte($0.dit)]) }), "required": .liste(voulues.map { .texte($0) }), "additionalProperties": false] }
    func valide(_ a: J?) -> Bool { a?.estObjet == true && voulues.allSatisfy { k in a![k] != nil && (valeurs.first { $0.nom == k }?.type != "string" || a![k]!.string != nil) } }
}

public struct IAEnLigne: Sendable {
    let chez: Fournisseur, cle: String, envoyer: Transport
    public init(_ chez: Fournisseur, cle: String, envoyer: @escaping Transport) { self.chez = chez; self.cle = cle; self.envoyer = envoyer }

    private func demande(_ chemin: String, _ corps: J? = nil, betas: [String] = []) -> URLRequest {
        var r = URLRequest(url: URL(string: (chez == .anthropic ? "https://api.anthropic.com/v1" : "https://api.openai.com/v1") + chemin)!, timeoutInterval: corps == nil ? 20 : 900)
        if chez == .anthropic {
            r.setValue(cle, forHTTPHeaderField: "x-api-key"); r.setValue("2026-10-21", forHTTPHeaderField: "anthropic-version")
            if !betas.isEmpty { r.setValue(betas.joined(separator: ","), forHTTPHeaderField: "anthropic-beta") }
        } else { r.setValue("Bearer " + cle, forHTTPHeaderField: "Authorization") }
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

    /// Vérifie une clé et rend les IA qu'elle ouvre, la plus récente d'abord.
    public func verifier() async throws -> [IAOuverte] {
        var t = ""; for try await x in try await lignes(demande(chez == .anthropic ? "/models?limit=100" : "/models")) { t += x + "\n" }
        let l = J.lire(t)?["data"]?.array ?? []
        if chez == .anthropic { return l.compactMap { m in m["id"]?.string.flatMap { id in id.hasPrefix("claude-") ? IAOuverte(id: id, nom: m["display_name"]?.string ?? id, fenetre: m["max_input_tokens"]?.int ?? 200_000) : nil } }.prefix(24).map { $0 } }
        let ouvertes = Set(l.compactMap { $0["id"]?.string })
        return Prix.liste.map(\.0).filter { $0.hasPrefix("gpt-") && ouvertes.contains($0) }.prefix(24).map { id in
            let m = id.dropFirst(4).split(separator: "-", maxSplits: 1).map(String.init)
            return IAOuverte(id: id, nom: "GPT-" + m[0] + (m.count > 1 ? " " + m[1].prefix(1).uppercased() + m[1].dropFirst() : ""), fenetre: id.hasPrefix("gpt-6") ? 1_050_000 : 272_000)
        }
    }

    struct Appel { var id: String, nom: String, args: J? }
    struct Tour { var texte = "", appels: [Appel] = [], suite = false, fin = "", par = "", u = Tokens() }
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

    /// Répond, en se servant d'outils tant qu'il le faut. `mesure` reçoit les tokens de chaque échange (vrai : estimés), `permis` dit si le budget suffit.
    public func repondre(_ api: String, systeme: String, messages: [(deMoi: Bool, texte: String)], max maxi: Int, effort: Effort = .medium, outils: [OutilIA] = [],
                         executer: @Sendable (String, J) async throws -> String = { _, _ in "" }, texte: @Sendable (String) -> Void, note: @Sendable (String) -> Void = { _ in }, mesure: @Sendable (String, Tokens, Bool) -> Void, permis: @Sendable () -> Bool = { true }) async throws -> String {
        let max = effort == .xhigh || effort == .max ? Swift.max(maxi, 64000) : maxi // la réflexion compte dans la longueur de la réponse
        var fil: [J] = messages.map { ["role": $0.deMoi ? "user" : "assistant", "content": .texte($0.texte)] }
        for _ in 0..<60 {
            try Task.checkCancellation()
            guard permis() else { throw RefusIA(code: "budget") }
            let r: Tour
            do { r = chez == .anthropic ? try await tourClaude(api, systeme, &fil, outils, max: max, effort, texte, note) : try await tourGPT(api, systeme, &fil, outils, max: max, effort, texte) }
            catch let c as Coupure { mesure(api, c.u, true); try Task.checkCancellation(); throw c.e }
            mesure(Prix.sansDate(r.par), r.u, false)
            if !r.fin.isEmpty { throw RefusIA(code: r.fin) }
            if r.appels.isEmpty { if r.suite { continue }; return r.texte }
            let dit = r.texte.trimmingCharacters(in: .whitespacesAndNewlines); if !dit.isEmpty { note(dit) }
            texte("")
            var faits: [J] = []
            for a in r.appels { // l'un après l'autre : deux modifications du même fichier ne se croisent pas
                try Task.checkCancellation()
                var t: String, rate = false
                if let o = outils.first(where: { $0.nom == a.nom }), o.valide(a.args) {
                    do { t = try await executer(a.nom, a.args!); if t.isEmpty { t = "(empty)" } } catch is CancellationError { throw CancellationError() } catch { t = (error as? Panne)?.errorDescription ?? "\(error)"; rate = true }
                } else { t = "Invalid arguments."; rate = true }
                if chez == .anthropic { var x: J = ["type": "tool_result", "tool_use_id": .texte(a.id), "content": .texte(t)]; if rate { x["is_error"] = true }; faits.append(x) }
                else { faits.append(["type": "function_call_output", "call_id": .texte(a.id), "output": .texte(t)]) }
            }
            if chez == .anthropic { fil.append(["role": "user", "content": .liste(faits)]) } else { fil += faits }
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
