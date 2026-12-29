import Foundation

/// Les couleurs d'un thème de Working Bob, en 0xRRVVBBAA. Le même calcul que docs/js/themes.js : un essai compare les deux.
public struct Couleurs: Equatable, Sendable {
    /// Page, cartes, champs et boutons, menu de gauche, choix en cours, pastilles, survol.
    public var fond: UInt32 = 0, carte: UInt32 = 0, champ: UInt32 = 0, cote: UInt32 = 0, choisi: UInt32 = 0, pastille: UInt32 = 0, survol: UInt32 = 0
    /// Texte, texte second, traits, bouton principal et son texte, petits signes.
    public var encre: UInt32 = 0, doux: UInt32 = 0, trait: UInt32 = 0, action: UInt32 = 0, surAction: UInt32 = 0, accent: UInt32 = 0
    /// Erreur, réussite, lignes ajoutées, lignes retirées.
    public var rouge: UInt32 = 0, vert: UInt32 = 0, plus: UInt32 = 0, moins: UInt32 = 0
    /// Le code.
    public var mot: UInt32 = 0, texte: UInt32 = 0, note: UInt32 = 0, nombre: UInt32 = 0, geste: UInt32 = 0, type: UInt32 = 0
    init() {}

    public var toutes: [UInt32] { [fond, carte, champ, cote, choisi, pastille, survol, encre, doux, trait, action, surAction, accent, rouge, vert, plus, moins, mot, texte, note, nombre, geste, type] }
}

public enum ThemeCode {
    /// Une teinte de 0 à 360, ou un jeu de gris.
    enum Base { case teinte(Double), gris(String) }
    /// Les clés de docs/js/themes.js, dans le même ordre. Vide : Graphite, le thème de départ. « perso » : la couleur de la personne.
    public static let cles = ["", "ardoise", "sable", "clair", "bleu", "ocean", "foret", "braise", "iris", "perso"]
    static func base(_ cle: String, couleur: String?) -> Base {
        switch cle {
        case "ardoise", "sable": .gris(cle)
        case "bleu": .teinte(232)
        case "ocean": .teinte(200)
        case "foret": .teinte(150)
        case "braise": .teinte(18)
        case "iris": .teinte(275)
        case "perso": .teinte(teinte(couleur ?? ""))
        default: .gris("graphite")
        }
    }

    public static func couleurs(_ cle: String, clair: Bool, couleur: String? = nil) -> Couleurs {
        switch base(cle, couleur: couleur) {
        case .gris(let nom): gris(nom, clair)
        case .teinte(let t): clair ? jour(t) : nuit(t)
        }
    }
    /// « Clair » est toujours clair ; les autres suivent le jeu choisi : sombre au début, « clair », ou « sys » comme l'ordinateur.
    public static func clair(_ cle: String?, jeu: String?, systemeClair: Bool) -> Bool { cle == "clair" || jeu == "clair" || jeu == "sys" && systemeClair }

    // MARK: Calculs

