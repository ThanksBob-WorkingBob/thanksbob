import SwiftUI

/// Proposition de Working Bob pour iPhone, une application à elle seule : des écrans à toucher, avec des exemples. Rien n'est relié à un vrai projet.
/// Un outil de développeur : des sessions avec Bob, des branches, un diff, un terminal, des pull requests. Le code s'écrit ailleurs (ordinateur, serveur ou en ligne).
@main
struct MaquetteApp: App {
    @State private var maquette = Maquette()

    init() { Duo.logo.aller(true, anime: false) }

    var body: some Scene {
        WindowGroup { Racine().environment(maquette).preferredColorScheme(.dark).tint(Theme.bleu) }
    }
}

enum Onglet: Hashable { case sessions, demandes, reglages, nouveau }

/// Trois onglets, et « Nouvelle session » à part, à droite, sous le pouce.
struct Racine: View {
    @Environment(Maquette.self) private var maquette
    @State private var onglet = Onglet.sessions
    @State private var cheminSessions: [Route] = []
    @State private var cheminDemandes: [Route] = []
    /// Pour les captures : `-ecran diff` ouvre directement cet écran.
    private let ecran = UserDefaults.standard.string(forKey: "ecran") ?? ""

    var body: some View {
        @Bindable var maquette = maquette
        TabView(selection: $onglet) {
            Tab("Sessions", systemImage: "text.bubble", value: Onglet.sessions) {
                NavigationStack(path: $cheminSessions) {
                    Sessions(finies: ecran == "finies").navigationDestination(for: Route.self) { Destination(route: $0, chemin: $cheminSessions) }
                }
            }
            .badge(maquette.rangees(0).count)
            Tab("GitHub", systemImage: "arrow.triangle.pull", value: Onglet.demandes) {
                NavigationStack(path: $cheminDemandes) {
                    Demandes(tickets: ecran == "tickets").navigationDestination(for: Route.self) { Destination(route: $0, chemin: $cheminDemandes) }
                }
            }
            .badge(maquette.seules)
            Tab("Réglages", systemImage: "gearshape", value: Onglet.reglages) { Reglages() }
            Tab("Nouvelle session", systemImage: "square.and.pencil", value: Onglet.nouveau, role: .search) {
                Nouveau(texte: ecran == "nouveau" ? "Ajoute le paiement en trois fois sur la page du panier, avec ses essais." : "") { id in
                    onglet = .sessions; cheminSessions = [.session(id)]
                }
            }
        }
        .sheet(isPresented: $maquette.usageOuvert) { Utilisation() }
        .onAppear {
            let accord = maquette.celles(.accord).first?.id, relire = maquette.celles(.relire).first?.id
            switch ecran {
            case "accord": if let accord { cheminSessions = [.session(accord)] }
            case "relire": if let relire { cheminSessions = [.session(relire)] }
            case "diff": if let relire { cheminSessions = [.session(relire), .diff(relire)] }
            case "suivi": if let s = maquette.sessions.first(where: { $0.pr != nil }) { cheminSessions = [.session(s.id)] }
            case "prs", "tickets": onglet = .demandes
            case "pr": onglet = .demandes; if let d = maquette.demandes.first { cheminDemandes = [.demande(d.id)] }
            case "usage": maquette.usageOuvert = true
            case "reglages": onglet = .reglages
            case "nouveau": onglet = .nouveau
            default: break
            }
        }
    }
}

struct Destination: View {
    let route: Route
    @Binding var chemin: [Route]

    var body: some View {
        switch route {
        case .session(let id): SessionVue(id: id, chemin: $chemin)
        case .diff(let id): Diff(id: id, chemin: $chemin)
        case .demande(let id): DemandeVue(id: id, chemin: $chemin)
        }
    }
}

/// En haut d'une liste : le titre à gauche, deux boutons ronds à droite. Rien ne passe sous l'heure et la batterie.
struct Entete<Titre: View>: View {
    var boutons = true
    @ViewBuilder var titre: Titre

    var body: some View {
        HStack(spacing: Pas.s) {
            titre.font(.title2.weight(.bold)).foregroundStyle(Theme.encre)
            Spacer(minLength: Pas.s)
            if boutons {
                Button("Filtrer", systemImage: "line.3.horizontal.decrease") {}
                Button("Rechercher", systemImage: "magnifyingglass") {}
            }
        }
        .labelStyle(.iconOnly).buttonStyle(.glass).buttonBorderShape(.circle).controlSize(.large)
        .frame(minHeight: 44).padding(.horizontal, Pas.bord).padding(.top, Pas.xs).padding(.bottom, Pas.m).background(Theme.fond)
    }
}
