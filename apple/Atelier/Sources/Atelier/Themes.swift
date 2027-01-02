import Foundation

/// Les couleurs choisies dans les réglages de Working Bob. Mêmes thèmes et mêmes calculs que docs/js/themes.js : changer l'un, c'est changer l'autre.
public struct Couleurs: Codable, Equatable, Sendable {
    public enum Jeu: String, Codable, CaseIterable, Sendable { case sombre, clair, systeme }
    public var theme = "graphite", jeu = Jeu.sombre, contraste = 100.0
    /// La couleur choisie pour le thème « perso » : 0xRRVVBB.
    public var perso: UInt32 = 0x4D68FF
    public init() {}
    public init(_ theme: String, _ jeu: Jeu = .sombre, contraste: Double = 100) { self.theme = theme; self.jeu = jeu; self.contraste = contraste }
}

public struct Teintes: Equatable, Sendable {
    public var clair = false
    public var fond: UInt32 = 0, carte: UInt32 = 0, champ: UInt32 = 0, cote: UInt32 = 0, choisi: UInt32 = 0, survol: UInt32 = 0
    public var encre: UInt32 = 0, doux: UInt32 = 0, action: UInt32 = 0, surAction: UInt32 = 0, vif: UInt32 = 0
    /// Le bouton à presser : bleu, ou la teinte du thème. Son texte est blanc.
    public var agit: UInt32 = 0
    public var rouge: UInt32 = 0, vert: UInt32 = 0, plus: UInt32 = 0, moins: UInt32 = 0
    public var mot: UInt32 = 0, texte: UInt32 = 0, note: UInt32 = 0, nombre: UInt32 = 0, geste: UInt32 = 0, type: UInt32 = 0
    /// Les traits de séparation, posés sur le fond.
    public var trait: UInt32 { Self.melange(fond, encre, clair ? 0.13 : 0.12) }

    /// Un thème : son nom interne et sa teinte. Sans teinte : un jeu de gris, ou la couleur de la personne.
    public static let themes: [(id: String, teinte: Double?)] = [("graphite", nil), ("encre", nil), ("ardoise", nil), ("sable", nil), ("bleu", 232), ("ocean", 200), ("foret", 150), ("braise", 18), ("iris", 275), ("perso", nil)]
    // Fond, menu, boutons et champs, choix en cours, survol, texte second, action, texte de l'action ; puis le code : mot-clé, chaîne, nombre.
    private static let gris: [String: [[UInt32]]] = [
        "graphite": [[0x212121, 0x171717, 0x303030, 0x3a3a3a, 0x474747, 0xd2d2d2, 0xffffff, 0x000000, 0x8ab8ff, 0x9fd8a8, 0xf0b98a], [0xffffff, 0xf4f4f2, 0xececea, 0xdededb, 0xd2d2ce, 0x3b3b39, 0x1f1f1e, 0xffffff, 0x2438c4, 0x0b5c40, 0x8a4000]],
        "encre": [[0x111111, 0x1e1e1e, 0x262626, 0x313131, 0x3d3d3d, 0xcfcfcf, 0xffffff, 0x000000, 0x8ab8ff, 0x9fd8a8, 0xf0b98a], [0xffffff, 0xebebe8, 0xefefed, 0xdcdcd9, 0xd0d0cc, 0x3b3b39, 0x1f1f1e, 0xffffff, 0x2438c4, 0x0b5c40, 0x8a4000]],   // lecture presque noire, menu plus clair (demande du propriétaire)
        "ardoise": [[0x161b22, 0x0d1117, 0x262e39, 0x323d4c, 0x3b4757, 0xd0d8e1, 0x2f60bd, 0xffffff, 0x79b8ff, 0xa5d6ff, 0xffab70], [0xffffff, 0xeef3f9, 0xe4ebf4, 0xd3deec, 0xc5d3e5, 0x333e4b, 0x2553a8, 0xffffff, 0x1a4cb0, 0x0b5563, 0x8a4000]],
        "sable": [[0x262624, 0x1b1a19, 0x383734, 0x45433e, 0x4a4741, 0xdad7cd, 0x4c5fb4, 0xffffff, 0xb3bfff, 0xb7d49a, 0xeec08a], [0xfdfcf9, 0xf3f0e8, 0xebe7dc, 0xddd8ca, 0xd0cabb, 0x3e3a32, 0x43529f, 0xffffff, 0x3342b4, 0x3f5a16, 0x8a4000]],
    ]

