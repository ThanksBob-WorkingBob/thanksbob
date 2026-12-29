import SwiftUI

/// Le diff d'une session, fichier par fichier, avec les numéros de ligne et les couleurs du code.
/// Toucher une ligne la commente : Bob reçoit le fichier, la ligne et la remarque.
struct Diff: View {
    @Environment(Maquette.self) private var maquette
    let id: UUID
    @Binding var chemin: [Route]
    @State private var fermes: Set<UUID> = []
    @State private var cible = ""
    @State private var commente = false
    @State private var remarque = ""

    var body: some View {
        if let s = maquette.session(id) { contenu(s) } else { Theme.fond.ignoresSafeArea() }
    }

    private func contenu(_ s: Session) -> some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 0, pinnedViews: [.sectionHeaders]) {
                ForEach(s.fichiers) { f in
                    Section {
                        if !fermes.contains(f.id) {
                            if !f.resume.isEmpty {
                                Text(f.resume).font(.footnote).foregroundStyle(Theme.doux).fixedSize(horizontal: false, vertical: true)
                                    .padding(.horizontal, Pas.l).padding(.vertical, Pas.m).frame(maxWidth: .infinity, alignment: .leading)
                            }
                            ForEach(f.lignes) { l in
                                Button { cible = "\(f.chemin):\(l.numero)"; commente = true } label: { LigneDiff(l: l) }.buttonStyle(.plain)
                            }
                        }
                    } header: {
                        Button { withAnimation(.snappy) { fermes.formSymmetricDifference([f.id]) } } label: {
                            HStack(spacing: Pas.s) {
                                Image(systemName: "chevron.right").font(.caption.weight(.bold)).foregroundStyle(Theme.eteint).rotationEffect(.degrees(fermes.contains(f.id) ? 0 : 90)).frame(width: 14)
                                Text(f.chemin).font(.code(12.5, .medium)).foregroundStyle(Theme.encre).lineLimit(1).truncationMode(.middle)
                                Spacer(minLength: Pas.s)
                                Compte(plus: f.plus, moins: f.moins)
                            }
                            .padding(.horizontal, Pas.l).frame(height: 44).background(Theme.carte).overlay(alignment: .bottom) { Trait() }
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
            .padding(.bottom, Pas.xl)
        }
        .background(Theme.fond)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(.hidden, for: .tabBar)
        .toolbar {
            ToolbarItem(placement: .principal) {
                HStack(spacing: Pas.s) {
                    Text("\(s.fichiers.count) fichiers").font(.subheadline.weight(.semibold)).foregroundStyle(Theme.encre)
                    Compte(plus: s.plus, moins: s.moins)
                }
            }
        }
        .safeAreaInset(edge: .bottom, spacing: 0) {
            VStack(spacing: Pas.m) {
                HStack(spacing: Pas.s) {
                    Text(verbatim: "✓ \(s.essais)").font(.code(12, .medium)).foregroundStyle(Theme.vert)
                    Text("essais réussis · touchez une ligne pour la commenter").font(.caption).foregroundStyle(Theme.doux).lineLimit(1)
                    Spacer(minLength: 0)
                }
                HStack(spacing: Pas.s) {
                    Button("Commenter") { cible = ""; commente = true }.buttonStyle(Creux()).fixedSize()
                    Button { maquette.ouvrirDemande(s); if !chemin.isEmpty { chemin.removeLast() } } label: { Text("Ouvrir la pull request").frame(maxWidth: .infinity) }.buttonStyle(Plein())
                }
            }
            .padding(.horizontal, Pas.l).padding(.top, Pas.m).padding(.bottom, Pas.s)
            .background(Theme.fond).overlay(alignment: .top) { Trait() }
        }
        .onAppear { if fermes.isEmpty { fermes = Set(s.fichiers.dropFirst(2).map(\.id)) } }
        .alert(cible.isEmpty ? "Demander un changement" : cible, isPresented: $commente) {
            TextField("Ce qu’il faut changer", text: $remarque)
            Button("Envoyer à Bob") {
                maquette.repondre(s, cible.isEmpty ? remarque : cible + " : " + remarque)
                remarque = ""
                if !chemin.isEmpty { chemin.removeLast() }
            }
            Button("Annuler", role: .cancel) { remarque = "" }
        }
    }
}

struct LigneDiff: View {
    let l: Ligne

    var body: some View {
        HStack(alignment: .top, spacing: 0) {
            Text(verbatim: "\(l.numero)").foregroundStyle(Theme.eteint).frame(width: 38, alignment: .trailing)
            Text(verbatim: l.genre == .ajout ? "+" : l.genre == .retrait ? "−" : " ")
                .foregroundStyle(l.genre == .ajout ? Theme.vert : Theme.rouge).frame(width: 24)
            Text(Code.colorer(l.texte)).fixedSize(horizontal: false, vertical: true)
            Spacer(minLength: Pas.s)
        }
        .font(.code(12)).padding(.vertical, 4)
        .background(l.genre == .ajout ? Theme.plus : l.genre == .retrait ? Theme.moins : Color.clear)
        .contentShape(.rect)
    }
}
