import Foundation

// La page Utilisation : coût et tokens, case par case et IA par IA. Mêmes calculs que `bilan` (docs/js/conso.js).

public struct BilanUsage: Sendable {
    public enum Periode: String, CaseIterable, Identifiable, Sendable { case jour = "1", semaine = "7", mois = "30", trimestre = "90"; public var id: String { rawValue } }
    public struct Somme: Sendable { public var dollars = 0.0, tokens = 0, fois = 0, connu = true, estime = false; public init() {} }
    /// Une heure ou un jour.
    public struct Case: Identifiable, Sendable { public var id: String, le: Date, par: [String: Somme] = [:], tout = Somme() }
    public var cases: [Case], ia: [String: Somme] = [:], chez: [String: Somme] = [:], tout = Somme()
    /// Nouvelle entrée, lecture du cache, écriture du cache, sortie : les tokens, et leur part du coût.
    public var parType = [0, 0, 0, 0], coutType = [0.0, 0, 0, 0]
    /// Ce que le cache a fait économiser.
    public var economie = 0.0

    /// Le fournisseur d'une ligne : un compte, un abonnement (« cli-claude »), ou « ici » pour une IA de ce Mac.
    public static func chezQui(_ id: String, ici: Set<String> = []) -> String { ici.contains(id) ? "ici" : { $0.isEmpty ? "autre" : $0 }(Journal.chez(id)) }
    static func cases(_ p: Periode, _ t: Date) -> [Case] {
        if p == .jour { return (0..<24).map { let d = t.addingTimeInterval(-Double(23 - $0) * 3600); return Case(id: Journal.heure(d), le: d) } }
        // Midi : un changement d'heure ne saute aucun jour.
        let c = Calendar(identifier: .gregorian), m = c.date(bySettingHour: 12, minute: 0, second: 0, of: t) ?? t, n = Int(p.rawValue)!
        return (0..<n).map { let d = c.date(byAdding: .day, value: $0 - n + 1, to: m) ?? m; return Case(id: Journal.jour(d), le: d) }
    }
    /// `de` : un seul fournisseur, ou tous.
    public init(_ j: Journal, _ p: Periode, de: String? = nil, ici: Set<String> = [], _ t: Date = Date()) {
        cases = Self.cases(p, t); let l = p == .jour ? j.heures ?? [:] : j.jours
        for i in cases.indices { for (id, x) in l[cases[i].id] ?? [:] {
            let f = Self.chezQui(id, ici: ici); if let de, f != de { continue }
            let q = [x.u.i, x.u.c, x.u.w, x.u.o], n = q.reduce(0, +)
            func plus(_ s: inout Somme) { s.dollars += x.dollars; s.tokens += n; s.fois += x.fois; s.connu = s.connu && x.connu; s.estime = s.estime || x.estime }
            plus(&cases[i].tout); plus(&cases[i].par[f, default: .init()]); plus(&tout); plus(&ia[id, default: .init()]); plus(&chez[f, default: .init()])
            for k in 0..<4 { parType[k] += q[k] }
            // Le coût noté, réparti selon les prix de chaque sorte de token.
            guard x.dollars > 0, let P = Prix.de(id) else { continue }
            let prix = [P.envoyes, P.relus, P.caches, P.recus], part = zip(q, prix).map { Double($0) * $1 }, s = part.reduce(0, +); guard s > 0 else { continue }; let k = x.dollars / s
            for i in 0..<4 { coutType[i] += part[i] * k }; economie += (Double(q[1]) * (prix[0] - prix[1]) - Double(q[2]) * (prix[2] - prix[0])) * k
        } }
    }
}