    static func hsl(_ t: Double, _ s0: Double, _ l0: Double) -> UInt32 {
        let s = s0 / 100, l = l0 / 100, a = s * min(l, 1 - l)
        func f(_ n: Double) -> UInt32 { let k = (n + t / 30).truncatingRemainder(dividingBy: 12); return UInt32((255 * (l - a * max(-1, min(k - 3, min(9 - k, 1))))).rounded()) }
        return f(0) << 24 | f(8) << 16 | f(4) << 8 | 255
    }
    public static func lire(_ h: String) -> UInt32? {
        let c = h.hasPrefix("#") ? h.dropFirst() : h[...]
        guard c.count == 6, c.allSatisfy(\.isHexDigit), let v = UInt32(c, radix: 16) else { return nil }
        return v << 8 | 255
    }
    private static func parts(_ c: UInt32) -> [Double] { [24, 16, 8].map { (d: UInt32) in Double(c >> d & 255) / 255 } }
    /// Teinte d'une couleur #rrggbb.
    static func teinte(_ h: String) -> Double {
        guard let v = lire(h) else { return 232 }
        let p = parts(v), r = p[0], g = p[1], b = p[2], haut = max(r, max(g, b)), d = haut - min(r, min(g, b))
        if d == 0 { return 232 }
        let x: Double
        if haut == r { x = ((g - b) / d + 6).truncatingRemainder(dividingBy: 6) } else if haut == g { x = (b - r) / d + 2 } else { x = (r - g) / d + 4 }
        return (60 * x).rounded().truncatingRemainder(dividingBy: 360)
    }
    private static func lumiere(_ c: UInt32) -> Double {
        let p = parts(c).map { (v: Double) -> Double in v <= 0.03928 ? v / 12.92 : pow((v + 0.055) / 1.055, 2.4) }
        return 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]
    }
    /// Écart de lisibilité entre deux couleurs, de 1 à 21.
    public static func ecart(_ a: UInt32, _ b: UInt32) -> Double { let x = lumiere(a), y = lumiere(b); return (max(x, y) + 0.05) / (min(x, y) + 0.05) }
    private static func voile(_ c: UInt32, _ a: Double) -> UInt32 { c & 0xFFFF_FF00 | UInt32((a * 255).rounded()) }

    private static let blanc: UInt32 = 0xFFFF_FFFF, noir: UInt32 = 0x0000_00FF
    private static func etats(_ c: inout Couleurs, _ clair: Bool) {
        if clair { c.rouge = 0xA316_0FFF; c.vert = 0x0B5C_33FF; c.plus = 0xD3F1_DCFF; c.moins = 0xFBD9_D5FF } else { c.rouge = 0xFFA8_A0FF; c.vert = 0x8BE8_B3FF; c.plus = 0x173F_2AFF; c.moins = 0x5221_24FF }
    }

    /// Fond, menu de gauche, boutons et champs, choix en cours, survol, texte second, action, texte de l'action ; puis le code : mot-clé, chaîne, nombre. Sombre, puis clair.
    private static let jeux: [String: [String]] = [
        "graphite": ["#212121 #171717 #303030 #3a3a3a #474747 #d2d2d2 #ffffff #000000 #8ab8ff #9fd8a8 #f0b98a", "#ffffff #f4f4f2 #ececea #dededb #d2d2ce #3b3b39 #1f1f1e #ffffff #2438c4 #0b5c40 #8a4000"],
        "ardoise": ["#161b22 #0d1117 #262e39 #323d4c #3b4757 #d0d8e1 #2f60bd #ffffff #79b8ff #a5d6ff #ffab70", "#ffffff #eef3f9 #e4ebf4 #d3deec #c5d3e5 #333e4b #2553a8 #ffffff #1a4cb0 #0b5563 #8a4000"],
        "sable": ["#262624 #1b1a19 #383734 #45433e #4a4741 #dad7cd #4c5fb4 #ffffff #b3bfff #b7d49a #eec08a", "#fdfcf9 #f3f0e8 #ebe7dc #ddd8ca #d0cabb #3e3a32 #43529f #ffffff #3342b4 #3f5a16 #8a4000"],
    ]
    private static func gris(_ nom: String, _ clair: Bool) -> Couleurs {
        let l = jeux[nom]![clair ? 1 : 0].split(separator: " ").map { lire(String($0))! }
        var c = Couleurs(); etats(&c, clair)
        c.fond = l[0]; c.carte = l[0]; c.cote = l[1]; c.champ = l[2]; c.choisi = l[3]; c.pastille = l[3]; c.survol = l[4]
        c.encre = clair ? noir : blanc; c.doux = l[5]; c.trait = voile(c.encre, 0.1); c.action = l[6]; c.surAction = l[7]; c.accent = l[8]
        c.mot = l[8]; c.texte = l[9]; c.note = l[5]; c.nombre = l[10]; c.geste = l[8]; c.type = l[9]
        return c
    }
    private static func tour(_ t: Double, _ d: Double) -> Double { (t + d).truncatingRemainder(dividingBy: 360) }
    private static func jour(_ t: Double) -> Couleurs {
        var l = 44.0; while ecart(hsl(t, 85, l), blanc) < 4.6, l > 20 { l -= 1 }
        var c = Couleurs(); etats(&c, true)
        c.fond = hsl(t, 45, 97); c.carte = hsl(t, 60, 99); c.champ = hsl(t, 45, 93); c.cote = hsl(t, 45, 94); c.choisi = hsl(t, 60, 89); c.pastille = hsl(t, 70, 90); c.survol = hsl(t, 60, 85)
        c.action = hsl(t, 85, l); c.surAction = blanc; c.accent = hsl(t, 80, max(18, l - 9)); c.encre = noir; c.doux = hsl(t, 25, 26); c.trait = voile(c.action, 0.25)
        c.mot = hsl(t, 85, 38); c.texte = hsl(tour(t, 150), 70, 30); c.note = hsl(t, 15, 32); c.nombre = hsl(tour(t, 40), 70, 38); c.geste = c.accent; c.type = hsl(tour(t, 330), 70, 36)
        return c
    }
    private static func nuit(_ t: Double) -> Couleurs {
        // Le bouton est assez foncé pour porter un texte blanc, et le survol reste assez sombre, même en vert.
        var l = 65.0; while ecart(hsl(t, 48, l), blanc) < 4.6, l > 20 { l -= 1 }
        var h = 22.0; while ecart(hsl(t, 52, h), blanc) < 9.2, h > 12 { h -= 1 }
        var c = Couleurs(); etats(&c, false)
        c.fond = hsl(t, 55, 6); c.carte = hsl(t, 55, 10); c.champ = hsl(t, 52, 14); c.cote = hsl(t, 57, 5); c.choisi = hsl(t, 52, h - 3); c.pastille = hsl(t, 54, 18); c.survol = hsl(t, 52, h)
        c.action = hsl(t, 48, l); c.surAction = blanc; c.accent = hsl(t, 100, 83); c.encre = blanc; c.doux = hsl(t, 35, 83); c.trait = voile(c.action, 0.24)
        c.mot = hsl(t, 100, 75); c.texte = hsl(tour(t, 330), 100, 86); c.note = hsl(t, 30, 74); c.nombre = hsl(tour(t, 28), 100, 86); c.geste = c.accent; c.type = hsl(tour(t, 335), 100, 78)
        return c
    }
}
