import Foundation

// Les petits logos à côté du nom d'une discussion : à gauche sa branche, à droite son état. Les mêmes dessins que docs/js/signes.js.

public enum Signe: String, Codable, CaseIterable, Sendable {
    case run, quest, ok, rate, cle, plan, oeil, stop, lune, sable, bulle, dossier, branche, copie, brouillon, ouverte, verif, prete, conflit, fusion, fermee
    /// Bleu, orange, vert, rouge, violet ou gris.
    public var couleur: String {
        switch self {
        case .run: "bleu"
        case .quest, .cle, .plan, .oeil, .verif: "orange"
        case .ok, .ouverte, .prete: "vert"
        case .rate, .conflit, .fermee: "rouge"
        case .lune, .fusion: "violet"
        case .stop, .sable, .bulle, .dossier, .branche, .copie, .brouillon: "gris"
        }
    }
    var trait: String {
        switch self {
        case .run: #"<path d="M12 3a9 9 0 109 9"/><path d="M12 3a9 9 0 019 9" opacity=".28"/>"#
        case .quest: #"<g stroke-width="2.800"><path d="M7.500 8.500a4.500 4.500 0 116.700 3.900c-1.500.9-2.200 1.600-2.200 3.100M12 20v.01"/></g>"#
        case .ok: #"<path d="M4.500 12.800l5 5L19.500 7" stroke-width="2.800"/>"#
        case .rate: #"<path d="M12 4v10M12 19.500v.01" stroke-width="3.200"/>"#
        case .cle: #"<circle cx="8" cy="16" r="4.500"/><path d="M11.300 12.700L20 4M16 8l3 3"/>"#
        case .plan: #"<path d="M3.500 6l1.700 1.700L8.500 4.500M3.500 13l1.700 1.700 3.300-3.200M12.500 6.500H21M12.500 13.500H21M12.500 20H18M4 20h4"/>"#
        case .oeil: #"<path d="M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>"#
        case .stop: #"<circle cx="12" cy="12" r="9"/><rect x="9" y="9" width="6" height="6" rx=".6"/>"#
        case .lune: #"<path d="M20 14.500A8.500 8.500 0 119.500 4 7 7 0 0020 14.500z"/><path d="M15 4h5l-5 5h5"/>"#
        case .sable: #"<path d="M6 3h12M6 21h12M7.500 3v3.500c0 3 4.500 3.500 4.500 5.500s-4.500 2.500-4.500 5.500V21M16.500 3v3.500c0 3-4.500 3.500-4.500 5.500s4.500 2.500 4.500 5.500V21"/>"#
        case .bulle: #"<path d="M6 4h12a3 3 0 013 3v7a3 3 0 01-3 3h-6l-5 4v-4H6a3 3 0 01-3-3V7a3 3 0 013-3z"/>"#
        case .dossier: #"<path d="M3.500 7a2 2 0 012-2h4l2 2.500h7a2 2 0 012 2V17a2 2 0 01-2 2h-13a2 2 0 01-2-2z"/>"#
        case .branche: #"<circle cx="6" cy="5" r="2.500"/><circle cx="6" cy="19" r="2.500"/><circle cx="18" cy="7" r="2.500"/><path d="M6 7.500v9M18 9.500c0 4-4 5-12 5.500"/>"#
        case .copie: #"<rect x="8.500" y="8.500" width="12" height="12" rx="2.500"/><path d="M15.500 5.500v-.5A2 2 0 0013.500 3H5a2 2 0 00-2 2v8.500a2 2 0 002 2h.5M12.500 14.500h4M14.500 12.500v4"/>"#
        case .brouillon: #"<circle cx="6" cy="5" r="2.500"/><circle cx="6" cy="19" r="2.500"/><path d="M6 7.500v9"/><circle cx="18" cy="19" r="2.500"/><path d="M18 5v.01M18 9v.01M18 13v.01" stroke-width="2.600"/>"#
        case .ouverte: #"<circle cx="6" cy="5" r="2.500"/><circle cx="6" cy="19" r="2.500"/><path d="M6 7.500v9"/><circle cx="18" cy="19" r="2.500"/><path d="M18 16.500V9a3 3 0 00-3-3h-3M14.500 3L11.500 6l3 3"/>"#
        case .verif: #"<circle cx="6" cy="5" r="2.500"/><circle cx="6" cy="19" r="2.500"/><path d="M6 7.500v9"/><circle cx="16.500" cy="14" r="5"/><path d="M16.500 11.500V14l1.700 1.200"/>"#
        case .prete: #"<circle cx="6" cy="5" r="2.500"/><circle cx="6" cy="19" r="2.500"/><path d="M6 7.500v9"/><path d="M11 12.500l3.500 3.500 7-7.500"/>"#
        case .conflit: #"<circle cx="6" cy="5" r="2.500"/><circle cx="6" cy="19" r="2.500"/><path d="M6 7.500v9"/><path d="M16.500 5v8.500M16.500 18.500v.01" stroke-width="2.600"/>"#
        case .fusion: #"<circle cx="6" cy="5" r="2.500"/><circle cx="6" cy="19" r="2.500"/><path d="M6 7.500v9"/><circle cx="18" cy="13" r="2.500"/><path d="M6 7.500c.5 4 4 5.500 9.500 5.500"/>"#
        case .fermee: #"<circle cx="6" cy="5" r="2.500"/><circle cx="6" cy="19" r="2.500"/><path d="M6 7.500v9"/><circle cx="18" cy="19" r="2.500"/><path d="M18 16.500V11M15.500 3l5 5M20.500 3l-5 5"/>"#
        }
    }
    /// Le dessin entier, prêt à devenir une image.
    public var svg: String { "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\(trait)</svg>" }
    /// L'état d'une pull request, d'après la réponse de GitHub. Un conflit se calcule après coup : sans réponse, elle reste « ouverte ».
    static func pr(_ x: J) -> Signe {
        if x["merged"]?.bool == true || x["merged_at"]?.string != nil { return .fusion }
        if x["state"]?.string == "closed" { return .fermee }
        let m = x["mergeable_state"]?.string; if x["mergeable"]?.bool == false || m == "dirty" { return .conflit }
        if x["draft"]?.bool == true { return .brouillon }; return m == "unstable" ? .verif : m == "clean" ? .prete : .ouverte
    }
    /// La dernière pull request dont l'adresse est dans ces réponses, si elle est d'un de ces dépôts.
    public static func citee(_ textes: [String], _ miens: Set<String>) -> (depot: String, numero: Int)? {
        guard !miens.isEmpty, let r = try? NSRegularExpression(pattern: #"https://github\.com/([\w.-]+/[\w.-]+)/pull/(\d+)"#) else { return nil }
        for t in textes.reversed() {
            let n = t as NSString
            for m in r.matches(in: t, range: NSRange(location: 0, length: n.length)).reversed() { let d = n.substring(with: m.range(at: 1)); if miens.contains(d.lowercased()), let k = Int(n.substring(with: m.range(at: 2))) { return (d, k) } }
        }
        return nil
    }
}

/// La page des pull requests et des tickets : recherche, tri et filtres, comme docs/js/tri.js.
public struct VueSujets: Codable, Hashable, Sendable {
    public var nom = "", q = "", tri = "", ferme = false, genre = "", projet = ""
    public init(nom: String = "", q: String = "", tri: String = "", ferme: Bool = false, genre: String = "", projet: String = "") { self.nom = nom; self.q = q; self.tri = tri; self.ferme = ferme; self.genre = genre; self.projet = projet }
    private static func plat(_ t: String) -> String { t.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: nil).lowercased() }
    /// `conflits` : ce que GitHub a déjà dit de chaque pull request.
    public func trier(_ l: [SujetGH], moi: String, conflits: [String: Bool] = [:], tailles: [String: Int] = [:]) -> [SujetGH] {
        let mots = Self.plat(q).split(whereSeparator: \.isWhitespace).map(String.init)
        func va(_ x: SujetGH, _ m: String) -> Bool {
            if let i = m.firstIndex(of: ":") {
                let v = String(m[m.index(after: i)...])
                switch m[..<i] {
                case "label", "etiquette": return x.labels.contains { Self.plat($0).contains(v) }
                case "auteur", "author": return Self.plat(x.auteur).contains(v)
                case "projet", "repo": return Self.plat(x.depot).contains(v)
                default: break
                }
            }
            return Self.plat(([x.titre, "#\(x.numero)", x.auteur, x.depot] + x.labels).joined(separator: " ")).contains(m)
        }
        func garde(_ x: SujetGH) -> Bool {
            switch genre {
            case "conflit": conflits[x.id] == true
            case "brouillon": x.brouillon
            case "prete": !x.brouillon && conflits[x.id] == false
            case "moi": x.pour.contains(moi)
            case "muet": x.mots == 0
            default: true
            }
        }
        let r = l.filter { x in (projet.isEmpty || x.depot == projet) && garde(x) && mots.allSatisfy { va(x, $0) } }
        switch tri {
        case "neuf": return r.sorted { $0.cree > $1.cree }
        case "vieux": return r.sorted { $0.cree < $1.cree }
        case "gros": return r.sorted { tailles[$0.id] ?? 0 > tailles[$1.id] ?? 0 }
        case "mots": return r.sorted { $0.mots > $1.mots }
        default: return r.sorted { $0.maj > $1.maj }
        }
    }
}
