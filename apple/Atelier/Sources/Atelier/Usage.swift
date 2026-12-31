import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

// L'utilisation totale des abonnements et des comptes, même en dehors de Working Bob. Même travail que bureau/usage.js et docs/js/dehors.js.
// Des journaux de Claude Code et de Codex, seuls les nombres de tokens sont gardés : jamais un message.

/// Ce que l'outil dit des limites de l'abonnement, tous appareils confondus.
public struct Limites: Codable, Hashable, Sendable {
    /// `minutes` : la durée de la fenêtre, 0 si elle n'est pas dite. `nom` : l'IA concernée quand la limite lui est propre.
    public struct Une: Codable, Hashable, Sendable { public var minutes: Int, nom: String, pc: Double, fin: Date? }
    public var plan: String, l: [Une]
}
/// Un relevé : pour chaque jour, les tokens de chaque IA.
public typealias Releve = [String: [String: Journal.Ligne]]
public struct ReleveCompte: Codable, Sendable { public var jours: Releve, mois: Double }

public enum Usage {
    static let gardes = 92
    private static func n(_ x: J?) -> Double? { if case .nombre(let t)? = x { Double(t) } else { nil } }
    private static func p(_ x: J?) -> Int { max(0, x?.int ?? 0) }

    // MARK: Limites

    /// La réponse de Claude Code à « get_usage ». Rien si le compte n'a pas de limite d'abonnement.
    static func limitesClaude(_ r: J?) -> Limites? {
        guard let x = r?["rate_limits"], x.estObjet else { return nil }; var l: [Limites.Une] = []
        func un(_ m: Int, _ y: J?, _ nom: String = "") { if let y, let u = n(y["utilization_precise"]) ?? n(y["utilization"]) { l.append(.init(minutes: m, nom: nom, pc: u, fin: y["resets_at"]?.string.flatMap(date))) } }
        un(300, x["five_hour"]); un(10080, x["seven_day"])
        if let s = x["model_scoped"]?.array { for m in s { un(10080, m, String((m["display_name"]?.string ?? "").prefix(40))) } } else { un(10080, x["seven_day_opus"], "Opus"); un(10080, x["seven_day_sonnet"], "Sonnet") }
        return l.isEmpty ? nil : Limites(plan: String((r?["subscription_type"]?.string ?? "").prefix(30)), l: l)
    }
    /// Celle de Codex à « account/rateLimits/read ».
    static func limitesCodex(_ r: J?) -> Limites? {
        var tous: [J] = []; if case .objet(let o)? = r?["rateLimitsByLimitId"] { tous = o.map(\.1) } else if let x = r?["rateLimits"] { tous = [x] }
        var l: [Limites.Une] = []
        for x in tous { for w in [x["primary"], x["secondary"]] {
            guard let w, let u = n(w["usedPercent"]) else { continue }; let k = x["limitId"]?.string ?? "", fin = p(w["resetsAt"])
            l.append(.init(minutes: p(w["windowDurationMins"]), nom: k.isEmpty || k == "codex" ? "" : String((x["limitName"]?.string ?? k).prefix(40)), pc: u, fin: fin > 0 ? Date(timeIntervalSince1970: Double(fin)) : nil))
        } }
        return l.isEmpty ? nil : Limites(plan: String((r?["rateLimits"]?["planType"]?.string ?? tous.first?["planType"]?.string ?? "").prefix(30)), l: l)
    }

    // MARK: Journaux

