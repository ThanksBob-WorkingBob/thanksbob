#if os(macOS)
import Atelier
import SwiftUI

/// Les couleurs de Working Bob, celles du thème choisi (ChoixTheme.swift). Les mêmes que sur Windows et Linux.
enum Palette {
    /// Une couleur écrite 0xRRVVBBAA.
    static func c(_ h: UInt32) -> Color { Color(.sRGB, red: Double(h >> 24 & 255) / 255, green: Double(h >> 16 & 255) / 255, blue: Double(h >> 8 & 255) / 255, opacity: Double(h & 255) / 255) }
    static func hexa(_ k: Color) -> String? {
        guard let n = NSColor(k).usingColorSpace(.sRGB) else { return nil }
        let l = [n.redComponent, n.greenComponent, n.blueComponent].map { Int((min(1, max(0, $0)) * 255).rounded()) }
        return String(format: "#%02x%02x%02x", l[0], l[1], l[2])
    }
    private static var h: Couleurs { Habit.commun.couleurs }
    static var apparence: ColorScheme? { Habit.commun.clair ? .light : .dark }
    static var fond: Color { c(h.fond) }
    static var carte: Color { c(h.carte) }
    static var champ: Color { c(h.champ) }
    static var nuit: Color { c(h.cote) }
    static var choisi: Color { c(h.choisi) }
    static var pastille: Color { c(h.pastille) }
    static var survol: Color { c(h.survol) }
    static var trait: Color { c(h.trait) }
    static var encre: Color { c(h.encre) }
    static var doux: Color { c(h.doux) }
    static var bleu: Color { c(h.action) }
    static var surBleu: Color { c(h.surAction) }
    static var accent: Color { c(h.accent) }
    static var rouge: Color { c(h.rouge) }
    static var vert: Color { c(h.vert) }
    static var plus: Color { c(h.plus) }
    static var moins: Color { c(h.moins) }
    static func code(_ g: Coloration.Genre) -> NSColor {
        let k: UInt32 = switch g { case .mot: h.mot; case .texte: h.texte; case .note: h.note; case .nombre: h.nombre; case .action: h.geste; case .type: h.type }
        return NSColor(c(k))
    }
}

struct Trait: View { var debout = false; var body: some View { Rectangle().fill(Palette.trait).frame(width: debout ? 1 : nil, height: debout ? nil : 1) } }

