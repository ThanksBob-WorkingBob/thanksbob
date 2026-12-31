import Foundation

/// La file d'attente : les messages écrits pendant que l'IA répond partent ensuite, un par un, dans l'ordre (docs/js/attente.js).
/// Elle vit le temps de l'application ouverte : rien ne part tout seul après une fermeture.
public struct FileAttente<ID: Hashable, M> {
    public static var max: Int { 20 }
    private var m: [ID: [M]] = [:], pauses: Set<ID> = []
    public init() {}
    private mutating func range(_ id: ID, _ l: [M]) { if l.isEmpty { m[id] = nil; pauses.remove(id) } else { m[id] = l } }
    public func liste(_ id: ID) -> [M] { m[id] ?? [] }
    /// `devant` : le message passe avant les autres (« Arrêter et envoyer »). Faux quand la file est pleine.
    @discardableResult public mutating func ajouter(_ id: ID, _ e: M, devant: Bool = false) -> Bool {
        var l = liste(id); guard l.count < Self.max else { return false }
        l.insert(e, at: devant ? 0 : l.count); range(id, l); return true
    }
    public func prete(_ id: ID) -> Bool { m[id] != nil && !pauses.contains(id) }
    /// Le prochain à partir : aucun si la file est vide ou en pause.
    public mutating func prendre(_ id: ID) -> M? { guard prete(id) else { return nil }; var l = liste(id); let e = l.removeFirst(); range(id, l); return e }
    /// Un message qui n'a pas pu partir reprend sa place, et la file attend.
    public mutating func remettre(_ id: ID, _ e: M) { range(id, [e] + liste(id)); pauses.insert(id) }
    @discardableResult public mutating func retirer(_ id: ID, _ i: Int) -> M? { var l = liste(id); guard l.indices.contains(i) else { return nil }; let e = l.remove(at: i); range(id, l); return e }
    public mutating func premier(_ id: ID, _ i: Int) { var l = liste(id); guard i > 0, i < l.count else { return }; l.insert(l.remove(at: i), at: 0); range(id, l) }
    /// Une panne, une question de l'IA ou un arrêt : la suite attend que la personne la relance.
    public mutating func pause(_ id: ID) { if m[id] != nil { pauses.insert(id) } }
    public mutating func reprendre(_ id: ID) { pauses.remove(id) }
    public func enPause(_ id: ID) -> Bool { pauses.contains(id) }
    public mutating func vider(_ id: ID) { range(id, []) }
}
extension FileAttente: Sendable where ID: Sendable, M: Sendable {}