    /// Une date écrite « 2026-12-30T18:00:00.123Z » ou « …+02:00 ».
    public static func date(_ t: String) -> Date? {
        let o = Array(t.utf8); guard o.count >= 19 else { return nil }
        func nb(_ a: Int, _ b: Int) -> Int? { var r = 0; for i in a..<b { guard i < o.count, 48...57 ~= o[i] else { return nil }; r = r * 10 + Int(o[i] - 48) }; return r }
        guard let a = nb(0, 4), let m = nb(5, 7), let j = nb(8, 10), let h = nb(11, 13), let mi = nb(14, 16), let s = nb(17, 19), 1...12 ~= m, 1...31 ~= j else { return nil }
        var i = 19, fraction = 0.0; if i < o.count, o[i] == 46 { i += 1; var k = 0.1; while i < o.count, 48...57 ~= o[i] { fraction += Double(o[i] - 48) * k; k /= 10; i += 1 } }
        var decale = 0; if i < o.count, o[i] == 43 || o[i] == 45, let dh = nb(i + 1, i + 3) { let dm = nb(i + 4, i + 6) ?? 0; decale = (dh * 60 + dm) * (o[i] == 43 ? 60 : -60) }
        // Le nombre de jours depuis 1970, sans calendrier : des milliers de lignes passent par ici.
        let y = m <= 2 ? a - 1 : a, ere = y / 400, an = y - ere * 400, mm = (m + 9) % 12, jours = ere * 146_097 + an * 365 + an / 4 - an / 100 + (153 * mm + 2) / 5 + j - 1 - 719_468
        return Date(timeIntervalSince1970: Double(jours * 86400 + h * 3600 + mi * 60 + s - decale) + fraction)
    }
    /// Une réponse trouvée dans un journal. Une même réponse s'y trouve sur plusieurs lignes : la clé les réunit.
    struct Trouve { var cle: String, quand: Date, ia: String, u: Tokens }
    static func ligneClaude(_ t: String) -> Trouve? {
        guard t.contains("\"usage\""), let d = J.lire(t), d["type"] == "assistant", let m = d["message"], let u = m["usage"], u.estObjet, let q = d["timestamp"]?.string.flatMap(date), let ia = m["model"]?.string, !ia.isEmpty, ia != "<synthetic>" else { return nil }
        return Trouve(cle: (m["id"]?.string ?? d["uuid"]?.string ?? "") + " " + (d["requestId"]?.string ?? ""), quand: q, ia: String(Prix.sansDate(ia).prefix(80)), u: Tokens(i: p(u["input_tokens"]), c: p(u["cache_read_input_tokens"]), w: p(u["cache_creation_input_tokens"]), o: p(u["output_tokens"])))
    }
    /// Codex compte les tokens relus dans les tokens envoyés : on les sépare, sinon ils comptent deux fois.
    static func tokensCodex(_ u: J?) -> Tokens { let c = p(u?["cached_input_tokens"]), w = p(u?["cache_write_input_tokens"]); return Tokens(i: max(0, p(u?["input_tokens"]) - c - w), c: c, w: w, o: p(u?["output_tokens"])) }
    /// Les lignes d'une discussion de Codex, dans l'ordre. L'IA est dite à part, et le même total peut être répété.
    struct LecteurCodex {
        private var ia = "", avant = -1
        mutating func lire(_ t: String) -> Trouve? {
            guard t.contains("token_count") || t.contains("turn_context"), let d = J.lire(t) else { return nil }; let x = d["payload"]
            if d["type"] == "turn_context" { ia = String((x?["model"]?.string ?? ia).prefix(80)); return nil }
            guard x?["type"] == "token_count", let f = x?["info"], f.estObjet, let q = d["timestamp"]?.string, let quand = Usage.date(q) else { return nil }
            let tot = Usage.p(f["total_token_usage"]?["total_tokens"]); guard let u = f["last_token_usage"] ?? f["total_token_usage"], tot != avant else { return nil }; avant = tot
            return Trouve(cle: "\(q) \(tot)", quand: quand, ia: ia.isEmpty ? "gpt" : ia, u: Usage.tokensCodex(u))
        }
    }
    static func ranger(_ l: [Trouve], _ maintenant: Date = Date()) -> Releve {
        var m: [String: Trouve] = [:]; for x in l { if let y = m[x.cle] { if x.u.o >= y.u.o { var z = x; z.quand = y.quand; m[x.cle] = z } } else { m[x.cle] = x } }
        // Le jour se cherche une fois par quart d'heure : aucun pays n'a de décalage plus fin.
        var r: Releve = [:], jours: [Int: String] = [:]; let min = maintenant.addingTimeInterval(-Double(gardes) * 86400), max = maintenant.addingTimeInterval(86400)
        for x in m.values where x.quand >= min && x.quand <= max {
            let q = Int(x.quand.timeIntervalSince1970 / 900), j = jours[q] ?? Journal.jour(x.quand); jours[q] = j
            var n = Journal.Ligne(); n.fois = 1; n.u = x.u; r[j, default: [:]][x.ia, default: .init()].plus(n)
            if x.quand > maintenant.addingTimeInterval(-86400) { r[Journal.heure(x.quand), default: [:]][x.ia, default: .init()].plus(n) }
        }
        return r
    }
    static func poids(_ j: [String: Journal.Ligne]?) -> Int { (j ?? [:]).values.reduce(0) { $0 + $1.u.i + $1.u.c + $1.u.w + $1.u.o } }
    /// Claude Code efface ses vieux journaux : un jour déjà compté ne diminue jamais.
    public static func cumuler(_ avant: Releve?, _ neuf: Releve, _ maintenant: Date = Date()) -> Releve {
        let min = Journal.jour(maintenant, moins: gardes), hier = Journal.heure(maintenant.addingTimeInterval(-86400)); return (avant ?? [:]).merging(neuf) { a, b in poids(b) >= poids(a) ? b : a }.filter { $0.key >= ($0.key.count > 10 ? hier : min) }
    }

