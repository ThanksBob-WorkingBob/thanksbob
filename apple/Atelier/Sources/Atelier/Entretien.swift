import Foundation

/// Le ménage, la commande « workingbob », les suites d'étapes écrites en fichiers, et ce qui corrige la dictée. Mêmes règles que bureau/entretien.js et docs/js/texte.js.
public enum Entretien {
    /// Les adresses e-mail et ce qui ressemble à une clé ne vont pas dans le journal.
    public static func sansSecret(_ t: String) -> String {
        var t = R(#"[\w.+-]+@[\w-]+\.[\w.]+"#).remplacer(t, par: "…@…")
        t = R(#"\b(sk|pk|ghp|gho|github_pat|glpat|xox[a-z]|AKIA|Bearer)[-_ ]?[\w-]{12,}"#).remplacer(t, par: "$1…")
        return R(#"([?&](?:key|token|code|access_token|secret)=)[^&\s]+"#).remplacer(t, par: "$1…")
    }
    /// Vrai si b est plus haute que a : « 1.2.10 (x) ».
    public static func plusNeuve(_ a: String, _ b: String) -> Bool {
        func v(_ t: String) -> [Int] { (R(#"(\d+)\.(\d+)\.(\d+)"#).parts(t) ?? []).dropFirst().compactMap { Int($0) } }
        let x = v(a), y = v(b); guard x.count == 3, y.count == 3 else { return false }; for i in 0..<3 where x[i] != y[i] { return y[i] > x[i] }; return false
    }
    public static func paquet(_ o: Abonnement) -> URL { URL(string: "https://registry.npmjs.org/" + (o == .claude ? "@anthropic-ai/claude-code" : "@openai/codex") + "/latest")! }
    /// Les journaux plus vieux que `jours`. Celui d'aujourd'hui, jamais.
    public static func vieux(_ noms: [String], _ jours: Int, _ d: Date = Date()) -> [String] {
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.timeZone = TimeZone(identifier: "UTC"); f.dateFormat = "yyyy-MM-dd"
        return noms.filter { n in guard R(#"^\d{4}-\d\d-\d\d\.log$"#).trouve(n), let l = f.date(from: String(n.prefix(10))) else { return false }; return d.timeIntervalSince(l) > Double(jours + 1) * 86400 }
    }

    // MARK: Suites d'étapes

    /// Chaque titre « ## » est une étape.
    public static func etapes(_ t: String) -> [String] {
        var l: [(String, [String])] = []
        for x in t.replacingOccurrences(of: "\r\n", with: "\n").components(separatedBy: "\n") { if let m = R(#"^##\s+(.*)$"#).parts(x) { l.append((m[1], [])) } else if !l.isEmpty { l[l.count - 1].1.append(x) } }
        return Array(l.map { n, c in let c = c.joined(separator: "\n").trimmingCharacters(in: .whitespacesAndNewlines); return c.isEmpty ? n.trimmingCharacters(in: .whitespaces) : c }.filter { !$0.isEmpty }.prefix(20))
    }
    private static let trou = R(#"\{\{\s*([^{}\n]{1,40}?)\s*\}\}"#)
    /// Ce que la suite demande au départ : {{sujet}}.
    public static func trous(_ t: String) -> [String] { var vus = Set<String>(); return trou.tous(t).map { $0[1] }.filter { vus.insert($0).inserted } }
    public static func remplir(_ t: String, _ v: [String: String]) -> String { trou.tous(t).reduce(t) { r, m in v[m[1]].map { r.replacingOccurrences(of: m[0], with: $0) } ?? r } }

    // MARK: Dictée

    /// Sans « euh », sans mot répété, avec une majuscule et un point.
    public static func nettoyer(_ t: String) -> String {
        var t = R(#"(^|[\s,])(?:euh+|heu+|hum+|bah|ben|uh+|um+|erm+|ähm?|eh+m+)(?=[\s,.!?…]|$),?"#).remplacer(t, par: "$1")
        t = R(#"(?<![\p{L}’'])(?!(?:nous|vous)(?!\p{L}))([\p{L}’']+)(\s+\1(?![\p{L}’']))+"#).remplacer(t, par: "$1")
        t = R(#"\s+([,.…])"#).remplacer(t, par: "$1"); t = R(#",\s*,"#).remplacer(t, par: ","); t = R(#"\s{2,}"#).remplacer(t, par: " ").trimmingCharacters(in: .whitespacesAndNewlines); t = R(#"^[,;]\s*"#).remplacer(t, par: "")
        guard let c = t.first else { return "" }; t = String(c).uppercased() + t.dropFirst()
        return R(#"[.!?…:»"”)]$"#).trouve(t) ? t : t + "."
    }
    private static func nu(_ t: String) -> String { t.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: nil).lowercased() }
    /// Une seule lettre d'écart, pour un mot d'au moins cinq lettres.
    static func proche(_ a: String, _ b: String) -> Bool {
        let a = Array(a), b = Array(b); guard min(a.count, b.count) >= 5, abs(a.count - b.count) <= 1 else { return false }
        var i = 0; while i < min(a.count, b.count), a[i] == b[i] { i += 1 }; var j = 0; while j < min(a.count, b.count) - i, a[a.count - 1 - j] == b[b.count - 1 - j] { j += 1 }
        return max(a.count, b.count) - i - j <= 1
    }
    /// Écrit les mots du dictionnaire comme la personne les écrit.
    public static func dictionnaire(_ t: String, _ mots: String) -> String {
        let l = Array(mots.split(whereSeparator: { ",;\n".contains($0) }).map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }.prefix(200)); if l.isEmpty { return t }; var t = t
        for m in l where m.contains(" ") { t = R(NSRegularExpression.escapedPattern(for: m).replacingOccurrences(of: " ", with: "\\s+")).remplacer(t, par: NSRegularExpression.escapedTemplate(for: m)) }
        let un = l.filter { !$0.contains(" ") }.map { (nu($0), $0) }; guard let r = try? NSRegularExpression(pattern: #"[\p{L}\p{N}][\p{L}\p{N}'’-]*"#) else { return t }
        for m in r.matches(in: t, range: NSRange(t.startIndex..., in: t)).reversed() { guard let g = Range(m.range, in: t) else { continue }; let n = nu(String(t[g])); if let x = un.first(where: { $0.0 == n }) ?? un.first(where: { proche($0.0, n) }) { t.replaceSubrange(g, with: x.1) } }
        return t
    }
    /// Du son à 16 kHz en fichier WAV : tous les fournisseurs le lisent.
    public static func wav(_ son: [Float]) -> Data {
        var d = Data(); func m(_ t: String) { d.append(contentsOf: t.utf8) }; func n(_ x: Int, _ o: Int) { for i in 0..<o { d.append(UInt8(truncatingIfNeeded: x >> (8 * i))) } }
        m("RIFF"); n(36 + son.count * 2, 4); m("WAVEfmt "); n(16, 4); n(1, 2); n(1, 2); n(16000, 4); n(32000, 4); n(2, 2); n(16, 2); m("data"); n(son.count * 2, 4)
        for x in son { let v = max(-1, min(1, x)); n(Int(v < 0 ? v * 32768 : v * 32767), 2) }; return d
    }
}

#if os(macOS) || os(Linux)
extension Machine {
    static func sansProjet() throws -> String { let u = FileManager.default.homeDirectoryForCurrentUser.appending(path: "Library/Application Support/Working Bob/Discussions"); try FileManager.default.createDirectory(at: u, withIntermediateDirectories: true); return try racine(u.path) }
    private static var lieuCommande: URL { FileManager.default.homeDirectoryForCurrentUser.appending(path: ".local/bin/workingbob") }
    private static let marque = "thanksbob://dossier"
    /// La commande « workingbob ». Rien : où elle en est ; un jeton : la pose ; vide : la retire. Rend « 1 chemin » si elle est là, « 0 chemin » sinon.
    static func commandeWB(_ jeton: String?) throws -> String {
        let u = lieuCommande, f = FileManager.default, la = (try? String(contentsOf: u, encoding: .utf8)).map { $0.contains(marque) }
        if let j = jeton {
            if la == false { throw Panne("existe") }
            if j.isEmpty { if la == true { try f.removeItem(at: u) } } else {
                guard R(#"^[\w-]{20,60}$"#).trouve(j) else { throw Panne("commande") }
                try f.createDirectory(at: u.deletingLastPathComponent(), withIntermediateDirectories: true); try script(j).write(to: u, atomically: true, encoding: .utf8); try f.setAttributes([.posixPermissions: 0o700], ofItemAtPath: u.path)
            }
        }
        return ((try? String(contentsOf: u, encoding: .utf8))?.contains(marque) == true ? "1 " : "0 ") + u.path
    }
    /// Le jeton dit à l'application que l'ordre vient de ce terminal, pas d'une page web.
    static func script(_ j: String) -> String { "#!/bin/sh\nD=$(cd \"${1:-.}\" && pwd) || exit 1\nP=$(printf %s \"$D\" | od -An -v -tx1 | tr -d ' \\n')\nexec /usr/bin/open \"\(marque)?j=\(j)&h=$P\"\n" }
}
#endif
extension Entretien {
    /// Le dossier demandé par la commande, si le jeton est le bon.
    public static func dossier(_ u: URL, jeton: String?) -> String? {
        guard u.scheme == "thanksbob", u.host == "dossier", let q = URLComponents(url: u, resolvingAgainstBaseURL: false)?.queryItems, let j = jeton, !j.isEmpty, q.first(where: { $0.name == "j" })?.value == j, let h = q.first(where: { $0.name == "h" })?.value, h.count % 2 == 0, h.count < 8000 else { return nil }
        var d = Data(), x = h[...]; while !x.isEmpty { guard let o = UInt8(x.prefix(2), radix: 16) else { return nil }; d.append(o); x = x.dropFirst(2) }
        let t = String(data: d, encoding: .utf8); return t?.hasPrefix("/") == true ? t : nil
    }
}
extension Entretien {
    /// Parmi les publications, l'adresse de la fiche Mac qui porte la plus haute version de Working Bob, avant-premières comprises. Comme bureau/canal.js.
    public static func plusHaute(_ l: J, fiche: String = "appcast.xml") -> String? {
        let r = R(#"^v\d+\.\d+\.\d+-wb(\d+)\.(\d+)\.(\d+)(?:-avance\.(\d+))?$"#); var mieux: ([Int], String)?
        for x in l.array ?? [] where x["draft"]?.bool != true {
            guard let t = x["tag_name"]?.string, let p = r.parts(t), let u = x["assets"]?.array?.first(where: { $0["name"]?.string == fiche })?["browser_download_url"]?.string, u.hasPrefix("https://github.com/") else { continue }
            let avance = p.count > 4 && !p[4].isEmpty, n = p[1...3].compactMap { Int($0) } + [avance ? 0 : 1, avance ? Int(p[4]) ?? 0 : 0]; if mieux == nil || mieux!.0.lexicographicallyPrecedes(n) { mieux = (n, u) }
        }
        return mieux?.1
    }
}
