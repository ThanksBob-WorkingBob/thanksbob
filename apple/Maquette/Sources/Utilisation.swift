import SwiftUI

/// Le détail de ce qu'il reste : les deux limites de chaque abonnement et leur rythme, le coût du serveur, et ce que chaque session a pris.
/// Une feuille, pas un onglet : on la regarde dix secondes, depuis la ligne d'état de l'accueil ou les réglages.
struct Utilisation: View {
    @Environment(Maquette.self) private var maquette
    @Environment(\.dismiss) private var fermer

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Pas.xl) {
                ForEach(Exemples.abonnements) { a in
                    bloc(a.outil.nom, a.offre) {
                        Limite(nom: "Session de 5 h", pris: a.session, suite: a.repartSession)
                        Trait(retrait: Pas.l)
                        Limite(nom: "Semaine", pris: a.semaine, suite: a.repartSemaine + " · " + a.rythme)
                    }
                }
                bloc("Serveur de Paris", maquette.serveur ? "En marche depuis 6 h 12" : "Éteint") {
                    Limite(nom: "Ce mois-ci", pris: 14.2 / 30, suite: "0,03 € de l’heure · à ce rythme, 22 € en fin de mois", valeur: "14,20 € sur 30 €")
                }
                VStack(alignment: .leading, spacing: Pas.s) {
                    Rubrique("Pris par chaque session")
                    VStack(spacing: 0) {
                        let prises = maquette.sessions.filter { $0.cout > 0 }
                        ForEach(Array(prises.enumerated()), id: \.element.id) { i, s in
                            if i > 0 { Trait(retrait: Pas.l) }
                            HStack(spacing: Pas.m) {
                                VStack(alignment: .leading, spacing: 4) {
                                    Text(s.titre).font(.subheadline).foregroundStyle(Theme.encre).lineLimit(1)
                                    Text(s.outil.nom).font(.caption).foregroundStyle(Theme.eteint)
                                }
                                Spacer(minLength: Pas.s)
                                Text(verbatim: "\(Int((s.cout * 20).rounded())) %").font(.code(13)).foregroundStyle(Theme.doux)
                            }
                            .padding(.horizontal, Pas.l).padding(.vertical, Pas.m)
                        }
                    }
                    .background(Theme.carte, in: .rect(cornerRadius: 20))
                }
            }
            .padding(.horizontal, Pas.bord).padding(.bottom, Pas.xl)
        }
        .background(Theme.fond)
        .safeAreaInset(edge: .top, spacing: 0) {
            HStack {
                Text("Usage").font(.title2.weight(.bold)).foregroundStyle(Theme.encre)
                Spacer()
                Button("Fermer", systemImage: "xmark") { fermer() }.labelStyle(.iconOnly).buttonStyle(.glass).buttonBorderShape(.circle).controlSize(.large)
            }
            .padding(.horizontal, Pas.bord).padding(.top, Pas.bord).padding(.bottom, Pas.l).background(Theme.fond)
        }
        .presentationBackground(Theme.fond)
    }

    private func bloc<C: View>(_ titre: String, _ note: String, @ViewBuilder contenu: () -> C) -> some View {
        VStack(alignment: .leading, spacing: Pas.s) {
            HStack(alignment: .firstTextBaseline) {
                Rubrique(titre)
                Spacer()
                Text(note).font(.caption).foregroundStyle(Theme.eteint)
            }
            VStack(spacing: 0) { contenu() }.background(Theme.carte, in: .rect(cornerRadius: 20))
        }
    }
}

/// Une limite : ce qui reste en gros, la barre de ce qui est pris, puis quand elle repart et à quel rythme elle se vide.
struct Limite: View {
    let nom: String, pris: Double, suite: String
    var valeur = ""

    var body: some View {
        let teinte = Theme.niveau(pris)
        VStack(alignment: .leading, spacing: Pas.m) {
            HStack(alignment: .firstTextBaseline) {
                Text(nom).font(.subheadline).foregroundStyle(Theme.encre)
                Spacer(minLength: Pas.s)
                Text(verbatim: valeur.isEmpty ? "\(Int(((1 - pris) * 100).rounded())) % restant" : valeur)
                    .font(.subheadline.weight(.semibold)).monospacedDigit().foregroundStyle(valeur.isEmpty ? teinte : Theme.encre)
            }
            GeometryReader { g in
                ZStack(alignment: .leading) {
                    Capsule().fill(Theme.champ)
                    Capsule().fill(teinte).frame(width: max(6, g.size.width * pris))
                }
            }
            .frame(height: 6)
            Text(suite).font(.caption).foregroundStyle(Theme.eteint).lineLimit(1)
        }
        .padding(Pas.l)
        .accessibilityElement(children: .combine)
    }
}
