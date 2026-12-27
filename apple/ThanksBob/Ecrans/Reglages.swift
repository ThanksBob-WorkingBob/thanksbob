import SwiftUI

struct Reglages: View {
    @Environment(Etat.self) private var etat

    var body: some View {
        @Bindable var etat = etat
        Form {
            Picker("Thème", selection: $etat.donnees.theme) { ForEach(Theme.allCases) { Text($0.nom).tag($0) } }
            Section {
                Toggle("Modèles en ligne", isOn: $etat.donnees.enLigne)
            } footer: {
                Text("Les messages passent par Internet.")
            }
            #if os(iOS)
            NavigationLink("Mémoire") { MemoireVue() }
            #endif
        }
        .formStyle(.grouped)
        .fondApp()
        .navigationTitle("Réglages")
    }
}

struct MemoireVue: View {
    @Environment(Etat.self) private var etat
    @State private var nouveau = ""

    var body: some View {
        @Bindable var etat = etat
        Form {
            Section {
                Toggle("Retenir ce qui est utile", isOn: $etat.donnees.memoireActive)
            } footer: {
                Text("Reste sur cet appareil.")
            }
            Section("Souvenirs") {
                ForEach($etat.donnees.souvenirs) { $s in
                    HStack {
                        TextField("Souvenir", text: $s.texte).labelsHidden()
                        Button("Oublier", systemImage: "trash") { etat.donnees.souvenirs.removeAll { $0.id == s.id } }
                            .labelStyle(.iconOnly)
                            .buttonStyle(.borderless)
                    }
                }
                TextField("Ajouter un souvenir", text: $nouveau).labelsHidden().onSubmit(ajouter)
            }
        }
        .formStyle(.grouped)
        .fondApp()
        .navigationTitle("Mémoire")
    }

    private func ajouter() {
        let t = nouveau.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !t.isEmpty else { return }
        etat.donnees.souvenirs.append(Souvenir(texte: t))
        nouveau = ""
    }
}
