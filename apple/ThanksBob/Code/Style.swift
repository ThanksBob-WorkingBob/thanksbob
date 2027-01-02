#if os(macOS)
import Atelier
import SwiftUI

/// Le thème choisi dans les réglages, et le clair ou le sombre du Mac.
@Observable
final class TeinteMac: @unchecked Sendable {
    static let commun = TeinteMac()
    private(set) var t = Teintes(Couleurs())
    /// Les polices et l'opacité du verre choisies.
    private(set) var police = Police()
    private(set) var opacite = 0.0
    @ObservationIgnored private var choix = Couleurs()
    private static var macClair: Bool { UserDefaults.standard.string(forKey: "AppleInterfaceStyle") != "Dark" }
    private init() {
        DistributedNotificationCenter.default().addObserver(forName: Notification.Name("AppleInterfaceThemeChangedNotification"), object: nil, queue: .main) { [weak self] _ in self.map { $0.poser($0.choix) } }
    }
    func poser(_ a: Confort) { let p = Police(nom: a.policeNom, mono: a.mono, corps: a.corps ?? 14, code: a.tcode ?? 13); if p != police { police = p }; let o = Double(a.verre ?? 0) / 100; if o != opacite { opacite = o }; Heures.choix = a.heure ?? 0 }
    func poser(_ c: Couleurs) { choix = c; let n = Teintes(c, systemeClair: Self.macClair); if n != t { t = n } }
}

