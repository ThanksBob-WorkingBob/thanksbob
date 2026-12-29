#if os(iOS)
import Suivi
import SwiftUI

/// Working Bob sur téléphone : trois onglets, pas un de plus.
struct NavigationMobile: View {
    enum Onglet: Hashable { case travaux, projets, reglages }

    @Environment(Etat.self) private var etat
    @Environment(SuiviMobile.self) private var suivi
    @Environment(\.scenePhase) private var phase
    @State private var onglet = EssaiMobile.onglet ?? .travaux

    var body: some View {
        TabView(selection: $onglet) {
            Tab(L("Travaux"), systemImage: "checklist", value: Onglet.travaux) { pile { TravauxMobile() } }
                .badge(suivi.partie(.decider).count)
            Tab(L("Projets"), systemImage: "folder", value: Onglet.projets) { pile { ProjetsMobile() } }
            Tab(L("Réglages"), image: "Ecrou", value: Onglet.reglages) { pile { ReglagesMobile() } }
        }
        .tint(Palette.bleu)
        .overlay(alignment: .top) { annonce }
        .animation(.snappy, value: suivi.annonce)
        // Venu de la bascule : on reste sur les réglages, comme sur l'ordinateur.
        .onAppear { if etat.ouvreReglages { etat.ouvreReglages = false; onglet = .reglages } }
        // Tant que l'écran est allumé, un regard sur GitHub chaque minute.
        .task(id: phase) {
            guard phase == .active else { return }
            while !Task.isCancelled {
                await suivi.rafraichir(silence: true)
                try? await Task.sleep(for: .seconds(60))
            }
        }
        .onChange(of: phase) { if phase == .background, suivi.garde.prevenir == true, !suivi.exemple { Prevenir.prevoir() } }
    }

    private func pile<V: View>(@ViewBuilder _ contenu: () -> V) -> some View {
        NavigationStack {
            contenu().navigationDestination(for: Route.self) { r in
                switch r {
                case .travail(let t): DetailMobile(depart: t)
                case .projet(let nom): ProjetMobile(nom: nom)
                }
            }
        }
    }

    @ViewBuilder private var annonce: some View {
        if let a = suivi.annonce {
            Text(a)
                .font(.subheadline.weight(.medium))
                .foregroundStyle(Palette.encre)
                .multilineTextAlignment(.leading)
                .frame(maxWidth: 520, alignment: .leading)
                .padding(.horizontal, 16)
                .padding(.vertical, 12)
                .glassEffect(.regular.tint(Palette.rouge.opacity(0.3)), in: .rect(cornerRadius: 18))
                .padding(.horizontal, 16)
                .padding(.top, 4)
                .onTapGesture { suivi.annonce = nil }
                .task(id: a) { try? await Task.sleep(for: .seconds(7)); if suivi.annonce == a { suivi.annonce = nil } }
                .transition(.move(edge: .top).combined(with: .opacity))
                .accessibilityAddTraits(.isStaticText)
        }
    }
}

/// L'écran d'ouverture, en trois parties dans cet ordre : à décider, en cours, terminé. En bas, sous le pouce : confier un travail.
struct TravauxMobile: View {
    @Environment(SuiviMobile.self) private var suivi
    /// Pour les photos d'essai : la première demande à décider, ouverte.
    @State private var montre: Travail?

    var body: some View {
        ScrollView {
            if !suivi.relie {
                Accroche().colonne()
            } else if suivi.garde.projets.isEmpty {
                SansProjet().colonne()
            } else {
                LazyVStack(alignment: .leading, spacing: 28) {
                    if suivi.exemple { Label(L("Ceci est un exemple. Rien n’est envoyé."), systemImage: "eye").font(.subheadline).foregroundStyle(Palette.doux) }
                    Partie(titre: L("À décider"), travaux: suivi.partie(.decider), vide: L("Rien n’attend votre accord."))
                    Partie(titre: L("En cours"), travaux: suivi.partie(.enCours), vide: L("Aucun travail en cours."))
                    if !suivi.partie(.termine).isEmpty { Partie(titre: L("Terminé"), travaux: suivi.partie(.termine), vide: "") }
                }
                .colonne()
            }
        }
        .fondMobile()
        .navigationTitle(L("Travaux"))
        .toolbar { ToolbarItem(placement: .topBarTrailing) { if suivi.charge { ProgressView() } } }
        .refreshable { await suivi.rafraichir() }
        .safeAreaBar(edge: .bottom) { if suivi.relie, !suivi.garde.projets.isEmpty { Confier().voileBas() } }
        .navigationDestination(item: $montre) { DetailMobile(depart: $0) }
        .onChange(of: suivi.copie.maj, initial: true) { if EssaiMobile.ecran == "detail", montre == nil { montre = suivi.partie(.decider).first } }
    }
}

