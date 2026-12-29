import SwiftUI

/// Ce qu'il reste : les limites de chaque abonnement, ce que coûte le serveur, et quelle session a pris quoi.
struct Utilisation: View {
    @Environment(Maquette.self) private var maquette

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Pas.xl) {
                bloc("Claude Code", "Abonnement Max") {
                    Limite(nom: "Session de 5 h", pris: 0.38, suite: "repart dans 2 h 10")
                    Trait(retrait: Pas.l)
                    Limite(nom: "Semaine", pris: 0.54, suite: "repart lundi à 9 h")
                }
                bloc("Codex", "Abonnement Plus") {
                    Limite(nom: "Session de 5 h", pris: 0.06, suite: "repart dans 4 h 40")
                    Trait(retrait: Pas.l)
                    Limite(nom: "Semaine", pris: 0.87, suite: "repart jeudi à 14 h")
                }
                bloc("Serveur de Paris", maquette.serveur ? "En marche depuis 6 h 12" : "Éteint") {
                    Limite(nom: "Ce mois-ci", pris: 14.2 / 30, suite: "0,03 € de l’heure", valeur: "14,20 € sur 30 €")
                }
                VStack(alignment: .leading, spacing: Pas.s) {
                    Rubrique("Session de 5 h, par session")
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
        .safeAreaInset(edge: .top, spacing: 0) { Entete(boutons: false) { Text("Usage") } }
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

/// Une limite : ce qui reste en gros, la barre de ce qui est pris, et quand elle repart.
struct Limite: View {
    let nom: String, pris: Double, suite: String
    var valeur = ""

    var body: some View {
        let teinte = pris > 0.8 ? Theme.rouge : pris > 0.5 ? Theme.ambre : Theme.vert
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
            Text(suite).font(.caption).foregroundStyle(Theme.eteint)
        }
        .padding(Pas.l)
        .accessibilityElement(children: .combine)
    }
}
