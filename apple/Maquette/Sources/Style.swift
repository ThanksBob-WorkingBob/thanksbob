import SwiftUI

/// Graphite, le thème de départ de Working Bob (docs/js/themes.js) : des gris, du texte blanc, une action blanche.
enum Theme {
    private static func c(_ h: UInt32) -> Color { Color(.sRGB, red: Double(h >> 16 & 255) / 255, green: Double(h >> 8 & 255) / 255, blue: Double(h & 255) / 255) }
    static let fond = c(0x171717), carte = c(0x212121), champ = c(0x2A2A2A), choisi = c(0x3A3A3A)
    static let encre = Color.white, doux = c(0xA6A6A6), eteint = c(0x6E6E6E), trait = Color.white.opacity(0.09)
    static let bleu = c(0x8AB8FF), vert = c(0x9FD8A8), ambre = c(0xF0B98A), rouge = c(0xFF9A94)
    static let plus = c(0x1C3324), moins = c(0x3B2021)
    /// La couleur d'une limite selon la part déjà prise.
    static func niveau(_ pris: Double) -> Color { pris > 0.8 ? rouge : pris > 0.5 ? ambre : vert }
    /// Le code : mot-clé, texte entre guillemets, nombre.
    static let mot = c(0x8AB8FF), texte = c(0x9FD8A8), nombre = c(0xF0B98A)
}

/// Les mêmes écarts partout : 4, 8, 12, 16, 24, et 20 sur les bords de l'écran.
enum Pas {
    static let xs: CGFloat = 4, s: CGFloat = 8, m: CGFloat = 12, l: CGFloat = 16, xl: CGFloat = 24, bord: CGFloat = 20
}

extension Font {
    /// Chemins, branches, commandes.
    static func code(_ taille: CGFloat = 12.5, _ poids: Font.Weight = .regular) -> Font { .system(size: taille, weight: poids, design: .monospaced) }
}

struct Trait: View {
    var retrait: CGFloat = 0
    var body: some View { Rectangle().fill(Theme.trait).frame(height: 1).padding(.leading, retrait) }
}

/// L'action principale : blanche, comme dans Graphite.
struct Plein: ButtonStyle {
    var petit = false
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.font(petit ? Font.footnote.weight(.semibold) : Font.subheadline.weight(.semibold)).lineLimit(1).foregroundStyle(.black)
            .padding(.horizontal, petit ? 12 : 16).frame(minHeight: petit ? 30 : 40)
            .background(Color.white.opacity(configuration.isPressed ? 0.75 : 1), in: .capsule)
    }
}
struct Creux: ButtonStyle {
    var petit = false
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.font(petit ? Font.footnote.weight(.semibold) : Font.subheadline.weight(.semibold)).lineLimit(1).foregroundStyle(Theme.encre)
            .padding(.horizontal, petit ? 12 : 16).frame(minHeight: petit ? 30 : 40)
            .background(configuration.isPressed ? Theme.choisi : Theme.champ, in: .capsule)
    }
}

/// Un filtre qui dit aussi combien il y en a.
struct Puce: View {
    let titre: String, nombre: Int, choisie: Bool, action: () -> Void
    var body: some View {
        Button(action: action) {
            HStack(spacing: 6) {
                Text(titre)
                if nombre > 0 { Text(verbatim: "\(nombre)").monospacedDigit().foregroundStyle(choisie ? Color.black.opacity(0.55) : Theme.eteint) }
            }
            .font(.subheadline.weight(.medium)).foregroundStyle(choisie ? .black : Theme.doux)
            .padding(.horizontal, 14).frame(height: 34).background(choisie ? Color.white : Theme.carte, in: .capsule)
        }
        .buttonStyle(.plain).accessibilityAddTraits(choisie ? .isSelected : [])
    }
}

/// Le petit titre d'un groupe de lignes.
struct Rubrique: View {
    let texte: String
    init(_ texte: String) { self.texte = texte }
    var body: some View {
        Text(texte.uppercased()).font(.caption.weight(.semibold)).tracking(0.6).foregroundStyle(Theme.eteint).accessibilityAddTraits(.isHeader)
    }
}

/// Lignes ajoutées et retirées.
struct Compte: View {
    let plus: Int, moins: Int
    var body: some View {
        HStack(spacing: 6) { Text(verbatim: "+\(plus)").foregroundStyle(Theme.vert); Text(verbatim: "−\(moins)").foregroundStyle(Theme.rouge) }
            .font(.code(12, .medium))
            .accessibilityElement().accessibilityLabel("\(plus) lignes ajoutées, \(moins) retirées")
    }
}

/// Projet et branche, comme dans un terminal.
struct Branche: View {
    let projet: String, branche: String
    var body: some View {
        HStack(spacing: 6) {
            Text(projet)
            Image(systemName: "arrow.triangle.branch").font(.system(size: 10, weight: .semibold))
            Text(branche).truncationMode(.middle)
        }
        .font(.code()).foregroundStyle(Theme.doux).lineLimit(1)
        .accessibilityElement().accessibilityLabel("\(projet), branche \(branche)")
    }
}

/// Une commande ou une sortie de terminal.
struct Bloc: View {
    let lignes: [String]
    var invite = false
    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            VStack(alignment: .leading, spacing: 3) {
                ForEach(Array(lignes.enumerated()), id: \.offset) { i, l in
                    Text(verbatim: invite && i == 0 ? "$ " + l : l).font(.code(12.5))
                        .foregroundStyle(l.hasPrefix("✓") ? Theme.vert : l.hasPrefix("✕") ? Theme.rouge : invite && i == 0 ? Theme.encre : Theme.doux)
                }
            }
            .padding(Pas.m)
        }
        .frame(maxWidth: .infinity, alignment: .leading).background(Color.black.opacity(0.35), in: .rect(cornerRadius: 10))
    }
}

/// Colore une ligne de code : mots-clés, textes, nombres.
enum Code {
    static let mots: Set<String> = ["const", "let", "return", "export", "function", "if", "else", "import", "from", "await", "async", "new", "for", "of", "test", "expect"]
    static func teinte(_ m: String) -> Color { mots.contains(m) ? Theme.mot : Int(m) != nil ? Theme.nombre : Theme.encre }
    static func colorer(_ ligne: String) -> AttributedString {
        var r = AttributedString(), mot = ""
        var guillemet: Character?
        func poser(_ s: String, _ c: Color) { guard !s.isEmpty else { return }; var a = AttributedString(s); a.foregroundColor = c; r.append(a) }
        for c in ligne {
            if let g = guillemet {
                mot.append(c)
                if c == g { poser(mot, Theme.texte); mot = ""; guillemet = nil }
            } else if c == "\"" || c == "'" || c == "`" {
                poser(mot, teinte(mot)); mot = String(c); guillemet = c
            } else if c.isLetter || c.isNumber || c == "_" {
                mot.append(c)
            } else {
                poser(mot, teinte(mot)); mot = ""; poser(String(c), Theme.doux)
            }
        }
        poser(mot, guillemet == nil ? teinte(mot) : Theme.texte)
        return r
    }
}
