import Foundation

// Les classeurs : ce qui réunit des dépôts, des discussions, des instructions, des souvenirs et des fichiers. Mêmes règles que docs/js/classeurs.js et docs/js/repartir.js.
// Un classeur n'est pas un dossier : il a son propre numéro, et les dépôts lui sont rattachés. Un dossier qui bouge ne lui fait rien perdre.

public struct Classeur: Codable, Hashable, Identifiable, Sendable {
    public static let couleurs = ["bleu", "vert", "orange", "rouge", "violet", "rose", "jaune", "gris"]
    public static let icones = ["valise", "code", "globe", "tel", "srv", "etoiles", "coeur", "cube", "palette", "chat"]
    public static let depotsMax = 7, instructionMax = 2000, instructionsMax = 40, fichiersMax = 50
    public struct Proposition: Codable, Hashable, Sendable { public var t: String, n: Int; public init(t: String, n: Int) { self.t = t; self.n = n } }
    /// Un dépôt GitHub qui n'a pas encore de dossier sur ce Mac : il vient d'un autre appareil ou d'une autre personne.
    public struct Lointain: Codable, Hashable, Sendable { public var d: String, b: String?; public init(d: String, b: String? = nil) { self.d = d; self.b = b } }
    /// Un fichier de référence. `t` : son nombre de caractères. `u` : son numéro chez les autres, une fois partagé.
    public struct Fichier: Codable, Hashable, Identifiable, Sendable { public var id = UUID(), n: String, t = 0, image: Bool?; public init(n: String, t: Int = 0, image: Bool? = nil) { self.n = n; self.t = t; self.image = image } }
    public struct Membre: Codable, Hashable, Identifiable, Sendable { public var id: String { u }; public var u: String, n: String, droit: String, moi: Bool?; public init(u: String, n: String, droit: String, moi: Bool?) { self.u = u; self.n = n; self.droit = droit; self.moi = moi } }
    /// Le partage. `droit` : proprio, modifier ou lire. `base` : ce qui était commun au dernier échange.
    public struct Partage: Codable, Hashable, Sendable { public var id: String, cle: String, droit: String, v: Int?, base: [String: String]?, membres: [Membre]?, panne: String?; public init(id: String, cle: String, droit: String) { self.id = id; self.cle = cle; self.droit = droit }; public var lit: Bool { droit == "lire" } }
    /// Ce qui a servi dans un mois. `flou` : le prix d'une réponse n'est pas connu.
    public struct Mois: Codable, Hashable, Sendable { public var tokens = 0, dollars = 0.0, flou: Bool?; public init(tokens: Int = 0, dollars: Double = 0, flou: Bool? = nil) { self.tokens = tokens; self.dollars = dollars; self.flou = flou } }

    public var id = UUID(), nom: String, icone: String, couleur: String, cree = Date()
    public var depots: [UUID] = [], lointains: [Lointain]?, distants: [Lointain]?, instructions: [String] = [], propositions: [Proposition]?, refusees: [String]?
    /// IA de départ, accès (« demande », « auto » ou « complet »), un worktree par discussion et sa branche de départ. Vide : comme partout.
    public var ia: String?, acces: String?, worktree: Bool?, base: String?
    /// Archivé : il quitte le menu avec ses discussions, et attend sous « Archivées ».
    public var archive: Bool?
    public var sansGeneraux: Bool?, fichiers: [Fichier]?, collection: String?, epingle: Bool?, repartiteur: Bool?, usage: [String: Mois]?, partage: Partage?
    public init(nom: String, icone: String? = nil, couleur: String) { self.nom = String(nom.trimmingCharacters(in: .whitespacesAndNewlines).prefix(60)); self.icone = icone ?? Self.icones[0]; self.couleur = couleur }

