import Foundation

/// Une demande qui part toute seule à une heure choisie.
public struct Tache: Codable, Hashable, Sendable, Identifiable {
    public enum Rythme: String, Codable, CaseIterable, Sendable { case une, jour, semaine, hebdo, heures, main, pr, mail }
    public var id = UUID(), projet: UUID, demande: String, rythme: Rythme, heure: Int, minute: Int, toutes: Int?, active = true, prochain: Date?, dernier: Date?
    /// Le jour de « hebdo » : 0 pour dimanche. « main » : seulement quand la personne la lance.
    public var jour: Int?
    /// Chaque départ travaille dans un worktree neuf.
    public var copie: Bool?
    /// Son nom, ou le début de sa demande.
    public var titre: String { nom.flatMap { $0.isEmpty ? nil : $0 } ?? String(demande.replacingOccurrences(of: "\n", with: " ").prefix(50)) }
    /// Le classeur où se rangent ses passages, et son nom court.
    public var classeur: UUID?, nom: String?
    // Facultatifs : un agent d'avant la 7.3 ne les a pas.
    /// Son IA (vide : celle de la personne), ses skills, et ses règles par outil.
    public var ia: String?, skills: [String]?, regles: ReglesAgent?
    /// « pr » : le dépôt GitHub suivi, depuis quand, le plus grand numéro vu, et celles qui attendent leur départ. « mail » : la boîte, les mots cherchés, ceux déjà vus et ceux qui attendent.
    public var depot: String?, suiviDepuis: Date?, prVue: Int?, prFile: [Int]?, boite: String?, mots: String?, mailsVus: [String]?, mailsFile: [MailArrive]?
    /// Son schéma, si c'est un flux.
    public var flux: FluxAgent?
    /// La version en service, les trente dernières, et une ligne par lancement.
    public var v: Int?, versions: [VersionAgent]?, lancements: [LigneLancement]?
    public init(projet: UUID, demande: String, rythme: Rythme, heure: Int, minute: Int, toutes: Int? = nil) { self.projet = projet; self.demande = demande; self.rythme = rythme; self.heure = heure; self.minute = minute; self.toutes = toutes }
    /// Le prochain départ après une date. « semaine » : du lundi au vendredi. « main », « pr » et « mail » : jamais à l'heure.
    public func suivant(apres d: Date, _ c: Calendar = .current) -> Date? {
        if [.main, .pr, .mail].contains(rythme) { return nil }
        if rythme == .heures { return d.addingTimeInterval(Double(min(168, max(1, toutes ?? 6))) * 3600) }
        var x = c.date(bySettingHour: heure, minute: minute, second: 0, of: d) ?? d
        for _ in 0..<10 where x <= d || rythme == .semaine && [1, 7].contains(c.component(.weekday, from: x)) || rythme == .hebdo && c.component(.weekday, from: x) != (jour ?? 1) + 1 {
            let j = c.date(byAdding: .day, value: 1, to: x) ?? x.addingTimeInterval(86400); x = c.date(bySettingHour: heure, minute: minute, second: 0, of: j) ?? j
        }
        return x
    }
    public func due(_ d: Date = Date()) -> Bool { active && prochain.map { $0 <= d } == true }
    /// Après un départ. Une tâche manquée pendant que l'application était fermée part une seule fois.
    public mutating func partie(_ d: Date = Date()) { dernier = d; if rythme == .une { active = false; prochain = nil } else { prochain = suivant(apres: d) } }
}

// MARK: Les agents demandés dans une discussion
// Un agent est une tâche programmée. L'IA propose, la personne crée : rien n'est enregistré ni lancé sans un clic. Même travail que docs/js/taches.js.

