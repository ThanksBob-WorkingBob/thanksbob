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
    /// Change un message sans le déplacer.
    public mutating func modifier(_ id: ID, _ i: Int, _ f: (inout M) -> Void) { guard m[id]?.indices.contains(i) == true else { return }; f(&m[id]![i]) }
    public mutating func premier(_ id: ID, _ i: Int) { var l = liste(id); guard i > 0, i < l.count else { return }; l.insert(l.remove(at: i), at: 0); range(id, l) }
    /// Une panne, une question de l'IA ou un arrêt : la suite attend que la personne la relance.
    public mutating func pause(_ id: ID) { if m[id] != nil { pauses.insert(id) } }
    public mutating func reprendre(_ id: ID) { pauses.remove(id) }
    public func enPause(_ id: ID) -> Bool { pauses.contains(id) }
    public mutating func vider(_ id: ID) { range(id, []) }
}
extension FileAttente: Sendable where ID: Sendable, M: Sendable {}

/// Dès qu'un message attend, une deuxième IA le prépare : elle lit, cherche et réfléchit, sans rien modifier. Ses notes partent avec lui vers l'IA de la discussion, qui seule modifie les fichiers (docs/js/attente.js).
public struct Preparation: Hashable, Sendable {
    /// `sans` : ce message part tel quel.
    public enum Etat: Sendable { case cours, fait, rate, sans }
    public var etat: Etat, t: String, ia: String?
    /// Sa copie de la discussion, le temps qu'elle travaille.
    public var fil: UUID?
    public init(_ etat: Etat, t: String = "", ia: String? = nil, fil: UUID? = nil) { self.etat = etat; self.t = t; self.ia = ia; self.fil = fil }
    public static let max = 6000
    /// Ce que la deuxième IA apprend de sa situation : des faits, rien d'autre. Le même texte que sur PC.
    public static let consigne = "Queued message. The person wrote the last message while another AI was still answering in this discussion; the answer just above it may be unfinished. That other AI handles the message as soon as it is free, and it alone changes files. Here nothing is changed and no command that changes anything is run: the app refuses it. Reading and searching work. What is written here is shown to the person right away, then handed to the other AI together with the message."
    /// Ce que l'IA de la discussion reçoit avec le message.
    public static func remise(_ t: String?) -> String {
        let x = (t ?? "").trimmingCharacters(in: .whitespacesAndNewlines); return x.isEmpty ? "" : "\n\n[Working Bob: while this message waited, another AI prepared it without changing anything. Its notes:]\n" + x.prefix(max)
    }
    /// La première ligne utile des notes.
    public static func apercu(_ t: String) -> String {
        for l in t.components(separatedBy: "\n") {
            let x = l.replacingOccurrences(of: #"^[#>*\-\s]+"#, with: "", options: .regularExpression).replacingOccurrences(of: "[*_`]", with: "", options: .regularExpression).trimmingCharacters(in: .whitespacesAndNewlines)
            if !x.isEmpty { return String(x.prefix(160)) }
        }
        return ""
    }
    /// Le prochain message à préparer : le premier qui ne l'est pas, une préparation à la fois.
    public static func aPreparer(_ l: [Preparation?]) -> Int? { l.contains { $0?.etat == .cours } ? nil : l.firstIndex { $0 == nil } }
    /// Un message part quand sa préparation est finie, ou n'a pas pu se faire.
    public static func peutPartir(_ p: Preparation?) -> Bool { p?.etat != .cours }
}