/// Une des trois parties : son titre, son compte, ses lignes.
struct Partie: View {
    let titre: String, travaux: [Travail], vide: String
    var avecProjet = true

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text(titre).font(.title2.bold()).foregroundStyle(Palette.encre)
                if !travaux.isEmpty { Text(verbatim: String(travaux.count)).font(.headline.monospacedDigit()).foregroundStyle(Palette.doux) }
            }
            .accessibilityElement(children: .combine)
            .accessibilityAddTraits(.isHeader)
            if travaux.isEmpty { Text(vide).foregroundStyle(Palette.doux) }
            ForEach(travaux) { LigneTravail(travail: $0, avecProjet: avecProjet) }
        }
    }
}

/// Une ligne : ce que c'est, où ça en est, et une ou deux actions. Le détail s'ouvre au toucher.
struct LigneTravail: View {
    @Environment(SuiviMobile.self) private var suivi
    let travail: Travail
    var avecProjet = true
    @State private var question: Question?
    @State private var changer = false

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            NavigationLink(value: Route.travail(travail)) {
                HStack(alignment: .top, spacing: 12) {
                    Image(systemName: travail.icone).font(.title3).foregroundStyle(travail.rang == .decider ? Palette.accent : Palette.doux).frame(width: 26)
                    VStack(alignment: .leading, spacing: 5) {
                        Text(travail.titre).font(.headline).foregroundStyle(Palette.encre).lineLimit(2).multilineTextAlignment(.leading)
                        Text(verbatim: sousTitre).font(.subheadline).foregroundStyle(Palette.doux).lineLimit(1)
                        EtatTravail(travail: travail)
                    }
                    Spacer(minLength: 0)
                    Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Palette.doux).padding(.top, 4).accessibilityHidden(true)
                }
                .contentShape(.rect)
            }
            .buttonStyle(.plain)
            if !travail.actions.isEmpty {
                HStack(spacing: 10) {
                    ForEach(Array(travail.actions.enumerated()), id: \.offset) { i, a in
                        if i == 0 { bouton(a).buttonStyle(.glassProminent) } else { bouton(a).buttonStyle(.glass) }
                    }
                }
                .controlSize(.large)
            }
        }
        .carteMobile()
        .opacity(suivi.occupe(travail) ? 0.55 : 1)
        .disabled(suivi.occupe(travail))
        .question($question)
        .sheet(isPresented: $changer) { DemanderChangement(travail: travail) }
    }

    private var sousTitre: String {
        let quand = (travail.fin ?? travail.maj).formatted(.relative(presentation: .named))
        let court = travail.projet.split(separator: "/").last.map(String.init) ?? travail.projet
        return (avecProjet ? [court, quand] : ["#" + String(travail.numero), quand]).joined(separator: " · ")
    }

    private func bouton(_ a: Travail.Action) -> some View {
        Button { agir(a) } label: { Text(a.nom).font(.subheadline.weight(.semibold)).lineLimit(1).minimumScaleFactor(0.8).frame(maxWidth: .infinity) }
    }
    private func agir(_ a: Travail.Action) {
        let t = travail
        switch a {
        case .fusionner: question = .fusionner(t, suivi)
        case .refuser: question = .refuser(t, suivi)
        case .arreter: question = Question(titre: L("Arrêter les essais ?"), dit: t.titre, oui: L("Arrêter"), danger: true) { await suivi.arreter(t) }
        case .changer: changer = true
        }
    }
}

extension Question {
    @MainActor static func fusionner(_ t: Travail, _ suivi: SuiviMobile, puis: @escaping () -> Void = {}) -> Question {
        let sans = t.essais == .reussis || t.essais == .aucun ? "" : " " + L("Ses essais n’ont pas réussi.")
        return Question(titre: L("Fusionner cette pull request ?"), dit: L("« \(t.titre) » entre dans \(t.base ?? "main").") + sans, oui: L("Fusionner")) { if await suivi.fusionner(t) { puis() } }
    }
    @MainActor static func refuser(_ t: Travail, _ suivi: SuiviMobile, puis: @escaping () -> Void = {}) -> Question {
        Question(titre: L("Refuser cette pull request ?"), dit: L("« \(t.titre) » est fermée sans être fusionnée. Sa branche reste là : vous pourrez la rouvrir."), oui: L("Refuser"), danger: true) { if await suivi.fermer(t) { puis() } }
    }
}

extension Travail {
    var icone: String {
        if sorte == .ticket { return ouvert ? "circle.dashed" : "checkmark.circle" }
        return fusionne ? "arrow.triangle.merge" : ouvert ? "arrow.triangle.pull" : "xmark.circle"
    }
}
extension Travail.Action {
    var nom: String {
        switch self {
        case .fusionner: L("Fusionner")
        case .refuser: L("Refuser")
        case .changer: L("Faire corriger")
        case .arreter: L("Arrêter")
        }
    }
}

