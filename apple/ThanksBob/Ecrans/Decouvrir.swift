import SwiftUI

struct Decouvrir: View {
    enum Rayon: String, CaseIterable { case applications = "Applications", modeles = "Modèles" }
    enum Filtre: String, CaseIterable { case tous = "Tous", installes = "Installés", images = "Images", code = "Code" }

    @Environment(Etat.self) private var etat
    @State private var rayon = Rayon.applications
    @State private var filtre = Filtre.tous
    @State private var recherche = ""
    @State private var fiche: Modele?

    var body: some View {
        Group {
            if rayon == .applications { applications } else { modeles }
        }
        .fondApp()
        .navigationTitle("Découvrir")
        .safeAreaBar(edge: .top) {
            Picker("Rayon", selection: $rayon) { ForEach(Rayon.allCases, id: \.self) { Text($0.rawValue) } }
                .pickerStyle(.segmented)
                .labelsHidden()
                .controlSize(.large)
                .frame(maxWidth: 420)
                .padding(.horizontal, 20)
                .padding(.vertical, 8)
        }
        .sheet(item: $fiche) { FicheModele(modele: $0) }
    }

    private var applications: some View {
        ScrollView {
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 280), spacing: 12)], spacing: 12) {
                ForEach(Outil.allCases) { o in
                    Button { etat.commencer(o) } label: {
                        HStack(spacing: 16) {
                            Image(systemName: o.icone).font(.title2).frame(width: 32)
                            VStack(alignment: .leading, spacing: 2) {
                                Text(o.nom).font(.headline)
                                Text(o.detail).font(.subheadline).foregroundStyle(.secondary)
                            }
                        }
                        .carte()
                    }
                    .buttonStyle(.plain)
                }
            }
            .colonne()
        }
    }

    private var trouves: [Modele] {
        Modele.catalogue.filter { m in
            let garde = switch filtre {
            case .tous: true
            case .installes: etat.installe(m)
            case .images: m.genre == .images
            case .code: m.genre == .code
            }
            return garde && (recherche.isEmpty || "\(m.nom) \(m.editeur) \(m.usage)".localizedCaseInsensitiveContains(recherche))
        }
    }

    private var modeles: some View {
        List {
            Picker("Filtrer", selection: $filtre) { ForEach(Filtre.allCases, id: \.self) { Text($0.rawValue) } }
            section("Sur cet appareil", trouves.filter { !$0.enLigne })
            section("En ligne", trouves.filter(\.enLigne))
        }
        .searchable(text: $recherche, prompt: "Rechercher un modèle")
        .overlay { if trouves.isEmpty { ContentUnavailableView("Aucun modèle trouvé", systemImage: "magnifyingglass") } }
        #if os(iOS)
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                NavigationLink { Comparer() } label: { Label("Comparer", systemImage: "arrow.left.arrow.right") }
            }
        }
        #endif
    }

    @ViewBuilder
    private func section(_ titre: String, _ liste: [Modele]) -> some View {
        if !liste.isEmpty {
            Section(titre) {
                ForEach(liste) { m in
                    Button { fiche = m } label: { LigneModele(modele: m) }.buttonStyle(.plain)
                }
            }
        }
    }
}

struct LigneModele: View {
    let modele: Modele
    @Environment(Etat.self) private var etat

    var body: some View {
        HStack(spacing: 14) {
            Pastille(modele: modele)
            VStack(alignment: .leading, spacing: 2) {
                Text(modele.nom).font(.headline)
                Text("\(modele.editeur) · \(modele.usage)").font(.subheadline).foregroundStyle(.secondary)
            }
            Spacer()
            if etat.modele == modele {
                Image(systemName: "checkmark").accessibilityLabel("Utilisé")
            } else if let i = etat.installation, i.id == modele.id {
                Text(i.part, format: .percent.precision(.fractionLength(0))).monospacedDigit().foregroundStyle(.secondary)
            } else if !modele.enLigne {
                Text(etat.installe(modele) ? "Installé" : modele.taille).foregroundStyle(.secondary)
            }
        }
        .padding(.vertical, 4)
        .contentShape(.rect)
    }
}

struct FicheModele: View {
    let modele: Modele
    @Environment(Etat.self) private var etat
    @Environment(\.dismiss) private var fermer

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    LabeledContent("Éditeur", value: modele.editeur)
                    LabeledContent("Licence", value: modele.licence)
                    LabeledContent("Taille", value: modele.taille)
                    LabeledContent("Accepte", value: modele.litImages ? "Texte et images" : "Texte")
                } footer: {
                    if modele.enLigne { Text("Trop grand pour cet appareil. Il fonctionne en ligne : vos messages passeront par Internet.") }
                }
                if etat.installe(modele), modele.id != Modele.conseille {
                    Button("Désinstaller", role: .destructive) { etat.desinstaller(modele); fermer() }
                }
            }
            .formStyle(.grouped)
            .navigationTitle(modele.nom)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Fermer") { fermer() } } }
            .safeAreaBar(edge: .bottom) {
                if etat.modele != modele {
                    Button {
                        if modele.enLigne || etat.installe(modele) { etat.utiliser(modele) } else { Task { await etat.installer(modele) } }
                        fermer()
                    } label: {
                        Text(modele.enLigne ? "Utiliser en ligne" : etat.installe(modele) ? "Utiliser" : "Installer")
                            .font(.title3.bold()).frame(maxWidth: .infinity).padding(.vertical, 4)
                    }
                    .buttonStyle(.glassProminent)
                    .controlSize(.large)
                    .disabled(etat.installation != nil && !etat.installe(modele) && !modele.enLigne)
                    .padding(20)
                }
            }
        }
        .presentationDetents([.medium, .large])
        #if os(macOS)
        .frame(width: 440, height: 420)
        #endif
    }
}