    /// La première couleur qu'aucun classeur n'a encore.
    public static func couleurLibre(_ l: [Classeur]) -> String { couleurs.first { c in !l.contains { $0.couleur == c } } ?? couleurs[l.count % couleurs.count] }
    /// Rattache un dépôt. Les instructions écrites pour ce dépôt deviennent celles du classeur, une seule fois.
    @discardableResult public mutating func attacher(_ d: UUID, instructions t: String? = nil) -> Bool {
        guard !depots.contains(d), depots.count + (lointains?.count ?? 0) < Self.depotsMax else { return false }
        depots.append(d); if let t = t?.trimmingCharacters(in: .whitespacesAndNewlines), !t.isEmpty, !instructions.contains(t) { instructions.append(t) }; return true
    }
    /// Ajoute une instruction. Faux si elle est vide, déjà là, ou s'il n'y a plus de place.
    @discardableResult public mutating func instruire(_ t: String) -> Bool {
        let t = String(t.trimmingCharacters(in: .whitespacesAndNewlines).prefix(Self.instructionMax)); guard !t.isEmpty, instructions.count < Self.instructionsMax, !instructions.contains(t) else { return false }; instructions.append(t); return true
    }
    /// La personne valide, corrige (`en`) ou refuse une proposition de l'IA. Refusée, elle ne revient pas.
    public mutating func trancher(_ i: Int, oui: Bool, en: String? = nil) {
        guard var l = propositions, l.indices.contains(i) else { return }; let x = l.remove(at: i); propositions = l.isEmpty ? nil : l
        if oui { instruire(en ?? x.t) } else { refusees = Array(((refusees ?? []) + [x.t]).suffix(40)) }
    }

    /// Ce que la personne a écrit pour ce classeur, puis pour ce dépôt s'il dit autre chose.
    public static func instructions(_ k: Classeur?, depot: String?) -> [(duClasseur: Bool, t: String)] {
        var r: [(duClasseur: Bool, t: String)] = []; let l = k?.instructions ?? []
        if !l.isEmpty { r.append((true, String(l.map { l.count > 1 ? "- " + $0 : $0 }.joined(separator: "\n").prefix(8000)))) }
        if let d = depot?.trimmingCharacters(in: .whitespacesAndNewlines), !d.isEmpty, !l.contains(d) { r.append((false, String(d.prefix(2000)))) }
        return r
    }
    /// Un souvenir sert-il dans cette discussion ? Celui d'un autre classeur, jamais.
    public static func sert(souvenirDe s: UUID?, dans k: Classeur?) -> Bool { s == nil ? k?.sansGeneraux != true : s == k?.id }

    // MARK: Ses dépôts GitHub, chez les autres

    /// Les dépôts GitHub à dire aux autres, dans l'ordre où ils les ont donnés : sans cela, chacun réécrirait l'ordre de l'autre sans fin. `ici` : ceux des dossiers de ce Mac.
    public func aDire(_ ici: [String], branches: [String: String] = [:]) -> [Lointain] {
        let l = ici.map { Lointain(d: $0, b: branches[$0]) } + (lointains ?? []), noms = Set(l.map(\.d)); var vus = Set<String>()
        return ((distants ?? []).filter { noms.contains($0.d) } + l).filter { vus.insert($0.d).inserted }
    }
    /// Reçoit la liste des autres. `ici` : le dépôt GitHub de chaque dossier de ce Mac. Un dossier déjà là se rattache tout seul, avant un dépôt ouvert sans copie (`loin`).
    public mutating func recevoir(_ l: [Lointain], ici: [UUID: String], loin: Set<UUID> = []) {
        let noms = Set(l.map(\.d)); distants = l.isEmpty ? nil : l; depots.removeAll { d in ici[d].map { !noms.contains($0) } ?? false }
        let la = Set(depots.compactMap { ici[$0] }); var r: [Lointain] = []
        for x in l where !la.contains(x.d) { if let p = ici.filter({ $0.value == x.d }).map(\.key).sorted(by: { loin.contains($0) != loin.contains($1) ? loin.contains($1) : $0.uuidString < $1.uuidString }).first { if depots.count < Self.depotsMax { depots.append(p) } } else if depots.count + r.count < Self.depotsMax { r.append(x) } }
        lointains = r.isEmpty ? nil : r
    }

