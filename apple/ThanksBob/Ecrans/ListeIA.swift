import SwiftUI

/// Les IA de ce Mac : installer, choisir, désinstaller.
struct ListeIA: View {
    enum Filtre: String, CaseIterable { case toutes = "Toutes", installes = "Installées" }

    @Environment(Etat.self) private var etat
    @Environment(\.dismiss) private var fermer
    @State private var filtre = Filtre.toutes
    @State private var recherche = ""
    @State private var fiche: Modele?
    @State private var ajout = false
    @State private var lien = ""
    @State private var faux = false

    var body: some View {
        NavigationStack {
            modeles
                .navigationTitle("Les IA")
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) { Button("Fermer") { fermer() } }
                    ToolbarItem { Button(L("Ajouter une IA"), systemImage: "plus") { lien = ""; faux = false; ajout = true } }
                }
        }
        .frame(width: 560, height: 560)
        .alert(L("Ajouter une IA"), isPresented: $ajout) {
            TextField("https://huggingface.co/…", text: $lien)
            Button(L("Ajouter")) { if let m = etat.ajouter(lien: lien) { fiche = m } else { faux = true } }
            Button(L("Annuler"), role: .cancel) {}
        } message: { Text(L("Lien Hugging Face d’un fichier GGUF")) }
        .alert(L("Ce lien ne mène pas à un fichier GGUF."), isPresented: $faux) { Button("OK") { ajout = true } }
        .sheet(item: $fiche) { FicheModele(modele: $0) }
    }

    private var trouves: [Modele] {
        (Modele.catalogue + (etat.donnees.perso ?? []).map(\.modele)).filter { m in
            let garde = switch filtre {
            case .toutes: true
            case .installes: etat.installe(m)
            }
            return garde && (recherche.isEmpty || "\(m.nom) \(m.editeur) \(m.usage)".localizedCaseInsensitiveContains(recherche))
        }
    }

    private var modeles: some View {
        List {
            Picker("Filtrer", selection: $filtre) { ForEach(Filtre.allCases, id: \.self) { Text(LocalizedStringKey($0.rawValue)) } }
                .pickerStyle(.segmented) // le doigt glisse d'une option à l'autre
                .labelsHidden()
            section("Ajoutée par vous", trouves.filter { $0.lien != nil })
            section("Pour cet appareil", trouves.filter { !$0.lourde && $0.lien == nil })
            section("Demandent plus de mémoire", trouves.filter(\.lourde))
        }
        .searchable(text: $recherche, prompt: "Rechercher une IA")
        .overlay { if trouves.isEmpty { ContentUnavailableView("Aucune IA trouvée", systemImage: "magnifyingglass") } }
    }

    @ViewBuilder
    private func section(_ titre: LocalizedStringKey, _ liste: [Modele]) -> some View {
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
    @Environment(Chantier.self) private var c
    @Environment(Etat.self) private var etat

    var body: some View {
        HStack(spacing: 14) {
            Pastille(modele: modele)
            VStack(alignment: .leading, spacing: 2) {
                Text(modele.nom).font(.headline)
                Text("\(modele.editeur) · \(modele.usage)").font(.subheadline).foregroundStyle(.secondary)
            }
            Spacer()
            if !c.auto, c.ia?.id == modele.id {
                Image(systemName: "checkmark").accessibilityLabel("Utilisée")
            } else if let i = etat.installation, i.id == modele.id {
                Text(i.part, format: .percent.precision(.fractionLength(0))).monospacedDigit().foregroundStyle(.secondary)
            } else {
                Text(etat.installe(modele) ? String(localized: "Installée") : modele.mo > 0 ? modele.taille : "").foregroundStyle(.secondary)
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
    @Environment(Chantier.self) private var c
    private var choisie: Bool { !c.auto && c.ia?.id == modele.id }
    private var enInstallation: Bool { etat.installation?.id == modele.id }

    var body: some View {
        NavigationStack {
            Form {
                if !modele.plus.isEmpty { Section { Text(modele.plus) } }
                Section {
                    LabeledContent("Éditeur", value: modele.editeur)
                    if modele.lien == nil {
                        LabeledContent("Licence", value: modele.licence)
                        LabeledContent("Taille", value: modele.taille)
                        LabeledContent("Mémoire conseillée", value: String(localized: "\(String(modele.memoire)) Go"))
                    }
                } footer: {
                    if let p = etat.panneInstallation { Text(p) } else if modele.lourde { Text("Cet appareil a \(String(Modele.memoireAppareil)) Go de mémoire. Cette IA risque d’être lente ou de ne pas s’ouvrir.") }
                }
                if etat.installe(modele) {
                    Button("Désinstaller", role: .destructive) { etat.desinstaller(modele); fermer() }.disabled(c.enCours != nil)
                } else if modele.lien != nil, !enInstallation {
                    Button(L("Retirer de la liste"), role: .destructive) { etat.oublier(modele); fermer() }
                }
            }
            .formStyle(.grouped)
            .navigationTitle(modele.nom)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Fermer") { fermer() } } }
            .safeAreaBar(edge: .bottom) {
                if !choisie {
                    Button {
                        if etat.installe(modele) { c.donnees.modele = modele.id; fermer() } else if enInstallation { etat.annulerInstallation() } else { etat.installer(modele) }
                    } label: {
                        Text(etat.installe(modele) ? "Utiliser" : enInstallation ? "Arrêter (\(etat.installation?.part ?? 0, format: .percent.precision(.fractionLength(0))))" : "Installer")
                            .font(.title3.bold()).frame(maxWidth: .infinity).padding(.vertical, 4)
                    }
                    .buttonStyle(.glassProminent)
                    .controlSize(.large)
                    .disabled(etat.installation != nil && !etat.installe(modele) && !enInstallation)
                    .padding(20)
                }
            }
        }
        .frame(width: 440, height: 420)
    }
}
