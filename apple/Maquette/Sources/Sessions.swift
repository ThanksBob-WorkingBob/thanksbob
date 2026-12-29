import SwiftUI

/// Toutes les sessions, sur tous les projets et toutes les machines. Les filtres disent combien il y en a : ce qui attend une décision se voit avant d'ouvrir quoi que ce soit.
struct Sessions: View {
    enum Filtre { case toutes, aVous, enCours }
    @Environment(Maquette.self) private var maquette
    @State private var filtre = Filtre.toutes
    @State private var finiesOuvertes = false

    var body: some View {
        let aVous = maquette.celles(.accord, .relire), marche = maquette.celles(.marche), finies = maquette.celles(.fini, .arrete)
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: Pas.s) {
                    Puce(titre: "Toutes", nombre: 0, choisie: filtre == .toutes) { filtre = .toutes }
                    Puce(titre: "À vous", nombre: aVous.count, choisie: filtre == .aVous) { filtre = .aVous }
                    Puce(titre: "En cours", nombre: marche.count, choisie: filtre == .enCours) { filtre = .enCours }
                }
                .padding(.horizontal, Pas.bord).padding(.bottom, Pas.l)

                if filtre != .enCours, !aVous.isEmpty { groupe("À vous", aVous) }
                if filtre != .aVous, !marche.isEmpty { groupe("En cours", marche) }
                if filtre == .toutes {
                    Button { withAnimation(.snappy) { finiesOuvertes.toggle() } } label: {
                        HStack {
                            Text("Terminées").font(.subheadline.weight(.medium)).foregroundStyle(Theme.doux)
                            Spacer()
                            Text(verbatim: "\(finies.count)").font(.subheadline).monospacedDigit().foregroundStyle(Theme.eteint)
                            Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Theme.eteint).rotationEffect(.degrees(finiesOuvertes ? 90 : 0))
                        }
                        .padding(.horizontal, Pas.bord).padding(.vertical, Pas.l).contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                    if finiesOuvertes { ForEach(finies) { LigneSession(s: $0); Trait(retrait: Pas.bord + 32) } }
                }
            }
            .padding(.bottom, Pas.xl)
        }
        .background(Theme.fond)
        .toolbar(.hidden, for: .navigationBar)
        .safeAreaInset(edge: .top, spacing: 0) { Entete { Enseigne().frame(height: 26) } }
    }

    private func groupe(_ titre: String, _ liste: [Session]) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Rubrique(titre).padding(.horizontal, Pas.bord).padding(.bottom, Pas.xs)
            ForEach(liste) { s in
                LigneSession(s: s)
                Trait(retrait: Pas.bord + 32)
            }
        }
        .padding(.bottom, Pas.xl)
    }
}

/// L'état d'une session, d'un coup d'œil.
struct Glyphe: View {
    let etat: Session.Etat

    var body: some View {
        switch etat {
        case .accord: Image(systemName: "exclamationmark.circle.fill").foregroundStyle(Theme.ambre)
        case .relire: Image(systemName: "checkmark.circle.fill").foregroundStyle(Theme.vert)
        case .marche: ProgressView().controlSize(.small).tint(Theme.bleu)
        case .fini: Image(systemName: "checkmark").foregroundStyle(Theme.eteint)
        case .arrete: Image(systemName: "stop.circle").foregroundStyle(Theme.eteint)
        }
    }
}

/// Trois lignes : le titre, le projet et la branche, puis ce qui se passe. Une demande d'accord se règle sans ouvrir la session.
struct LigneSession: View {
    @Environment(Maquette.self) private var maquette
    let s: Session

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            NavigationLink(value: Route.session(s.id)) {
                HStack(alignment: .top, spacing: Pas.m) {
                    Glyphe(etat: s.etat).frame(width: 20).padding(.top, 2)
                    VStack(alignment: .leading, spacing: 6) {
                        HStack(alignment: .firstTextBaseline, spacing: Pas.s) {
                            Text(s.titre).font(.body.weight(.medium)).foregroundStyle(Theme.encre).lineLimit(2).multilineTextAlignment(.leading)
                            Spacer(minLength: 0)
                            Text(s.age).font(.footnote).foregroundStyle(Theme.eteint)
                        }
                        HStack(spacing: Pas.s) {
                            Branche(projet: s.projet, branche: s.branche)
                            Spacer(minLength: 0)
                            Label(s.outil.court, systemImage: s.lieu.image).font(.caption).foregroundStyle(Theme.eteint).lineLimit(1).fixedSize()
                                .accessibilityLabel(s.outil.nom + ", " + s.lieu.nom)
                        }
                        statut
                    }
                }
                .padding(.horizontal, Pas.bord).padding(.top, 14).padding(.bottom, s.etat == .accord ? Pas.s : 14).contentShape(.rect)
            }
            .buttonStyle(.plain)
            if s.etat == .accord {
                HStack(spacing: Pas.s) {
                    Button("Refuser") { maquette.refuser(s) }.buttonStyle(Creux(petit: true))
                    Button("Accepter") { maquette.accepter(s) }.buttonStyle(Plein(petit: true))
                }
                .padding(.leading, Pas.bord + 32).padding(.bottom, 14)
            }
        }
    }

    @ViewBuilder private var statut: some View {
        switch s.etat {
        case .accord:
            Text(verbatim: "$ " + s.ligne).font(.code(12.5, .medium)).foregroundStyle(Theme.ambre).lineLimit(1)
        case .relire:
            HStack(spacing: Pas.s) {
                Text("Prête à relire").font(.footnote.weight(.medium)).foregroundStyle(Theme.vert)
                Compte(plus: s.plus, moins: s.moins)
                Text(verbatim: "✓ \(s.essais)").font(.code(12, .medium)).foregroundStyle(Theme.doux)
            }
        case .marche:
            Text(verbatim: "› " + s.ligne).font(.code(12.5)).foregroundStyle(Theme.bleu).lineLimit(1)
        case .fini, .arrete:
            Text(s.ligne).font(.footnote).foregroundStyle(Theme.eteint).lineLimit(1)
        }
    }
}
