import SwiftUI

/// Les machines où Bob travaille, les commandes qu'il lance sans demander, et les choix de départ.
struct Reglages: View {
    @Environment(Maquette.self) private var maquette
    @State private var avis = true

    var body: some View {
        @Bindable var maquette = maquette
        ScrollView {
            VStack(alignment: .leading, spacing: Pas.xl) {
                groupe("Machines") {
                    rang("laptopcomputer", "Mon ordinateur", "Vu pour la dernière fois à 22 h 14") { Text("Éteint").font(.footnote).foregroundStyle(Theme.eteint) }
                    Trait(retrait: Pas.l + 30)
                    rang("server.rack", "Serveur de Paris", maquette.serveur ? "En marche · 0,03 € de l’heure" : "Éteint · rien n’est facturé") {
                        Toggle("Serveur de Paris", isOn: $maquette.serveur).labelsHidden().tint(Theme.bleu)
                    }
                    Trait(retrait: Pas.l + 30)
                    rang("cloud", "En ligne", "Avec vos abonnements") { Text("Relié").font(.footnote).foregroundStyle(Theme.vert) }
                }
                VStack(alignment: .leading, spacing: Pas.s) {
                    groupe("Commandes toujours acceptées") {
                        ForEach(Array(maquette.toujours.enumerated()), id: \.offset) { i, c in
                            if i > 0 { Trait(retrait: Pas.l) }
                            HStack {
                                Text(verbatim: "$ " + c).font(.code(13)).foregroundStyle(Theme.encre)
                                Spacer()
                                Button("Retirer", systemImage: "xmark") { withAnimation(.snappy) { maquette.toujours.removeAll { $0 == c } } }
                                    .labelStyle(.iconOnly).font(.caption.weight(.bold)).foregroundStyle(Theme.eteint).frame(width: 32, height: 32)
                            }
                            .padding(.leading, Pas.l).padding(.trailing, Pas.s).frame(height: 46)
                        }
                    }
                    Text("Bob lance celles-ci sans demander. Pour tout le reste, il attend votre accord.").font(.caption).foregroundStyle(Theme.eteint).padding(.horizontal, Pas.xs)
                }
                groupe("Sessions") {
                    valeur("sparkles", "IA de départ", "Auto")
                    Trait(retrait: Pas.l + 30)
                    valeur("arrow.triangle.branch", "Nom des branches", "bob/…", code: true)
                    Trait(retrait: Pas.l + 30)
                    valeur("arrow.triangle.merge", "Fusion", "Un seul commit")
                }
                groupe("Compte") {
                    Button { maquette.usageOuvert = true } label: { valeur("gauge.with.needle", "Usage", "Claude Code 46 % · Codex 13 %").contentShape(.rect) }
                    Trait(retrait: Pas.l + 30)
                    valeur("chevron.left.forwardslash.chevron.right", "GitHub", "3 dépôts")
                    Trait(retrait: Pas.l + 30)
                    rang("bell", "Notifications", "Accords, sessions finies, vérifications ratées") { Toggle("Notifications", isOn: $avis).labelsHidden().tint(Theme.bleu) }
                    Trait(retrait: Pas.l + 30)
                    valeur("paintpalette", "Thème", "Graphite")
                    Trait(retrait: Pas.l + 30)
                    valeur("globe", "Langue", "Français")
                }
            }
            .padding(.horizontal, Pas.bord).padding(.bottom, Pas.xl)
        }
        .buttonStyle(.plain)
        .background(Theme.fond)
        .safeAreaInset(edge: .top, spacing: 0) { Entete(boutons: false) { Text("Réglages") } }
    }

    private func groupe<C: View>(_ titre: String, @ViewBuilder contenu: () -> C) -> some View {
        VStack(alignment: .leading, spacing: Pas.s) {
            Rubrique(titre).padding(.horizontal, Pas.xs)
            VStack(spacing: 0) { contenu() }.background(Theme.carte, in: .rect(cornerRadius: 20))
        }
    }

    private func rang<D: View>(_ image: String, _ titre: String, _ note: String, @ViewBuilder droite: () -> D) -> some View {
        HStack(spacing: Pas.m) {
            Image(systemName: image).font(.footnote).foregroundStyle(Theme.doux).frame(width: 18)
            VStack(alignment: .leading, spacing: 2) {
                Text(titre).font(.subheadline).foregroundStyle(Theme.encre)
                Text(note).font(.caption).foregroundStyle(Theme.eteint).lineLimit(1)
            }
            Spacer(minLength: Pas.s)
            droite()
        }
        .padding(.horizontal, Pas.l).frame(minHeight: 58)
    }

    private func valeur(_ image: String, _ titre: String, _ texte: String, code: Bool = false) -> some View {
        HStack(spacing: Pas.m) {
            Image(systemName: image).font(.footnote).foregroundStyle(Theme.doux).frame(width: 18)
            Text(titre).font(.subheadline).foregroundStyle(Theme.encre)
            Spacer(minLength: Pas.s)
            Text(texte).font(code ? Font.code(13) : Font.subheadline).foregroundStyle(Theme.doux).lineLimit(1)
            Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(Theme.eteint)
        }
        .padding(.horizontal, Pas.l).frame(height: 50)
    }
}
