import SwiftUI

struct Accueil: View {
    @Environment(Etat.self) private var etat
    private let colonnes = [GridItem(.adaptive(minimum: 150), spacing: 12)]

    var body: some View {
        ScrollView {
            let derniere = etat.discussions.first
            VStack(spacing: 6) {
                Mascotte(geste: .salut, cote: 180)
                Text(derniere == nil ? "Bonjour" : "Ravi de vous revoir").font(.largeTitle.bold())
                Text("Que voulez-vous faire ?").font(.title3).foregroundStyle(.secondary)
            }
            .multilineTextAlignment(.center)
            .frame(maxWidth: .infinity)
            .padding(.horizontal, 20)
            VStack(spacing: 12) {
                if let derniere {
                    Button { etat.reprendre(derniere.id) } label: {
                        HStack(spacing: 16) {
                            Image(systemName: "bubble.left").font(.title2).frame(width: 32)
                            VStack(alignment: .leading, spacing: 2) {
                                Text(derniere.titre).font(.headline).lineLimit(1)
                                Text("Reprendre la discussion").font(.subheadline).foregroundStyle(.secondary)
                            }
                        }
                        .carte()
                    }
                    .buttonStyle(.plain)
                }
                LazyVGrid(columns: colonnes, spacing: 12) {
                    ForEach([Outil.question, .ecrire, .document, .traduire]) { o in
                        Button { etat.commencer(o) } label: {
                            VStack(alignment: .leading) {
                                Image(systemName: o.icone).font(.title)
                                Spacer()
                                Text(o.nom).font(.headline).multilineTextAlignment(.leading)
                            }
                            .frame(height: 110)
                            .carte()
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
            .colonne()
        }
        .fondApp()
        .navigationTitle("Accueil")
        #if os(iOS)
        .toolbarVisibility(.hidden, for: .navigationBar)
        #endif
        .safeAreaBar(edge: .bottom) {
            Composeur(invite: String(localized: "Message")) { etat.commencer(.question, demande: $0) }
        }
    }
}