public enum Agents {
    /// Ce qu'une réponse propose : un agent à créer (`message`), ou à lancer s'il existe déjà (`lance`).
    public struct Propose: Codable, Hashable, Sendable { public var nom: String, message = "", rythme = Tache.Rythme.main, heure = 9, minute = 0, jour = 1, toutes = 6; public var lance: Bool?; /** L'agent créé depuis cette carte. */ public var cree: UUID?; public init(nom: String) { self.nom = nom } }
    private static let jours = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"], quand: [String: Tache.Rythme] = ["hours": .heures, "day": .jour, "weekdays": .semaine, "week": .hebdo, "demand": .main]
    static func net(_ t: String) -> String { R(#"\s+"#).remplacer(t.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: Locale(identifier: "fr")).precomposedStringWithCanonicalMapping.replacingOccurrences(of: "’", with: " ").replacingOccurrences(of: "'", with: " "), par: " ").trimmingCharacters(in: .whitespaces) }
    /// Le nom d'un agent dans le menu « / » : « Veille Claude » donne veille-claude.
    public static func court(_ n: String) -> String { String(R(#"^-+|-+$"#).remplacer(R(#"[^\p{L}\p{N}]+"#).remplacer(net(n), par: "-"), par: "").prefix(40)) }
    private static let parle = R(#"\bagents?\b|\bagentes?\b|エージェント|에이전트|planifi|\bprogramm|automatis|automatiq|automat|\brappel|\b(tous|toutes) les\b|\bchaque\b|hebdo|quotidien|mensuel|schedul|\bevery\b|\beach (day|week|morning|month)|\b(dai|week|month|hour)ly\b|\bremind|recurr|\bcron\b|\bjede[nrs]?\b|taglich|wochentlich|stundlich|geplant|erinner|\bcada\b|\btodos los\b|\btodas las\b|diari[oa]|semanal|recuerd|毎|定期|スケジュール|予約|매일|매주|매시|예약|정기"#)
    /// La demande parle-t-elle d'un agent ou d'un travail qui revient ? Alors seulement, l'IA apprend que Working Bob sait le faire.
    public static func concerne(_ t: String) -> Bool { let n = net(t); return parle.trouve(n) || parle.trouve(t) }
    /// Ce que l'IA doit savoir. Des faits : elle propose, la personne crée d'un clic.
    public static func consigne(_ noms: [String]) -> String {
        "\n\n[Working Bob, about agents and recurring work. The app itself can run a request again, in a new discussion, on a schedule or when the person launches it, with any AI. It runs on this computer while Working Bob is open; a run missed while it was closed starts at the next opening. An answer proposes one with this block:\n```agent\n{\"name\":\"Short name\",\"message\":\"The whole request to run each time, without the schedule\",\"every\":\"week\",\"day\":\"monday\",\"time\":\"09:00\"}\n```\n\"every\" is \"hours\" (with \"hours\", 1 to 168), \"day\", \"weekdays\", \"week\" (with \"day\") or \"demand\" (only when the person launches it). The app shows the block as a card with a button: nothing exists until the person clicks. {\"run\":\"Name\"} in the same block proposes to launch an existing one now. Existing agents: \(noms.isEmpty ? "none" : noms.prefix(30).map { J.texte($0).ecrit }.joined(separator: ", ")). The schedulers of other services are separate: what they create does not appear here.]"
    }
    private static func un(_ x: J) -> Propose? {
        let espaces = { (t: String) in t.trimmingCharacters(in: .whitespacesAndNewlines) }
        if let n = x["run"]?.string.map(espaces), !n.isEmpty { var p = Propose(nom: String(n.prefix(80))); p.lance = true; return p }
        guard let n = x["name"]?.string.map(espaces), let m = x["message"]?.string.map(espaces), !n.isEmpty, !m.isEmpty, let q = quand[x["every"]?.string ?? ""] else { return nil }
        var p = Propose(nom: String(R(#"\s+"#).remplacer(n, par: " ").prefix(80))); p.message = String(m.prefix(4000)); p.rythme = q
        if let h = R(#"^([01]?\d|2[0-3]):([0-5]\d)$"#).parts(x["time"]?.string ?? "") { p.heure = Int(h[1]) ?? 9; p.minute = Int(h[2]) ?? 0 }
        p.jour = jours.firstIndex(of: (x["day"]?.string ?? "").lowercased()) ?? 1; p.toutes = min(168, max(1, x["hours"]?.int ?? 6)); return p
    }
    private static let blocs = R(#"^[ \t]*```agent[ \t]*\r?\n([\s\S]*?)\r?\n?[ \t]*```[ \t]*$"#, [.anchorsMatchLines]), enCours = R(#"^[ \t]*```agent[ \t]*(\r?\n[\s\S]*?(^[ \t]*```[ \t]*$|\z)|\z)"#, [.anchorsMatchLines])
    /// Les agents proposés dans une réponse, et la réponse sans eux. Un bloc mal écrit reste du texte.
    public static func lire(_ texte: String) -> (t: String, l: [Propose]) {
        var t = texte, l: [Propose] = []
        for m in blocs.tous(texte) { guard let d = J.lire(m[1]) else { continue }; let x = (d.array ?? [d]).map(un); guard !x.isEmpty, x.allSatisfy({ $0 != nil }) else { continue }; l += x.compactMap { $0 }; t = t.replacingOccurrences(of: m[0], with: "") }
        return l.isEmpty ? (texte, []) : (R(#"\n{3,}"#).remplacer(t, par: "\n\n").trimmingCharacters(in: .whitespacesAndNewlines), Array(l.prefix(5)))
    }
    /// Pendant que la réponse s'écrit, le bloc ne se montre pas.
    public static func sans(_ t: String) -> String { t.contains("```agent") ? R(#"\s+\z"#).remplacer(enCours.remplacer(t, par: ""), par: "") : t }
    public static func nomme(_ l: [Tache], _ n: String) -> Tache? { l.first { $0.nom.map(net) == net(n) } ?? (court(n).isEmpty ? nil : l.first { $0.nom.map(court) == court(n) }) }
    /// « /agent-veille » ou « lance l'agent veille » : l'agent, sinon rien. Un nom inconnu reste une demande comme une autre.
    public static func aLancer(_ t: String, _ l: [Tache]) -> Tache? {
        if let c = R(#"^/agent-(\S+)$"#).parts(t.trimmingCharacters(in: .whitespacesAndNewlines)) { return l.first { $0.nom.map(court) == c[1].lowercased() } }
        guard let m = R(#"^(?:lance|lancer|relance|demarre|execute|run|start|launch|starte|starten|lanza|ejecuta|inicia)(?: moi)? (?:l |le |mon |the |my |den |meinen |el |mi )?agente?n? (.+?)[ .!]*$"#).parts(net(t)) else { return nil }
        return nomme(l, m[1].trimmingCharacters(in: CharacterSet(charactersIn: "«»\"“” ")))
    }
}