    // MARK: L'ordre du menu

    public struct Bloc { public var cle: String, nom: String, le: Date, epingle: Bool; public init(cle: String, nom: String, le: Date, epingle: Bool) { self.cle = cle; self.nom = nom; self.le = le; self.epingle = epingle } }
    /// Les épinglés d'abord ; à la main, ce qui n'a pas encore de place vient à la fin.
    public static func ordonner(_ l: [Bloc], _ ordre: String = "", main: [String] = []) -> [Bloc] {
        let rang = Dictionary(main.enumerated().map { ($1, $0) }, uniquingKeysWith: { a, _ in a })
        return l.enumerated().sorted { p, q in let a = p.element, b = q.element
            if a.epingle != b.epingle { return a.epingle }
            if ordre == "nom" { let c = a.nom.localizedStandardCompare(b.nom); return c == .orderedSame ? p.offset < q.offset : c == .orderedAscending }
            if ordre == "main" { let x = rang[a.cle] ?? .max, y = rang[b.cle] ?? .max; if x != y { return x < y } }
            return a.le == b.le ? p.offset < q.offset : a.le > b.le
        }.map(\.element)
    }
    /// Pose `cle` juste avant `avant` (vide : à la fin). `tout` : l'ordre montré en ce moment.
    public static func placer(_ tout: [String], _ cle: String, avant: String? = nil) -> [String] { var l = tout.filter { $0 != cle }; l.insert(cle, at: avant.flatMap(l.firstIndex) ?? l.count); return l }

    // MARK: Les instructions proposées par l'IA

