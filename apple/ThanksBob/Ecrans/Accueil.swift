import SwiftUI

struct Accueil: View {
    @Environment(Etat.self) private var etat
    private let colonnes = [GridItem(.adaptive(minimum: 150), spacing: 12)]

    var body: some View {
        ScrollView {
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
            .colonne()
        }
        .fondApp()
        .navigationTitle("Que voulez-vous faire ?")
        .safeAreaBar(edge: .bottom) {
            Composeur(invite: String(localized: "Message")) { etat.commencer(.question, demande: $0) }
        }
    }
}
