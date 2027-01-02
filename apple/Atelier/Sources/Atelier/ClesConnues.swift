import Foundation

// Les services dont Working Bob reconnaît une clé, et les applications qu'il propose de relier. La liste vient du PC (`node outils/applications-mac.mjs`) : l'application la lit au démarrage, les essais aussi.

/// i : son logo ; n : son nom ; v : le nom de variable habituel ; nom : les noms de variable qui lui vont ; h : son adresse ; f : la forme de ses clés ; ou : où la trouver. Sans `h`, la clé est donnée à un programme.
public struct CleConnue: Codable, Hashable, Sendable {
    public var i: String, n: String, v: String, nom: String, h: String, f: String, ou: String
    /// L'adresse, sans « https:// ».
    public var hote: String { h.replacingOccurrences(of: "https://", with: "") }
}
/// Une application livrée avec Working Bob. `a` : elle peut payer, rembourser ou virer.
public struct AppConnue: Codable, Hashable, Sendable, Identifiable {
    public var id: String, n: String, d: String, u: String, s: String, a: Bool? = nil, p: String? = nil
}
public struct Connues: Codable, Sendable {
    public var sujets: [[String]] = [], apps: [AppConnue] = [], cles: [CleConnue] = [], paie = "(?!)", agit = "(?!)"
    public var mots: [String: [String: String]] = [:], logos: [String: String] = [:]
    public init() {}
}

/// Une clé reconnue dans un texte.
public struct CleVue: Hashable, Sendable { public var s: CleConnue, v: String }

public enum Catalogue {
    /// Les formes toutes prêtes : elles servent à chaque lettre tapée.
    private struct Pret: Sendable { var d = Connues(), formes: [(CleConnue, R)] = [], noms: [(CleConnue, R)] = [], paie: R? = nil, agit: R? = nil }
    nonisolated(unsafe) private static var pret = Pret()
    public static var d: Connues { pret.d }
    public static func charger(_ t: Data) throws {
        let d = try JSONDecoder().decode(Connues.self, from: t); var p = Pret(); p.d = d
        for s in d.cles {
            if !s.f.isEmpty { p.formes.append((s, R("(?<![\\w-])(?:" + s.f + ")(?![\\w])", []))) }
            if !s.nom.isEmpty { p.noms.append((s, R(s.nom, []))) }
        }
        p.paie = R(d.paie); p.agit = R(d.agit); pret = p
    }
    /// Un mot de la liste, dans la langue de la personne.
    public static func mot(_ t: String, _ langue: String) -> String { pret.d.mots[langue]?[t] ?? t }

    private static func serre(_ t: String) -> String { String(t.lowercased().unicodeScalars.filter { (48...57).contains($0.value) || (97...122).contains($0.value) }.map { Character($0) }) }
    /// Le service d'un nom de variable, ou rien.
    public static func parNom(_ v: String) -> CleConnue? { let x = v.uppercased(); return pret.noms.first { $0.1.trouve(x) }?.0 }
    /// Le service qu'un nom écrit désigne (« ElevenLabs », « la clé Stripe »).
    public static func parService(_ t: String) -> CleConnue? { let x = serre(t); return x.count < 3 ? nil : pret.d.cles.first { !$0.n.isEmpty && !$0.h.isEmpty && x.contains(serre($0.n)) } }
    public static func parHote(_ h: String) -> CleConnue? { pret.d.cles.first { !$0.h.isEmpty && $0.h == "https://" + h } }

    private static let fausse = R(#"x{6,}|\*{3,}|(.)\1{11,}|\.\.\.|example|exemple"#)
    /// Les clés reconnues dans un texte. Une forme trop vague (Mistral, Cloudflare…) n'y est pas : mieux vaut en manquer une que d'alarmer pour rien.
    public static func trouver(_ t: String) -> [CleVue] {
        var l: [CleVue] = []; guard t.utf8.count > 12 else { return l }
        for (s, r) in pret.formes { for g in r.tous(t) { let v = g[0]; if !v.isEmpty, !l.contains(where: { $0.v.contains(v) }), !fausse.trouve(v) { l.append(CleVue(s: s, v: v)) } } }
        return l
    }
    /// Ce que la personne écrit dans « Service ou nom de la variable » : le nom de variable, le nom du service, son logo.
    public static func variable(_ t: String) -> (v: String, n: String, i: String) {
        if let s = pret.d.cles.first(where: { !$0.n.isEmpty && $0.n.lowercased() == t.lowercased() }) { return (s.v, s.n, s.i) }
        if R(#"^[A-Za-z_]\w*$"#, []).trouve(t), t == t.uppercased() || t.contains("_") { let s = parNom(t), v = t.uppercased(); return (v, s?.n ?? v, s?.i ?? "") }
        let nu = t.folding(options: .diacriticInsensitive, locale: nil).uppercased()
        var v = R("[^A-Z0-9]+", []).remplacer(nu, par: "_").trimmingCharacters(in: CharacterSet(charactersIn: "_")); if v.isEmpty { v = "CLE" }; if v.first!.isNumber { v = "_" + v }
        return (v + "_KEY", t, parService(t)?.i ?? "")
    }

    /// Les mots d'un nom d'outil : « sendEmail » et « send_email » se lisent pareil.
    static func decoupe(_ t: String) -> String { R(#"[_\-./:]+"#, []).remplacer(R("([a-z0-9])([A-Z])", []).remplacer(t, par: "$1 $2"), par: " ") }
    static func paie(_ t: String) -> Bool { pret.paie?.trouve(t) ?? true }
    static func agit(_ t: String) -> Bool { pret.agit?.trouve(t) ?? true }
}
