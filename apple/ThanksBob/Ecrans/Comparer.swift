import SwiftUI

struct Comparer: View {
    @Environment(Etat.self) private var etat
    @State private var paire = [Modele.conseille, Modele.conseille == "e4b" ? "q9" : "q2"]
    @State private var demande: String?
    @State private var pret = false
    @State private var change: Cote?

    struct Cote: Identifiable { let id: Int }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                if let demande { Text(demande).font(.title3.bold()) }
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 270), spacing: 12, alignment: .top)], spacing: 12) {
                    ForEach(0..<2, id: \.self) { colonne($0) }
                }
                if demande == nil {
                    Text("Exemples").font(.headline)
                    ForEach(Outil.question.exemples, id: \.self) { e in
                        Button { comparer(e.demande) } label: { Text(e.demande).multilineTextAlignment(.leading).carte() }.buttonStyle(.plain)
                    }
                }
            }
            .colonne()
        }
        .fondApp()
        .navigationTitle("Comparer")
        .safeAreaBar(edge: .bottom) {
            Composeur(invite: "Une question pour les deux", occupe: demande != nil && !pret) { comparer($0) }
        }
        .sheet(item: $change) { c in ChoixModele { paire[c.id] = $0.id } }
    }

    private func colonne(_ i: Int) -> some View {
        let m = Modele.trouver(paire[i])
        return VStack(alignment: .leading, spacing: 14) {
            Button { change = Cote(id: i) } label: {
                HStack { Pastille(modele: m); Text(m.nom).font(.headline); Spacer(); Image(systemName: "chevron.up.chevron.down") }
                    .contentShape(.rect)
            }
            .buttonStyle(.plain)
            .accessibilityHint("Changer de modèle")
            if let demande {
                if pret {
                    Text(Outil.question.reponse(a: demande, courte: i == 1))
                    Button("Continuer avec ce modèle") { etat.utiliser(m); etat.commencer(.question, demande: demande) }
                        .buttonStyle(.bordered).buttonBorderShape(.capsule).tint(.primary)
                } else {
                    Symbole(reflechit: true)
                }
            }
        }
        .carte()
    }

    private func comparer(_ texte: String) {
        demande = texte
        pret = false
        Task {
            try? await Task.sleep(for: .seconds(1.5))
            pret = true
        }
    }
}
