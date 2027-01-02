import Foundation

// Ce que le menu de gauche montre, et ce qu'il garde pour plus tard. Mêmes règles que docs/js/classeurs.js, docs/js/onglets.js et docs/js/app.js.

public enum MenuCourt {
    /// Au plus `max` lignes d'une liste, dans son ordre. `presse` : plus c'est grand, plus la ligne doit se voir. Rend celles qui se voient, puis les autres.
    public static func courte<T>(_ l: [T], _ max: Int, presse: (T) -> Int = { _ in 0 }) -> (vues: [T], reste: [T]) {
        guard l.count > max else { return (l, []) }
        let rangs: [(i: Int, p: Int)] = l.enumerated().map { (i: $0.offset, p: presse($0.element)) }
        let tries = rangs.sorted { a, b in a.p == b.p ? a.i < b.i : a.p > b.p }
        let la: Set<Int> = Set(tries.prefix(Swift.max(0, max)).map { $0.i })
        var vues: [T] = [], reste: [T] = []
        for (i, x) in l.enumerated() { if la.contains(i) { vues.append(x) } else { reste.append(x) } }
        return (vues, reste)
    }
    /// « À vous » : ce qui attend la personne ou vient de finir, tant qu'elle ne l'a pas vu. Un accord demandé y reste : l'IA est arrêtée. `agent` : le passage d'un agent, resté tel quel.
    public static func aVoir(_ s: Signe?, neuf: Bool, agent: Bool) -> Bool { s == .cle || neuf && (s?.attend == true || s == .ok && !agent) }
    /// Celui qui prend la place d'un onglet fermé : le suivant, sinon celui d'avant.
    public static func releve<T>(_ l: [T], _ i: Int) -> T? { l.indices.contains(i + 1) ? l[i + 1] : i > 0 && l.indices.contains(i - 1) ? l[i - 1] : nil }
}
extension Signe {
    /// Ce qui attend une réponse ou un accord de la personne, le plus pressant d'abord.
    public static let attendent: [Signe] = [.cle, .quest, .plan, .oeil, .rate]
    public var attend: Bool { Self.attendent.contains(self) }
    /// L'ordre de ce qui doit se voir d'abord.
    public var presse: Int { switch self { case .cle: 8; case .quest, .plan: 7; case .oeil, .rate: 6; case .run: 5; case .ok: 4; case .lune, .sable: 3; default: 0 } }
    /// La couleur du point devant une discussion du menu : elle dit s'il se passe quelque chose. Rien pour une discussion au repos ou arrêtée par la personne.
    public var point: String? { switch self { case .run, .lune, .sable: "violet"; case .quest, .cle, .plan, .oeil: "orange"; case .ok: "vert"; case .rate: "rouge"; default: nil } }
    /// Un point plus pâle : le travail attend son heure ou son tour.
    public var pale: Bool { self == .lune || self == .sable }
}

/// Un anneau de la consommation : la limite la plus entamée d'un abonnement relié (demande du propriétaire : le vrai pourcentage).
public struct Anneau: Equatable, Sendable {
    public var outil: Abonnement, pc: Int
    public init(outil: Abonnement, pc: Int) { self.outil = outil; self.pc = pc }
    /// Une limite déjà terminée ne compte pas. Sans chiffre donné par l'abonnement : pas d'anneau plein, `nil`.
    public static func pris(_ l: Limites?, _ d: Date = Date()) -> Int? { guard let l = l?.l, !l.isEmpty else { return nil }; return l.filter { $0.fin.map { $0 >= d } ?? true }.map { min(100, max(0, Int($0.pc.rounded()))) }.max() ?? 0 }
    /// La part du cercle à dessiner, de 0 à 1. Le bout rond du trait dépasse : il se retire, pour que l'arc dise le vrai pourcentage. `bout` : la largeur du trait rapportée au tour.
    public static func arc(_ pc: Int, bout: Double) -> Double { pc <= 0 ? 0 : max(0.005, Double(pc) / 100 - bout) }
}

public extension Usage {
    /// Ce que pèse un échange dans une limite : les tokens relus comptent peu, ceux de la réponse beaucoup, comme dans les prix des éditeurs.
    static func pese(_ u: Tokens) -> Double { Double(u.i) + Double(u.c) * 0.1 + Double(u.w) * 1.25 + Double(u.o) * 5 }
    /// La part estimée d'une discussion dans une limite. `moi` : ses réponses depuis le début de la période ; `tout` : tout ce qui est connu de la même période. Rien si ce n'est pas sûr.
    static func part(_ l: Limites.Une, moi: Double, tout: Double, _ d: Date = Date()) -> Double? { guard l.minutes > 0, l.nom.isEmpty, moi > 0, let f = l.fin, f >= d else { return nil }; return l.pc * moi / max(moi, tout) }
    /// Le début de la période d'une limite.
    static func debut(_ l: Limites.Une) -> Date? { l.minutes > 0 ? l.fin?.addingTimeInterval(-Double(l.minutes) * 60) : nil }
}