    public init(_ c: Couleurs, systemeClair: Bool = false) {
        clair = c.jeu == .clair || c.jeu == .systeme && systemeClair
        let k = (min(max(c.contraste, 60), 160) - 100) / 100, ink = Self.tsl(0, 0, clair ? Self.borne(-k * 40, 0, 40) : Self.borne(100 + k * 40, 60, 100))
        encre = ink
        (rouge, vert, plus, moins) = clair ? (0xa3160f, 0x0b5c33, 0xd3f1dc, 0xfbd9d5) : (0xffa8a0, 0x8be8b3, 0x1b4a30, 0x5a2024)
        agit = clair ? 0x1433ff : 0x3d57ff
        if let t = c.theme == "perso" ? Self.teinte(c.perso) : Self.themes.first(where: { $0.id == c.theme })?.teinte { teinter(t, k) } else {
            let g = (Self.gris[c.theme] ?? Self.gris["graphite"]!)[clair ? 1 : 0]
            fond = g[0]; carte = g[0]; cote = g[1]; champ = g[2]; choisi = g[3]; survol = g[4]
            doux = k > 0 ? Self.melange(g[5], ink, min(1, k * 1.6)) : Self.melange(g[5], g[0], -k * 0.6)
            action = g[6]; surAction = g[7]; vif = g[8]; mot = g[8]; texte = g[9]; note = doux; nombre = g[10]; geste = g[8]; type = g[9]
        }
    }
    private mutating func teinter(_ t: Double, _ k: Double) {
        let h = Self.tsl
        surAction = 0xffffff
        if clair {
            var l = 44.0; while Self.ecart(h(t, 85, l), 0xffffff) < 4.6, l > 20 { l -= 1 }
            action = h(t, 85, l); fond = h(t, 45, 97); carte = h(t, 60, 99); champ = h(t, 45, 93); cote = h(t, 45, 94); choisi = h(t, 60, 89); survol = h(t, 60, 85)
            doux = h(t, 25, Self.borne(26 - k * 22, 8, 40)); vif = h(t, 80, max(18, l - 9))
            mot = h(t, 85, 38); texte = h((t + 150).truncatingRemainder(dividingBy: 360), 70, 30); note = h(t, 15, 32); nombre = h((t + 40).truncatingRemainder(dividingBy: 360), 70, 38); type = h((t + 330).truncatingRemainder(dividingBy: 360), 70, 36)
        } else {
            // Le bouton est assez foncé pour porter un texte blanc, et le survol reste assez sombre, même en vert.
            var l = 65.0; while Self.ecart(h(t, 48, l), 0xffffff) < 4.6, l > 20 { l -= 1 }
            var s = 22.0; while Self.ecart(h(t, 52, s), 0xffffff) < 9.2, s > 12 { s -= 1 }
            action = h(t, 48, l); fond = h(t, 55, 6); carte = h(t, 55, 10); champ = h(t, 52, 14); cote = h(t, 57, 5); choisi = h(t, 52, s - 3); survol = h(t, 52, s)
            doux = h(t, 35, Self.borne(83 + k * 24, 60, 96)); vif = h(t, 100, 83)
            mot = h(t, 100, 75); texte = h((t + 330).truncatingRemainder(dividingBy: 360), 100, 86); note = h(t, 30, 74); nombre = h((t + 28).truncatingRemainder(dividingBy: 360), 100, 86); type = h((t + 335).truncatingRemainder(dividingBy: 360), 100, 78)
        }
        geste = vif; agit = action
    }

    private static func borne(_ v: Double, _ a: Double, _ b: Double) -> Double { max(a, min(b, v)) }
    private static func rvb(_ c: UInt32) -> [Double] { [Double(c >> 16 & 255), Double(c >> 8 & 255), Double(c & 255)] }
    private static func arrondi(_ x: Double) -> UInt32 { UInt32(max(0, min(255, (x + 0.5).rounded(.down)))) }
    /// Teinte, saturation, lumière.
    public static func tsl(_ t: Double, _ s: Double, _ l: Double) -> UInt32 {
        let s = s / 100, l = l / 100, a = s * min(l, 1 - l)
        func f(_ n: Double) -> UInt32 { let k = (n + t / 30).truncatingRemainder(dividingBy: 12); return arrondi(255 * (l - a * max(-1, min(k - 3, 9 - k, 1)))) }
        return f(0) << 16 | f(8) << 8 | f(4)
    }
    public static func melange(_ a: UInt32, _ b: UInt32, _ k: Double) -> UInt32 { zip(rvb(a), rvb(b)).reduce(0) { $0 << 8 | arrondi($1.0 * (1 - k) + $1.1 * k) } }
    /// La teinte d'une couleur, de 0 à 359. Un gris n'en a pas : c'est le bleu de Bob.
    public static func teinte(_ c: UInt32) -> Double {
        let x = rvb(c).map { $0 / 255 }, m = x.max()!, d = m - x.min()!; guard d > 0 else { return 232 }
        let h = m == x[0] ? ((x[1] - x[2]) / d + 6).truncatingRemainder(dividingBy: 6) : m == x[1] ? (x[2] - x[0]) / d + 2 : (x[0] - x[1]) / d + 4
        return (60 * h + 0.5).rounded(.down).truncatingRemainder(dividingBy: 360)
    }
    /// Écart de lisibilité entre deux couleurs, de 1 à 21.
    public static func ecart(_ a: UInt32, _ b: UInt32) -> Double {
        func lum(_ c: UInt32) -> Double { let v = rvb(c).map { x -> Double in let y = x / 255; return y <= 0.03928 ? y / 12.92 : pow((y + 0.055) / 1.055, 2.4) }; return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] }
        let x = lum(a), y = lum(b); return (max(x, y) + 0.05) / (min(x, y) + 0.05)
    }
}
