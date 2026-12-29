import SwiftUI

/// Les couleurs de Working Bob, les mêmes que sur ordinateur (ThanksBob/Code/Style.swift).
enum Palette {
    private static func c(_ h: UInt32) -> Color { Color(.sRGB, red: Double(h >> 16 & 255) / 255, green: Double(h >> 8 & 255) / 255, blue: Double(h & 255) / 255) }
    static let fond = c(0x070A18), carte = c(0x0B1026), champ = c(0x111836), pastille = c(0x151E47), trait = c(0x1C2659)
    static let encre = c(0xDDE3FF), doux = c(0x8F9BCB), bleu = c(0x4D68FF), accent = c(0xA9B7FF), rouge = c(0xFF938C), vert = c(0x9BE8BD), ambre = c(0xFFD08A)
    static let plus = c(0x13331F), moins = c(0x3D1A1D)
}

extension View {
    /// Une carte : le contenu n'est pas en verre, seules les barres le sont.
    func carte(_ fond: Color = Palette.carte, coins: CGFloat = 22) -> some View {
        background(fond, in: .rect(cornerRadius: coins)).overlay { RoundedRectangle(cornerRadius: coins).strokeBorder(Palette.trait) }
    }
}

/// Le bouton principal d'une carte : une seule action évidente par ligne.
struct Premier: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.font(.body.weight(.semibold)).lineLimit(1).minimumScaleFactor(0.8).foregroundStyle(.white).padding(.horizontal, 14)
            .frame(maxWidth: .infinity, minHeight: 46).background(Palette.bleu.opacity(configuration.isPressed ? 0.75 : 1), in: .capsule)
    }
}
struct Second: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.font(.body.weight(.medium)).lineLimit(1).minimumScaleFactor(0.8).foregroundStyle(Palette.encre).padding(.horizontal, 14)
            .frame(maxWidth: .infinity, minHeight: 46).background(configuration.isPressed ? Palette.trait : Palette.pastille, in: .capsule)
    }
}
/// Un petit bouton au bout d'une ligne.
struct Petit: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.font(.subheadline.weight(.semibold)).lineLimit(1).foregroundStyle(Palette.encre).padding(.horizontal, 14)
            .frame(minHeight: 36).background(configuration.isPressed ? Palette.trait : Palette.pastille, in: .capsule)
    }
}

/// Le titre d'une partie de l'écran, avec le nombre de choses qui s'y trouvent.
struct Titre: View {
    let texte: String
    var nombre = 0
    init(_ texte: String, nombre: Int = 0) { self.texte = texte; self.nombre = nombre }
    var body: some View {
        HStack(spacing: 8) {
            Text(texte).font(.title3.bold()).foregroundStyle(Palette.encre)
            if nombre > 0 { Text(verbatim: "\(nombre)").font(.footnote.bold()).foregroundStyle(Palette.fond).padding(.horizontal, 8).padding(.vertical, 2).background(Palette.accent, in: .capsule) }
        }
        .accessibilityElement(children: .combine).accessibilityAddTraits(.isHeader)
    }
}

/// L'état, toujours écrit en mots : une icône seule ne se devine pas.
struct Etiquette: View {
    let texte: String, image: String, teinte: Color
    init(_ texte: String, _ image: String, _ teinte: Color) { self.texte = texte; self.image = image; self.teinte = teinte }
    var body: some View { Label(texte, systemImage: image).font(.footnote.weight(.semibold)).foregroundStyle(teinte) }
}

/// Lignes ajoutées et retirées.
struct Compte: View {
    let plus: Int, moins: Int
    var body: some View {
        HStack(spacing: 6) { Text(verbatim: "+\(plus)").foregroundStyle(Palette.vert); Text(verbatim: "−\(moins)").foregroundStyle(Palette.rouge) }
            .font(.footnote.weight(.semibold).monospacedDigit())
            .accessibilityElement().accessibilityLabel("\(plus) lignes ajoutées, \(moins) retirées")
    }
}
