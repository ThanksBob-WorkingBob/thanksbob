import SwiftUI

/// La barre d'onglets, la barre latérale et les barres d'outils reçoivent le Liquid Glass du système.
struct Navigation: View {
    @Environment(Etat.self) private var etat

    #if os(iOS)
    @State private var onglet = Ecran.accueil

    var body: some View {
        @Bindable var etat = etat
        TabView(selection: $onglet) {
            Tab("Accueil", systemImage: "house", value: Ecran.accueil) {
                NavigationStack(path: $etat.chemin) {
                    Accueil().navigationDestination(for: UUID.self) { DiscussionVue(id: $0) }
                }
            }
            Tab("Discussions", systemImage: "bubble.left", value: Ecran.discussions) {
                NavigationStack {
                    Discussions().navigationDestination(for: UUID.self) { DiscussionVue(id: $0) }
                }
            }
            Tab("Découvrir", systemImage: "square.grid.2x2", value: Ecran.decouvrir) {
                NavigationStack { Decouvrir() }
            }
            Tab("Réglages", image: "Ecrou", value: Ecran.reglages) {
                NavigationStack {
                    Reglages().navigationDestination(isPresented: $etat.ouvreWidgets) { WidgetsVue() }
                        .navigationDestination(item: $etat.demandeWidget) { CreerWidget(demande: $0) }
                }
            }
        }
        .tabBarMinimizeBehavior(.onScrollDown)
        // Revenu de Working Bob par la bascule : on reste sur les réglages.
        .onAppear { if etat.ouvreReglages { etat.ouvreReglages = false; onglet = .reglages } }
        .onChange(of: etat.rayonIA) { if etat.rayonIA { onglet = .decouvrir } }
        .onChange(of: etat.ouvreWidgets, initial: true) { if etat.ouvreWidgets { onglet = .reglages } }
        .onChange(of: etat.demandeWidget) { if etat.demandeWidget != nil { etat.chemin = []; onglet = .reglages } }
        .onChange(of: etat.chemin, initial: true) { if !etat.chemin.isEmpty { onglet = .accueil } }
    }
    #else
    @State private var recherche = ""

    private var trouvees: [Discussion] {
        etat.discussions.filter { recherche.isEmpty || $0.titre.localizedCaseInsensitiveContains(recherche) }
    }

    var body: some View {
        @Bindable var etat = etat
        NavigationSplitView {
            List(selection: $etat.ecran) {
                Enseigne().frame(width: 150).padding(.vertical, 4).selectionDisabled()
                Label("Accueil", systemImage: "house").tag(Ecran.accueil)
                Label("Découvrir", systemImage: "square.grid.2x2").tag(Ecran.decouvrir)
                Label("Comparer", systemImage: "arrow.left.arrow.right").tag(Ecran.comparer)
                Label("Mémoire", systemImage: "bookmark").tag(Ecran.memoire)
                Label("Réglages", image: "Ecrou").tag(Ecran.reglages)
                Button { etat.passer(working: true) } label: { Label { Text(verbatim: "Working Bob") } icon: { Image(.iconeWorking).resizable().scaledToFit().frame(width: 18, height: 18) } }.buttonStyle(.plain)
                if !trouvees.isEmpty {
                    Section("Discussions") {
                        ForEach(trouvees) { d in
                            LigneDiscussion(discussion: d)
                                .tag(Ecran.discussion(d.id))
                                .contextMenu { Button("Supprimer", role: .destructive) { etat.supprimer(d.id) } }
                        }
                    }
                }
            }
            .searchable(text: $recherche, placement: .sidebar, prompt: "Rechercher")
            .navigationSplitViewColumnWidth(min: 220, ideal: 260)
        } detail: {
            switch etat.ecran ?? .accueil {
            case .accueil, .discussions: Accueil()
            case .decouvrir: Decouvrir()
            case .comparer: Comparer()
            case .memoire: MemoireVue()
            case .reglages: Reglages()
            case .discussion(let id): DiscussionVue(id: id).id(id)
            }
        }
    }
    #endif
}

struct LigneDiscussion: View {
    let discussion: Discussion

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(discussion.outil.nom).font(.caption).foregroundStyle(.secondary)
            Text(discussion.titre).lineLimit(1)
        }
    }
}

struct Discussions: View {
    @Environment(Etat.self) private var etat

    var body: some View {
        List {
            ForEach(etat.discussions) { d in
                NavigationLink(value: d.id) { LigneDiscussion(discussion: d) }
                    .swipeActions { Button("Supprimer", role: .destructive) { etat.supprimer(d.id) } }
            }
        }
        .fondApp()
        .overlay { if etat.discussions.isEmpty { ContentUnavailableView("Aucune discussion", systemImage: "bubble.left") } }
        .navigationTitle("Discussions")
    }
}