    /// Ce que la personne a dit dans les discussions du classeur, la plus récente d'abord. Les réponses de l'IA n'y sont pas.
    public static func matiere(_ l: [[String]], max: Int = 24000) -> String {
        var r = ""
        for (i, c) in l.prefix(40).enumerated() {
            let t = String(c.filter { !$0.isEmpty }.map { "> " + $0.prefix(600) }.joined(separator: "\n").prefix(3000)); if t.isEmpty { continue }
            let m = "### \(i + 1)\n\(t)\n\n"; if r.count + m.count > max { break }; r += m
        }
        return r
    }
    /// Lit la réponse de l'IA. Ce qui est déjà une instruction, déjà proposé ou déjà refusé ne revient pas.
    public func lirePropositions(_ t: String) -> [Proposition] {
        guard let a = t.firstIndex(of: "["), let b = t.lastIndex(of: "]"), a < b, let l = J.lire(String(t[a...b]))?.array else { return [] }
        let nu = { (x: String) in x.lowercased().replacingOccurrences(of: #"[^\p{L}\p{N}]+"#, with: " ", options: .regularExpression).trimmingCharacters(in: .whitespaces) }
        var vus = Set((instructions + (refusees ?? []) + (propositions ?? []).map(\.t)).map(nu)), r: [Proposition] = []
        for x in l where r.count < 5 { guard let q = x["t"]?.string?.trimmingCharacters(in: .whitespacesAndNewlines), !q.isEmpty else { continue }; let y = nu(q); if !y.isEmpty, vus.insert(y).inserted { r.append(.init(t: String(q.prefix(300)), n: max(1, x["n"]?.int ?? 1))) } }
        return r
    }

    // MARK: Fichiers et utilisation

    /// Le nom d'un nouveau fichier, sans en répéter un déjà là.
    public static func nomLibre(_ l: [Fichier], _ n: String) -> String {
        let n = String((n.trimmingCharacters(in: .whitespacesAndNewlines) as NSString).lastPathComponent.prefix(120)), p = n.isEmpty ? "?" : n, e = (p as NSString).pathExtension, b = (p as NSString).deletingPathExtension
        var r = p, i = 2; while l.contains(where: { $0.n == r }) { r = "\(b) (\(i))" + (e.isEmpty ? "" : "." + e); i += 1 }; return r
    }
    private static func mois(_ d: Date) -> String { let c = Calendar.current.dateComponents([.year, .month], from: d); return String(format: "%04d-%02d", c.year ?? 0, c.month ?? 0) }
    /// Note ce qu'une réponse vient de coûter. Le total du mois reste, même si la discussion est supprimée ensuite. Sans prix connu : rien.
    public mutating func noter(_ u: Tokens, _ prix: Double?, _ d: Date = Date()) {
        var t = usage ?? [:], m = t[Self.mois(d)] ?? .init(); m.tokens += u.i + u.c + u.w + u.o; m.dollars += prix ?? 0; if prix == nil { m.flou = true }; t[Self.mois(d)] = m
        for x in t.keys.sorted().dropLast(13) { t[x] = nil }; usage = t
    }
    public func depense(_ d: Date = Date()) -> Mois { usage?[Self.mois(d)] ?? .init() }
}

/// Un travail proposé par le répartiteur. `fil` : sa discussion une fois ouverte. `attend` : une place doit se libérer.
public struct TravailReparti: Codable, Hashable, Sendable, Identifiable {
    public static let max = 8
    public var id = UUID(), titre: String, depot: String, demande: String, fil: UUID?, attend: Bool?
    public init(titre: String, depot: String, demande: String) { self.titre = titre; self.depot = depot; self.demande = demande }
    /// Ce que l'IA doit savoir : elle propose, la personne choisit, l'application ouvre.
    public static func consigne(_ noms: [String]) -> String {
        "Splitting mode, chosen by the person: this discussion only organises the work. Nothing is changed here and no command that changes anything is run: the app refuses it. When the request contains several separate pieces of work, the answer can end with one block ```travaux holding only JSON: [{\"t\":\"Short title\",\"d\":\"Repository\",\"m\":\"The whole request for this piece of work\"}] (\(max) at most). Each piece opens its own discussion with its own AI, which does not see this one: \"m\" says everything it needs. The person reviews the list before anything opens. " + (noms.isEmpty ? "There is no repository: leave \"d\" empty." : "Repositories: \(noms.joined(separator: ", ")). \"d\" is one of these names.") + " The results of the open discussions can be asked for later, in this same discussion."
    }
    /// Les travaux proposés à la fin d'une réponse, et la réponse sans eux.
    public static func lire(_ t: String, _ noms: [String]) -> (t: String, l: [TravailReparti]) {
        let debut = "```travaux"; guard let a = t.range(of: debut) else { return (t, []) }
        guard let b = t.range(of: "```", range: a.upperBound..<t.endIndex) else { return (t[..<a.lowerBound].trimmingCharacters(in: .whitespacesAndNewlines), []) }
        let r: [TravailReparti] = (J.lire(t[a.upperBound..<b.lowerBound].trimmingCharacters(in: .whitespacesAndNewlines))?.array ?? []).prefix(max).compactMap { x in
            guard let m = x["m"]?.string?.trimmingCharacters(in: .whitespacesAndNewlines), !m.isEmpty else { return nil }
            let n = (x["t"]?.string).flatMap { $0.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? nil : $0 } ?? m, d = x["d"]?.string ?? ""
            return .init(titre: String(n.trimmingCharacters(in: .whitespacesAndNewlines).split(separator: "\n").first?.prefix(70) ?? ""), depot: noms.contains(d) ? d : noms.first ?? "", demande: String(m.prefix(12000)))
        }
        return r.isEmpty ? (t, []) : ((t[..<a.lowerBound] + t[b.upperBound...]).trimmingCharacters(in: .whitespacesAndNewlines), r)
    }
}
