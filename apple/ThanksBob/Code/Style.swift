#if os(macOS)
import Atelier
import SwiftUI

/// Le thème choisi dans les réglages, et le clair ou le sombre du Mac.
@Observable
final class TeinteMac: @unchecked Sendable {
    static let commun = TeinteMac()
    private(set) var t = Teintes(Couleurs())
    @ObservationIgnored private var choix = Couleurs()
    private static var macClair: Bool { UserDefaults.standard.string(forKey: "AppleInterfaceStyle") != "Dark" }
    private init() {
        DistributedNotificationCenter.default().addObserver(forName: Notification.Name("AppleInterfaceThemeChangedNotification"), object: nil, queue: .main) { [weak self] _ in self.map { $0.poser($0.choix) } }
    }
    func poser(_ c: Couleurs) { choix = c; let n = Teintes(c, systemeClair: Self.macClair); if n != t { t = n } }
}

/// Les couleurs de Working Bob, les mêmes que sur Windows et Linux : Atelier/Themes.swift.
enum Palette {
    static func couleur(_ h: UInt32) -> Color { Color(.sRGB, red: Double(h >> 16 & 255) / 255, green: Double(h >> 8 & 255) / 255, blue: Double(h & 255) / 255) }
    static var t: Teintes { TeinteMac.commun.t }
    static var schema: ColorScheme { t.clair ? .light : .dark }
    static var fond: Color { couleur(t.fond) }
    static var carte: Color { couleur(t.carte) }
    static var champ: Color { couleur(t.champ) }
    static var nuit: Color { couleur(t.cote) }
    static var choisi: Color { couleur(t.choisi) }
    static var pastille: Color { couleur(t.choisi) }
    static var trait: Color { couleur(t.trait) }
    static var survol: Color { couleur(t.survol) }
    static var encre: Color { couleur(t.encre) }
    static var doux: Color { couleur(t.doux) }
    static var bleu: Color { couleur(t.action) }
    static var surBleu: Color { couleur(t.surAction) }
    static var accent: Color { couleur(t.vif) }
    static var rouge: Color { couleur(t.rouge) }
    static var vert: Color { couleur(t.vert) }
    static var plus: Color { couleur(t.plus) }
    static var moins: Color { couleur(t.moins) }
    /// Le terminal reste sombre : les programmes y choisissent leurs couleurs pour un fond noir.
    static var terminal: Color { t.clair ? couleur(0x171717) : nuit }
    static func code(_ g: Coloration.Genre) -> NSColor {
        let c = switch g { case .mot: t.mot; case .texte: t.texte; case .note: t.note; case .nombre: t.nombre; case .action: t.geste; case .type: t.type }
        return NSColor(couleur(c))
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
struct Premier: ButtonStyle {
    @Environment(\.isEnabled) private var ouvert
    func makeBody(configuration: Configuration) -> some View { configuration.label.font(.system(size: 13.5, weight: .semibold)).lineLimit(1).fixedSize().foregroundStyle(Palette.surBleu).padding(.horizontal, 15).frame(minHeight: 34).background(Palette.bleu.opacity(configuration.isPressed ? 0.8 : 1), in: .rect(cornerRadius: 8)).opacity(ouvert ? 1 : 0.45) }
}
struct Second: ButtonStyle {
    @Environment(\.isEnabled) private var ouvert
    func makeBody(configuration: Configuration) -> some View { configuration.label.font(.system(size: 13, weight: .medium)).lineLimit(1).fixedSize().foregroundStyle(Palette.encre).padding(.horizontal, 13).frame(minHeight: 30).background(configuration.isPressed ? Palette.survol : Palette.pastille, in: .rect(cornerRadius: 8)).opacity(ouvert ? 1 : 0.45) }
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
