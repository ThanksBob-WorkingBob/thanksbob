import Foundation

// Ce qu'une IA branchée peut faire dans un projet : regarder, modifier, et lancer une commande si la personne l'accepte. Même travail que docs/js/outils-code.js.
// Consignes en anglais simple : ce sont des textes pour l'IA, pas pour la personne.

/// Une modification qui attend l'accord. `s` : empreinte du fichier d'avant, vide s'il n'existait pas.
/// `h` nul : le fichier sera retiré.
public struct Attente: Codable, Hashable, Sendable { public var h: String?, s: String; public init(h: String?, s: String) { self.h = h; self.s = s } }
/// Ce qu'une réponse a changé dans un fichier.
public struct Bilan: Codable, Hashable, Sendable, Identifiable { public var p: String, neuf: Bool, d: Depot.Differences, retire: Bool?; public var id: String { p }; public init(p: String, neuf: Bool, d: Depot.Differences, retire: Bool? = nil) { self.p = p; self.neuf = neuf; self.d = d; self.retire = retire } }
public struct Etape: Codable, Hashable, Sendable { public enum Genre: String, Codable, Sendable { case liste, lu, cherche, ecrit, lance, note }; public var g: Genre, t: String; /** Ce geste n'a pas marché. */ public var rate: Bool?; public init(_ g: Genre, _ t: String) { self.g = g; self.t = t } }

/// Ce que les outils demandent au projet ouvert.
public protocol Terrain: AnyObject, Sendable {
    var connus: Set<String> { get async }
    /// Texte actuel (modification en attente comprise), ou nil si le fichier n'existe pas.
    func contenu(_ p: String) async throws -> String?
    /// Garde ou écrit un nouveau texte (nil : retire le fichier). Rend vrai si c'est déjà sur le disque.
    func poser(_ p: String, _ h: String?) async throws -> Bool
    func chercher(_ t: String) async throws -> [Trouve]
    /// nil : la personne a refusé.
    func lancer(_ c: String) async throws -> Sortie?
    var enAttente: Bool { get async }
}

public final class OutilsCode: @unchecked Sendable {
    let terrain: Terrain, etape: @Sendable (Etape) -> Void
    private var avant: [(p: String, h: String?)] = []
    public init(_ t: Terrain, etape: @escaping @Sendable (Etape) -> Void) { terrain = t; self.etape = etape }

    private static let chemin = (nom: "chemin", type: "string", dit: "Path from the project root.")
    public static let liste: [OutilIA] = [
        OutilIA(nom: "lister", dit: "List the files of the project whose path contains a text (empty text: all files).", valeurs: [("texte", "string", "Part of a path, or an empty string.")], voulues: ["texte"]),
        OutilIA(nom: "lire", dit: "Read a file of the project. Read a file before changing it.", valeurs: [chemin, ("debut", "integer", "First line, from 1 (optional)."), ("fin", "integer", "Last line (optional).")], voulues: ["chemin"]),
        OutilIA(nom: "chercher", dit: "Search a text in all the files of the project (case-insensitive, not a regular expression). Returns path:line: text.", valeurs: [("texte", "string", "Text to find.")], voulues: ["texte"]),
        OutilIA(nom: "modifier", dit: "Replace one passage of a file. \"avant\" must be copied exactly from the file and appear only once.", valeurs: [chemin, ("avant", "string", "Exact current passage."), ("apres", "string", "New passage.")], voulues: ["chemin", "avant", "apres"]),
        OutilIA(nom: "ecrire", dit: "Create a file, or replace a whole file. Give the full content.", valeurs: [chemin, ("contenu", "string", "Full content.")], voulues: ["chemin", "contenu"]),
        OutilIA(nom: "retirer", dit: "Remove one file of the project, only when the request needs it.", valeurs: [chemin], voulues: ["chemin"]),
        OutilIA(nom: "lancer", dit: "Run one shell command in the project folder, for example its tests. The person sees it and must accept it. Never use it to read secrets or to publish anything.", valeurs: [("commande", "string", "The command.")], voulues: ["commande"]),
    ]

    /// Ce qui ne change rien : les modes question et plan n'ont que ces outils.
    public static let lecture: [OutilIA] = liste.filter { ["lister", "lire", "chercher"].contains($0.nom) }

