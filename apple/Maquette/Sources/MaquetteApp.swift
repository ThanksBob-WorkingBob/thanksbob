import SwiftUI

/// Proposition de Working Bob pour iPhone : des écrans à toucher, avec des exemples. Rien n'est relié à un vrai projet.
/// Trois gestes seulement : suivre, décider, confier. Le code s'écrit ailleurs (ordinateur, serveur ou en ligne).
@main
struct MaquetteApp: App {
    @State private var maquette = Maquette()

    init() { Duo.logo.aller(true, anime: false); Duo.mode.aller(true, anime: false) }

    var body: some Scene {
        WindowGroup { Racine().environment(maquette).preferredColorScheme(.dark).tint(Palette.bleu) }
    }
}

enum Onglet: Hashable { case travaux, projets, reglages }

/// Trois onglets nommés, et « Confier » à part, sous le pouce.
struct Racine: View {
    @Environment(Maquette.self) private var maquette
    @State private var onglet = Onglet.travaux
    @State private var confie = false
    @State private var relu: Travail?
    /// Pour les captures : `-ecran projets` ouvre directement cet écran.
    private let ecran = UserDefaults.standard.string(forKey: "ecran") ?? ""

    var body: some View {
        TabView(selection: $onglet) {
            Tab("Travaux", systemImage: "checklist", value: Onglet.travaux) { Travaux(relu: $relu, suite: ecran == "suite") }
                .badge(maquette.ceux(.accord, .relire).count + maquette.demandes.filter { $0.etat == .prete }.count)
            Tab("Projets", systemImage: "folder", value: Onglet.projets) { Projets(tickets: ecran == "tickets") }
            Tab("Réglages", systemImage: "gearshape", value: Onglet.reglages) { Reglages() }
        }
        .tabBarMinimizeBehavior(.onScrollDown)
        .tabViewBottomAccessory { BoutonConfier { confie = true } }
        .sheet(isPresented: $confie) { Confier() }
        .sheet(item: $relu) { Relecture(travail: $0) }
        .onAppear {
            switch ecran {
            case "projets", "tickets": onglet = .projets
            case "reglages": onglet = .reglages
            case "confier": maquette.brouillon = "Ajoute le paiement en trois fois sur la page du panier, avec ses essais."; confie = true
            case "relecture": relu = maquette.ceux(.relire).first
            default: break
            }
        }
    }
}

/// Au-dessus des onglets, sur tous les écrans : le geste le plus fréquent a sa propre place.
struct BoutonConfier: View {
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 10) {
                Image(systemName: "plus.circle.fill").font(.title3).foregroundStyle(Palette.bleu)
                Text("Confier un travail à Bob").lineLimit(1).foregroundStyle(Palette.encre)
                Spacer(minLength: 0)
                Image(systemName: "mic.fill").foregroundStyle(Palette.doux)
            }
            .padding(.horizontal, 16).frame(maxWidth: .infinity, maxHeight: .infinity).contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Confier un travail à Bob")
    }
}
