import Moteur
import SwiftUI

struct Comparer: View {
    @Environment(Etat.self) private var etat
    @State private var choisies: [String?] = [nil, nil]
    @State private var reponses = ["", ""]
    @State private var tache: Task<Void, Never>?
    @State private var demande: String?
    @State private var change: Cote?

    struct Cote: Identifiable { let id: Int }

    private var installees: [Modele] { Modele.catalogue.filter(etat.installe) }
    private func ia(_ i: Int) -> Modele? {
        installees.first { $0.id == choisies[i] } ?? (i < installees.count ? installees[i] : nil)
    }

    var body: some View {
        ScrollView {
            if installees.count < 2 {
                ContentUnavailableView("Installez deux IA pour les comparer", systemImage: "arrow.left.arrow.right", description: Text("Elles se trouvent dans Découvrir, IA."))
                    .padding(.top, 80)
            } else {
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
        }
        .fondApp()
        .navigationTitle("Comparer")
        .safeAreaBar(edge: .bottom) {
            if installees.count >= 2 {
                Composeur(invite: String(localized: "Une question pour les deux"), occupe: tache != nil || etat.enCours != nil, arreter: tache == nil ? nil : { tache?.cancel() }) { comparer($0) }
            }
        }
        .sheet(item: $change) { c in ChoixModele { choisies[c.id] = $0.id } }
        .onDisappear { tache?.cancel() }
    }

    @ViewBuilder
    private func colonne(_ i: Int) -> some View {
        if let m = ia(i) {
            VStack(alignment: .leading, spacing: 14) {
                Button { change = Cote(id: i) } label: {
                    HStack { Pastille(modele: m); Text(m.nom).font(.headline); Spacer(); Image(systemName: "chevron.up.chevron.down") }
                        .contentShape(.rect)
                }
                .buttonStyle(.plain)
                .disabled(tache != nil)
                .accessibilityHint("Changer d’IA")
                if let demande {
                    if reponses[i].isEmpty { if tache != nil { Mascotte(geste: .pense, cote: 64) } } else { Text(reponses[i]).textSelection(.enabled) }
                    if tache == nil {
                        Button("Continuer avec cette IA") { etat.utiliser(m); etat.commencer(.question, demande: demande) }
                            .buttonStyle(.bordered).buttonBorderShape(.capsule).tint(.primary)
                    }
                }
            }
            .carte()
        }
    }

    /// Les deux IA répondent l'une après l'autre : une seule tient en mémoire.
    private func comparer(_ texte: String) {
        guard tache == nil, etat.enCours == nil else { return }
        demande = texte
        reponses = ["", ""]
        tache = Task {
            for i in 0..<2 {
                guard !Task.isCancelled, let m = ia(i) else { break }
                do { for try await t in etat.demander(m, outil: .question, echanges: [Echange(deMoi: true, texte: texte)]) { reponses[i] = t }; etat.donnees.eau = (etat.donnees.eau ?? 0) + Eau.litres(pour: reponses[i]) }
                catch { reponses[i] = Etat.dire(error, m) ?? reponses[i] }
            }
            tache = nil
        }
    }
}
