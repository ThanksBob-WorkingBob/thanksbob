import Foundation

// L'index d'un dépôt : trouver un passage par ce qu'il fait, sans connaître son nom exact. Même travail que docs/js/indexe.js, sans IA et sans rien envoyer.
// Ce ne sont pas des vecteurs : un sens très éloigné des mots écrits peut être manqué.

public final class Indexe: @unchecked Sendable {
    static let familles: [[String]] = """
    connexion login signin auth authentification authentication session connecter identifier identification
    inscription signup register registration inscrire
    motdepasse password passwd pwd mdp
    utilisateur user personne person compte account membre member profil profile client customer
    deconnexion logout signout deconnecter
    panier cart basket
    paiement payment pay payer checkout stripe facture invoice billing facturation abonnement subscription
    commande order achat purchase
    prix price cost cout tarif montant amount total
    remise discount coupon promo reduction taxe tax tva vat
    produit product article item
    supprimer delete remove effacer retirer destroy enlever
    ajouter add create creer nouveau new insert inserer
    modifier edit update changer change maj mise patch
    enregistrer save sauver store persist ecrire write garder keep
    lire read load charger get fetch recuperer retrieve obtenir
    envoyer send post submit soumettre expedier emettre emit
    recevoir receive reception
    chercher search find query recherche trouver lookup filtrer filter
    trier sort order ordre classer rank
    afficher show display render montrer draw dessiner view vue ecran screen
    cacher hide masquer hidden
    bouton button btn clic click
    fenetre window modal dialog dialogue popup
    menu nav navigation sidebar barre
    formulaire form champ field input saisie
    erreur error exception fail echec failure panne bug
    verifier check validate validation valider verify controle controler
    message mail email courriel notification notifier notify alerte alert toast
    fichier file dossier folder directory repertoire
    image picture photo img
    couleur color colour theme sombre dark clair light
    taille size largeur width hauteur height
    date time temps heure hour jour day horaire calendar calendrier
    langue language locale traduction translation translate i18n traduire lang
    base database db sql table requete migration schema
    serveur server backend api route endpoint
    requete request req reponse response res
    essai test spec tester essayer
    reglage setting config configuration option parametre preference parameter
    demarrer start launch lancer run init initialiser begin boot
    arreter stop cancel annuler abort end finir fin
    attendre wait delay timeout delai
    liste list array tableau collection
    telecharger download upload importer import exporter export
    cle key token jeton secret
    droit permission role access acces autorisation authorize autoriser
    cache memoire memory
    synchroniser sync synchronisation synchronize
    fermer close ouvrir open
    copier copy dupliquer duplicate clone cloner
    calculer compute calculate calcul
    arrondir round
    adresse address url lien link
    page site web navigateur browser
    son sound audio voix voice
    video film recording
    reseau network connection hors ligne offline
    journal log logger trace
    deployer deploy release publier publish livraison
    """.split(separator: "\n").map { $0.split(separator: " ").map(String.init) }
    static let vides = Set("le la les un une des du de et ou en a au aux dans par pour sur avec sans que qui quoi est sont ce cette ces se sa son ses je tu il nous vous mon mes votre vos nos the an and or of to in on for with is are be this that it its how where what which when does do comment quel quelle quels quelles fait faire const let var function return if else true false null undefined class public private static void self".split(separator: " ").map(String.init))
    private static let fins = R("(ations?|ements?|ings?|ers?|ees?|es|ed|ez|s|x|e)$"), a1 = R("([a-z0-9])([A-Z])", []), a2 = R("([A-Z]+)([A-Z][a-z])", []), chiffres = R("^[0-9]+$")
    static func racine(_ m: String) -> String { let r = m.count > 4 ? fins.remplacer(m, par: "") : m; return r.count < 3 ? m : r }
    private static let parRacine: [String: Set<Int>] = { var d: [String: Set<Int>] = [:]; for (i, l) in familles.enumerated() { for m in l { d[racine(m), default: []].insert(i) } }; return d }()
    /// chargerPanier, charger_panier et « charger le panier » donnent les mêmes mots.
    static func termes(_ t: String) -> [String] {
        let p = t.folding(options: .diacriticInsensitive, locale: Locale(identifier: "fr"))
        return a2.remplacer(a1.remplacer(p, par: "$1 $2"), par: "$1 $2").lowercased().split { !($0.isLetter || $0.isNumber) }.map(String.init).filter { $0.count > 1 && $0.count < 40 && !vides.contains($0) && !chiffres.trouve($0) }.map(racine)
    }
    static let def = R(#"\b(?:function\*?|class|interface|type|enum|struct|trait|impl|def|fn|func|module|namespace|const|let|var)\s+([\p{L}_$][\p{L}\p{N}_$]*)"#)

    final class Morceau: Hashable { let p: String, a: Int, b: Int, tf: [String: Int], long: Int; init(_ p: String, _ a: Int, _ b: Int, _ tf: [String: Int]) { self.p = p; self.a = a; self.b = b; self.tf = tf; long = tf.values.reduce(0, +) }; static func == (x: Morceau, y: Morceau) -> Bool { x === y }; func hash(into h: inout Hasher) { h.combine(ObjectIdentifier(self)) } }
    private var fichiers: [String: (marque: String, l: [Morceau])] = [:], mots: [String: Set<Morceau>] = [:], n = 0, long = 0; private let verrou = NSLock()
    public init() {}
    public var connus: [String: String] { verrou.withLock { fichiers.mapValues(\.marque) } }
    public func retirer(_ p: String) { verrou.withLock { oter(p) } }
    private func oter(_ p: String) { for m in fichiers.removeValue(forKey: p)?.l ?? [] { n -= 1; long -= m.long; for t in m.tf.keys { mots[t]?.remove(m); if mots[t]?.isEmpty == true { mots[t] = nil } } } }
    public func poser(_ p: String, _ texte: String, marque: String) {
        let noms = Self.termes(p), l = texte.components(separatedBy: "\n"); var r: [Morceau] = [], i = 0
        while i < l.count {
            let f = min(l.count, i + 40), x = String(l[i..<f].joined(separator: "\n").prefix(6000)); var tf: [String: Int] = [:]
            if !x.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { for t in Self.termes(x) { tf[t, default: 0] += 1 }; for d in Self.def.tous(x) { for t in Self.termes(d[1]) { tf[t, default: 0] += 3 } }; for t in noms { tf[t, default: 0] += 2 }; r.append(Morceau(p, i + 1, f, tf)) }
            if f >= l.count { break }; i += 32
        }
        verrou.withLock { oter(p); fichiers[p] = (marque, r); for m in r { n += 1; long += m.long; for t in m.tf.keys { mots[t, default: []].insert(m) } } }
    }
    public struct Passage: Hashable, Sendable { public var p: String, a: Int, b: Int }
    /// Les passages les plus proches d'une question, au plus deux par fichier.
    public func chercher(_ q: String, max: Int = 8) -> [Passage] {
        verrou.lock(); defer { verrou.unlock() }
        let moy = Double(long) / Double(Swift.max(1, n)), voulus = Array(Set(Self.termes(q))); guard !voulus.isEmpty else { return [] }
        var notes: [Morceau: (Double, Int)] = [:]
        for t in voulus {
            // Un mot et ses synonymes ne comptent qu'une fois par passage : le meilleur des deux.
            var ici: [Morceau: Double] = [:], g: [String: Double] = [t: 1]; for i in Self.parRacine[t] ?? [] { for s in Self.familles[i] { let r = Self.racine(s); if g[r] == nil { g[r] = 0.55 } } }
            for (x, k) in g { guard let s = mots[x] else { continue }; let idf = log(1 + (Double(n - s.count) + 0.5) / (Double(s.count) + 0.5)); for m in s { let f = Double(m.tf[x] ?? 0), v = k * idf * f * 2.2 / (f + 1.2 * (0.25 + 0.75 * Double(m.long) / moy)); if v > ici[m] ?? 0 { ici[m] = v } } }
            for (m, v) in ici { let z = notes[m] ?? (0, 0); notes[m] = (z.0 + v, z.1 + 1) }
        }
        let essai = R("(^|/)(tests?|__tests__|spec|vendor|dist|build)/|\\.(test|spec|min)\\.", [.caseInsensitive]), doux = R("\\.(md|txt|json|ya?ml|lock|svg)$", [.caseInsensitive]), veut = R("test|essai|spec", [.caseInsensitive]).trouve(q)
        var l: [(Morceau, Double)] = []
        for (m, z) in notes { var v = z.0 * (0.5 + 0.5 * Double(z.1) / Double(voulus.count)); if !veut, essai.trouve(m.p) { v *= 0.55 }; if doux.trouve(m.p) { v *= 0.7 }; l.append((m, v)) }
        l.sort { x, y in x.1 != y.1 ? x.1 > y.1 : x.0.p != y.0.p ? x.0.p < y.0.p : x.0.a < y.0.a }
        var par: [String: Int] = [:], r: [Passage] = []
        for (m, _) in l { par[m.p, default: 0] += 1; if par[m.p]! > 2 { continue }; r.append(Passage(p: m.p, a: m.a, b: m.b)); if r.count >= max { break } }
        return r
    }
}

/// Les compétences et les documentations choisies par la personne.
public enum Savoir {
    public struct Competence: Hashable, Sendable, Identifiable { public var nom: String, p: String; public var id: String { nom }; public init(nom: String, p: String) { self.nom = nom; self.p = p } }
    public struct Doc: Hashable, Sendable, Identifiable { public var nom: String, url: String; public var id: String { nom } }
    static let ou = R(#"^(?:\.claude|\.cursor|\.agents|\.codex|\.github)/(?:skills/([^/]+)/SKILL\.md|(?:commands|prompts)/([^/]+?)(?:\.prompt)?\.md)$"#, [.caseInsensitive])
    public static func nommer(_ t: String) -> String { R("^-|-$").remplacer(R("[^a-z0-9]+").remplacer(t.folding(options: .diacriticInsensitive, locale: Locale(identifier: "fr")).lowercased(), par: "-"), par: "") }
    public static func competences(_ l: [String]) -> [Competence] { var vus: Set<String> = []; return Array(l.compactMap { p in ou.parts(p).map { Competence(nom: nommer($0[1].isEmpty ? $0[2] : $0[1]), p: p) } }.filter { !$0.nom.isEmpty && vus.insert($0.nom).inserted }.prefix(60)) }
    /// « Nom https://adresse », une par ligne.
    public static func docs(_ t: String) -> [Doc] {
        let forme = R(#"^\s*(.*?)\s*(https://\S+)\s*$"#), blancs = R(#"[\s\]@\[]+"#); var vus: Set<String> = [], r: [Doc] = []
        for l in t.components(separatedBy: "\n") {
            guard let m = forme.parts(l), let u = URL(string: m[2]) else { continue }
            let n = m[1].isEmpty ? u.host ?? "" : m[1], nom = String(blancs.remplacer(n, par: "-").prefix(40))
            if !nom.isEmpty, vus.insert(nom).inserted, r.count < 20 { r.append(Doc(nom: nom, url: m[2])) }
        }
        return r
    }
    /// L'en-tête d'une compétence : sa description, puis son texte.
    public static func entete(_ t: String) -> (dit: String, reste: String) {
        guard let m = R(#"^\x{FEFF}?---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$"#).parts(t) else { return (t.components(separatedBy: "\n").first { !$0.isEmpty && !$0.hasPrefix("#") } ?? "", t.trimmingCharacters(in: .whitespacesAndNewlines)) }
        return (R(#"(?:^|\n)description:\s*["']?(.*?)["']?\s*(?:\n|$)"#).parts(m[1])?[1] ?? "", m[2].trimmingCharacters(in: .whitespacesAndNewlines))
    }
    /// Le texte d'une page Internet, sans ses menus ni ses programmes.
    public static func page(_ h: String) -> String {
        var c = R(#"<!--[\s\S]*?-->|<(script|style|noscript|svg|template|iframe|nav|header|footer|aside)\b[\s\S]*?</\1\s*>"#, [.caseInsensitive]).remplacer(h, par: "")
        if let m = R(#"<(main|article)\b[^>]*>([\s\S]*)</\1>"#, [.caseInsensitive]).parts(c) { c = m[2] }
        c = R(#"<h[1-6]\b[^>]*>"#, [.caseInsensitive]).remplacer(c, par: "\n\n# "); c = R(#"<li\b[^>]*>"#, [.caseInsensitive]).remplacer(c, par: "\n- "); c = R(#"</(p|div|h[1-6]|ul|ol|tr|section|pre)>|<br\s*/?>"#, [.caseInsensitive]).remplacer(c, par: "\n"); c = R("<[^>]+>").remplacer(c, par: "")
        for (a, b) in [("&lt;", "<"), ("&gt;", ">"), ("&quot;", "\""), ("&#39;", "'"), ("&#x27;", "'"), ("&nbsp;", " "), ("&amp;", "&")] { c = c.replacingOccurrences(of: a, with: b) }
        return R(#"\n\s*\n\s*\n+"#).remplacer(c, par: "\n\n").trimmingCharacters(in: .whitespacesAndNewlines)
    }
}
