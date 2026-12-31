import Foundation

// Mode Auto : classe chaque demande en simple, moyenne ou complexe, puis prend l'IA la moins chère qui suffit. Même travail que docs/js/auto.js.
// Tout se passe sur l'appareil : classer une demande n'envoie rien et ne coûte aucun token.

/// Une IA qui peut être choisie.
public struct Candidate: Hashable, Sendable, Identifiable {
    public var id: String, nom: String
    /// Le nom de l'IA chez son fournisseur, ou nil pour une IA de l'appareil. Un abonnement donne celui de son modèle, s'il est choisi.
    public var api: String?, chez: Fournisseur?
    public var mo = 0, fenetre = 0
    /// Un abonnement est déjà payé ; un serveur est à la personne ; `voit` : elle lit les images.
    public var abo = false, serveur = false, voit = false
    public init(id: String, nom: String, api: String? = nil, chez: Fournisseur? = nil, mo: Int = 0, fenetre: Int = 0, abo: Bool = false, serveur: Bool = false, voit: Bool = false) { self.id = id; self.nom = nom; self.api = api; self.chez = chez; self.mo = mo; self.fenetre = fenetre; self.abo = abo; self.serveur = serveur; self.voit = voit }
    var ici: Bool { chez == nil && !abo && !serveur }
}

public enum Auto {
    public enum Raison: String, Codable, Sendable { case court, simple, travail, complexe, code, photo, etapes, long, suite, rate, plus }

