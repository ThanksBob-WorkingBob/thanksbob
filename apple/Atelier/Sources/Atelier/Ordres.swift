import Foundation

// « Bob, nouvelle session dans le dépôt boutique sur la branche main » : ce que la voix peut commander. Même travail que docs/js/ordres-voix.js.
// Une commande commence toujours par « Bob » : le reste d'un yap est du texte.
// La voix ne donne jamais d'accord : accepter, écrire, supprimer ou envoyer sur GitHub reste un clic.

public enum Ordre: Equatable, Sendable {
    public enum Page: String, Sendable { case reglages, pr, tickets, usage, navigateur, fichiers, modifications, terminal, ia, accueil }
    public enum Geste: String, Sendable { case cote, relire, plusieurs, suivante, precedente, arreter }
    case projet, accord, neuve(depot: String, branche: String), depot(String, branche: String), ajoute(String), branche(String, neuve: Bool), fil(String), ia(String), page(Page), plan, question, agent, faire(Geste), envoie, efface, retour, aide, lanceAgent(String), agentNeuf

    // MARK: Les mots

    static func plat(_ t: String) -> String { net(t.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: Locale(identifier: "fr_FR")).lowercased().replacingOccurrences(of: "[’']", with: " ", options: .regularExpression)) }
    private static func net(_ t: String) -> String { t.replacingOccurrences(of: "\\s+", with: " ", options: .regularExpression).trimmingCharacters(in: .whitespaces) }
    private static func serre(_ t: String) -> String { plat(t).replacingOccurrences(of: "\\b(slash|barre oblique|tiret|dash|underscore|point)\\b", with: "", options: .regularExpression).filter { $0.isLetter || $0.isNumber } }
    private static func ecart(_ a: [Character], _ b: [Character]) -> Int {
        var l = Array(0...b.count)
        for i in 0..<a.count { var m = [i + 1]; for j in 0..<b.count { m.append(min(l[j + 1] + 1, m[j] + 1, l[j] + (a[i] == b[j] ? 0 : 1))) }; l = m }
        return l[b.count]
    }
    /// Le nom le plus proche de ce qui a été dit. Un nom entendu de travers est accepté à un tiers de lettres près.
    public static func proche<T>(_ dit: String, _ l: [(nom: String, valeur: T)]) -> T? {
        let q = serre(dit); guard !q.isEmpty else { return nil }; var m: T?, s0 = 0.34
        for (n, v) in l {
            for x in Set([serre(n), serre(n.split(separator: "/").last.map(String.init) ?? "")]) where !x.isEmpty {
                let s: Double
                if x == q { s = 0 } else if x.hasPrefix(q), q.count > 2 { s = 0.08 } else if x.contains(q), q.count > 3 { s = 0.15 } else if q.contains(x), x.count > 3 { s = 0.25 } else { s = Double(ecart(Array(q), Array(x))) / Double(max(q.count, x.count)) }
                if s < s0 { s0 = s; m = v }
            }
        }
        return m
    }
    /// Un nom de branche dicté : « feature slash paiement tiret deux » donne feature/paiement-deux.
    public static func nomBranche(_ t: String) -> String {
        var r = plat(t)
        for (a, b) in [("\\s*\\b(slash|barre oblique)\\b\\s*", "/"), ("\\s*\\b(tiret|dash)\\b\\s*", "-"), ("\\s*\\bunderscore\\b\\s*", "_"), ("[.!?,;:]+$", ""), ("\\s+", "-"), ("[^A-Za-z0-9_./-]", ""), ("^[-./]+|[-./]+$", "")] { r = r.replacingOccurrences(of: a, with: b, options: .regularExpression) }
        return String(r.prefix(80))
    }

    private static let S = "(?:session|discussion|conversation|travail|tache|chat|task|thread|sitzung|unterhaltung|sesion|conversacion)", PR = "(?:projet|project|projekt|proyecto)s?", P = "(?:repo(?:sitory|sitorio)?|depot|dossier|folder|ordner|carpeta)", B = "(?:branche|branch|zweig|rama)"
    private static let LE = "(?:l |le |la |les |un |une |du |de la |the |a |an |ein |eine |einen |una |uno |los |las |the |my |mon |ma |mes |das |dem |den |der |die |el |en |mi )*"
    private static let pages: [(Page, String)] = [(.reglages, "parametres|reglages|settings|preferences|einstellungen|ajustes|configuracion"), (.pr, "pull requests?|demandes de fusion|prs?"), (.tickets, "tickets?|issues?"), (.usage, "utilisation|usage|consommation|nutzung|uso"), (.navigateur, "navigateur|browser|navegador"), (.fichiers, "fichiers|files|dateien|archivos"), (.modifications, "modifications|changements|changes|anderungen|cambios"), (.terminal, "terminal|terminale"), (.ia, "liste des ia|ia|modeles?|models?|modelle|modelos?"), (.accueil, "accueil|home|startseite|inicio")]
    private static func re(_ m: String, _ q: String) -> [String]? { R("^(?:" + m + ")$", []).groupes(q).map { $0.map { ($0 ?? "").trimmingCharacters(in: .whitespaces) } } }
    private static func est(_ m: String, _ q: String) -> Bool { R(m, []).trouve(q) }

    /// Ce que la phrase commande, ou nil si elle n'en est pas une.
    public static func lire(_ t: String) -> Ordre? {
        let p = plat(t).replacingOccurrences(of: "-(toi|moi|tu|vous|nous|la|le|les)\\b", with: " $1", options: .regularExpression)
        guard let m = re("(?:(?:ok|okay|dis|hey|he|eh|salut|hola|hallo)[ ,]+)?bobb?[ ,.:!]+(.+)", p) else { return nil }
        var q = m[1]
        for (a, b) in [("[.!?。]+$", ""), (",", " "), ("^(s il te plait|s il vous plait|peux tu|pouvez vous|tu peux|please|can you|could you|bitte|por favor) ", ""), (" (s il te plait|s il vous plait|please|bitte|por favor)$", "")] { q = q.replacingOccurrences(of: a, with: b, options: .regularExpression) }
        q = net(q)
        // Un projet n'est pas un dépôt : le mot est gardé pour une fonction à venir, et Bob le dit au lieu de se tromper.
        let V = "(?:va|vas|passe|change|choisis|prends|ouvre|ouvrir|cree|creer|ajoute|ajouter|create|new|add|open|go|switch|use|erstelle|fuge|offne|wechsle|nimm|crea|anade|agrega|abre|cambia|usa|ve)", D = "(?:dans|sur|a|de|avec|to|in|on|im|zu|zum|auf|en)", N = "(?:nouveau |new |neues |nuevo )?"
        if re("(?:\(V)(?: \(D))? )?\(LE)\(N)\(PR)(?: .+)?", q) != nil || re("(?:[a-z]+ ){0,4}\(S) \(D) \(LE)\(PR) .+", q) != nil { return .projet }
        if est("^(accepte|valide|approuve|ecris dans|enregistre|supprime|efface la (discussion|session)|fusionne|publie|accept|approve|confirm|write to|save|delete|merge|publish|akzeptier|bestatig|losch|speicher|acepta|confirma|elimina|guarda)", q) { return .accord }
        if est("nouvel|nouveau|new|neue|nuev|cree|create|erstelle|crea|lance|start|demarre|commence|inicia", q), let x = re("(?:(?:cree|creer|ouvre|ouvrir|lance|lancer|demarre|commence|fais|create|open|start|make|erstelle|offne|starte|crea|abre|inicia) )?\(LE)(?:nouvelle |nouveau |autre |new |neue |nueva |nuevo )?\(S)(?: (?:dans|sur|avec|in|on|with|im|auf|en|con) \(LE)(?:\(P) )?(.+?))?(?: (?:sur|avec|et|on|with|auf|mit|en|con) \(LE)\(B) (.+))?", q) {
            if let b = re("(?:branche|branch|zweig|rama) (.+)", x[1]) { return .neuve(depot: "", branche: b[1]) }; return .neuve(depot: x[1], branche: x[2])
        }
        // Un agent a été écrit par la personne : le lancer à la voix envoie son message, rien de plus.
        if re("(?:(?:ouvre|montre|affiche|open|show|zeige|offne|abre|muestra) )?(?:mes |les |my |the |meine |die |mis |los )?agente?[ns]", q) != nil { return .lanceAgent("") }
        if re("(?:cree|creer|ajoute|nouvel|new|create|add|neuer|neuen|erstelle|nuevo|crea)(?: (?:un|an|a|einen|ein|nouvel|new|neuen|nuevo))* agente?n?", q) != nil { return .agentNeuf }
        if let x = re("(?:lance|lancer|relance|demarre|execute|run|start|launch|starte|lanza|ejecuta|inicia) (?:l |le |mon |un |the |my |an |den |meinen |einen |el |mi )?agente?n?(?: (.+))?", q) { return .lanceAgent(x[1]) }
        // Les modes et les écrans : ils ne changent aucun fichier.
        if let x = re("(?:(?:passe|mets toi|mets|va|active|allume|switch|go|use|turn on|wechsle|cambia|pasa)(?: (?:en|au|sur|to|in|into|zu|a|al))? )?(?:le |the |den |el )?(?:mode? (plan|question|agent|normal)|(plan|question|ask|agent|normal|frage|fragen|pregunta) mod(?:e|us)|modus (plan|frage|agent)|modo (plan|pregunta|agente))", q) { let v = x.dropFirst().first { !$0.isEmpty } ?? ""; return v == "plan" ? .plan : v.hasPrefix("agent") || v == "normal" ? .agent : .question }
        if re("(?:(?:ouvre|montre|mets|affiche|passe|open|show|zeige|muestra)(?: \\S+){0,3} )?(?:cote a cote|side by side|nebeneinander|lado a lado)", q) != nil { return .faire(.cote) }
        if re("(?:relis|relire|montre moi|review|prufe|revisa)(?: (?:les|the|die|los))? (?:modifications|changements|passages|changes|anderungen|cambios)", q) != nil { return .faire(.relire) }
        if re("(?:(?:demande a|lance|utilise|ask|use|frag|pregunta a) )?(?:plusieurs|several|mehrere|varias) (?:ia|ias|ais?|kis?)", q) != nil { return .faire(.plusieurs) }
        if let x = re("(?:cree|creer|nouvelle|nouveau|create|new|erstelle|neue|neuer|crea|nueva) \(LE)(?:nouvelle |new |neue |neuen |nueva )?\(B)(?: (?:nommee|appelee|qui s appelle|called|named|namens|llamada))? (.+)", q) { return .branche(x[1], neuve: true) }
        if let x = re("(?:va|vas|passe|change|bascule|choisis|prends|mets toi|ouvre|switch|go|use|open|checkout|wechsle|nimm|cambia|usa|ve)(?: (?:sur|a|de|to|auf|zu|zur|zum))? \(LE)\(B) (.+)", q) ?? re("\(B) (.+)", q) { return .branche(x[1], neuve: false) }
        if let x = re("(?:ajoute|ajouter|add|fuge|anade|agrega) \(LE)\(P) (.+?)(?: (?:a|to|zu|hinzu)\\b.*)?", q) { return .ajoute(x[1]) }
        if let x = re("(?:va|vas|passe|change|choisis|prends|ouvre|ouvrir|switch|go|use|open|wechsle|offne|nimm|cambia|usa|abre|ve)(?: (?:dans|sur|a|de|to|in|zu|zum|auf))? \(LE)\(P) (?:pour |vers |to )?(.+?)(?: (?:et|sur|avec|and|on|with|und|auf|y|en|con) \(LE)\(B) (.+))?", q) { return .depot(x[1], branche: x[2]) }
        if let x = re("\(P) (.+)", q) { return .depot(x[1], branche: "") }
        if re("(?:va a )?\(LE)\(S) (?:suivante|suivant|next|siguiente|nachste)|(?:next|nachste|siguiente) \(S)", q) != nil { return .faire(.suivante) }
        if re("(?:va a )?\(LE)\(S) (?:precedente|precedent|anterior)|(?:previous|vorherige) \(S)", q) != nil { return .faire(.precedente) }
        if let x = re("(?:va|vas|ouvre|ouvrir|reprends|montre|open|go|resume|show|offne|zeige|abre|ve)(?: (?:dans|sur|a|to|in|zu))? \(LE)\(S) (.+)", q) { return .fil(x[1]) }
        if re("envoie|envoyer|envoie (?:le message|ca|la demande)|send|send (?:it|the message)|senden|absenden|enviar|envia|envialo", q) != nil { return .envoie }
        if re("efface|efface (?:tout|le texte|le message)|clear|clear (?:it|the text)|text loschen|borra|borrar", q) != nil { return .efface }
        if re("arrete|arrete toi|stop|stopp|para|detente", q) != nil { return .faire(.arreter) }
        if re("retour|reviens|retourne en arriere|reviens en arriere|go back|back|zuruck|volver|atras", q) != nil { return .retour }
        if re("aide|aide moi|help|hilfe|ayuda|commandes|que sais tu faire|what can you do", q) != nil { return .aide }
        if let x = re("(?:utilise|prends|choisis|passe(?: a| sur)?|mets|change(?: d ia)? pour|use|switch to|take|nimm|benutze|wechsle zu|usa|cambia a) \(LE)(?:(?:ia|modele|model|modell|modelo) )?(.+)", q) { return .ia(x[1]) }
        if let x = re("(?:ouvre|ouvrir|montre|affiche|va|vas|open|show|go|offne|zeige|abre|muestra|ve)(?: (?:dans|a|aux|to|zu|zur))? \(LE)(.+)", q), let y = pages.first(where: { re($0.1, x[1]) != nil }) { return .page(y.0) }
        return pages.first { re($0.1, q) != nil }.map { .page($0.0) }
    }

    // MARK: Ce que Bob raconte

    /// Une réponse telle qu'elle se dit : sans code ni signes.
    public static func dire(_ t: String) -> String {
        let l = t.components(separatedBy: "```").enumerated().filter { $0.offset % 2 == 0 }.map(\.element).joined(separator: "\n")
        return l.replacingOccurrences(of: #"\[([^\]\n]+)\]\([^)\n]+\)"#, with: "$1", options: .regularExpression).replacingOccurrences(of: "(?m)^\\s*(#+|[-*]|>)\\s+|[*`_|]", with: "", options: .regularExpression).replacingOccurrences(of: "\n{2,}", with: "\n", options: .regularExpression).trimmingCharacters(in: .whitespacesAndNewlines)
    }
}
/// Ce qui a été dit pendant un yap, gardé sur le Mac.
public struct Yap: Codable, Hashable, Sendable, Identifiable {
    public var id = UUID(), texte: String, le = Date()
    public init(_ t: String) { texte = t }
    /// Les soixante derniers. Le même texte ne se garde qu'une fois.
    public static func garder(_ t: String, dans l: [Yap]?) -> [Yap] { Array(([Yap(t)] + (l ?? []).filter { $0.texte != t }).prefix(60)) }
}
