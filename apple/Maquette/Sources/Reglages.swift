import SwiftUI

/// Les réglages du téléphone seulement : où Bob travaille, ce qu'il reste, et cinq entrées. Le reste se règle sur l'ordinateur.
struct Reglages: View {
    @Environment(Maquette.self) private var maquette
    @State private var working = true

    var body: some View {
        @Bindable var maquette = maquette
        NavigationStack {
            List {
                Section { Bascule(working: $working) }
                    .listRowBackground(Palette.carte)

                Section {
                    lieu("laptopcomputer", "Mon ordinateur", "Éteint depuis 22 h 14")
                    Toggle(isOn: $maquette.serveur) {
                        lieu("server.rack", "Serveur de Paris", maquette.serveur ? "En marche · 0,03 € de l’heure" : "Éteint · rien n’est facturé")
                    }
                    lieu("cloud", "En ligne", "Claude Code et Codex, avec votre abonnement")
                } header: { Text("Où Bob travaille") } footer: {
                    Text("Éteint, le serveur est supprimé chez l’hébergeur : il n’est plus facturé. Bob le recrée en quelques minutes.")
                }
                .listRowBackground(Palette.carte)

                Section("Utilisation") {
                    jauge("Claude Code", 0.62, "62 % restant · repart dans 2 h 10")
                    jauge("Codex", 1, "100 % restant · repart dans 4 h 25")
                    LabeledContent("Ce mois-ci", value: "14,20 € sur 30 €")
                }
                .listRowBackground(Palette.carte)

                Section {
                    entree("person.crop.circle", "Compte", "Relié")
                    entree("arrow.triangle.branch", "GitHub", "3 projets")
                    entree("bell.badge", "Notifications", "Accords et fins de travail")
                    entree("mic", "Dictée", "Sur l’iPhone")
                    entree("globe", "Langue", "Français")
                }
                .listRowBackground(Palette.carte)
            }
            .scrollContentBackground(.hidden)
            .background(Palette.fond)
            .navigationTitle("Réglages")
            .onChange(of: working) { Duo.mode.aller(working, anime: true); Duo.logo.aller(working, anime: true) }
        }
    }

    private func lieu(_ image: String, _ nom: String, _ detail: String) -> some View {
        HStack(spacing: 12) {
            Image(systemName: image).foregroundStyle(Palette.accent).frame(width: 28)
            VStack(alignment: .leading, spacing: 2) {
                Text(nom).foregroundStyle(Palette.encre)
                Text(detail).font(.footnote).foregroundStyle(Palette.doux)
            }
        }
        .padding(.vertical, 2)
    }

    private func jauge(_ nom: String, _ reste: Double, _ detail: String) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(nom).foregroundStyle(Palette.encre)
            ProgressView(value: reste).tint(Palette.bleu)
            Text(detail).font(.footnote).foregroundStyle(Palette.doux)
        }
        .padding(.vertical, 4)
        .accessibilityElement(children: .combine)
    }

    private func entree(_ image: String, _ nom: String, _ valeur: String) -> some View {
        HStack(spacing: 12) {
            Image(systemName: image).foregroundStyle(Palette.accent).frame(width: 28)
            Text(nom).foregroundStyle(Palette.encre)
            Spacer(minLength: 8)
            Text(valeur).font(.subheadline).foregroundStyle(Palette.doux).lineLimit(1)
            Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Palette.doux)
        }
        .accessibilityElement(children: .combine)
    }
}
