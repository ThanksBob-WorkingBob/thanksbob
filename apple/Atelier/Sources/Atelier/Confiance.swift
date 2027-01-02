import Foundation

// Ce qu'un outil d'une application reliée peut faire sans demander. Un service dit lui-même si son outil ne fait que lire : ce n'est cru que pour ceux livrés avec Working Bob, et encore, tant que l'outil ne change pas. Mêmes règles que docs/js/confiance.js.

/// Ce que l'on sait des outils d'un service : l'empreinte connue de chacun, et ceux que la personne laisse toujours partir.
public struct Su: Codable, Hashable, Sendable { public var o: [String: String] = [:], ok: [String: String] = [:]; public init(o: [String: String] = [:], ok: [String: String] = [:]) { self.o = o; self.ok = ok } }
/// `lecture` : il part sans demander ; `toujours` : « Toujours autoriser cet outil » peut se proposer ; `neuf`, `change` : pourquoi il se redemande.
public struct Jugement: Hashable, Sendable { public var lecture = false, toujours = false, neuf = false, change = false, argent = false; public init() {} }

public enum Confiance {
    /// Dans une description, « créé le », « mis à jour » sont partout : seuls comptent envoyer, payer et effacer.
    private static let dit = R(#"(?:^|[^a-z])(?:sends?|sending|deletes?|deleting|erases?|erasing|pays?|paying|refunds?|refunding|purchases?|(?:make|makes|create|creates|issue|issues|send|sends)\s+(?:an?\s+)?(?:payments?|payouts?|transfers?)|transfers?\s+(?:money|funds)|envoie|envoyer|efface|effacer|supprime|supprimer|paie|payer|rembourse[rz]?)(?![a-z])"#)
    private static let lit = R(#"^(?:list|get|search|find|read|fetch|show|retrieve|query|lookup|describe)\b"#), rend = R(#"(?:^|[^a-z])(?:refunds?|pays?|paie|rembourse)(?![a-z])"#)
    private static func noms(_ o: OutilMCP) -> String { Catalogue.decoupe(o.nom) + " " + Catalogue.decoupe(o.titre ?? "") }
    /// L'outil parle-t-il de payer, rembourser ou virer ? Chez un service livré avec l'application, « list_payments » ne fait que lire.
    public static func argent(_ o: OutilMCP, livre: Bool) -> Bool { let n = Catalogue.decoupe(o.nom); return !(livre && lit.trouve(n)) && (Catalogue.paie(noms(o)) || rend.trouve(n)) }
    /// Parle-t-il d'agir ?
    static func agit(_ o: OutilMCP) -> Bool { o.efface == true || Catalogue.agit(noms(o)) || dit.trouve(o.dit) }
    /// `livre` : un service livré avec l'application ; `su` : rien la première fois.
    public static func juger(_ o: OutilMCP, livre: Bool, su: Su?) -> Jugement {
        var j = Jugement(); let e = o.marque ?? "", avant = su?.o[o.nom]
        j.argent = argent(o, livre: livre); let l = o.lecture == true && !j.argent && !agit(o)
        j.neuf = su != nil && avant == nil; j.change = avant != nil && avant != e
        let permis = l && !e.isEmpty && su?.ok[o.nom] == e
        j.lecture = l && (permis || livre && !j.neuf && !j.change); j.toujours = l; return j
    }
    /// Ce que l'on sait des outils, après les avoir listés. La première fois, tous sont connus ; ensuite, un outil nouveau ou changé attend le oui de la personne.
    public static func apprendre(_ su: Su?, _ l: [OutilMCP]) -> Su { su ?? Su(o: Dictionary(l.map { ($0.nom, $0.marque ?? "") }) { $1 }) }
    /// La personne a dit oui : l'outil est connu tel qu'il est. `toujours` : il ne se demande plus.
    public static func accepter(_ su: Su?, _ o: OutilMCP, toujours: Bool) -> Su {
        var s = su ?? Su(); let e = o.marque ?? ""; s.o[o.nom] = e; if s.ok[o.nom] != e { s.ok[o.nom] = nil }; if toujours, !e.isEmpty { s.ok[o.nom] = e }; return s
    }
}
