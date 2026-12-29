import Foundation

/// Un projet suivi depuis le téléphone : « compte/projet » sur GitHub.
public struct ProjetSuivi: Codable, Hashable, Identifiable, Sendable {
    public var nom: String, branche: String, prive: Bool
    public var id: String { nom }
    /// Le nom sans le compte.
    public var court: String { nom.split(separator: "/").last.map(String.init) ?? nom }
    public init(nom: String, branche: String = "main", prive: Bool = false) { self.nom = nom; self.branche = branche; self.prive = prive }
}

/// Où en sont les essais d'une pull request ou d'une branche.
public enum Essais: String, Codable, Sendable { case aucun, enCours, reussis, rates, arretes }

/// Un passage des essais (un « workflow » de GitHub).
public struct Lancer: Codable, Hashable, Identifiable, Sendable {
    public var id: Int, nom: String, etat: Essais, quand: Date
    public init(id: Int, nom: String, etat: Essais, quand: Date) { self.id = id; self.nom = nom; self.etat = etat; self.quand = quand }
}

public extension Essais {
    /// Le pire l'emporte : un seul essai raté suffit, un seul en cours fait attendre.
    static func bilan(_ l: [Lancer]) -> Essais {
        for e in [Essais.enCours, .rates, .arretes] where l.contains(where: { $0.etat == e }) { return e }
        return l.isEmpty ? .aucun : .reussis
    }
    /// Ce que GitHub dit d'un passage : `status`, puis `conclusion` une fois fini.
    static func lu(etat: String?, fin: String?) -> Essais {
        guard etat == "completed" else { return .enCours }
        switch fin {
        case "failure", "timed_out", "startup_failure": return .rates
        case "cancelled", "action_required", "stale": return .arretes
        default: return .reussis
        }
    }
}

/// Un travail : une pull request ou un ticket.
public struct Travail: Codable, Hashable, Identifiable, Sendable {
    public enum Sorte: String, Codable, Sendable { case demande, ticket }
    /// Les trois parties de l'écran d'ouverture, dans l'ordre.
    public enum Rang: String, Codable, Sendable, CaseIterable { case decider, enCours, termine }
    /// Ce qu'une ligne propose. Deux au plus.
    public enum Action: String, Sendable { case fusionner, refuser, changer, arreter }

    public var projet: String, numero: Int, sorte: Sorte, titre: String, auteur: String
    public var ouvert: Bool, brouillon: Bool, fusionne: Bool
    public var maj: Date, fin: Date?
    public var adresse: String
    /// Pull request seulement : sa branche, celle qui la reçoit, son dernier commit.
    public var branche: String?, base: String?, tete: String?
    public var lancers: [Lancer]
    /// Elle ne peut pas être fusionnée telle quelle.
    public var conflit: Bool

    public init(projet: String, numero: Int, sorte: Sorte, titre: String, auteur: String = "", ouvert: Bool = true, brouillon: Bool = false, fusionne: Bool = false, maj: Date = .now, fin: Date? = nil, adresse: String = "", branche: String? = nil, base: String? = nil, tete: String? = nil, lancers: [Lancer] = [], conflit: Bool = false) {
        self.projet = projet; self.numero = numero; self.sorte = sorte; self.titre = titre; self.auteur = auteur; self.ouvert = ouvert; self.brouillon = brouillon; self.fusionne = fusionne
        self.maj = maj; self.fin = fin; self.adresse = adresse; self.branche = branche; self.base = base; self.tete = tete; self.lancers = lancers; self.conflit = conflit
    }

    public var id: String { projet + "#" + String(numero) }
    public var essais: Essais { Essais.bilan(lancers) }

    /// Un ticket ouvert, un brouillon, des essais qui tournent : en cours. Une pull request prête, ou dont les essais ont fini : à décider.
    public var rang: Rang {
        if !ouvert { return .termine }
        if sorte == .ticket || brouillon || essais == .enCours { return .enCours }
        return .decider
    }

    public var actions: [Action] {
        guard ouvert, sorte == .demande else { return [] }
        if essais == .enCours { return [.arreter] }
        if brouillon { return [] }
        // On ne fusionne d'un seul geste que ce qui est vérifié.
        return conflit || essais == .rates || essais == .arretes ? [.changer, .refuser] : [.fusionner, .refuser]
    }
    /// La page de détail laisse fusionner même sans essais réussis : la personne a le diff sous les yeux.
    public var fusionnable: Bool { ouvert && sorte == .demande && !brouillon && !conflit && essais != .enCours }
}

public extension Array where Element == Travail {
    /// Une partie de l'écran. Ce qui a bougé en dernier vient en premier.
    func rang(_ r: Travail.Rang) -> [Travail] { filter { $0.rang == r }.sorted { ($0.fin ?? $0.maj) > ($1.fin ?? $1.maj) } }
}

