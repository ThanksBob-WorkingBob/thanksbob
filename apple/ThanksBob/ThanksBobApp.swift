import SwiftUI

@main
struct ThanksBobApp: App {
    @State private var etat = Etat()

    var body: some Scene {
        WindowGroup {
            Racine()
                .environment(etat)
                .preferredColorScheme(etat.donnees.theme.apparence)
                .tint(.accentColor)
        }
        #if os(macOS)
        .defaultSize(width: 1180, height: 780)
        #endif
    }
}

extension Theme {
    var apparence: ColorScheme? {
        switch self {
        case .automatique: nil
        case .clair: .light
        case .sombre: .dark
        }
    }
}

struct Racine: View {
    @Environment(Etat.self) private var etat

    var body: some View {
        if etat.donnees.bienvenueVue { Navigation() } else { Bienvenue() }
    }
}

struct Bienvenue: View {
    @Environment(Etat.self) private var etat

    var body: some View {
        VStack(spacing: 24) {
            Spacer()
            Image(.logo).resizable().scaledToFit().frame(maxWidth: 320).accessibilityLabel("Thanks Bob")
            Text("L’IA open source, pour tous").font(.title2.bold()).foregroundStyle(.white).multilineTextAlignment(.center)
            Spacer()
            Button { etat.donnees.bienvenueVue = true } label: {
                Text("Commencer").font(.title3.bold()).foregroundStyle(.black).frame(maxWidth: 360).padding(.vertical, 6)
            }
            .buttonStyle(.glassProminent)
            .controlSize(.large)
            .tint(.white)
        }
        .padding(24)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color.marque, ignoresSafeAreaEdges: .all)
    }
}