/// Un bouton à icône. Son nom s'affiche au passage de la souris.
struct Bouton: View {
    let image: String, nom: String, actif: Bool, action: () -> Void
    @State private var dessus = false
    init(_ i: String, _ n: String, actif: Bool = false, _ a: @escaping () -> Void) { image = i; nom = n; self.actif = actif; action = a }
    var body: some View {
        Button(action: action) { Image(systemName: image).font(.system(size: 13, weight: .medium)).frame(width: 32, height: 30).background(actif || dessus ? Palette.pastille : .clear, in: .rect(cornerRadius: 8)).contentShape(.rect) }
            .buttonStyle(.plain).foregroundStyle(actif ? Palette.encre : Palette.doux).help(nom).accessibilityLabel(nom).onHover { dessus = $0 }
    }
}
struct Onglet: View {
    let titre: String, actif: Bool, fermer: (() -> Void)?, action: () -> Void
    init(titre: String, actif: Bool, fermer: (() -> Void)? = nil, action: @escaping () -> Void) { self.titre = titre; self.actif = actif; self.fermer = fermer; self.action = action }
    var body: some View {
        HStack(spacing: 4) {
            Button(action: action) { Text(titre).font(.system(size: 13, weight: actif ? .semibold : .regular)).lineLimit(1).padding(.vertical, 6).contentShape(.rect) }.buttonStyle(.plain)
            if let fermer { Button(action: fermer) { Image(systemName: "xmark").font(.system(size: 9, weight: .bold)).frame(width: 18, height: 18).contentShape(.rect) }.buttonStyle(.plain).foregroundStyle(Palette.doux).accessibilityLabel(L("Fermer \(titre)")) }
        }
        .padding(.horizontal, 10).foregroundStyle(actif ? Palette.encre : Palette.doux).background(actif ? Palette.pastille : .clear, in: .rect(cornerRadius: 8)).fixedSize()
        .accessibilityAddTraits(actif ? .isSelected : [])
    }
}
/// Une ligne de menu, à gauche.
struct LigneMenu<Droite: View>: View {
    let image: String, titre: String, choisie: Bool, action: () -> Void, droite: Droite
    @State private var dessus = false
    init(_ i: String, _ t: String, choisie: Bool = false, action: @escaping () -> Void, @ViewBuilder droite: () -> Droite) { image = i; titre = t; self.choisie = choisie; self.action = action; self.droite = droite() }
    var body: some View {
        Button(action: action) {
            HStack(spacing: 10) { if !image.isEmpty { Image(systemName: image).frame(width: 18).foregroundStyle(Palette.doux) }; Text(titre).lineLimit(1); Spacer(minLength: 0); droite }
                .font(.system(size: 13.5)).padding(.horizontal, 10).frame(height: 34).background(choisie ? Palette.choisi : dessus ? Palette.champ : .clear, in: .rect(cornerRadius: 8)).contentShape(.rect)
        }
        .buttonStyle(.plain).onHover { dessus = $0 }.accessibilityAddTraits(choisie ? .isSelected : [])
    }
}
extension LigneMenu where Droite == EmptyView {
    init(_ i: String, _ t: String, choisie: Bool = false, action: @escaping () -> Void) { self.init(i, t, choisie: choisie, action: action) { EmptyView() } }
}
struct Premier: ButtonStyle { func makeBody(configuration: Configuration) -> some View { CorpsBouton(c: configuration, premier: true) } }
struct Second: ButtonStyle { func makeBody(configuration: Configuration) -> some View { CorpsBouton(c: configuration, premier: false) } }
/// Une vue à part, pour suivre le thème.
private struct CorpsBouton: View {
    let c: ButtonStyleConfiguration, premier: Bool
    @Environment(\.isEnabled) private var ouvert
    private var fond: Color { premier ? Palette.bleu.opacity(c.isPressed ? 0.8 : 1) : c.isPressed ? Palette.survol : Palette.pastille }
    var body: some View {
        c.label.font(.system(size: premier ? 13.5 : 13, weight: premier ? .semibold : .medium)).lineLimit(1).fixedSize().foregroundStyle(premier ? Palette.surBleu : Palette.encre)
            .padding(.horizontal, premier ? 15 : 13).frame(minHeight: premier ? 34 : 30).background(fond, in: .rect(cornerRadius: 8)).opacity(ouvert ? 1 : 0.45)
    }
}
extension View {
    /// Un cadre discret, pour une carte ou un champ.
    func cadre(_ fond: Color = Palette.carte, coins: CGFloat = 10) -> some View { background(fond, in: .rect(cornerRadius: coins)).overlay { RoundedRectangle(cornerRadius: coins).strokeBorder(Palette.trait) } }
}

enum Chiffres {
    static func argent(_ d: Double) -> String { let f = FloatingPointFormatStyle<Double>.Currency(code: "USD").presentation(.narrow); return d > 0 && d < 0.01 ? "< " + 0.01.formatted(f) : d.formatted(f) }
    static func nombre(_ n: Int) -> String { n < 1000 ? "\(n)" : n.formatted(.number.notation(.compactName).precision(.fractionLength(0...1))) }
}
extension Effort {
    var nom: String { switch self { case .low: L("Faible"); case .medium: L("Moyenne"); case .high: L("Élevée"); case .xhigh: L("Très élevée"); case .max: L("Maximale") } }
}
extension Auto {
    static var niveaux: [String] { [L("Simple"), L("Moyenne"), L("Complexe")] }
    static func dire(_ r: Raison) -> String {
        switch r {
        case .court: L("Demande courte.")
        case .simple: L("Petite tâche : traduire, renommer, résumer…")
        case .travail: L("Il faut créer, corriger ou expliquer.")
        case .complexe: L("Gros travail : conception, sécurité, tout un projet…")
        case .code: L("Elle contient du code.")
        case .etapes: L("Elle a plusieurs étapes ou plusieurs fichiers.")
        case .long: L("Le texte est long.")
        case .suite: L("Suite de la demande d’avant.")
        case .rate: L("La réponse d’avant n’a pas suffi.")
        case .plus: L("Vous avez demandé une IA plus forte.")
        }
    }
}
#endif
