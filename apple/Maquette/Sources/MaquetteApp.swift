import SwiftUI
import UIKit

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

/// Trois onglets, et « Nouvelle session » à part, à droite, sous le pouce. La barre est la nôtre (BarreBas) : celle du système est ovale.
struct Racine: View {
    @Environment(Maquette.self) private var maquette
    @State private var cheminSessions: [Route] = []
    @State private var cheminDemandes: [Route] = []
    /// Pour les captures : `-ecran diff` ouvre directement cet écran.
    private let ecran = UserDefaults.standard.string(forKey: "ecran") ?? ""

    var body: some View {
        @Bindable var maquette = maquette
        TabView(selection: $maquette.onglet) {
            Tab("Sessions", systemImage: "text.bubble", value: Onglet.sessions) {
                NavigationStack(path: $cheminSessions) {
                    Sessions(finies: ecran == "finies").modifier(AvecBarre())
                        .navigationDestination(for: Route.self) { Destination(route: $0, chemin: $cheminSessions) }
                }
                .toolbar(.hidden, for: .tabBar)
            }
            Tab("GitHub", systemImage: "arrow.triangle.pull", value: Onglet.demandes) {
                NavigationStack(path: $cheminDemandes) {
                    Demandes(tickets: ecran == "tickets").modifier(AvecBarre())
                        .navigationDestination(for: Route.self) { Destination(route: $0, chemin: $cheminDemandes) }
                }
                .toolbar(.hidden, for: .tabBar)
            }
            Tab("Réglages", systemImage: "gearshape", value: Onglet.reglages) { Reglages().modifier(AvecBarre()).toolbar(.hidden, for: .tabBar) }
            Tab("Nouvelle session", systemImage: "square.and.pencil", value: Onglet.nouveau) {
                Nouveau(texte: ecran == "nouveau" ? "Ajoute le paiement en trois fois sur la page du panier, avec ses essais." : "") { id in
                    maquette.onglet = .sessions; cheminSessions = [.session(id)]
                }
                .modifier(AvecBarre()).toolbar(.hidden, for: .tabBar)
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
            case "prs", "tickets": maquette.onglet = .demandes
            case "pr": maquette.onglet = .demandes; if let d = maquette.demandes.first { cheminDemandes = [.demande(d.id)] }
            case "usage": maquette.usageOuvert = true
            case "reglages": maquette.onglet = .reglages
            case "nouveau": maquette.onglet = .nouveau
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

struct AvecBarre: ViewModifier {
    func body(content: Content) -> some View { content.safeAreaBar(edge: .bottom, spacing: 0) { BarreBas() } }
}

/// La barre du bas, en verre : la liste passe dessous. L'onglet ouvert est un carré aux coins arrondis, comme la ligne choisie dans le menu de l'application PC.
struct BarreBas: View {
    @Environment(Maquette.self) private var maquette

    var body: some View {
        HStack(spacing: Pas.s) {
            HStack(spacing: Pas.xs) {
                onglet("Sessions", "text.bubble", .sessions, maquette.rangees(0).count)
                onglet("GitHub", "arrow.triangle.pull", .demandes, maquette.seules)
                onglet("Réglages", "gearshape", .reglages, 0)
            }
            .padding(Pas.xs).verre()
            Button { maquette.onglet = .nouveau } label: {
                Image(systemName: "square.and.pencil").font(.system(size: 19, weight: .medium)).foregroundStyle(Theme.encre).frame(width: 56, height: 56)
                    .background(Color.white.opacity(maquette.onglet == .nouveau ? 0.16 : 0), in: .rect(cornerRadius: Forme.carte))
                    .glassEffect(.regular.interactive(), in: .rect(cornerRadius: Forme.carte)).contentShape(.rect)
            }
            .accessibilityLabel("Nouvelle session").accessibilityAddTraits(maquette.onglet == .nouveau ? .isSelected : [])
        }
        .buttonStyle(.plain)
        .padding(.horizontal, Pas.l).padding(.vertical, Pas.xs)
    }

    private func onglet(_ nom: String, _ image: String, _ valeur: Onglet, _ nombre: Int) -> some View {
        let ouvert = maquette.onglet == valeur
        return Button { maquette.onglet = valeur } label: {
            VStack(spacing: 3) {
                HStack(spacing: 5) {
                    Image(systemName: image).font(.system(size: 17, weight: .medium)).frame(height: 20)
                    if nombre > 0 {
                        Text(verbatim: "\(nombre)").font(.caption2.weight(.semibold)).monospacedDigit().foregroundStyle(.black)
                            .padding(.horizontal, 5).frame(minHeight: 16).background(Theme.ambre, in: .rect(cornerRadius: 5))
                    }
                }
                Text(nom).font(.caption2.weight(.medium))
            }
            .foregroundStyle(ouvert ? Theme.encre : Theme.doux).frame(maxWidth: .infinity, minHeight: 48)
            .background(Color.white.opacity(ouvert ? 0.16 : 0), in: .rect(cornerRadius: Forme.bouton)).contentShape(.rect)
        }
        .accessibilityLabel(nombre > 0 ? "\(nom), \(nombre) à traiter" : nom).accessibilityAddTraits(ouvert ? .isSelected : [])
    }
}

/// En haut d'une page ouverte : revenir, le titre au milieu, et un menu s'il y en a un. Mêmes carrés que partout.
struct BarreHaut<Titre: View, Actions: View>: View {
    @Environment(\.dismiss) private var revenir
    @ViewBuilder var titre: Titre
    @ViewBuilder var actions: Actions

    var body: some View {
        HStack(spacing: Pas.s) {
            Button("Revenir", systemImage: "chevron.left") { revenir() }.buttonStyle(Carre())
            titre.frame(maxWidth: .infinity)
            HStack { actions }.frame(minWidth: Forme.icone)
        }
        .padding(.horizontal, Pas.l).padding(.top, Pas.xs).padding(.bottom, Pas.s)
    }
}

/// Sans la barre du système, le geste qui revient en glissant depuis le bord reste possible.
extension UINavigationController: @retroactive UIGestureRecognizerDelegate {
    override open func viewDidLoad() { super.viewDidLoad(); interactivePopGestureRecognizer?.delegate = self }
    public func gestureRecognizerShouldBegin(_ geste: UIGestureRecognizer) -> Bool { viewControllers.count > 1 }
}

/// En haut d'une liste : le titre à gauche, deux boutons à droite. Rien ne passe sous l'heure et la batterie.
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
        .buttonStyle(Carre())
        .frame(minHeight: 44).padding(.horizontal, Pas.bord).padding(.top, Pas.xs).padding(.bottom, Pas.m)
    }
}
