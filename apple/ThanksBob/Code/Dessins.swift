#if os(macOS)
import AppKit
import Atelier
import SwiftUI

/// Les dessins des réglages, les mêmes que sur PC. `outils/dessins-mac.mjs` les tire de docs/js/cartes.js, avec des couleurs à remplir : ils suivent le thème.
@MainActor
enum Dessins {
    private static let tous: [String: String] = Bundle.main.url(forResource: "dessins", withExtension: "json").flatMap { try? Data(contentsOf: $0) }.flatMap { try? JSONDecoder().decode([String: String].self, from: $0) } ?? [:]
    private static var faits: [String: NSImage] = [:], teintes = Teintes(Couleurs())
    static var nombre: Int { tous.count }
    static func a(_ quoi: String) -> Bool { tous[quoi] != nil }
    static func image(_ quoi: String) -> NSImage? {
        let t = Palette.t; if t != teintes { faits = [:]; teintes = t }; if let i = faits[quoi] { return i }
        guard var s = tous[quoi] else { return nil }; func m(_ a: UInt32, _ b: UInt32, _ x: Double) -> UInt32 { Teintes.melange(a, b, x) }
        for (n, c) in [("fond", t.fond), ("champ", t.champ), ("choisi", t.choisi), ("gris", m(t.fond, t.doux, 0.55)), ("action", t.action), ("sur", t.surAction), ("ligne", m(t.fond, t.encre, 0.5)), ("doux", t.doux), ("encre", t.encre), ("trace", m(t.encre, t.action, 0.78)), ("ciel", m(t.fond, t.action, 0.28))] {
            s = s.replacingOccurrences(of: "{\(n)}", with: "#" + String(format: "%06x", c))
        }
        guard let i = NSImage(data: Data(s.utf8)) else { return nil }; faits[quoi] = i; return i
    }
}

/// Une carte de la dictée ou de la voix : le dessin, le nom, une phrase. Un service en ligne montre son logo dans un nuage, sauf s'il a son propre dessin.
struct CarteDessinee: View {
    let nom: String, dit: String, dessin: String, logo: String?, oui: Bool, action: () -> Void
    var body: some View {
        let propre = Dessins.image(dessin)
        Button(action: action) {
            VStack(alignment: .leading, spacing: 8) {
                ZStack {
                    if let i = propre ?? Dessins.image("rgdic:openai") { Image(nsImage: i).resizable().scaledToFit() }
                    if let logo, propre == nil || !dessin.hasSuffix("elevenlabs") { LogoIA(nom: logo, cote: 22).offset(x: 2) }
                }
                .frame(maxWidth: .infinity).frame(height: 78).accessibilityHidden(true)
                HStack(alignment: .firstTextBaseline, spacing: 7) { Image(systemName: oui ? "largecircle.fill.circle" : "circle").foregroundStyle(oui ? Palette.encre : Palette.doux); Text(nom).bold() }
                Text(dit).font(.callout).foregroundStyle(Palette.doux).multilineTextAlignment(.leading).fixedSize(horizontal: false, vertical: true)
            }
            .padding(12).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading).background(Palette.champ, in: .rect(cornerRadius: 10)).overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(oui ? Palette.encre : .clear, lineWidth: 2) }.contentShape(.rect)
        }
        .buttonStyle(.plain).accessibilityLabel(nom).accessibilityHint(dit).accessibilityAddTraits(oui ? .isSelected : [])
    }
}

/// Un réglage dont chaque choix a son dessin, pour comprendre sans lire.
struct ChoixDessine<V: Hashable>: View {
    let titre: String, dit: String, dessin: String, l: [(V, String, String)]
    @Binding var pris: V
    /// `l` : la valeur, son nom, et le nom de son dessin.
    init(_ titre: String, _ dit: String = "", dessin: String, _ l: [(V, String, String)], _ pris: Binding<V>) { self.titre = titre; self.dit = dit; self.dessin = dessin; self.l = l; _pris = pris }
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            if !titre.isEmpty { VStack(alignment: .leading, spacing: 2) { Text(titre); if !dit.isEmpty { Text(dit).font(.callout).foregroundStyle(.secondary) } } }
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 10), count: l.count == 2 ? 2 : l.count == 4 ? 4 : 3), spacing: 10) {
                ForEach(l, id: \.0) { v, n, d in
                    let oui = v == pris
                    Button { pris = v } label: {
                        VStack(alignment: .leading, spacing: 8) {
                            ZStack { if let i = Dessins.image(dessin + ":" + d) { Image(nsImage: i).resizable().scaledToFit() } else { Image(systemName: "ellipsis").font(.wb(size: 20)).foregroundStyle(Palette.doux) } }.frame(maxWidth: .infinity).frame(height: 78).accessibilityHidden(true)
                            HStack(alignment: .firstTextBaseline, spacing: 7) { Image(systemName: oui ? "largecircle.fill.circle" : "circle").foregroundStyle(oui ? Palette.encre : Palette.doux); Text(n).font(.wb(size: 13, weight: .medium)).lineLimit(2).multilineTextAlignment(.leading).minimumScaleFactor(0.85); Spacer(minLength: 0) }
                        }
                        .padding(10).frame(maxHeight: .infinity, alignment: .top).background(Palette.carte, in: .rect(cornerRadius: 10)).overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(oui ? Palette.encre : .clear, lineWidth: 2) }.contentShape(.rect)
                    }
                    .buttonStyle(.plain).accessibilityLabel(n).accessibilityAddTraits(oui ? .isSelected : [])
                }
            }
            .accessibilityElement(children: .contain).accessibilityLabel(titre)
        }
        .padding(.vertical, 4)
    }
}
#endif
