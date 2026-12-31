import Foundation

/// Un serveur d'IA à la personne : Ollama sur son Mac ou sur son réseau, ou un hébergeur. Sa clé est dans le trousseau.
public struct ServeurIA: Codable, Hashable, Sendable {
    public var url: String, l: [String] = [], vues: [String: Bool] = [:]
    public init(url: String) { self.url = url }
    static func base(_ u: String) -> String { let v = R(#"/+$"#).remplacer(u.trimmingCharacters(in: .whitespaces), par: ""); return R(#"/v\d+$"#).trouve(v) ? v : v + "/v1" }
    /// « https » partout, sauf sur le réseau de la personne : ses messages y passent.
    public enum Adresse: Sendable { case bonne, forme, chiffree }
    public static func juger(_ u: String) -> Adresse {
        guard let x = URLComponents(string: u.trimmingCharacters(in: .whitespaces)), let h = x.host?.lowercased(), !h.isEmpty, ["http", "https"].contains(x.scheme?.lowercased() ?? "") else { return .forme }
        if x.scheme?.lowercased() == "https" { return .bonne }
        return R(#"^(localhost|127(\.\d+){3}|10(\.\d+){3}|192\.168(\.\d+){2}|172\.(1[6-9]|2\d|3[01])(\.\d+){2}|\[?::1\]?|[\w-]+|[\w.-]+\.local)$"#).trouve(h) ? .bonne : .chiffree
    }
    /// Ce qu'un serveur dit de la vue d'une IA. Rien : on ne sait pas. Même travail que vueDite (docs/js/photo.js).
    static func vueDite(_ m: J) -> Bool? {
        let c = m["capabilities"]
        if let l = (m["architecture"]?["input_modalities"] ?? m["input_modalities"])?.array { return l.contains { $0.string == "image" } }
        if let b = c?["vision"]?.bool { return b }
        guard let l = c?.array, !l.isEmpty else { return nil }; let r = R("multimodal|vision|image"); return l.contains { r.trouve($0.string ?? "") }
    }
}

/// Recherche sur Internet, sans compte ni clé. Seuls les mots cherchés partent : ni la discussion, ni les documents. Même travail que docs/js/web.js.
public struct Recherche: Sendable {
    public struct Page: Codable, Hashable, Sendable {
        public var t: String?
        public var u: String, h: String
        public var d: String?
        public var x: String
        public init(t: String?, u: String, h: String, d: String?, x: String) { self.t = t; self.u = u; self.h = h; self.d = d; self.x = x }
    }
    public struct Trouvee: Sendable { public var n: String, s: [Page], le = Date() }

    /// La question demande-t-elle une information récente ? Est-ce un choix de produit ? `langue` : celle de l'application.
    public static func utile(_ t: String, langue: String) -> Bool {
        let n = Auto.plat(t); if frais[langue]?.dans(n) == true { return true }
        return Auto.M(#"\d ?(€|euros?|円|원|dollars?|usd|£)|[$£¥₩]\s?\d"#).dans(n) && somme[langue]?.dans(n) == true
    }
    public static func achete(_ t: String, langue: String) -> Bool { achat[langue]?.dans(Auto.plat(t)) == true }

    /// Une demande de création ne lance pas de recherche d'elle-même. Les mots passent aussi tels quels : le japonais et le coréen se décomposent.
    public static func cree(_ t: String, langue: String) -> Bool { creation[langue].map { $0.dans(Auto.plat(t)) || $0.dans(t.lowercased()) } == true }

    private static let caches = [#"\S+@\S+"#, #"https?://\S+"#, #"\b[A-Z]{2}\d{2}(?: ?[\dA-Z]{4}){3,}[ \dA-Z]*"#, #"\+?\d(?:[ .-]?\d){7,}"#, #"[«»"\s]+"#].map { R($0, []) }
    private static func propre(_ t: String) -> String { caches.reduce(t) { $1.remplacer($0, par: " ") }.trimmingCharacters(in: .whitespaces) }
    /// Mots envoyés : jamais d'adresse mail, de lien ni de long numéro. Une question courte reprend la précédente.
    public static func mots(_ t: String, avant: String?, langue: String) -> String {
        let q = propre(Affiche.voiler(t)); guard let avant, !(utile(t, langue: langue) && q.split(separator: " ").count > 6) else { return String(q.prefix(220)) }
        return String((propre(avant).prefix(110) + ", " + q).prefix(220))
    }

    // MARK: Lire les réponses des moteurs (docs/js/resultats.js)

    private static let adresse = R(#"https?://[^\s<>"')\]]+"#), jour = R(#"\d{4}-\d\d-\d\d"#)
    private static func un(_ r: String, _ t: String, _ o: NSRegularExpression.Options = [.anchorsMatchLines]) -> String? { R(r, o).groupes(t).flatMap { $0.count > 1 ? $0[1] : $0[0] } }
    static func lireExa(_ t: String) -> [Page] {
        couper(t, #"\n+---\n+(?=Title: )"#).map { b in
            let r = R(#"^(?:Highlights|Text):\s*$"#, [.anchorsMatchLines]), x = r.r.firstMatch(in: b, range: NSRange(b.startIndex..., in: b)).flatMap { Range($0.range, in: b) }.map { String(b[$0.upperBound...]) } ?? ""
            return Page(t: un(#"^Title: (.*)$"#, b), u: un(#"^URL: (.*)$"#, b) ?? "", h: "", d: un(#"^Published: (\d{4}-\d\d-\d\d)"#, b), x: x)
        }
    }
    static func lireParallel(_ t: String) -> [Page] {
        (J.lire(t)?["results"]?.array ?? []).map { r in Page(t: r["title"]?.string, u: r["url"]?.string ?? "", h: "", d: r["publish_date"]?.string.flatMap { jour.groupes($0)?[0] }, x: (r["excerpts"]?.array ?? []).compactMap(\.string).joined(separator: "\n")) }
    }
    static func couper(_ t: String, _ r: String) -> [String] {
        var l: [String] = [], i = t.startIndex; for m in R(r, []).r.matches(in: t, range: NSRange(t.startIndex..., in: t)) { guard let q = Range(m.range, in: t) else { continue }; l.append(String(t[i..<q.lowerBound])); i = q.upperBound }
        return l + [String(t[i...])]
    }
    private static func mis(_ v: J?) -> String { v?.string ?? v?.array?.compactMap(\.string).joined(separator: "\n") ?? "" }
    /// Du JSON, quelle que soit la profondeur : on garde les objets qui ont une adresse et du texte.
    private static func depuisJson(_ o: J, _ niveau: Int = 0) -> [Page] {
        if niveau > 6 { return [] }; if let a = o.array { return a.flatMap { depuisJson($0, niveau + 1) } }
        guard case .objet(let l) = o else { return [] }
        let u = ["url", "link", "href", "source"].compactMap { o[$0]?.string }.first(where: adresse.trouve), x = ["excerpts", "highlights", "text", "snippet", "summary", "content", "description"].map { mis(o[$0]) }.first { !$0.isEmpty }
        if let u, let x { let t = mis(o["title"] ?? o["name"]), d = ["publish_date", "published_date", "publishedDate", "date"].compactMap { o[$0]?.string }.first.flatMap { jour.groupes($0)?[0] }; return [Page(t: t.isEmpty ? u : t, u: u, h: "", d: d, x: x)] }
        return l.flatMap { depuisJson($0.1, niveau + 1) }
    }
    private static let puce = R(#"^(?:#{1,4}|\d{1,2}[.)]|[-*•])\s*"#, []), entete = R(#"^(?:Title|Titre|URL|Link|Lien|Source|Published|Date|Author|Auteur)\s*:"#), annonce = R(#"^(?:Highlights|Text|Excerpts?)\s*:\s*$"#)
    /// Du texte : un résultat par bloc, un bloc par adresse.
    private static func depuisTexte(_ t: String) -> [Page] {
        couper(t, #"\n\s*(?:-{3,}|\*{3,}|={3,})\s*\n|\n(?=(?:Title|Titre)\s*:)|\n(?=#{1,4} )|\n(?=\d{1,2}[.)] )"#).compactMap { b in
            guard let brut = adresse.groupes(b)?[0] else { return nil }; let u = R(#"[.,;:]+$"#).remplacer(brut, par: "")
            let l = b.components(separatedBy: "\n").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }, nu = { (x: String) in puce.remplacer(x, par: "").replacingOccurrences(of: "**", with: "") }
            let titre = un(#"^(?:Title|Titre)\s*:\s*(.+)$"#, b, [.anchorsMatchLines, .caseInsensitive]) ?? un(#"\[([^\]]+)\]\(https?:"#, b) ?? l.first { !adresse.trouve($0) }.map(nu) ?? u
            let x = l.filter { !entete.trouve($0) && !annonce.trouve($0) && nu($0) != titre && !$0.contains("[" + titre + "](") && R(#"[\[\]()\s]"#).remplacer(adresse.remplacer($0, par: ""), par: "").count > 3 }.joined(separator: "\n")
            return Page(t: titre.trimmingCharacters(in: .whitespaces), u: u, h: "", d: un(#"^(?:Published|Date)\s*:\s*(.+)$"#, b, [.anchorsMatchLines, .caseInsensitive]).flatMap { jour.groupes($0)?[0] }, x: x)
        }
    }
    /// La forme habituelle du moteur d'abord, la lecture large si elle ne donne rien.
    static func lire(_ prevue: (String) -> [Page], _ t: String) -> [Page] {
        let l = prevue(t).filter { !$0.u.isEmpty && !$0.x.isEmpty }; if !l.isEmpty { return l }
        if let i = t.firstIndex(where: { "[{".contains($0) }) {
            for f in [t.endIndex, t.lastIndex(of: "}").map { t.index(after: $0) }, t.lastIndex(of: "]").map { t.index(after: $0) }].compactMap({ $0 }) where f > i { if let j = J.lire(String(t[i..<f])) { let l = depuisJson(j); if !l.isEmpty { return l } } }
        }
        return depuisTexte(t)
    }

    // MARK: Chercher

    private struct Moteur: Sendable { let n: String, url: String, outil: String, args: @Sendable (String, String) -> J, lire: @Sendable (String) -> [Page] }
    private static let moteurs = [
        Moteur(n: "Exa", url: "https://mcp.exa.ai/mcp", outil: "web_search_exa", args: { q, but in ["query": .texte(q), "numResults": 6, "objective": .texte(but)] }, lire: lireExa),
        Moteur(n: "Parallel", url: "https://search.parallel.ai/mcp", outil: "web_search", args: { q, but in ["objective": .texte(but), "search_queries": [.texte(String(q.prefix(120)))]] }, lire: lireParallel),
    ]
    // Un moteur à sa limite est laissé de côté une heure : la recherche suivante part tout de suite chez l'autre.
    private actor Memoire { var repos: [String: Date] = [:], deja: [String: Trouvee] = [:]
        func las(_ n: String) -> Bool { (repos[n] ?? .distantPast) > Date() }; func reposer(_ n: String) { repos[n] = Date().addingTimeInterval(3600) }
        func vue(_ q: String) -> Trouvee? { deja[q].flatMap { Date().timeIntervalSince($0.le) < 600 ? $0 : nil } }; func garder(_ q: String, _ t: Trouvee) { if deja.count > 20 { deja = [:] }; deja[q] = t } }
    private static let memoire = Memoire()
    static func site(_ u: String) -> String { guard let x = URLComponents(string: u), ["http", "https"].contains(x.scheme ?? ""), let h = x.host else { return "" }; return h.hasPrefix("www.") ? String(h.dropFirst(4)) : h }
    private static func net(_ x: String) -> String { [(#"!?\[([^\]]*)\]\([^)]*\)"#, "$1"), (#"\s*\n\.\.\.\n\s*"#, "\n"), (#"[ \t]+"#, " "), (#"\n{2,}"#, "\n")].reduce(x) { R($1.0, []).remplacer($0, par: $1.1) }.trimmingCharacters(in: .whitespacesAndNewlines) }

    /// Exa d'abord, Parallel s'il ne répond pas. `but` : ce que l'on veut trouver, en une phrase. Lance « webvide » si rien n'est trouvé, « web » si aucun ne répond.
    public static func chercher(_ q: String, but: String, envoyer: @escaping GitHub.Envoi = GitHub.internet) async throws -> Trouvee {
        if let d = await memoire.vue(q) { return d }
        var vide = false, l: [Moteur] = [], las: [Moteur] = []; for m in moteurs { if await memoire.las(m.n) { las.append(m) } else { l.append(m) } }
        for m in l + las {
            do {
                let t = try Mcp.texte(try await McpDistant(URL(string: m.url)!, cle: nil, delai: 20, envoyer: envoyer).demander("tools/call", ["name": .texte(m.outil), "arguments": m.args(q, q + ". " + but)]))
                var vus = Set<String>(); let s = lire(m.lire, t).compactMap { p -> Page? in var y = p; y.h = site(p.u); y.x = net(p.x); return !y.h.isEmpty && !y.x.isEmpty && vus.insert(y.h).inserted ? y : nil }.prefix(5)
                guard !s.isEmpty else { vide = true; continue }
                let r = Trouvee(n: m.n, s: Array(s)); await memoire.garder(q, r); return r
            } catch { try Task.checkCancellation(); if error is CancellationError { throw error }; vide = false; if R("limit|quota|429|too many|credit").trouve((error as? Panne)?.dit ?? "") { await memoire.reposer(m.n) } }
        }
        throw Panne(vide ? "webvide" : "web")
    }
    /// Extraits donnés à l'IA, dans la place disponible.
    public static func extraits(_ s: [Page], place: Int) -> String {
        var reste = place, t = ""
        for (i, x) in s.enumerated() { let b = String("[\(i + 1)] \(x.h)\(x.d.map { ", " + $0 } ?? "") : \((x.t ?? "").prefix(90))\n\(x.x)".prefix(max(0, reste / (s.count - i)))); reste -= b.count; t += b + "\n\n" }
        return t
    }
    /// « [1] » dans une réponse devient un lien vers sa source ; un numéro sans source s'en va.
    public static func renvois(_ t: String, _ s: [String]) -> String {
        t.components(separatedBy: "```").enumerated().map { i, x in
            if i % 2 == 1 { return x }; var r = "", d = x.startIndex
            for m in R(#"\[(\d)\](?!\()"#, []).r.matches(in: x, range: NSRange(x.startIndex..., in: x)) { guard let q = Range(m.range, in: x), let n = Int(x[x.index(after: q.lowerBound)..<x.index(before: q.upperBound)]) else { continue }; r += x[d..<q.lowerBound]; if s.indices.contains(n - 1) { r += "[\\[\(n)\\]](\(s[n - 1].replacingOccurrences(of: ")", with: "%29").replacingOccurrences(of: "(", with: "%28")))" }; d = q.upperBound }
            return r + x[d...]
        }.joined(separator: "```")
    }
}
