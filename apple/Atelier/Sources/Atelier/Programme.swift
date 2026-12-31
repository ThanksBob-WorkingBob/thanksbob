import Foundation

/// Une demande qui part toute seule à une heure choisie.
public struct Tache: Codable, Hashable, Sendable, Identifiable {
    public enum Rythme: String, Codable, CaseIterable, Sendable { case une, jour, semaine, heures }
    public var id = UUID(), projet: UUID, demande: String, rythme: Rythme, heure: Int, minute: Int, toutes: Int?, active = true, prochain: Date?, dernier: Date?
    /// Le classeur où se rangent ses passages, et son nom court.
    public var classeur: UUID?, nom: String?
    public init(projet: UUID, demande: String, rythme: Rythme, heure: Int, minute: Int, toutes: Int? = nil) { self.projet = projet; self.demande = demande; self.rythme = rythme; self.heure = heure; self.minute = minute; self.toutes = toutes }
    /// Le prochain départ après une date. « semaine » : du lundi au vendredi.
    public func suivant(apres d: Date, _ c: Calendar = .current) -> Date {
        if rythme == .heures { return d.addingTimeInterval(Double(min(168, max(1, toutes ?? 6))) * 3600) }
        var x = c.date(bySettingHour: heure, minute: minute, second: 0, of: d) ?? d
        for _ in 0..<10 where x <= d || rythme == .semaine && [1, 7].contains(c.component(.weekday, from: x)) {
            let j = c.date(byAdding: .day, value: 1, to: x) ?? x.addingTimeInterval(86400); x = c.date(bySettingHour: heure, minute: minute, second: 0, of: j) ?? j
        }
        return x
    }
    public func due(_ d: Date = Date()) -> Bool { active && prochain.map { $0 <= d } == true }
    /// Après un départ. Une tâche manquée pendant que l'application était fermée part une seule fois.
    public mutating func partie(_ d: Date = Date()) { dernier = d; if rythme == .une { active = false; prochain = nil } else { prochain = suivant(apres: d) } }
}
