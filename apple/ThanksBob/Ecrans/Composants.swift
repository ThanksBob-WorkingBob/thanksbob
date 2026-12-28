import SwiftUI

extension View {
    /// Fond uni, à peine teinté de bleu, en clair comme en sombre.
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

/// Le visage de Bob, dans un carré de 256 : les yeux, le sourire, les joues.
struct Visage: Shape {
    enum Partie { case yeux, sourire, joues }
    let partie: Partie

    func path(in rect: CGRect) -> Path {
        var p = Path()
        switch partie {
        case .yeux:
            p.addEllipse(in: CGRect(x: 54, y: 89, width: 40, height: 54))
            p.addEllipse(in: CGRect(x: 162, y: 89, width: 40, height: 54))
        case .joues:
            p.addEllipse(in: CGRect(x: 19, y: 152, width: 50, height: 32))
            p.addEllipse(in: CGRect(x: 187, y: 152, width: 50, height: 32))
        case .sourire:
            var trait = Path()
            trait.move(to: CGPoint(x: 94, y: 152))
            trait.addQuadCurve(to: CGPoint(x: 162, y: 152), control: CGPoint(x: 128, y: 196))
            p = trait.strokedPath(StrokeStyle(lineWidth: 16, lineCap: .round))
        }
        return p.applying(CGAffineTransform(scaleX: rect.width / 256, y: rect.height / 256))
    }
}

struct Symbole: View {
    var reflechit = false
    @Environment(\.accessibilityReduceMotion) private var calme
    @State private var anime = false

    var body: some View {
        ZStack {
            Visage(partie: .joues).fill(Color(red: 0.435, green: 0.525, blue: 1))
            Visage(partie: .sourire).fill(.white)
            // Bob cligne des yeux pendant qu'il réfléchit.
            Visage(partie: .yeux).fill(.white)
                .scaleEffect(y: anime ? 0.15 : 1, anchor: UnitPoint(x: 0.5, y: 0.453))
                .animation(anime ? .easeInOut(duration: 0.6).repeatForever() : nil, value: anime)
        }
        .frame(width: 44, height: 44)
        .background(Color(red: 0.078, green: 0.2, blue: 1), in: .rect(cornerRadius: 11))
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
                Button(peutArreter ? String(localized: "Arrêter") : String(localized: "Envoyer"), systemImage: peutArreter ? "stop.fill" : "arrow.up") { if peutArreter { arreter?() } else { valider() } }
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
