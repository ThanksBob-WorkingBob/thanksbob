#if os(iOS)
import Suivi
import SwiftUI

/// Les projets suivis : pour chacun, ce qui attend et où en sont les essais.
struct ProjetsMobile: View {
    @Environment(SuiviMobile.self) private var suivi
    @State private var choix = false

    var body: some View {
        ScrollView {
            if !suivi.relie {
                Accroche().colonne()
            } else {
                VStack(alignment: .leading, spacing: 12) {
                    if suivi.garde.projets.isEmpty { Text(L("Bob suit pour vous leurs pull requests, leurs tickets et leurs essais.")).foregroundStyle(Palette.doux) }
                    ForEach(suivi.garde.projets) { p in
                        NavigationLink(value: Route.projet(p.nom)) { LigneProjet(projet: p) }.buttonStyle(.plain)
                    }
                    Button(L("Choisir mes projets"), systemImage: "plus") { choix = true }
                        .buttonStyle(.glass)
                        .controlSize(.large)
                        .padding(.top, 8)
                }
                .colonne()
            }
        }
        .fondMobile()
        .navigationTitle(L("Projets"))
        .refreshable { await suivi.rafraichir() }
        .sheet(isPresented: $choix) { ChoisirProjets() }
    }
}

struct LigneProjet: View {
    @Environment(SuiviMobile.self) private var suivi
    let projet: ProjetSuivi

    var body: some View {
        let l = suivi.du(projet.nom), decider = l.rang(.decider).count, cours = l.rang(.enCours).count
        HStack(alignment: .top, spacing: 12) {
            Image(systemName: projet.prive ? "lock" : "folder").font(.title3).foregroundStyle(Palette.accent).frame(width: 26)
            VStack(alignment: .leading, spacing: 5) {
                Text(verbatim: projet.court).font(.headline).foregroundStyle(Palette.encre)
                if suivi.copie.perdus.contains(projet.nom) {
                    Label(L("Introuvable avec cette clé"), systemImage: "exclamationmark.triangle.fill").font(.subheadline.weight(.medium)).foregroundStyle(Palette.rouge)
                } else {
                    Text(decider + cours == 0 ? L("Rien en attente") : L("\(String(decider)) à décider · \(String(cours)) en cours")).font(.subheadline).foregroundStyle(decider > 0 ? Palette.accent : Palette.doux)
                    EtatBranche(projet: projet)
                }
            }
            Spacer(minLength: 0)
            Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Palette.doux).padding(.top, 4).accessibilityHidden(true)
        }
        .carteMobile()
        .contentShape(.rect)
    }
}

/// Les essais de la branche principale.
struct EtatBranche: View {
    @Environment(SuiviMobile.self) private var suivi
    let projet: ProjetSuivi

    var body: some View {
        let (image, texte, teinte) = (suivi.copie.branches[projet.nom] ?? .aucun).dit
        HStack(spacing: 6) {
            Image(systemName: image)
            Text(verbatim: projet.branche + " : " + texte)
        }
        .font(.subheadline.weight(.medium))
        .foregroundStyle(teinte)
        .accessibilityElement(children: .combine)
    }
}

/// La page d'un projet : ses pull requests, tous ses tickets ouverts, ce qui vient de finir. En bas : lui confier un travail.
struct ProjetMobile: View {
    @Environment(SuiviMobile.self) private var suivi
    @Environment(\.dismiss) private var fermer
    let nom: String
    @State private var tickets: [Travail]?
    @State private var question: Question?

    var body: some View {
        let l = suivi.du(nom), projet = suivi.garde.projets.first { $0.nom == nom }
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 28) {
                if let projet { EtatBranche(projet: projet).carteMobile() }
                Partie(titre: L("Pull requests"), travaux: l.filter { $0.sorte == .demande && $0.ouvert }.sorted { $0.maj > $1.maj }, vide: L("Aucune pull request ouverte."), avecProjet: false)
                // Tous les tickets ouverts du projet. En attendant GitHub : ceux que la personne a confiés.
                Partie(titre: L("Tickets"), travaux: tickets ?? l.filter { $0.sorte == .ticket && $0.ouvert }, vide: L("Aucun ticket ouvert."), avecProjet: false)
                if !l.rang(.termine).isEmpty { Partie(titre: L("Terminé"), travaux: Array(l.rang(.termine).prefix(10)), vide: "", avecProjet: false) }
            }
            .colonne()
        }
        .fondMobile()
        .navigationTitle(Text(verbatim: projet?.court ?? nom))
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Menu(L("Plus"), systemImage: "ellipsis") {
                    if !suivi.exemple, let u = URL(string: "https://github.com/" + nom) { Link(destination: u) { Label(L("Voir sur GitHub"), systemImage: "safari") } }
                    if let projet {
                        Button(L("Ne plus suivre"), systemImage: "minus.circle", role: .destructive) {
                            question = Question(titre: L("Ne plus suivre \(projet.court) ?"), dit: L("Le projet reste sur GitHub. Vous pourrez le suivre de nouveau."), oui: L("Ne plus suivre"), danger: true) { suivi.suivre(projet, false); fermer() }
                        }
                    }
                }
            }
        }
        .safeAreaBar(edge: .bottom) { if projet != nil { Confier(projet: nom).voileBas() } }
        // Recharge quand les travaux du projet bougent : un ticket confié apparaît tout de suite.
        .task(id: l.count) { tickets = await suivi.tickets(nom) }
        .refreshable { await suivi.rafraichir(); tickets = await suivi.tickets(nom) }
        .question($question)
    }
}

/// Choisir, parmi les projets que la clé ouvre, ceux que Bob suit.
struct ChoisirProjets: View {
    @Environment(SuiviMobile.self) private var suivi
    @Environment(\.dismiss) private var fermer
    @State private var tous: [ProjetSuivi]?
    @State private var recherche = ""

    private var trouves: [ProjetSuivi] { (tous ?? suivi.garde.projets).filter { recherche.isEmpty || $0.nom.localizedCaseInsensitiveContains(recherche) } }

    var body: some View {
        NavigationStack {
            List {
                ForEach(trouves) { p in
                    Button { suivi.suivre(p, !suivi.suit(p)) } label: {
                        HStack(spacing: 12) {
                            Image(systemName: suivi.suit(p) ? "checkmark.circle.fill" : "circle").font(.title3).foregroundStyle(suivi.suit(p) ? Palette.bleu : Palette.doux)
                            VStack(alignment: .leading, spacing: 2) {
                                Text(verbatim: p.court).foregroundStyle(Palette.encre)
                                Text(verbatim: p.nom).font(.footnote).foregroundStyle(Palette.doux)
                            }
                            Spacer(minLength: 0)
                            if p.prive { Image(systemName: "lock").font(.footnote).foregroundStyle(Palette.doux).accessibilityLabel(Text(L("Privé"))) }
                        }
                        .contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(suivi.suit(p) ? .isSelected : [])
                    .listRowBackground(Palette.carte)
                }
            }
            .fondMobile()
            .overlay {
                if tous == nil { ProgressView() } else if trouves.isEmpty {
                    ContentUnavailableView(L("Aucun projet"), systemImage: "folder", description: Text(L("Votre clé GitHub n’ouvre que les projets choisis à sa création.")))
                }
            }
            .searchable(text: $recherche, prompt: Text(L("Rechercher")))
            .navigationTitle(L("Mes projets"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button(L("Terminé")) { fermer() } } }
            .task { tous = await suivi.depots() ?? [] }
        }
        .preferredColorScheme(.dark)
        .tint(Palette.bleu)
    }
}
#endif
