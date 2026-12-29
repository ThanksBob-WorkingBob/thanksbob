import SwiftUI

/// Relire sur un petit écran : d'abord ce que Bob dit avoir fait, puis les essais, puis les fichiers. Le détail des lignes s'ouvre au toucher.
struct Relecture: View {
    @Environment(Maquette.self) private var maquette
    @Environment(\.dismiss) private var fermer
    let travail: Travail
    @State private var ouverts: Set<UUID> = []
    @State private var demande = false
    @State private var message = ""

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 24) {
                    VStack(alignment: .leading, spacing: 8) {
                        Text(travail.titre).font(.title2.bold()).foregroundStyle(Palette.encre)
                        Origine(travail)
                    }
                    VStack(alignment: .leading, spacing: 12) {
                        Titre("Ce que Bob a fait")
                        ForEach(travail.fait, id: \.self) { phrase in
                            HStack(alignment: .firstTextBaseline, spacing: 10) {
                                Image(systemName: "checkmark").font(.footnote.weight(.bold)).foregroundStyle(Palette.accent)
                                Text(phrase).font(.subheadline).foregroundStyle(Palette.encre)
                            }
                        }
                        Etiquette("\(travail.essais) essais réussis", "checkmark.seal.fill", Palette.vert).padding(.top, 4)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading).padding(16).carte()
                    VStack(alignment: .leading, spacing: 12) {
                        HStack { Titre("Fichiers changés", nombre: travail.fichiers.count); Spacer(); Compte(plus: travail.plus, moins: travail.moins) }
                        ForEach(travail.fichiers) { fichier($0) }
                    }
                }
                .padding(16)
            }
            .background(Palette.fond)
            .navigationTitle("À relire")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Fermer", systemImage: "xmark") { fermer() } }
                ToolbarItem(placement: .primaryAction) {
                    Menu {
                        Button("Jeter ce travail", systemImage: "trash", role: .destructive) { maquette.jeter(travail); fermer() }
                    } label: { Label("Autres choix", systemImage: "ellipsis") }
                }
            }
            .safeAreaInset(edge: .bottom, spacing: 0) {
                VStack(spacing: 10) {
                    Text("Garder ouvre une pull request dans \(travail.projet).").font(.footnote).foregroundStyle(Palette.doux)
                    HStack(spacing: 10) {
                        Button { demande = true } label: { Text("Demander un changement").fixedSize() }
                            .buttonStyle(.glass)
                        Button { maquette.garder(travail); fermer() } label: { Text("Garder").frame(maxWidth: .infinity) }
                            .buttonStyle(.glassProminent)
                    }
                    .controlSize(.large).buttonBorderShape(.capsule)
                }
                .padding(.horizontal, 16).padding(.top, 12).padding(.bottom, 8).frame(maxWidth: .infinity).background(Palette.fond)
            }
            .alert("Que faut-il changer ?", isPresented: $demande) {
                TextField("Votre demande", text: $message)
                Button("Envoyer à Bob") { maquette.reprendre(travail); fermer() }
                Button("Annuler", role: .cancel) {}
            }
            .onAppear { if let premier = travail.fichiers.first { ouverts.insert(premier.id) } }
        }
    }

    private func fichier(_ f: Fichier) -> some View {
        let ouvert = ouverts.contains(f.id)
        return VStack(alignment: .leading, spacing: 0) {
            Button {
                withAnimation(.snappy) { ouverts.formSymmetricDifference([f.id]) }
            } label: {
                HStack(spacing: 10) {
                    Image(systemName: "doc.text").foregroundStyle(Palette.doux)
                    Text(f.chemin).font(.system(.subheadline, design: .monospaced)).foregroundStyle(Palette.encre).lineLimit(1).truncationMode(.head)
                    Spacer(minLength: 8)
                    Compte(plus: f.plus, moins: f.moins)
                    Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Palette.doux).rotationEffect(.degrees(ouvert ? 90 : 0))
                }
                .padding(14).contentShape(.rect)
            }
            .buttonStyle(.plain)
            if ouvert {
                VStack(alignment: .leading, spacing: 0) {
                    if f.lignes.isEmpty { Text("Le détail s’ouvre ici, ligne par ligne.").font(.footnote).foregroundStyle(Palette.doux).padding(14) }
                    ForEach(f.lignes) { l in
                        Text(verbatim: (l.genre == .ajout ? "+ " : l.genre == .retrait ? "− " : "  ") + l.texte)
                            .font(.system(size: 12.5, design: .monospaced)).foregroundStyle(Palette.encre).lineLimit(1)
                            .frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal, 14).padding(.vertical, 3)
                            .background(l.genre == .ajout ? Palette.plus : l.genre == .retrait ? Palette.moins : Palette.carte)
                    }
                }
                .padding(.bottom, 8)
            }
        }
        .carte().clipShape(.rect(cornerRadius: 22))
    }
}
