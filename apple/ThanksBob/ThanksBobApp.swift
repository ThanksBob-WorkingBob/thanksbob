import SwiftUI

// L'application Apple affiche la version web de Thanks Bob (dossier docs/) dans une fenêtre native.
// Un seul code, un seul catalogue d'IA : ce qui change sur le web change ici aussi.
@main
struct ThanksBobApp: App {
    var body: some Scene {
        WindowGroup {
            Racine()
        }
        #if os(macOS)
        .defaultSize(width: 1180, height: 780)
        #endif
    }
}

struct Racine: View {
    @State private var pont = Pont()

    var body: some View {
        @Bindable var pont = pont
        ZStack {
            Color("Fond").ignoresSafeArea()
            PageWeb(vue: pont.vue)
                .ignoresSafeArea()
                .opacity(pont.prete ? 1 : 0)
                .accessibilityHidden(!pont.prete)
            if pont.panne {
                Panne { pont.ouvrir() }
            } else if !pont.prete {
                Attente()
            }
        }
        // Un fichier téléchargé par la page (« Télécharger mes données », un site créé avec Coder) : on demande où le ranger.
        .fileMover(isPresented: $pont.aRanger, file: pont.recu) { _ in pont.recu = nil }
    }
}

/// Premier lancement : la page arrive d'Internet. Elle est ensuite gardée sur l'appareil.
struct Attente: View {
    var body: some View {
        VStack(spacing: 28) {
            Image("Logo").resizable().scaledToFit().frame(maxWidth: 280).accessibilityLabel("Thanks Bob")
            ProgressView().tint(.white).accessibilityLabel("Chargement")
        }
        .padding(24)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color("Marque"), ignoresSafeAreaEdges: .all)
    }
}

struct Panne: View {
    let reessayer: () -> Void

    var body: some View {
        VStack(spacing: 16) {
            Image("Logo").resizable().scaledToFit().frame(maxWidth: 240).accessibilityLabel("Thanks Bob")
            Text("Internet est nécessaire la première fois").font(.title2.bold()).multilineTextAlignment(.center)
            Text("Thanks Bob se télécharge au premier lancement. Ensuite, il s’ouvre sans Internet.").multilineTextAlignment(.center)
            Button(action: reessayer) {
                Text("Réessayer").font(.title3.bold()).foregroundStyle(.black).frame(maxWidth: 320).padding(.vertical, 6)
            }
            .buttonStyle(.borderedProminent)
            .controlSize(.large)
            .tint(.white)
            .padding(.top, 8)
        }
        .foregroundStyle(.white)
        .padding(24)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color("Marque"), ignoresSafeAreaEdges: .all)
    }
}