    // MARK: Comptes entiers

    public enum Compte: String, CaseIterable, Sendable, Identifiable {
        case anthropic, openai
        public var id: String { rawValue }
        public var nom: String { self == .anthropic ? "Anthropic" : "OpenAI" }
        public var page: URL { URL(string: self == .anthropic ? "https://platform.claude.com/settings/admin-keys" : "https://platform.openai.com/settings/organization/admin-keys")! }
        public func forme(_ c: String) -> Bool { R(self == .anthropic ? #"^sk-ant-admin[\w-]{20,}$"# : #"^sk-admin-[\w-]{20,}$"#, []).trouve(c) }
        private var base: String { self == .anthropic ? "https://api.anthropic.com" : "https://api.openai.com" }
        private func adresses(_ maintenant: Date) -> (usage: String, heures: String, frais: String) {
            var cal = Calendar(identifier: .gregorian); cal.timeZone = TimeZone(identifier: "UTC")!
            let jour = cal.startOfDay(for: maintenant), de = jour.addingTimeInterval(-91 * 86400), mois = cal.date(from: cal.dateComponents([.year, .month], from: maintenant))!, hier = Date(timeIntervalSince1970: floor(maintenant.timeIntervalSince1970 / 3600) * 3600 - 23 * 3600)
            if self == .openai { return ("/v1/organization/usage/completions?start_time=\(Int(de.timeIntervalSince1970))&bucket_width=1d&limit=31&group_by=model", "/v1/organization/usage/completions?start_time=\(Int(hier.timeIntervalSince1970))&bucket_width=1h&limit=24&group_by=model", "/v1/organization/costs?start_time=\(Int(mois.timeIntervalSince1970))&bucket_width=1d&limit=31") }
            let f = { (d: Date) -> String in let x = cal.dateComponents([.year, .month, .day, .hour], from: d); return String(format: "%04d-%02d-%02dT%02d:00:00Z", x.year!, x.month!, x.day!, x.hour!) }
            return ("/v1/organizations/usage_report/messages?starting_at=\(f(de))&bucket_width=1d&limit=31&group_by[]=model", "/v1/organizations/usage_report/messages?starting_at=\(f(hier))&bucket_width=1h&limit=24&group_by[]=model", "/v1/organizations/cost_report?starting_at=\(f(mois))&bucket_width=1d&limit=31")
        }
        private func pages(_ chemin: String, _ cle: String, _ aller: GitHub.Envoi) async throws -> [J] {
            var l: [J] = [], page = ""
            for _ in 0..<8 {
                let suite = page.isEmpty ? "" : "&page=" + (page.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? "")
                guard let u = URL(string: base + chemin.replacingOccurrences(of: "[]", with: "%5B%5D") + suite) else { throw Panne("comptepanne") }
                var q = URLRequest(url: u, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 20)
                if self == .anthropic { q.setValue(cle, forHTTPHeaderField: "x-api-key"); q.setValue("2023-06-01", forHTTPHeaderField: "anthropic-version") } else { q.setValue("Bearer " + cle, forHTTPHeaderField: "Authorization") }
                let (n, d) = try await aller(q); guard 200..<300 ~= n, let j = J.lire(String(decoding: d, as: UTF8.self)) else { throw Panne([401, 403].contains(n) ? "comptecle" : "comptepanne") }
                l += j["data"]?.array ?? []; page = j["has_more"]?.bool == true ? j["next_page"]?.string ?? "" : ""; if page.isEmpty { break }
            }
            return l
        }
        private func ligne(_ x: J) -> (Int, Tokens) {
            if self == .anthropic { let w = x["cache_creation"]; return (0, Tokens(i: p(x["uncached_input_tokens"]), c: p(x["cache_read_input_tokens"]), w: p(w?["ephemeral_1h_input_tokens"]) + p(w?["ephemeral_5m_input_tokens"]), o: p(x["output_tokens"]))) }
            let c = p(x["input_cached_tokens"]), w = p(x["input_cache_write_tokens"]); return (p(x["num_model_requests"]), Tokens(i: max(0, p(x["input_tokens"]) - c - w), c: c, w: w, o: p(x["output_tokens"])))
        }
        /// Le compte entier : ses tokens par jour, et les dollars facturés ce mois-ci. Les jours sont ceux du fournisseur, à l'heure de Londres.
        public func releve(_ cle: String, _ aller: GitHub.Envoi, _ maintenant: Date = Date()) async throws -> ReleveCompte {
            let a = adresses(maintenant); async let u = pages(a.usage, cle, aller); async let h = pages(a.heures, cle, aller); async let f = pages(a.frais, cle, aller); var r: Releve = [:]
            for (b, parHeure) in try await u.map({ ($0, false) }) + h.map({ ($0, true) }) {
                let quand = self == .anthropic ? b["starting_at"]?.string.flatMap(Usage.date) : b["start_time"]?.int.map { Date(timeIntervalSince1970: Double($0)) }; guard let quand else { continue }
                var cal = Calendar(identifier: .gregorian); cal.timeZone = TimeZone(identifier: "UTC")!; let c = cal.dateComponents([.year, .month, .day], from: quand), jour = parHeure ? Journal.heure(quand) : String(format: "%04d-%02d-%02d", c.year!, c.month!, c.day!)
                for x in b["results"]?.array ?? [] {
                    let (fois, t) = ligne(x); guard t.i + t.c + t.w + t.o > 0 else { continue }
                    let ia = String(Prix.sansDate(x["model"]?.string ?? rawValue).prefix(80)), sienne = Journal.chez(ia) == rawValue, d = Prix.cout(ia, t)
                    var n = Journal.Ligne(); n.fois = fois; n.u = t; n.dollars = d ?? 0; n.connu = d != nil; r[jour, default: [:]][sienne ? ia : rawValue + "~" + ia, default: .init()].plus(n)
                }
            }
            var mois = 0.0; for b in try await f { for x in b["results"]?.array ?? [] { mois += self == .anthropic ? (n(x["amount"]) ?? Double(x["amount"]?.string ?? "") ?? 0) / 100 : n(x["amount"]?["value"]) ?? 0 } }
            return ReleveCompte(jours: r, mois: mois)
        }
    }
}

extension Journal {
    /// Le fournisseur d'une ligne du journal.
    public static func chez(_ id: String) -> String { if let i = id.firstIndex(of: "~") { return String(id[..<i]) }; return id.hasPrefix("claude") ? "anthropic" : R(#"^gpt-\d"#, []).trouve(id) ? "openai" : "" }
    /// Ce journal complété par un relevé plus large : pour chaque jour, le plus complet des deux. Le relevé contient déjà ce que Bob a fait, rien ne compte deux fois.
    public func avec(_ f: String, _ ailleurs: Releve) -> Journal {
        var r = self
        func fondre(_ ici: [String: Ligne], _ l: [String: Ligne]) -> [String: Ligne]? { Usage.poids(l) >= Usage.poids(ici.filter { Self.chez($0.key) == f }) ? ici.filter { Self.chez($0.key) != f }.merging(l) { $1 } : nil }
        var h = r.heures ?? [:]
        for (k, l) in ailleurs { if k.count > 10 { if let x = fondre(h[k] ?? [:], l) { h[k] = x } } else if let x = fondre(r.jours[k] ?? [:], l) { r.jours[k] = x } }
        if !h.isEmpty { r.heures = h }
        return r
    }
}

#if os(macOS) || os(Linux)
extension Abonnement {
    /// Où l'outil range ses affaires.
    func maison(_ r: ReglagesOutil?) -> String { let e = environnement("", r); return e[self == .claude ? "CLAUDE_CONFIG_DIR" : "CODEX_HOME"].flatMap { $0.isEmpty ? nil : $0 } ?? NSHomeDirectory() + (self == .claude ? "/.claude" : "/.codex") }
    private static func fichiers(_ d: String, _ prof: Int) -> [String] {
        var l: [String] = []; let f = FileManager.default
        for x in (try? f.contentsOfDirectory(atPath: d)) ?? [] { let c = d + "/" + x; var dossier: ObjCBool = false; guard f.fileExists(atPath: c, isDirectory: &dossier) else { continue }; if dossier.boolValue { if prof > 0, (try? f.destinationOfSymbolicLink(atPath: c)) == nil { l += fichiers(c, prof - 1) } } else if x.hasSuffix(".jsonl") { l.append(c) } }
        return l
    }
    private static let verrou = NSLock(); nonisolated(unsafe) private static var vus: [String: (le: Date, taille: Int, l: [Usage.Trouve])] = [:]
    /// Tout ce que l'outil a fait sur cet ordinateur, même hors de Working Bob. Un fichier déjà lu ne se relit pas.
    public func releve(_ r: ReglagesOutil? = nil) -> Releve {
        var l: [Usage.Trouve] = []; let min = Date().addingTimeInterval(-Double(Usage.gardes) * 86400)
        for f in Self.fichiers(maison(r) + (self == .claude ? "/projects" : "/sessions"), 4) {
            guard let a = try? FileManager.default.attributesOfItem(atPath: f), let le = a[.modificationDate] as? Date, let t = (a[.size] as? NSNumber)?.intValue, t > 0, le >= min else { continue }
            if let v = Self.verrou.withLock({ Self.vus[f] }), v.le == le, v.taille == t { l += v.l; continue }
            guard let d = try? Data(contentsOf: URL(fileURLWithPath: f)) else { continue }
            var m: [Usage.Trouve] = [], codex = Usage.LecteurCodex(); let mots = (self == .claude ? ["\"usage\""] : ["token_count", "turn_context"]).map { Data($0.utf8) }
            for x in d.split(separator: 10) where mots.contains(where: { x.range(of: $0) != nil }) { let s = String(decoding: x, as: UTF8.self); if let y = self == .claude ? Usage.ligneClaude(s) : codex.lire(s) { m.append(y) } }
            Self.verrou.withLock { Self.vus[f] = (le, t, m) }; l += m
        }
        return Usage.ranger(l)
    }
    /// Où en est la mémoire de Codex dans une de ses discussions : la fin de son journal suffit.
    public func contexte(_ session: String, _ r: ReglagesOutil? = nil) -> [Int]? {
        guard R(#"^[\w-]{8,80}$"#, []).trouve(session), let f = Self.fichiers(maison(r) + "/sessions", 3).filter({ $0.hasSuffix(session + ".jsonl") }).max(), let h = FileHandle(forReadingAtPath: f) else { return nil }; defer { try? h.close() }
        guard let t = try? h.seekToEnd() else { return nil }; try? h.seek(toOffset: t > 600_000 ? t - 600_000 : 0)
        for x in ((try? h.readToEnd()) ?? Data()).split(separator: 10).reversed() {
            let s = String(decoding: x, as: UTF8.self); guard s.contains("token_count"), let i = J.lire(s)?["payload"]?["info"], let max = i["model_context_window"]?.int, max > 0 else { continue }
            let u = Usage.tokensCodex(i["last_token_usage"]), n = u.i + u.c + u.w + u.o; if n > 0 { return [n, max] }
        }
        return nil
    }
    /// Demande à l'outil où en est l'abonnement. Aucune demande ne part à une IA, et rien d'autre ne se lance.
    public func limites(_ r: ReglagesOutil? = nil, delai: Double = 30) -> Limites? {
        guard let p = programme(r?.commande) else { return nil }
        let ecris = { (l: [J]) in Data(l.map { $0.ecrit + "\n" }.joined().utf8) }
        let a: [String], debut: Data, puis: Data
        if self == .claude {
            a = ["-p", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose", "--no-session-persistence", "--strict-mcp-config", "--settings", #"{"disableAllHooks":true}"#]; puis = Data()
            debut = ecris([["type": "control_request", "request_id": "bob-1", "request": ["subtype": "initialize"]], ["type": "control_request", "request_id": "bob-2", "request": ["subtype": "get_usage", "skip_behaviors": true]]])
        } else {
            a = ["app-server"]; debut = ecris([["id": 1, "method": "initialize", "params": ["clientInfo": ["name": "working_bob", "title": "Working Bob", "version": "1"]]]]); puis = ecris([["method": "initialized"], ["id": 2, "method": "account/rateLimits/read"]])
        }
        let fin = DispatchSemaphore(value: 0), pret = DispatchSemaphore(value: 0); nonisolated(unsafe) var rep: Limites?, reste = Data(), c: Coureur?
        do {
            c = try Coureur(p, a, dossier: NSHomeDirectory(), env: environnement(p, r), entree: debut, ouverte: true, recu: { d in
                reste.append(d)
                while let i = reste.firstIndex(of: 10) {
                    let x = J.lire(String(decoding: reste[reste.startIndex..<i], as: UTF8.self)); reste = Data(reste[reste.index(after: i)...])
                    if self == .claude { if x?["type"] == "control_response", x?["response"]?["request_id"] == "bob-2" { rep = Usage.limitesClaude(x?["response"]?["response"]); fin.signal() } }
                    else if x?["id"]?.int == 1, x?["method"] == nil { if x?["error"] == nil { pret.wait(); pret.signal(); c?.ecrire(puis) } else { fin.signal() } }
                    else if x?["id"]?.int == 2, x?["method"] == nil { rep = Usage.limitesCodex(x?["result"]); fin.signal() }
                }
            }, fin: { _, _ in fin.signal() })
        } catch { return nil }
        pret.signal(); _ = fin.wait(timeout: .now() + delai); let r = rep; c?.arreter(); return r
    }
}
#endif
