import SwiftUI

struct Reglages: View {
    @Environment(Etat.self) private var etat
    @State private var langue = Langue.ici
    @State private var visite = false
    @State private var legal = false
    @State private var taille = CGSize.zero

    var body: some View {
        @Bindable var etat = etat
        Form {
            #if os(macOS)
            Section { Bascule(working: Binding { etat.donnees.workingBob == true } set: { etat.passer(working: $0, reglages: true) }) }
            #endif
            CompteurEau(litres: etat.donnees.eau ?? 0)
            if etat.donnees.workingBob != true { Section("Thème") {
                Picker("Thème", selection: $etat.donnees.theme) { ForEach(Theme.allCases) { Text($0.nom).tag($0) } }
                    .pickerStyle(.segmented)
                    .labelsHidden()
            } }
            #if os(macOS)
            if etat.donnees.workingBob == true { ChoixTheme() }
            #endif
            Section("Logo de l’application") { ChoixLogo() }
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
            #if os(iOS)
            NavigationLink("Mémoire") { MemoireVue() }
            NavigationLink("Widgets") { WidgetsVue() }
            #endif
            Section {
                Button("Revoir la visite guidée", systemImage: "sparkles") { visite = true }
                Button("Informations légales", systemImage: "doc.text") { legal = true }
            } footer: {
                VStack(spacing: 4) {
                    Text(verbatim: "Thanks Bob \(Version.ici) · \(Self.appareil)")
                    Text("Affichage \(Int(taille.width)) × \(Int(taille.height))").monospacedDigit()
                }
                .font(.footnote)
                .frame(maxWidth: .infinity)
                .padding(.top, 20)
                .textSelection(.enabled)
            }
            .buttonStyle(.borderless)
        }
        .formStyle(.grouped)
        .scrollContentBackground(.hidden)
        .background(etat.donnees.workingBob == true ? Color.clear : Color.fond, ignoresSafeAreaEdges: .all) // Working Bob a son propre fond
        .navigationTitle("Réglages")
        // La place réelle de la page, marges du système comprises : elle sert à corriger l'affichage sur un appareil précis.
        .onGeometryChange(for: CGSize.self) { CGSize(width: $0.size.width + $0.safeAreaInsets.leading + $0.safeAreaInsets.trailing, height: $0.size.height + $0.safeAreaInsets.top + $0.safeAreaInsets.bottom) } action: { taille = $0 }
        .sheet(isPresented: $visite) { Visite() }
        .sheet(isPresented: $legal) { InfosLegales() }
    }

    private static var appareil: String {
        #if os(macOS)
        "app Mac"
        #else
        "app \(UIDevice.current.model)"
        #endif
    }
}

/// La visite guidée : une étape à la fois.
struct Visite: View {
    @Environment(\.dismiss) private var fermer
    @State private var i = 0
    private let etapes: [(image: String, titre: LocalizedStringKey, texte: LocalizedStringKey)] = [
        ("bubble.left.fill", "Poser une question", "Écrivez votre message. Bob répond juste en dessous."),
        ("square.grid.2x2.fill", "Choisir une IA", "Une IA installée reste sur votre appareil. Elle répond ensuite sans Internet."),
        ("slider.horizontal.3", "Régler Bob à votre goût", "Thème, langue, voix, mémoire : tout est dans Réglages. Vous pouvez revoir cette visite quand vous voulez."),
    ]

    var body: some View {
        VStack(spacing: 18) {
            Image(systemName: etapes[i].image).font(.system(size: 46)).foregroundStyle(Color.accentColor).accessibilityHidden(true)
            Text("\(i + 1) sur \(etapes.count)").foregroundStyle(.secondary)
            Text(etapes[i].titre).font(.title2.bold())
            Text(etapes[i].texte).fixedSize(horizontal: false, vertical: true)
            Button { if i + 1 < etapes.count { i += 1 } else { fermer() } } label: {
                Text(i + 1 < etapes.count ? "Suivant" : "Terminer").font(.title3.bold()).frame(maxWidth: .infinity).padding(.vertical, 4)
            }
            .buttonStyle(.glassProminent)
            .controlSize(.large)
            if i + 1 < etapes.count { Button("Arrêter la visite") { fermer() } }
        }
        .multilineTextAlignment(.center)
        .padding(28)
        .frame(maxWidth: 440)
        .presentationDetents([.medium, .large])
    }
}

struct InfosLegales: View {
    #if os(macOS)
    /// Le terminal de Working Bob : sa licence demande de reproduire ce texte.
    private static let swiftTerm = """
    Copyright (c) 2019-2026 Miguel de Icaza (https://github.com/migueldeicaza)
    Copyright (c) 2017-2019, The xterm.js authors (https://github.com/xtermjs/xterm.js)
    Copyright (c) 2014-2016, SourceLair Private Company (https://www.sourcelair.com)
    Copyright (c) 2012-2013, Christopher Jeffrey (https://github.com/chjj/)
    Copyright (c) 2016 Ryan L McIntyre (Powerline Extra Symbols flame silhouette, https://github.com/ryanoasis/powerline-extra-symbols)

    Permission is hereby granted, free of charge, to any person obtaining
    a copy of this software and associated documentation files (the
    "Software"), to deal in the Software without restriction, including
    without limitation the rights to use, copy, modify, merge, publish,
    distribute, sublicense, and/or sell copies of the Software, and to
    permit persons to whom the Software is furnished to do so, subject to
    the following conditions:

    The above copyright notice and this permission notice shall be
    included in all copies or substantial portions of the Software.

    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
    EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
    MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
    NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
    LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
    OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
    WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
    """
    #endif
    @Environment(\.dismiss) private var fermer

    var body: some View {
        NavigationStack {
            Form {
                Link("Politique de confidentialité", destination: URL(string: "https://thanksbob.app/confidentialite.html")!)
                Section("Les IA") { Text("Les IA proposées sont open source : chacune indique son éditeur et sa licence.") }
                #if os(macOS)
                Section { Text(verbatim: Self.swiftTerm).font(.caption).textSelection(.enabled) } header: { Text(verbatim: "SwiftTerm (MIT)") }
                #endif
                Section("Les marques") { Text("Les logos et les noms des IA et des applications appartiennent à leurs propriétaires.") }
            }
            .formStyle(.grouped)
            .navigationTitle("Informations légales")
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Fermer") { fermer() } } }
        }
        #if os(macOS)
        .frame(width: 460, height: 380)
        #endif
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