    /// Une expression écrite pour JavaScript : ses mots n'ont que les lettres sans accent.
    /// Un texte sans autre lettre passe par la forme courte, bien plus rapide.
    /// Une longue liste de mots vient en plusieurs paquets (outils/auto-mac.mjs) : un seul trouvé suffit.
    struct M: @unchecked Sendable {
        private let court: [NSRegularExpression], exact: [NSRegularExpression]
        init(_ l: String...) {
            court = l.map { try! NSRegularExpression(pattern: $0) }
            let c = court
            exact = l.indices.map { i in l[i].contains(#"\b"#) ? try! NSRegularExpression(pattern: l[i].replacingOccurrences(of: #"\b"#, with: #"(?:(?<=[A-Za-z0-9_])(?![A-Za-z0-9_])|(?<![A-Za-z0-9_])(?=[A-Za-z0-9_]))"#)) : c[i] }
        }
        func dans(_ t: Lu) -> Bool { (t.latin ? court : exact).contains { $0.firstMatch(in: t.t, range: t.n) != nil } }
        /// Où elle commence, en signes.
        func ou(_ t: Lu) -> Int? { (t.latin ? court : exact).compactMap { $0.firstMatch(in: t.t, range: t.n)?.range.location }.min() }
        /// Pour une expression en un seul paquet.
        func combien(_ t: Lu) -> Int { (t.latin ? court : exact).reduce(0) { $0 + $1.numberOfMatches(in: t.t, range: t.n) } }
        func dans(_ t: String) -> Bool { dans(Lu(t)) }
        func combien(_ t: String) -> Int { combien(Lu(t)) }
    }
    /// Un texte regardé une seule fois : sa longueur, et s'il n'a que des lettres sans accent.
    struct Lu {
        let t: String, n: NSRange, latin: Bool
        init(_ t: String) {
            self.t = t; n = NSRange(location: 0, length: t.utf16.count)
            latin = t.utf8.allSatisfy { $0 < 128 } || !t.unicodeScalars.contains { $0.value > 127 && ($0.properties.isAlphabetic || $0.properties.numericType != nil) }
        }
    }
    private static let bloc = R("```[\\s\\S]*?(```|$)", []), finCode = R(#"[{};][ \t]*$"#, [.anchorsMatchLines]), cite = R(#"(^|\s)@[^\s@]+"#, []), puce = R(#"^\s*(\d+[.)]|[-*•])\s"#, [.anchorsMatchLines]), accents = R("[\\u0300-\\u036f]", []), blancs = R("\\s+", [])
    private static let finQuestion = M(#"[?？][\s"'»)]*$"#), finAsie = M("(ですか|ますか|かな|까요)[。.]?$"), meDire = M("me dire|tell(ing)? me|decirme|mir sagen"), rateFort = M(#"\b(erreur|error|fehler|crash|marche|fonctionne|work|bug)"#)
    private static let bougeCourt = M(#"[«"]|\bjust|\d"#), virgule = M(#"[,、;:]|, et | et | and | y | und |랑|하고"#), virguleCourte = M(#",|、| et | and | y | und "#), commeAvant = M(#"\bcomme (ca|avant|prevu)|\blike (this|that)"#), complet = M(#"\bcomplet|\bkomplett|\bfull\b|완전|完全"#)
    private static let grosSujet = M(#"\b(syst|migr|securis)"#), refaire = M(#"\b(reecri|rewrite|reescrib|umschreib|refai)[A-Za-z0-9_]*\b.{0,30}\b(codebase|backend|moteur|engine|application|app|site)\b"#)

    /// Tout est comparé sans accents ni majuscules. Le coréen et le japonais ne changent pas.
    static func plat(_ t: String) -> String {
        accents.remplacer(t.lowercased().decomposedStringWithCanonicalMapping, par: "").precomposedStringWithCanonicalMapping
            .replacingOccurrences(of: "’", with: "'").replacingOccurrences(of: "`", with: "'").replacingOccurrences(of: "ß", with: "ss")
    }

    /// Niveau d'une demande : 0 simple, 1 moyenne, 2 complexe, avec ce qui l'a décidé.
    /// Ce qui est petit se reconnaît (question, retouche, merci), ce qui est gros aussi (sujet difficile, tout le projet, plusieurs morceaux). Le reste est un travail normal.
    public static func classer(_ texte: String, projet: Bool = false, photo: Bool = false, joint: Int = 0, avant a: Int? = nil) -> (n: Int, p: Raison) {
        let avant = a.map { max(0, min(2, $0)) }, brut = texte.utf16.count, ns = texte as NSString
        // Un long texte se juge sur son début et sa fin, là où se dit ce qui est demandé.
        let t = brut > 4000 ? ns.substring(to: 2800) + "\n" + ns.substring(from: brut - 1200) : texte
        let sans = t.contains("```") ? bloc.remplacer(t, par: " ") : t, code = sans.utf16.count < t.utf16.count || finCode.trouve(t)
        let net = plat(sans).trimmingCharacters(in: .whitespacesAndNewlines), lu = Lu(net), taille = lu.n.length
        if let avant {
            if taille < 60, suite.dans(lu) { return (avant, .suite) }
            if brut < 400, rate.dans(lu) { return (min(2, avant + 1), .rate) }
        }
        // Une langue sans espaces dit la même chose en deux à trois fois moins de signes.
        let asie = cjk.dans(lu), long = Double(brut > 4000 ? brut : taille) * (asie ? 2.5 : 1), mot = asie ? Double(taille) / 2.5 : Double(blancs.combien(net) + 1)
        let fichiers = cite.combien(t), etapes = puce.combien(net)
        let gros: Raison? = etapes >= 3 || fichiers >= 3 ? .etapes : long > 1500 || joint > 30000 ? .long : nil, enPanne = panne.dans(lu), dit = explique.dans(lu)
        let queue = Lu((net as NSString).substring(from: max(0, taille - 160))), demande = finQuestion.dans(queue) || finAsie.dans(queue), batir = batit.dans(lu), ouOutil = outil.ou(lu), bati = ouOutil != nil && (batir || ouOutil! < 8), construire = construit.dans(lu)
        // Petit d'abord : la plupart des demandes s'arrêtent ici.
        let court = mot <= 30 && bref.dans(lu), q1 = mot <= (meDire.dans(lu) ? 40 : 14) && !enPanne && !dit && question.dans(lu)
        let q2 = q1 || demande && mot <= 60 && !dit && !bati && !ouvrage.dans(lu) && !(enPanne && mot > 6 && rateFort.dans(lu))
        // Ni un travail demandé poliment, ni un verbe de vrai travail : sinon « tu peux réécrire tout le code ? » passerait pour une question.
        func travaille() -> Bool { if acte.dans(lu), !(q1 && mot <= 7) { return true }; return poli.dans(lu) && !dire.dans(lu) && (construire || delicat.dans(lu) || chantier.dans(lu)) }
        let interroge = court || q2 && !travaille(), retouches = mot <= (bougeCourt.dans(lu) ? 18 : 10) && !enPanne && retouche.dans(lu), menu = petit.dans(lu), menue = menu || salut.dans(lu)
        func grand() -> Bool {
            if interroge { return false }
            let virgules = virgule.combien(lu)
            if bati, virgules >= 4 || mot >= 30 || comme.dans(lu) && !commeAvant.dans(lu) || reunit.dans(lu) { return true }
            if batir, virgules >= 3, complet.dans(lu) { return true }
            if virgules >= 3, reunit.dans(lu) { return true }
            return vaetvient.dans(lu) && (enPanne || ennui.dans(lu)) || livre.dans(lu)
        }
        var n = 1, p: Raison = enPanne || construire ? .travail : .court
        if grand() || chantier.dans(lu) { n = interroge ? 0 : 2; p = interroge ? .court : .complexe } else {
            let dur = delicat.dans(lu), m = interroge || retouches ? 0 : morceaux.reduce(0) { $0 + ($1.dans(lu) ? 1 : 0) }, liste = virguleCourte.combien(lu)
            let petitMot: Bool = menue && mot <= 14 && !(enPanne && mot > 8), tresCourt: Bool = mot <= 3 && !enPanne && !construire
            func lourd() -> Bool { if gros != nil { return true }; if liste >= 1, m >= 1 || construire && grosSujet.dans(lu) { return true }; return refaire.dans(lu) }
            if m >= 3, liste >= 1, construire { n = 2; p = .etapes }
            else if dur, !interroge, lourd() { n = 2; p = .complexe }
            else if retouches || interroge || petitMot || tresCourt { n = 0; p = menu || retouches ? .simple : .court }
            else if dur { p = .complexe } else if p == .court { p = .travail }
        }
        if code, n == 0, !menue { n = 1; p = .code }
        if let gros { if !(menue && gros == .long) { if n < 2 { n += 1; p = gros } } else if n == 0 { n = 1; p = gros } }
        if photo, n == 0, !interroge, !menue { n = 1; p = .photo }
        if joint > 4000, n == 0 { n = 1; p = .long }
        // Un complément d'un travail en cours n'est pas plus simple que lui, sauf une vraie question ou un merci.
        if let avant, avant > n, !interroge, !(menue && !menu), ajout.dans(lu) { n = avant; p = .suite }
        return (n, p)
    }

    /// Le premier tri est plus long, le temps de préparer les mots : on le fait d'avance, hors du fil principal.
    public static func chauffer() { for t in ["corrige le menu et ajoute une page", "où est le menu ?", "修正して", "réécris le backend, le menu"] { _ = classer(t, avant: 1) } }

    // « minimax » n'est pas « mini », 70b n'est pas petit, une date à la fin ne change rien.
    static let petite = R(#"haiku|luna|(?<!ge)mini(?!max)|nano|lite|[-/:](\d|1\d|2[0-4])(\.\d)?b(?![A-Za-z0-9_])"#), grande = R(#"fable|mythos|opus|astra|gpt-5\.[56](-sol)?(-\d{4}-\d\d-\d\d)?$"#), petitServeur = R("nano|mini(?!max)|small|lite")
    /// Force d'une IA : 0 toute petite, 1 pour le simple, 2 pour le travail normal, 3 pour le difficile.
    public static func force(_ x: Candidate) -> Double {
        if x.serveur { return petitServeur.trouve(x.api ?? x.nom) ? 1 : 2 }
        if x.ici { return x.mo >= 2400 ? 1 : 0 }
        let id = x.api ?? ""; return petite.trouve(id) ? 1 : grande.trouve(id) ? 3 : 2
    }

    public struct Contexte: Sendable {
        public var projet = false, photo = false, contexte = 0, nouveau = 200, sans: Set<String> = [], pannes: Set<String> = [], depense = true, avec: String?, chaud = false
        /// L'IA prise par la personne pour chaque niveau, et ses favoris.
        public var choix: [Int: String] = [:], favoris: Set<String> = []
        public init(projet: Bool = false, photo: Bool = false, contexte: Int = 0, nouveau: Int = 200, sans: Set<String> = [], pannes: Set<String> = [], depense: Bool = true, avec: String? = nil, chaud: Bool = false, choix: [Int: String] = [:], favoris: Set<String> = []) { self.projet = projet; self.photo = photo; self.contexte = contexte; self.nouveau = nouveau; self.sans = sans; self.pannes = pannes; self.depense = depense; self.avec = avec; self.chaud = chaud; self.choix = choix; self.favoris = favoris }
    }
    /// Prix attendu de la demande, en dollars. Rester sur la même IA relit la discussion à prix réduit : changer peut coûter plus cher.
    public static func attendu(_ x: Candidate, _ n: Int, _ o: Contexte = .init()) -> Double {
        if x.ici || x.serveur { return 0 }
        var d = 1.0
        if let p = x.api.flatMap(Prix.de) {
            let relu: Double = o.chaud && o.avec == x.id ? p.relus : p.caches, recus: [Double] = [400, 2000, 8000]
            d = (Double(o.contexte) * relu + Double(o.nouveau) * p.caches + recus[n] * p.recus) / 1e6
        }
        return x.abo ? d / 1e4 : d // un abonnement est déjà payé : le prix sert seulement à prendre, parmi ses IA, celle qui use le moins sa limite
    }
    /// L'IA la moins chère qui suffit. Si aucune n'est assez forte, la plus forte de la liste. L'IA prise par la personne pour ce niveau passe d'abord, sauf si elle ne peut pas répondre.
    public static func choisir(_ niveau: Int, _ liste: [Candidate], _ o: Contexte = .init()) -> Candidate? {
        let n = max(0, min(2, niveau))
        func garde(_ l: [Candidate], _ f: (Candidate) -> Bool) -> [Candidate] { let r = l.filter(f); return r.isEmpty ? l : r }
        // Sans taille connue, une IA de l'appareil est petite : elle ne tient pas une longue discussion.
        func tient(_ x: Candidate) -> Bool { let p = x.fenetre > 0 ? Double(x.fenetre) : x.serveur ? 32768 : x.ici ? 8192 : .infinity; return p > Double(o.contexte + o.nouveau) * 1.2 + min(8000, p / 4) }
        func paie(_ x: Candidate) -> Bool { !x.ici && !x.abo && !x.serveur }
        if let id = o.choix[n], let v = liste.first(where: { $0.id == id }), o.depense || !paie(v), tient(v) || !liste.contains(where: tient), !o.pannes.contains(id), !o.photo || v.voit || !liste.contains(where: \.voit) { return v }
        var l = garde(liste) { o.depense || !paie($0) }
        l = garde(l) { $0.chez != .openrouter || o.favoris.contains($0.id) || $0.id == o.avec } // des centaines d'IA inégales : seules celles mises en favori
        l = garde(l) { !$0.abo || $0.api != nil } // « Claude » sans modèle : on ne sait pas laquelle répondrait
        if o.photo { l = garde(l, \.voit) }
        l = garde(l, tient); l = garde(l) { !o.pannes.contains($0.id) }; l = garde(l) { !o.sans.contains($0.id) }
        // Dans un dépôt, il faut savoir lire et modifier plusieurs fichiers : pas une petite IA de l'appareil.
        func f(_ x: Candidate) -> Double { o.projet && x.ici ? min(force(x), 0.5) : force(x) }
        let but = min(Double(n + 1), l.map(f).max() ?? 0)
        // À prix égal : l'IA déjà en route, puis la plus juste, puis la plus légère sur l'appareil.
        return l.enumerated().filter { f($0.element) >= but }.map { (i: $0.offset, x: $0.element, f: f($0.element), c: attendu($0.element, n, o)) }.min { a, b in
            if a.c != b.c { return a.c < b.c }
            if (a.x.id == o.avec) != (b.x.id == o.avec) { return a.x.id == o.avec }
            if a.f != b.f { return a.f < b.f }
            return a.x.mo != b.x.mo ? a.x.mo < b.x.mo : a.i < b.i
        }?.x
    }
    /// Réflexion adaptée au niveau, parmi celles que l'IA accepte.
    public static func effort(_ n: Int, _ x: Candidate) -> Effort? { let e = [Effort.low, .medium, .high][n]; return x.api.map { Prix.efforts($0).contains(e) } == true ? e : nil }
}
