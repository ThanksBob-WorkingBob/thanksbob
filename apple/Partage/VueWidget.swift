import SwiftUI

extension Teinte {
    var fond: Color {
        switch self {
        case .bleu: Color(red: 0.078, green: 0.2, blue: 1)
        case .clair: Color(red: 0.96, green: 0.97, blue: 0.99)
        case .nuit: Color(red: 0.05, green: 0.06, blue: 0.11)
        }
    }

    var encre: Color { self == .clair ? Color(red: 0.05, green: 0.06, blue: 0.11) : .white }
}

/// Le contenu d'un widget créé. La même vue sert à l'aperçu dans l'application.
struct VueWidget: View {
    enum Taille { case petit, moyen, grand }
    let widget: WidgetCree
    var contenu: Contenu?
    var taille = Taille.moyen
    /// Ce qui est dit quand il n'y a pas encore de contenu.
    var attente = ""
    /// Dans un vrai widget, une ligne ouvre son article.
    var touchable = false

    private var combien: Int { let n = taille == .grand ? 7 : taille == .moyen ? 3 : 2; return contenu?.grand.isEmpty == false ? n - (taille == .petit ? 2 : 1) : n }

    var body: some View {
        VStack(alignment: .leading, spacing: taille == .petit ? 5 : 7) {
            Text(widget.titre).font(.caption.weight(.semibold)).lineLimit(1).opacity(0.75)
            if let c = contenu {
                Group {
                    if !c.grand.isEmpty {
                        let p = taille == .moyen ? AnyLayout(HStackLayout(alignment: .firstTextBaseline, spacing: 10)) : AnyLayout(VStackLayout(alignment: .leading, spacing: 2))
                        p {
                            Text(c.grand).font(.system(size: taille == .moyen ? 34 : 40, weight: .bold, design: .rounded)).minimumScaleFactor(0.4).lineLimit(1)
                            if !c.texte.isEmpty { Text(c.texte).font(.subheadline.weight(.medium)).lineLimit(2).opacity(0.85) }
                        }
                    } else if !c.texte.isEmpty {
                        Text(c.texte).font(.body.weight(.medium)).minimumScaleFactor(0.65)
                    }
                    ForEach(Array(c.lignes.prefix(max(0, combien)).enumerated()), id: \.offset) { _, l in
                        if touchable, taille != .petit, let u = l.lien, let v = Self.lien(u) { Link(destination: v) { ligne(l) } } else { ligne(l) }
                    }
                }
                .privacySensitive(widget.sorte.privee)
            } else {
                Text(attente).font(.body.weight(.medium)).minimumScaleFactor(0.65)
            }
            Spacer(minLength: 0)
        }
        .multilineTextAlignment(.leading)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .foregroundStyle(widget.teinte.encre)
    }

    private func ligne(_ l: Ligne) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 8) {
            VStack(alignment: .leading, spacing: 1) {
                Text(l.titre).font(taille == .petit ? .footnote.weight(.semibold) : .subheadline.weight(l.fort ? .bold : .semibold)).lineLimit(taille == .petit ? 2 : 1)
                if !l.detail.isEmpty { Text(l.detail).font(.caption2).lineLimit(1).opacity(0.75) }
            }
            Spacer(minLength: 0)
            if !l.fin.isEmpty, taille != .petit { Text(l.fin).font(.caption.monospacedDigit()).opacity(0.75).lineLimit(1).layoutPriority(1) }
        }
        .accessibilityElement(children: .combine)
    }

    private static func lien(_ u: URL) -> URL? {
        var c = URLComponents(string: "thanksbob://lien")!
        c.queryItems = [URLQueryItem(name: "u", value: u.absoluteString)]
        return c.url
    }
}