/// La demande dictée devient un ticket : un titre court, et tout le texte en dessous s'il ne tient pas dans le titre.
public enum Demande {
    public static func couper(_ texte: String, max: Int = 72) -> (titre: String, suite: String) {
        let t = texte.trimmingCharacters(in: .whitespacesAndNewlines)
        let ligne = t.split(whereSeparator: \.isNewline).first.map(String.init) ?? ""
        // La première phrase, si elle est courte.
        var titre = ligne
        if titre.count > max, let p = titre.firstIndex(where: { ".!?".contains($0) }), titre.distance(from: titre.startIndex, to: p) < max, titre.distance(from: titre.startIndex, to: p) > 12 { titre = String(titre[...p]) }
        if titre.count > max {
            let debut = titre.prefix(max - 1)
            // Le dernier mot reste entier : on ne coupe qu'entre deux mots.
            let entier = titre[titre.index(titre.startIndex, offsetBy: max - 1)] == " "
            let coupe = entier ? debut : (debut.lastIndex(of: " ").map { debut[..<$0] } ?? debut)
            titre = coupe.trimmingCharacters(in: .whitespaces) + "…"
        }
        if titre.hasSuffix("."), !titre.hasSuffix("..") { titre.removeLast() }
        return (titre, titre == t || titre + "." == t ? "" : t)
    }
}

/// Ce qui mérite de prévenir la personne, entre deux regards sur GitHub.
public struct Annonce: Hashable, Sendable {
    public enum Sorte: String, Sendable { case accord, rates, fini }
    public var sorte: Sorte, travail: Travail

    /// Ce qu'on retient de chaque travail d'un regard à l'autre : sa partie de l'écran, et « ! » s'il ne peut pas être fusionné.
    public static func marque(_ t: Travail) -> String {
        let bloque = t.rang == .decider && (t.essais == .rates || t.conflit)
        return t.rang.rawValue + (bloque ? "!" : "")
    }
    public static func marques(_ l: [Travail]) -> [String: String] {
        var m: [String: String] = [:]
        for t in l { m[t.id] = marque(t) }
        return m
    }
    /// Rien au premier regard, ni pour ce qui était déjà là : on ne prévient que de ce qui change.
    public static func entre(_ avant: [String: String]?, _ apres: [Travail]) -> [Annonce] {
        guard let avant else { return [] }
        return apres.compactMap { t -> Annonce? in
            let a = avant[t.id], b = marque(t)
            guard a != b else { return nil }
            switch t.rang {
            case .decider: return Annonce(sorte: b.hasSuffix("!") ? .rates : .accord, travail: t)
            // Fini par quelqu'un d'autre que ce téléphone : il met ses marques à jour après ses propres gestes.
            case .termine: return a != nil && (t.sorte == .ticket || t.fusionne) ? Annonce(sorte: .fini, travail: t) : nil
            case .enCours: return nil
            }
        }
    }
}

/// Un diff, ligne par ligne.
public struct LigneDiff: Hashable, Sendable {
    public enum Genre: Sendable { case contexte, ajout, retrait, repere }
    public var genre: Genre, texte: String

    public static func lire(_ patch: String?, max: Int = 400) -> (lignes: [LigneDiff], coupe: Bool) {
        guard let patch, !patch.isEmpty else { return ([], false) }
        let brutes = patch.split(separator: "\n", omittingEmptySubsequences: false).filter { !$0.hasPrefix("\\") }
        let l = brutes.prefix(max).map { s -> LigneDiff in
            if s.hasPrefix("@@") { return LigneDiff(genre: .repere, texte: String(s)) }
            if s.hasPrefix("+") { return LigneDiff(genre: .ajout, texte: String(s.dropFirst())) }
            if s.hasPrefix("-") { return LigneDiff(genre: .retrait, texte: String(s.dropFirst())) }
            return LigneDiff(genre: .contexte, texte: String(s.dropFirst(s.hasPrefix(" ") ? 1 : 0)))
        }
        return (l, brutes.count > max)
    }
}

public struct Fichier: Hashable, Identifiable, Sendable {
    public enum Sorte: String, Sendable { case ajoute, retire, change, renomme }
    public var nom: String, sorte: Sorte, ajouts: Int, retraits: Int, lignes: [LigneDiff], coupe: Bool
    public var id: String { nom }
}

public struct Commentaire: Hashable, Identifiable, Sendable {
    public var id: Int, auteur: String, texte: String, quand: Date
}

/// Ce qui s'ouvre au toucher : la description, le diff, la discussion.
public struct Detail: Hashable, Sendable {
    public var travail: Travail
    public var texte = ""
    public var ajouts = 0, retraits = 0, fichiersChanges = 0
    public var fichiers: [Fichier] = []
    public var commentaires: [Commentaire] = []
}