/// Où en est un travail, en quelques mots et une couleur.
struct EtatTravail: View {
    let travail: Travail

    var body: some View {
        let (image, texte, teinte) = dit
        HStack(spacing: 6) {
            if travail.ouvert, travail.sorte == .demande, travail.essais == .enCours, !travail.brouillon { ProgressView().controlSize(.mini) } else { Image(systemName: image) }
            Text(texte)
        }
        .font(.subheadline.weight(.medium))
        .foregroundStyle(teinte)
        .accessibilityElement(children: .combine)
    }

    private var dit: (String, String, Color) {
        let t = travail
        if t.sorte == .ticket { return t.ouvert ? ("clock", L("Confié"), Palette.doux) : ("checkmark.circle.fill", L("Terminé"), Palette.vert) }
        if t.fusionne { return ("checkmark.circle.fill", L("Fusionnée"), Palette.vert) }
        if !t.ouvert { return ("xmark.circle", L("Refusée"), Palette.doux) }
        if t.brouillon { return ("pencil", L("Brouillon : Bob y travaille encore"), Palette.doux) }
        if t.conflit { return ("exclamationmark.triangle.fill", L("Conflit avec \(t.base ?? "main")"), Palette.rouge) }
        return t.essais.dit
    }
}
extension Essais {
    var dit: (String, String, Color) {
        switch self {
        case .enCours: ("clock", L("Essais en cours"), Palette.doux)
        case .rates: ("xmark.circle.fill", L("Essais ratés"), Palette.rouge)
        case .arretes: ("stop.circle", L("Essais arrêtés"), Palette.doux)
        case .reussis: ("checkmark.circle.fill", L("Essais réussis"), Palette.vert)
        case .aucun: ("circle", L("Pas d’essais"), Palette.doux)
        }
    }
}

/// « Demander un changement » : un mot pour Bob, dicté ou écrit, posé sur la pull request.
struct DemanderChangement: View {
    @Environment(SuiviMobile.self) private var suivi
    @Environment(\.dismiss) private var fermer
    let travail: Travail

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(L("Demander un changement")).font(.title3.bold())
            Text(travail.titre).foregroundStyle(Palette.doux).lineLimit(2)
            EtatTravail(travail: travail)
            Spacer(minLength: 0)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, 22)
        .padding(.top, 26)
        .safeAreaBar(edge: .bottom) {
            SaisieMobile(invite: L("Que faut-il changer ?")) { texte in
                guard await suivi.commenter(travail, texte) else { return false }
                fermer()
                return true
            }
        }
        .presentationDetents([.height(250), .large])
        .presentationBackground(Palette.fond)
        .preferredColorScheme(.dark)
        .tint(Palette.bleu)
    }
}

/// Avant de relier GitHub.
struct Accroche: View {
    @Environment(SuiviMobile.self) private var suivi

    var body: some View {
        VStack(spacing: 16) {
            Image(.iconeWorking).resizable().scaledToFit().frame(width: 88, height: 88).clipShape(.rect(cornerRadius: 20)).accessibilityHidden(true)
            Text(L("Suivez, décidez, confiez")).font(.title.bold()).foregroundStyle(Palette.encre)
            Text(L("Reliez GitHub pour voir ce que Bob a fini, ce qui attend votre accord, et lui confier un travail à la voix.")).foregroundStyle(Palette.doux)
            NavigationLink { RelierGitHub() } label: { Text(L("Relier GitHub")).font(.title3.bold()).frame(maxWidth: 360).padding(.vertical, 4) }
                .buttonStyle(.glassProminent)
                .controlSize(.large)
                .padding(.top, 8)
            Button(L("Voir un exemple")) { suivi.voirExemple() }.controlSize(.large)
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity)
        .padding(.top, 40)
    }
}

/// GitHub est relié, mais aucun projet n'est suivi.
struct SansProjet: View {
    @State private var choix = false

    var body: some View {
        VStack(spacing: 16) {
            Image(systemName: "folder.badge.plus").font(.system(size: 46)).foregroundStyle(Palette.accent).accessibilityHidden(true)
            Text(L("Choisissez vos projets")).font(.title2.bold()).foregroundStyle(Palette.encre)
            Text(L("Bob suit pour vous leurs pull requests, leurs tickets et leurs essais.")).foregroundStyle(Palette.doux)
            Button { choix = true } label: { Text(L("Choisir mes projets")).font(.title3.bold()).frame(maxWidth: 360).padding(.vertical, 4) }
                .buttonStyle(.glassProminent)
                .controlSize(.large)
                .padding(.top, 8)
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity)
        .padding(.top, 40)
        .sheet(isPresented: $choix) { ChoisirProjets() }
    }
}
#endif
