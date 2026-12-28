import SwiftUI

struct Reglages: View {
    @Environment(Etat.self) private var etat
    @State private var langue = Langue.ici

    var body: some View {
        @Bindable var etat = etat
        Form {
            CompteurEau(litres: etat.donnees.eau ?? 0)
            Section("Thème") {
                Picker("Thème", selection: $etat.donnees.theme) { ForEach(Theme.allCases) { Text($0.nom).tag($0) } }
                    .pickerStyle(.segmented)
                    .labelsHidden()
            }
            Picker("Langue", selection: $langue) { ForEach(Langue.toutes, id: \.self) { Text(verbatim: Langue.nom($0)).tag($0) } }
                .onChange(of: langue) { Langue.choisir(langue) }
            if langue != Langue.ici { Text("Fermez Thanks Bob, puis rouvrez-le pour changer de langue.").foregroundStyle(.secondary) }
            Section {
                Toggle(isOn: Binding { etat.donnees.sansAnimations != true } set: { etat.donnees.sansAnimations = !$0 }) {
                    Text("Animations")
                    Text("La mascotte")
                }
                Toggle("Lire les réponses à voix haute", isOn: Binding { etat.donnees.lire == true } set: { etat.donnees.lire = $0 })
            }
            LabeledContent("Vos discussions", value: String(localized: "Restent sur cet appareil"))
            LabeledContent("Version", value: Version.ici)
            #if os(iOS)
            NavigationLink("Mémoire") { MemoireVue() }
            NavigationLink("Widgets") { WidgetsVue() }
            #endif
        }
        .formStyle(.grouped)
        .fondApp()
        .navigationTitle("Réglages")
    }
}

struct CompteurEau: View {
    let litres: Double

    var body: some View {
        let b = Eau.bilan(litres)
        Section {
            VStack(alignment: .leading, spacing: 8) {
                Text(Eau.dire(litres)).font(.largeTitle.bold())
                Text("d’eau économisés, environ")
                ProgressView(value: b.part).tint(.blue).accessibilityLabel("Avancement vers \(b.suite?.un ?? String(localized: "la dernière étape"))")
                Text(b.texte).font(.headline)
                if let s = b.suite { Text("Prochaine étape : \(s.un), \(Eau.dire(s.litres))").font(.subheadline).foregroundStyle(.secondary) }
            }
            .padding(.vertical, 6)
        } footer: {
            Text("Estimation : une grande IA en ligne utilise environ 45 mL d’eau pour une réponse d’une page, selon [une étude de Mistral avec l’ADEME](\(Eau.source.absoluteString)). D’autres en utilisent moins. L’eau liée à l’électricité de cet appareil n’est pas déduite.")
        }
    }
}

struct MemoireVue: View {
    @Environment(Etat.self) private var etat
    @State private var nouveau = ""

    var body: some View {
        @Bindable var etat = etat
        Form {
            Section {
                Toggle("Utiliser les souvenirs", isOn: $etat.donnees.memoireActive)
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
