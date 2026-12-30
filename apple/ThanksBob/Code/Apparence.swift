#if os(macOS)
import Atelier
import SwiftUI

/// Les couleurs de Working Bob, dans les réglages : clair ou sombre, un thème, le contraste.
struct ApparenceWB: View {
    @Bindable var c: Chantier
    private var choix: Binding<Couleurs> { Binding { c.donnees.couleurs ?? Couleurs() } set: { c.donnees.couleurs = $0 } }
    private static func nom(_ id: String) -> String {
        switch id { case "ardoise": L("Ardoise"); case "sable": L("Sable"); case "bleu": L("Bleu nuit"); case "ocean": L("Océan"); case "foret": L("Forêt"); case "braise": L("Braise"); case "iris": L("Iris"); case "perso": L("Le vôtre"); default: L("Graphite") }
    }
    private let colonnes = [GridItem(.adaptive(minimum: 150), spacing: 10)]

    var body: some View {
        Section(L("Couleurs")) {
            VStack(alignment: .leading, spacing: 10) {
                Text(L("Jeu de couleurs")).font(.headline)
                HStack(spacing: 10) {
                    carte(L("Sombre"), pris: choix.wrappedValue.jeu == .sombre, a: teintes { $0.jeu = .sombre }) { choix.wrappedValue.jeu = .sombre }
                    carte(L("Clair"), pris: choix.wrappedValue.jeu == .clair, a: teintes { $0.jeu = .clair }) { choix.wrappedValue.jeu = .clair }
                    carte(L("Comme l’ordinateur"), pris: choix.wrappedValue.jeu == .systeme, a: teintes { $0.jeu = .sombre }, b: teintes { $0.jeu = .clair }) { choix.wrappedValue.jeu = .systeme }
                }
            }
            .padding(.vertical, 4).repere(.couleurs)
            VStack(alignment: .leading, spacing: 10) {
                Text(L("Thème")).font(.headline)
                LazyVGrid(columns: colonnes, spacing: 10) {
                    ForEach(Teintes.themes, id: \.id) { x in carte(Self.nom(x.id), pris: choix.wrappedValue.theme == x.id, a: Teintes(avec { $0.theme = x.id }, systemeClair: Palette.t.clair)) { choix.wrappedValue.theme = x.id } }
                }
            }
            .padding(.vertical, 4)
            if choix.wrappedValue.theme == "perso" {
                ColorPicker(L("Votre couleur"), selection: Binding { Palette.couleur(choix.wrappedValue.perso) } set: { x in
                    guard let r = NSColor(x).usingColorSpace(.sRGB) else { return }
                    func o(_ v: CGFloat) -> UInt32 { UInt32((min(max(v, 0), 1) * 255).rounded()) }
                    choix.wrappedValue.perso = o(r.redComponent) << 16 | o(r.greenComponent) << 8 | o(r.blueComponent)
                }, supportsOpacity: false)
            }
            Slider(value: choix.contraste, in: 60...160, step: 10) { VStack(alignment: .leading, spacing: 2) { Text(L("Contraste")); Text(L("Plus haut, le texte ressort davantage.")).font(.callout).foregroundStyle(.secondary) } }
        }
    }
    private func avec(_ f: (inout Couleurs) -> Void) -> Couleurs { var x = choix.wrappedValue; f(&x); return x }
    private func teintes(_ f: (inout Couleurs) -> Void) -> Teintes { Teintes(avec(f)) }

    /// Une petite fenêtre aux couleurs du thème. Avec b, elle est coupée en deux : sombre et claire.
    private func carte(_ nom: String, pris: Bool, a: Teintes, b: Teintes? = nil, _ action: @escaping () -> Void) -> some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 8) {
                Fenetre(t: a).overlay { if let b { Fenetre(t: b).mask { GeometryReader { g in Path { p in p.move(to: CGPoint(x: g.size.width * 0.62, y: 0)); p.addLine(to: CGPoint(x: g.size.width, y: 0)); p.addLine(to: CGPoint(x: g.size.width, y: g.size.height)); p.addLine(to: CGPoint(x: g.size.width * 0.38, y: g.size.height)) } } } } }
                    .frame(height: 62).clipShape(.rect(cornerRadius: 7)).overlay { RoundedRectangle(cornerRadius: 7).strokeBorder(Palette.trait) }
                HStack(spacing: 7) { Image(systemName: pris ? "largecircle.fill.circle" : "circle").foregroundStyle(pris ? Palette.encre : Palette.doux); Text(nom).font(.system(size: 13, weight: .medium)).lineLimit(1).minimumScaleFactor(0.8) }
            }
            .padding(10).background(Palette.fond, in: .rect(cornerRadius: 10)).overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(pris ? Palette.encre : Palette.trait, lineWidth: pris ? 2 : 1) }.contentShape(.rect)
        }
        .buttonStyle(.plain).accessibilityLabel(nom).accessibilityAddTraits(pris ? .isSelected : [])
    }
    private struct Fenetre: View {
        let t: Teintes
        var body: some View {
            Canvas { g, s in
                func bloc(_ x: Double, _ y: Double, _ l: Double, _ h: Double, _ c: UInt32, _ o: Double = 1) { g.fill(Path(roundedRect: CGRect(x: s.width * x, y: s.height * y, width: s.width * l, height: s.height * h), cornerRadius: 2), with: .color(Palette.couleur(c).opacity(o))) }
                g.fill(Path(CGRect(origin: .zero, size: s)), with: .color(Palette.couleur(t.fond)))
                g.fill(Path(CGRect(x: 0, y: 0, width: s.width * 0.24, height: s.height)), with: .color(Palette.couleur(t.cote)))
                for i in 0..<3 { bloc(0.05, 0.32 + Double(i) * 0.17, 0.12, 0.06, t.doux, 0.7) }
                bloc(0.62, 0.32, 0.3, 0.16, t.action)
                for (i, l) in [0.6, 0.5, 0.36].enumerated() { bloc(0.32, 0.58 + Double(i) * 0.13, l, 0.05, t.encre, 0.55) }
            }
            .accessibilityHidden(true)
        }
    }
}
#endif
