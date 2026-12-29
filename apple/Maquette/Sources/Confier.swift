import SwiftUI

/// Confier un travail : une phrase, dictée ou écrite, puis trois choix déjà remplis. On voit où le travail part avant de l'envoyer.
struct Confier: View {
    @Environment(Maquette.self) private var maquette
    @Environment(\.dismiss) private var fermer
    @State private var projet = Exemples.projets[0]
    @State private var outil = Outil.auto
    @State private var lieu = Lieu.serveur

    private var vide: Bool { maquette.brouillon.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }

    var body: some View {
        @Bindable var maquette = maquette
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 24) {
                    VStack(alignment: .leading, spacing: 10) {
                        TextField("Dites ce qui doit être prêt.", text: $maquette.brouillon, axis: .vertical)
                            .lineLimit(4...8).font(.body).foregroundStyle(Palette.encre)
                        Button("Dicter", systemImage: "mic.fill") {}.buttonStyle(Petit())
                    }
                    .padding(16).carte(Palette.champ)

                    VStack(alignment: .leading, spacing: 8) {
                        VStack(spacing: 0) {
                            Menu {
                                Picker("Projet", selection: $projet) { ForEach(Exemples.projets, id: \.self) { Text($0).tag($0) } }
                            } label: { rangee("folder", "Projet", projet) }
                            Rectangle().fill(Palette.trait).frame(height: 1).padding(.leading, 54)
                            Menu {
                                Picker("Qui travaille", selection: $outil) { ForEach(Outil.allCases) { Text($0.nom).tag($0) } }
                            } label: { rangee("sparkles", "Qui travaille", outil.nom) }
                        }
                        .carte()
                        if outil == .auto { Text("Auto : Bob prend l’IA la moins chère qui suffit.").font(.footnote).foregroundStyle(Palette.doux).padding(.leading, 16) }
                    }

                    VStack(alignment: .leading, spacing: 12) {
                        Titre("Où")
                        VStack(spacing: 0) {
                            ForEach(Lieu.allCases) { l in
                                if l != .serveur { Rectangle().fill(Palette.trait).frame(height: 1).padding(.leading, 54) }
                                choix(l)
                            }
                        }
                        .carte()
                    }
                }
                .padding(16)
            }
            .background(Palette.fond)
            .navigationTitle("Confier un travail")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Annuler") { fermer() } } }
            .safeAreaInset(edge: .bottom, spacing: 0) {
                VStack(spacing: 10) {
                    Text("Vous relirez les changements avant qu’ils soient gardés.").font(.footnote).foregroundStyle(Palette.doux)
                    Button {
                        maquette.confier(maquette.brouillon, projet: projet, outil: outil, lieu: lieu); maquette.brouillon = ""; fermer()
                    } label: { Text("Confier à Bob").frame(maxWidth: .infinity) }
                        .buttonStyle(.glassProminent).controlSize(.large).buttonBorderShape(.capsule).disabled(vide)
                }
                .padding(.horizontal, 16).padding(.top, 12).padding(.bottom, 8).frame(maxWidth: .infinity).background(Palette.fond)
            }
        }
    }

    private func rangee(_ image: String, _ titre: String, _ valeur: String) -> some View {
        HStack(spacing: 12) {
            Image(systemName: image).foregroundStyle(Palette.accent).frame(width: 26)
            Text(titre).foregroundStyle(Palette.encre)
            Spacer(minLength: 8)
            Text(valeur).foregroundStyle(Palette.doux).lineLimit(1)
            Image(systemName: "chevron.up.chevron.down").font(.footnote).foregroundStyle(Palette.doux)
        }
        .padding(16).contentShape(.rect)
    }

    private func detail(_ l: Lieu) -> String {
        switch l {
        case .serveur: maquette.serveur ? "En marche · 0,03 € de l’heure" : "Éteint · Bob le rallume en quelques minutes"
        case .enLigne: "Chez Claude ou ChatGPT, avec votre abonnement"
        case .ordinateur: "Éteint depuis 22 h 14"
        }
    }

    private func choix(_ l: Lieu) -> some View {
        Button { lieu = l } label: {
            HStack(spacing: 12) {
                Image(systemName: l.image).foregroundStyle(Palette.accent).frame(width: 26)
                VStack(alignment: .leading, spacing: 2) {
                    Text(l.nom).foregroundStyle(Palette.encre)
                    Text(detail(l)).font(.footnote).foregroundStyle(Palette.doux)
                }
                Spacer(minLength: 8)
                Image(systemName: lieu == l ? "checkmark.circle.fill" : "circle").font(.title3).foregroundStyle(lieu == l ? Palette.bleu : Palette.trait)
            }
            .padding(16).contentShape(.rect)
        }
        .buttonStyle(.plain)
        .disabled(l == .ordinateur).opacity(l == .ordinateur ? 0.45 : 1)
        .accessibilityAddTraits(lieu == l ? .isSelected : [])
    }
}
