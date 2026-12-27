import SwiftUI

extension View {
    /// Fond uni, à peine teinté de prune, en clair comme en sombre.
    func fondApp() -> some View {
        scrollContentBackground(.hidden).background(Color.fond, ignoresSafeAreaEdges: .all)
    }

    /// Carte de contenu. Elle reste opaque : le verre est réservé aux commandes qui flottent.
    func carte() -> some View {
        frame(maxWidth: .infinity, alignment: .leading)
            .padding(16)
            .background(Color.carte, in: .rect(cornerRadius: 24))
            .contentShape(.rect(cornerRadius: 24))
    }

    func colonne() -> some View {
        frame(maxWidth: 760).padding(.horizontal, 20).padding(.vertical, 16).frame(maxWidth: .infinity)
    }
}

/// Les quatre formes du logo, dans un carré de 256.
struct Piece: Shape {
    let numero: Int

    func path(in rect: CGRect) -> Path {
        var p = Path()
        switch numero {
        case 0: p.addEllipse(in: CGRect(x: 94, y: 12, width: 68, height: 68))
        case 1: p.addArc(center: CGPoint(x: 184, y: 138), radius: 50, startAngle: .degrees(-90), endAngle: .degrees(90), clockwise: false)
        case 2: p.addArc(center: CGPoint(x: 128, y: 194), radius: 50, startAngle: .degrees(0), endAngle: .degrees(180), clockwise: false)
        default: p.addArc(center: CGPoint(x: 72, y: 138), radius: 50, startAngle: .degrees(90), endAngle: .degrees(270), clockwise: false)
        }
        p.closeSubpath()
        return p.applying(CGAffineTransform(scaleX: rect.width / 256, y: rect.height / 256))
    }
}

struct Symbole: View {
    var reflechit = false
    @Environment(\.accessibilityReduceMotion) private var calme
    @State private var anime = false

    var body: some View {
        ZStack {
            ForEach(0..<4, id: \.self) { i in
                Piece(numero: i)
                    .fill(.white)
                    .opacity(anime ? 0.25 : 1)
                    .animation(anime ? .easeInOut(duration: 0.8).repeatForever().delay(Double(i) * 0.2) : nil, value: anime)
            }
        }
        .frame(width: 30, height: 30)
        .padding(7)
        .background(Color.marque, in: .rect(cornerRadius: 11))
        .accessibilityHidden(true)
        .onAppear { anime = reflechit && !calme }
    }
}

/// Champ de message en Liquid Glass.
struct Composeur: View {
    let invite: String
    var occupe = false
    var arreter: (() -> Void)?
    let envoyer: (String) -> Void
    @State private var texte = ""

    private var peutArreter: Bool { occupe && arreter != nil }
    private var vide: Bool { texte.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }

    var body: some View {
        GlassEffectContainer(spacing: 8) {
            HStack(alignment: .bottom, spacing: 8) {
                TextField(invite, text: $texte, axis: .vertical)
                    .textFieldStyle(.plain)
                    .lineLimit(1...5)
                    .padding(.horizontal, 18)
                    .padding(.vertical, 14)
                    .glassEffect(.regular.interactive(), in: .rect(cornerRadius: 26))
                    .onSubmit(valider)
                Button(peutArreter ? "Arrêter" : "Envoyer", systemImage: peutArreter ? "stop.fill" : "arrow.up") { if peutArreter { arreter?() } else { valider() } }
                    .labelStyle(.iconOnly)
                    .font(.title3.bold())
                    .buttonStyle(.glassProminent)
                    .buttonBorderShape(.circle)
                    .controlSize(.large)
                    .disabled(!peutArreter && (vide || occupe))
            }
        }
        .frame(maxWidth: 760)
        .padding(.horizontal, 16)
        .padding(.vertical, 10)
    }

    private func valider() {
        guard !vide, !occupe else { return }
        envoyer(texte)
        texte = ""
    }
}

struct Pastille: View {
    let modele: Modele

    var body: some View {
        Text(modele.editeur.prefix(1))
            .font(.headline)
            .frame(width: 44, height: 44)
            .background(.quaternary, in: .rect(cornerRadius: 13))
            .accessibilityHidden(true)
    }
}
