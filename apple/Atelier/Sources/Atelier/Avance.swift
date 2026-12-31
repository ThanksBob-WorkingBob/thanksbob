import Foundation

// Les étapes du travail, annoncées par l'IA elle-même : une carte au-dessus de la saisie dès qu'il y en a plusieurs (demande du propriétaire). Même travail que docs/js/avance.js.
// Claude Code et Codex tiennent leur liste eux-mêmes ; une IA à clé reçoit un outil pour la montrer, sans y être obligée.

public struct EtapePlan: Codable, Hashable, Sendable {
    /// `retiree` : elle ne compte plus, mais garde son rang.
    public enum Etat: String, Codable, Sendable { case venir = "v", cours = "c", faite = "f", ratee = "r", retiree = "x" }
    public var t: String, e: Etat
    public init(_ t: String, _ e: Etat) { self.t = t; self.e = e }
}

public enum Avance {
    public static let max = 30
    /// Un changement : la liste entière, une étape de plus, ou une étape (son rang depuis 1) qui change.
    public enum Changement: Equatable, Sendable { case tout([EtapePlan]), plus(String), etat(Int, String, String) }
    private static func net(_ t: String?) -> String { String((t ?? "").split(whereSeparator: \.isWhitespace).joined(separator: " ").prefix(200)) }
    static func etat(_ e: String?) -> EtapePlan.Etat {
        switch e { case "in_progress", "doing": .cours; case "completed", "done": .faite; case "failed": .ratee; case "cancelled", "deleted": .retiree; default: .venir }
    }
    /// L'outil donné à une IA à clé. Un fait, pas une demande : elle s'en sert si elle veut.
    public static let outil = OutilIA(nom: "etapes", dit: "Shows the person the list of the steps of the work, with the state of each, above the place where they write. Each call replaces the whole list.",
        schema: ["type": "object", "properties": ["etapes": ["type": "array", "description": "All the steps, in order.", "items": ["type": "object", "properties": ["texte": ["type": "string", "description": "The step, in a few words, in the language of the person."], "etat": ["type": "string", "enum": ["todo", "doing", "done", "failed"]]], "required": ["texte", "etat"], "additionalProperties": false]]], "required": ["etapes"], "additionalProperties": false])
    /// Une liste venue d'une IA, quelle que soit sa forme.
    public static func liste(_ j: J?) -> [EtapePlan] {
        Array((j?.array ?? []).compactMap { x in
            let t = net(["texte", "content", "text", "subject"].lazy.compactMap { x[$0]?.string }.first); return t.isEmpty ? nil : EtapePlan(t, x["completed"] == true ? .faite : etat(x["etat"]?.string ?? x["status"]?.string))
        }.prefix(max))
    }
    public static func avancer(_ l: [EtapePlan], _ c: Changement) -> [EtapePlan] {
        var r = l
        switch c {
        case .tout(let n): return n
        case .plus(let t): let t = net(t); if !t.isEmpty, r.count < max { r.append(EtapePlan(t, .venir)) }
        case .etat(let i, let e, let t): if r.indices.contains(i - 1) { if !e.isEmpty { r[i - 1].e = etat(e) }; let t = net(t); if !t.isEmpty { r[i - 1].t = t } }
        }
        return r
    }
    public static func vues(_ l: [EtapePlan]) -> [EtapePlan] { l.filter { $0.e != .retiree } }
    /// La réponse est finie : plus rien n'est « en cours ». Sur une panne, l'étape en cours a raté ; sinon elle reste à faire.
    public static func finir(_ l: [EtapePlan], panne: Bool) -> [EtapePlan] { l.map { $0.e == .cours ? EtapePlan($0.t, panne ? .ratee : .venir) : $0 } }
    /// La carte ne sert que s'il y a plusieurs étapes, et tant que l'IA travaille ou qu'il en reste.
    public static func aMontrer(_ l: [EtapePlan], occupe: Bool) -> Bool { let v = vues(l); return v.count > 1 && (occupe || v.contains { $0.e != .faite }) }

    // MARK: La liste que Claude Code et Codex tiennent eux-mêmes

    static let outils: Set<String> = ["TodoWrite", "TaskCreate", "TaskUpdate", "TaskList", "TaskGet"]
    static func deClaude(_ nom: String, _ e: J) -> Changement? {
        switch nom {
        case "TodoWrite": return e["todos"]?.array == nil ? nil : .tout(liste(e["todos"]))
        case "TaskCreate": let t = net(e["subject"]?.string); return t.isEmpty ? nil : .plus(t)
        case "TaskUpdate": guard let i = e["taskId"]?.int ?? e["taskId"]?.string.flatMap({ Int($0) }) else { return nil }; return .etat(i, e["status"]?.string ?? "", net(e["subject"]?.string))
        default: return nil
        }
    }
    /// Codex ne dit que « faite » ou non : la première qui reste est celle en cours.
    static func deCodex(_ l: J?) -> Changement? {
        guard l?.array != nil else { return nil }; var r = liste(l); if let i = r.firstIndex(where: { $0.e != .faite }) { r[i].e = .cours }; return .tout(r)
    }
}
