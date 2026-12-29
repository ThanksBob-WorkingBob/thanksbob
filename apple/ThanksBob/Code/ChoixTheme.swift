#if os(macOS)
import Atelier
import Observation
import SwiftUI

/// Le thème posé. Une vue qui lit une couleur de Palette se redessine quand il change.
@Observable
final class Habit: @unchecked Sendable {
    static let commun = Habit()
    private(set) var couleurs = ThemeCode.couleurs("", clair: false)
    private(set) var clair = false
    @ObservationIgnored private var choix: (theme: String?, jeu: String?, couleur: String?) = (nil, nil, nil)
    /// Lu dans les réglages de l'ordinateur : l'apparence de la fenêtre est la nôtre.
    private static var systemeClair: Bool { UserDefaults.standard.string(forKey: "AppleInterfaceStyle") != "Dark" }

    private init() {
        DistributedNotificationCenter.default().addObserver(forName: Notification.Name("AppleInterfaceThemeChangedNotification"), object: nil, queue: .main) { _ in
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) { Habit.commun.relire() }
        }
    }
    func poser(_ d: SauvegardeCode) {
        guard choix != (d.theme, d.jeu, d.couleur) else { return }
        choix = (d.theme, d.jeu, d.couleur); relire()
    }
    private func relire() {
        let j = ThemeCode.clair(choix.theme, jeu: choix.jeu, systemeClair: Self.systemeClair), c = ThemeCode.couleurs(choix.theme ?? "", clair: j, couleur: choix.couleur)
        if c != couleurs { couleurs = c }
        if j != clair { clair = j }
    }
}

/// Une petite fenêtre dessinée aux couleurs d'un thème.
private struct Apercu: View {
    let c: Couleurs
    var body: some View {
        Canvas { g, t in
            g.scaleBy(x: t.width / 160, y: t.height / 90)
            func bloc(_ x: Double, _ y: Double, _ l: Double, _ h: Double, _ k: UInt32, _ coin: Double = 0, _ a: Double = 1) { g.fill(Path(roundedRect: CGRect(x: x, y: y, width: l, height: h), cornerRadius: coin), with: .color(Palette.c(k).opacity(a))) }
            bloc(0, 0, 160, 90, c.fond); bloc(0, 0, 42, 90, c.cote)
            for i in 0..<3 { g.fill(Path(ellipseIn: CGRect(x: 7 + Double(i) * 7, y: 7, width: 4, height: 4)), with: .color(Palette.c(c.encre).opacity(0.45))) }
            bloc(5, 22, 32, 11, c.choisi, 3); for y in [26.0, 42, 55] { bloc(9, y, 22, 3.5, c.encre, 1.5, 0.6) }
            for (y, l) in [(16.0, 84.0), (25, 66)] { bloc(54, y, l, 4, c.encre, 2, 0.75) }
            bloc(54, 37, 26, 4, c.mot, 2); bloc(84, 37, 40, 4, c.texte, 2); bloc(54, 46, 50, 4, c.doux, 2, 0.8)
            bloc(54, 60, 94, 20, c.champ, 5); bloc(60, 68, 40, 4, c.doux, 2, 0.8); bloc(124, 64, 19, 12, c.action, 3)
        }
        .aspectRatio(160 / 90, contentMode: .fit)
    }
}
/// Un choix montré par un dessin.
private struct CarteDessin<Dessin: View>: View {
    let nom: String, pris: Bool, action: () -> Void
    @ViewBuilder let dessin: Dessin
    var body: some View {
        Button(action: action) {
            VStack(spacing: 7) {
                dessin.clipShape(.rect(cornerRadius: 7)).overlay { RoundedRectangle(cornerRadius: 7).strokeBorder(Palette.trait) }
                HStack(spacing: 5) { if pris { Image(systemName: "checkmark").font(.system(size: 10, weight: .bold)) }; Text(nom).font(.system(size: 12.5, weight: pris ? .semibold : .regular)).lineLimit(1) }
            }
            .padding(7).frame(maxWidth: .infinity).background(pris ? Palette.choisi : Palette.champ, in: .rect(cornerRadius: 10))
            .overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(pris ? Palette.accent : .clear, lineWidth: 2) }.contentShape(.rect)
        }
        .buttonStyle(.plain).accessibilityLabel(nom).accessibilityAddTraits(pris ? .isSelected : [])
    }
}

/// Les couleurs de Working Bob, dans ses réglages.
struct ChoixTheme: View {
    @Environment(Chantier.self) private var c: Chantier?
    private static let depart = "#4d68ff"
    private static func nom(_ k: String) -> String {
        switch k {
        case "ardoise": L("Ardoise")
        case "sable": L("Sable")
        case "clair": L("Clair")
        case "bleu": L("Bleu nuit")
        case "ocean": L("Océan")
        case "foret": L("Forêt")
        case "braise": L("Braise")
        case "iris": L("Iris")
        case "perso": L("Le vôtre")
        default: L("Graphite")
        }
    }

    var body: some View {
        if let c {
            let theme = c.donnees.theme ?? "", couleur = c.donnees.couleur ?? Self.depart, clair = Habit.commun.clair
            Section(L("Thème")) {
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 116), spacing: 10)], spacing: 10) {
                    ForEach(ThemeCode.cles, id: \.self) { k in
                        CarteDessin(nom: Self.nom(k), pris: theme == k, action: { c.donnees.theme = k.isEmpty ? nil : k }) { Apercu(c: ThemeCode.couleurs(k, clair: k == "clair" || theme != "clair" && clair, couleur: couleur)) }
                    }
                }
                .padding(.vertical, 6)
                if theme == "perso" {
                    ColorPicker(selection: Binding { Palette.c(ThemeCode.lire(couleur) ?? 0x4D68_FFFF) } set: { if let h = Palette.hexa($0) { c.donnees.couleur = h } }, supportsOpacity: false) {
                        Text(L("Votre couleur"))
                        Text(L("Tout le thème en découle, en clair comme en sombre.")).font(.callout).foregroundStyle(.secondary)
                    }
                }
            }
            // Le thème « Clair » est toujours clair.
            if theme != "clair" {
                Section(L("Jeu de couleurs")) {
                    let nuit = ThemeCode.couleurs(theme, clair: false, couleur: couleur), jour = ThemeCode.couleurs(theme, clair: true, couleur: couleur)
                    HStack(spacing: 10) {
                        CarteDessin(nom: L("Sombre"), pris: c.donnees.jeu == nil, action: { c.donnees.jeu = nil }) { Apercu(c: nuit) }
                        CarteDessin(nom: L("Clair"), pris: c.donnees.jeu == "clair", action: { c.donnees.jeu = "clair" }) { Apercu(c: jour) }
                        CarteDessin(nom: L("Comme l’ordinateur"), pris: c.donnees.jeu == "sys", action: { c.donnees.jeu = "sys" }) { Apercu(c: nuit).overlay { Apercu(c: jour).clipShape(Moitie()) } }
                    }
                    .padding(.vertical, 6)
                }
            }
        }
    }
}
private struct Moitie: Shape {
    func path(in r: CGRect) -> Path { Path { p in p.move(to: CGPoint(x: r.width * 0.6, y: 0)); p.addLine(to: CGPoint(x: r.maxX, y: 0)); p.addLine(to: CGPoint(x: r.maxX, y: r.maxY)); p.addLine(to: CGPoint(x: r.width * 0.4, y: r.maxY)); p.closeSubpath() } }
}
#endif