    private func cible(_ a: J) async throws -> String {
        guard let p = Depot.chemin(a["chemin"]?.string ?? "", await terrain.connus) else { throw Panne("This path is not possible.") }
        if Depot.secret(p) { throw Panne("This file may hold secrets: it is never shown to an AI.") }
        return p
    }
    private func poser(_ p: String, _ a: String?, _ h: String?) async throws -> String {
        let fait = try await terrain.poser(p, h)
        if !avant.contains(where: { $0.p == p }) { avant.append((p, a)) }
        let d = Depot.differences(a, h, max: 0); etape(Etape(.ecrit, p + (a == nil || h == nil ? "" : " +\(d.plus) −\(d.moins)")))
        return fait ? "Done, written on disk." : "Done. The change waits for the approval of the person: it is not on disk yet."
    }

    /// Une modification demandée par un outil d'abonnement : le chemin est déjà le bon. Faux : le fichier avait déjà ce texte.
    public func garder(_ p: String, _ h: String) async throws -> Bool {
        if Depot.secret(p) { throw Panne(Accords.secret) }; let t = try await terrain.contenu(p); guard t != h else { return false }; _ = try await poser(p, t, h); return true
    }

    @Sendable public func executer(_ nom: String, _ a: J) async throws -> String {
        let absent = Panne("This file does not exist.")
        switch nom {
        case "lister":
            let q = a["texte"]?.string ?? "", l = await terrain.connus.filter { q.isEmpty || $0.localizedCaseInsensitiveContains(q) }.sorted()
            etape(Etape(.liste, q)); return l.isEmpty ? "No file." : l.prefix(500).joined(separator: "\n") + (l.count > 500 ? "\n… \(l.count - 500) more" : "")
        case "lire":
            let p = try await cible(a); guard let t = try await terrain.contenu(p) else { throw absent }
            etape(Etape(.lu, p))
            let l = t.components(separatedBy: "\n"), d = min(l.count, max(1, a["debut"]?.int ?? 1)), f = a["fin"]?.int ?? 0
            let r = l[(d - 1)..<(f >= d ? min(f, l.count) : l.count)].joined(separator: "\n")
            return r.count > 60000 ? r.prefix(60000) + "\n[cut: \(l.count) lines in all, use debut and fin]" : r
        case "chercher":
            let q = a["texte"]?.string ?? ""; etape(Etape(.cherche, q))
            let l = try await terrain.chercher(q).filter { !Depot.secret($0.p) }
            return l.isEmpty ? "Nothing found." : l.map { "\($0.p):\($0.n): \($0.t)" }.joined(separator: "\n")
        case "modifier":
            let p = try await cible(a); guard let t = try await terrain.contenu(p) else { throw absent }
            let un = { (x: String) in x.replacingOccurrences(of: "\r\n", with: "\n") }, h = un(t), x = un(a["avant"]?.string ?? "")
            guard !x.isEmpty, h.range(of: x, options: .literal) != nil else { throw Panne("\"avant\" was not found. Read the file again and copy the passage exactly.") }
            guard let i = Depot.seul(x, dans: h) else { throw Panne("\"avant\" appears several times. Give a longer passage.") }
            let n = h.replacingCharacters(in: i, with: un(a["apres"]?.string ?? ""))
            return try await poser(p, t, t.contains("\r\n") ? n.replacingOccurrences(of: "\n", with: "\r\n") : n)
        case "ecrire":
            let p = try await cible(a), t = try await terrain.contenu(p), h = a["contenu"]?.string ?? ""
            return t == h ? "Already the same." : try await poser(p, t, h)
        case "retirer":
            let p = try await cible(a); guard let t = try await terrain.contenu(p) else { throw absent }
            return try await poser(p, t, nil)
        case "lancer":
            let c = a["commande"]?.string ?? ""; etape(Etape(.lance, c))
            guard let r = try await terrain.lancer(c) else { return "The person refused this command. Do not ask again." }
            return (await terrain.enAttente ? "Warning: your changes are not on disk yet, this ran on the old files.\n" : "") + (r.fin.map { "Exit code \($0)" } ?? "Still running after two minutes.") + "\n" + (r.t.count > 20000 ? "…" + r.t.suffix(20000) : r.t)
        default: throw Panne("Unknown tool.")
        }
    }
    /// Ce qui a changé pendant cette réponse, ligne par ligne.
    public func bilan() async -> [Bilan] {
        var l: [Bilan] = []
        for (p, a) in avant { do { let h = try await terrain.contenu(p); if h != a { l.append(Bilan(p: p, neuf: a == nil, d: Depot.differences(a, h), retire: h == nil ? true : nil)) } } catch { continue } }
        return l
    }
}
