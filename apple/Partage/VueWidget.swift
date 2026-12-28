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
    let widget: WidgetCree
    var attente: LocalizedStringKey = "Ouvrez Thanks Bob pour le remplir."

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(widget.demande).font(.caption.weight(.semibold)).lineLimit(1).opacity(0.8)
            Group { if widget.texte.isEmpty { Text(attente) } else { Text(widget.texte) } }
                .font(.body.weight(.medium))
                .minimumScaleFactor(0.7)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        }
        .multilineTextAlignment(.leading)
        .foregroundStyle(widget.teinte.encre)
    }
}