/// Les polices de l'application : celles du Mac, sauf si la personne en écrit une autre. Un nom inconnu laisse celles du Mac.
struct Police: Equatable, Sendable {
    var nom: String?, mono: String?, corps = 14, code = 13
    init(nom: String? = nil, mono: String? = nil, corps: Int = 14, code: Int = 13) { self.nom = Self.connue(nom); self.mono = Self.connue(mono); self.corps = corps; self.code = code }
    private static func connue(_ n: String?) -> String? { n.map { $0.trimmingCharacters(in: .whitespaces) }.flatMap { $0.isEmpty || NSFont(name: $0, size: 12) == nil && !NSFontManager.shared.availableFontFamilies.contains($0) ? nil : $0 } }
    var k: CGFloat { CGFloat(corps) / 14 }
    private static func ns(_ n: String?, _ t: CGFloat) -> NSFont? { n.flatMap { NSFont(name: $0, size: t) ?? NSFontManager.shared.font(withFamily: $0, traits: [], weight: 5, size: t) } }
    static func nsTexte(_ t: CGFloat) -> NSFont { let p = TeinteMac.commun.police; return ns(p.nom, t * p.k) ?? .systemFont(ofSize: t * p.k) }
    static func nsCode(_ t: CGFloat) -> NSFont { ns(TeinteMac.commun.police.mono, t) ?? .monospacedSystemFont(ofSize: t, weight: .regular) }
}
extension Font {
    /// La police de tout l'écran.
    static func wb(size: CGFloat, weight: Font.Weight = .regular, design: Font.Design = .default) -> Font {
        let p = TeinteMac.commun.police
        if design == .monospaced { return p.mono.map { .custom($0, fixedSize: size).weight(weight) } ?? .system(size: size, weight: weight, design: .monospaced) }
        if design == .default, let n = p.nom { return .custom(n, fixedSize: size * p.k).weight(weight) }
        return .system(size: size * p.k, weight: weight, design: design)
    }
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
    /// Ce qui est choisi, sur du verre : un voile, pour que le verre reste visible.
    static var touche: Color { encre.opacity(t.clair ? 0.09 : 0.13) }
    static var trait: Color { couleur(t.trait) }
    static var survol: Color { couleur(t.survol) }
    static var encre: Color { couleur(t.encre) }
    static var doux: Color { couleur(t.doux) }
    static var bleu: Color { couleur(t.action) }
    static var surBleu: Color { couleur(t.surAction) }
    static var accent: Color { couleur(t.vif) }
    /// Le bouton à presser. Son texte est blanc.
    static var agit: Color { couleur(t.agit) }
    /// Une couleur qui veut dire quelque chose : Atelier/Sens.swift.
    static func sens(_ s: Sens) -> Color { couleur(t[s]) }
    static var rouge: Color { sens(.rouge) }
    static var vert: Color { sens(.vert) }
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
        Button(action: action) { Image(systemName: image).font(.wb(size: 13, weight: .medium)).frame(width: 32, height: 30).background(actif || dessus ? Palette.touche : .clear, in: .capsule).contentShape(.rect) }
            .buttonStyle(.plain).foregroundStyle(actif ? Palette.encre : Palette.doux).help(nom).accessibilityLabel(nom).onHover { dessus = $0 }
    }
}
struct Onglet: View {
    let titre: String, image: String?, actif: Bool, fermer: (() -> Void)?, action: () -> Void
    init(titre: String, image: String? = nil, actif: Bool, fermer: (() -> Void)? = nil, action: @escaping () -> Void) { self.titre = titre; self.image = image; self.actif = actif; self.fermer = fermer; self.action = action }
    var body: some View {
        HStack(spacing: 4) {
            Button(action: action) { HStack(spacing: 6) { if let image { Image(systemName: image).font(.wb(size: 11)) }; Text(titre).font(.wb(size: 13, weight: actif ? .semibold : .regular)).lineLimit(1) }.padding(.vertical, 6).contentShape(.rect) }.buttonStyle(.plain)
            if let fermer { Button(action: fermer) { Image(systemName: "xmark").font(.wb(size: 9, weight: .bold)).frame(width: 18, height: 18).contentShape(.rect) }.buttonStyle(.plain).foregroundStyle(Palette.doux).accessibilityLabel(L("Fermer \(titre)")) }
        }
        .padding(.horizontal, 10).foregroundStyle(actif ? Palette.encre : Palette.doux).background(actif ? Palette.touche : .clear, in: .capsule).fixedSize()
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
                .font(.wb(size: 13.5)).padding(.horizontal, 10).frame(height: 34).background(choisie ? Palette.touche : dessus ? Palette.touche.opacity(0.5) : .clear, in: .rect(cornerRadius: 11, style: .continuous)).contentShape(.rect)
        }
        .buttonStyle(.plain).onHover { dessus = $0 }.accessibilityAddTraits(choisie ? .isSelected : [])
    }
}
extension LigneMenu where Droite == EmptyView {
    init(_ i: String, _ t: String, choisie: Bool = false, action: @escaping () -> Void) { self.init(i, t, choisie: choisie, action: action) { EmptyView() } }
}
extension EnvironmentValues {
    /// Vrai pour ce qui est posé sur une plaque de verre : pas de verre sur du verre, comme le demande Apple.
    @Entry var surVerre = false
}
extension View {
    /// `plein` : un fond sous le texte, pour rester lisible au-dessus d'une page ou d'une image blanche.
    /// Liquid Glass, pour ce qui flotte au-dessus du contenu : le menu, les barres, la zone de texte, les cartes.
    func verre(_ coins: CGFloat = 20, teinte: Color? = nil, plein: Double = 0) -> some View { let o = max(plein, TeinteMac.commun.opacite); return environment(\.surVerre, true).background { if o > 0 { RoundedRectangle(cornerRadius: coins, style: .continuous).fill(Palette.nuit.opacity(o)) } }.glassEffect(.regular.tint(teinte ?? (Palette.t.clair ? nil : Color.white.opacity(0.07))), in: .rect(cornerRadius: coins, style: .continuous)) }
    /// Une carte du contenu, ou un champ : jamais en verre, juste un voile. Aucun contour (demande du propriétaire) : un bloc se voit à son fond, et le champ où l'on écrit s'éclaircit.
    func cadre(_ fond: Color = Palette.carte, coins: CGFloat = 14) -> some View { modifier(Cadre(fond: fond, coins: coins)) }
}
private struct Cadre: ViewModifier {
    let fond: Color, coins: CGFloat
    @FocusState private var ecrit: Bool
    func body(content: Content) -> some View {
        if fond == Palette.champ { content.focused($ecrit).background(ecrit ? Palette.touche : fond.opacity(0.72), in: .rect(cornerRadius: coins, style: .continuous)) } else { content.background(fond.opacity(0.72), in: .rect(cornerRadius: coins, style: .continuous)) }
    }
}
/// Le bouton principal : du verre teinté. Sur une plaque de verre, il est plein.
struct Premier: ButtonStyle {
    @Environment(\.isEnabled) private var ouvert
    @Environment(\.surVerre) private var surVerre
    func makeBody(configuration: Configuration) -> some View {
        let l = configuration.label.font(.wb(size: 13.5, weight: .semibold)).lineLimit(1).fixedSize().foregroundStyle(.white).padding(.horizontal, 16).frame(minHeight: 34)
        Group { if surVerre { l.background(Palette.agit.opacity(configuration.isPressed ? 0.8 : 1), in: .capsule) } else { l.background(Palette.agit, in: .capsule).glassEffect(.regular.interactive(), in: .capsule) } }.contentShape(.capsule).opacity(ouvert ? 1 : 0.45)
    }
}
/// Un interrupteur : vert quand il est allumé, dans tous les thèmes.
struct Bascule: ToggleStyle { func makeBody(configuration: Configuration) -> some View { Toggle(configuration).toggleStyle(.switch).tint(Palette.sens(.allume)) } }
struct Second: ButtonStyle {
    @Environment(\.isEnabled) private var ouvert
    @Environment(\.surVerre) private var surVerre
    func makeBody(configuration: Configuration) -> some View {
        let l = configuration.label.font(.wb(size: 13, weight: .medium)).lineLimit(1).fixedSize().foregroundStyle(Palette.encre).padding(.horizontal, 14).frame(minHeight: 32)
        Group { if surVerre { l.background(Palette.touche.opacity(configuration.isPressed ? 0.6 : 1), in: .capsule) } else { l.glassEffect(.regular.interactive(), in: .capsule) } }.contentShape(.capsule).opacity(ouvert ? 1 : 0.45)
    }
}
/// Les trois boutons de la fenêtre, posés dans la plaque de verre du menu et non sur son bord.
struct Feux: NSViewRepresentable {
    final class Vue: NSView {
        private var ecoutes: [Any] = []
        override func hitTest(_ p: NSPoint) -> NSView? { nil }
        override func viewDidMoveToWindow() {
            ecoutes.forEach(NotificationCenter.default.removeObserver); ecoutes = []
            guard let w = window else { return }
            for n in [NSWindow.didResizeNotification, NSWindow.didBecomeKeyNotification, NSWindow.didResignKeyNotification, NSWindow.didExitFullScreenNotification] {
                ecoutes.append(NotificationCenter.default.addObserver(forName: n, object: w, queue: .main) { [weak self] _ in MainActor.assumeIsolated { self?.placer() } })
            }
            // Le système les remet à leur place d'origine quand la fenêtre se redessine : on les suit.
            if let f = w.standardWindowButton(.closeButton), let barre = f.superview?.superview {
                for v in [f, barre] as [NSView] { v.postsFrameChangedNotifications = true; ecoutes.append(NotificationCenter.default.addObserver(forName: NSView.frameDidChangeNotification, object: v, queue: .main) { [weak self] _ in DispatchQueue.main.async { self?.placer() } }) }
            }
            placer(); DispatchQueue.main.async { [weak self] in self?.placer() }
        }
        func placer() {
            guard let w = window, !w.styleMask.contains(.fullScreen), let f = w.standardWindowButton(.closeButton), let barre = f.superview?.superview else { return }
            let haut = 52.0, cadre = NSRect(x: barre.frame.minX, y: w.frame.height - haut, width: barre.frame.width, height: haut); if barre.frame != cadre { barre.frame = cadre }
            for (i, k) in [NSWindow.ButtonType.closeButton, .miniaturizeButton, .zoomButton].enumerated() { if let b = w.standardWindowButton(k) { let o = NSPoint(x: 22 + Double(i) * 21, y: (haut - b.frame.height) / 2); if abs(b.frame.minX - o.x) > 0.5 || abs(b.frame.minY - o.y) > 0.5 { b.setFrameOrigin(o) } } }
        }
    }
    func makeNSView(context: Context) -> Vue { Vue() }
    func updateNSView(_ v: Vue, context: Context) { v.placer() }
}
/// Le fond de la fenêtre : la couleur du thème et deux lueurs douces. Sans elles, le verre n'aurait rien à laisser voir.
struct Decor: View {
    var body: some View {
        GeometryReader { g in
            let r = max(g.size.width, g.size.height), f = Palette.t.clair ? 0.16 : 0.2
            ZStack {
                Palette.fond
                RadialGradient(colors: [Palette.accent.opacity(f), .clear], center: .topLeading, startRadius: 0, endRadius: r * 0.7)
                RadialGradient(colors: [Palette.accent.opacity(f * 0.8), .clear], center: .bottomTrailing, startRadius: 0, endRadius: r * 0.6)
            }
        }
        .ignoresSafeArea().accessibilityHidden(true)
    }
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
        case .complexe: L("Gros travail : conception, sécurité, tout un dépôt…")
        case .code: L("Elle contient du code.")
        case .photo: L("Elle contient une photo.")
        case .etapes: L("Elle a plusieurs étapes ou plusieurs fichiers.")
        case .long: L("Le texte est long.")
        case .suite: L("Suite de la demande d’avant.")
        case .rate: L("La réponse d’avant n’a pas suffi.")
        case .plus: L("Vous avez demandé une IA plus forte.")
        }
    }
}
#endif
