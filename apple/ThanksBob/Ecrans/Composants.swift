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
    var body: some View {
        ZStack {
            Visage(partie: .joues).fill(Color(red: 0.435, green: 0.525, blue: 1))
            Visage(partie: .sourire).fill(.white)
            Visage(partie: .yeux).fill(.white)
        }
        .frame(width: 44, height: 44)
        .background(Color(red: 0.078, green: 0.2, blue: 1), in: .rect(cornerRadius: 11))
        .accessibilityHidden(true)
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
        LogoIA(nom: modele.nom, cote: 44).overlay { RoundedRectangle(cornerRadius: 11.4).strokeBorder(.quaternary) }
    }
}

/// Le logo d'une IA, sur fond blanc comme dans le reste de l'application.
struct LogoIA: View {
    let nom: String
    var cote: CGFloat = 26
    private static let familles: [(String, String)] = [("claude", "claude"), ("gpt", "openai"), ("ministral", "mistral"), ("mistral", "mistral"), ("qwen", "qwen"), ("gemma", "gemma"), ("granite", "ibm"), ("phi", "microsoft"), ("smollm", "hf"), ("minicpm", "openbmb"), ("luciole", "openllm"), ("eurollm", "eurollm"), ("apertus", "apertus")]
    private var image: String? { let n = nom.lowercased(); return Self.familles.first { n.hasPrefix($0.0) }.map { "ia-" + $0.1 } }
    var body: some View {
        Group { if let image { Image(image).resizable().scaledToFit().padding(cote * 0.16) } else { Text(nom.prefix(1)).bold().foregroundStyle(.black) } }
            .frame(width: cote, height: cote).background(.white, in: .rect(cornerRadius: cote * 0.26)).accessibilityHidden(true)
    }
}
