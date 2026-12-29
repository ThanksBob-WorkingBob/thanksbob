import SwiftUI

/// Toutes les sessions, sur tous les projets et toutes les machines, rangées par ce qu'elles attendent de vous.
/// Une session reste devant jusqu'à la fusion de sa pull request : on suit le travail sur une seule ligne.
struct Sessions: View {
    @Environment(Maquette.self) private var maquette
    @State private var finiesOuvertes: Bool

    init(finies: Bool = false) { _finiesOuvertes = State(initialValue: finies) }

    var body: some View {
        let aVous = maquette.rangees(0), marche = maquette.rangees(1), finies = maquette.rangees(2)
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                Bandeau().padding(.horizontal, Pas.bord).padding(.bottom, Pas.xl)
                if !aVous.isEmpty { groupe("À vous", aVous) }
                if !marche.isEmpty { groupe("En cours", marche) }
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
            .padding(.bottom, Pas.xl)
        }
        .background(Theme.fond)
        .toolbar(.hidden, for: .navigationBar)
        .safeAreaInset(edge: .top, spacing: 0) { Entete { Enseigne().frame(height: 26) } }
    }

    private func groupe(_ titre: String, _ liste: [Session]) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: Pas.s) {
                Rubrique(titre)
                Text(verbatim: "\(liste.count)").font(.caption.weight(.semibold)).monospacedDigit().foregroundStyle(Theme.eteint)
            }
            .padding(.horizontal, Pas.bord).padding(.bottom, Pas.xs)
            ForEach(liste) { s in
                LigneSession(s: s)
                Trait(retrait: Pas.bord + 32)
            }
        }
        .padding(.bottom, Pas.xl)
    }
}

/// Les deux questions qu'on se pose avant de lancer un travail loin de l'ordinateur : où ça tourne, et ce qu'il reste.
/// Une ligne suffit ici ; le détail s'ouvre au toucher.
struct Bandeau: View {
    @Environment(Maquette.self) private var maquette

    var body: some View {
        Button { maquette.usageOuvert = true } label: {
            HStack(spacing: Pas.m) {
                VStack(alignment: .leading, spacing: 6) {
                    Label(maquette.serveur ? "Serveur de Paris · ordinateur éteint" : "En ligne · ordinateur éteint", systemImage: maquette.serveur ? "server.rack" : "cloud")
                        .font(.footnote.weight(.medium)).foregroundStyle(Theme.encre).lineLimit(1)
                    HStack(spacing: Pas.m) {
                        ForEach(Exemples.abonnements) { a in
                            HStack(spacing: 5) {
                                Text(a.outil.nom).foregroundStyle(Theme.doux)
                                Text(verbatim: "\(a.pourcent) %").fontWeight(.semibold).monospacedDigit().foregroundStyle(a.teinte)
                            }
                        }
                        Text("restants").foregroundStyle(Theme.eteint)
                    }
                    .font(.caption).lineLimit(1)
                }
                Spacer(minLength: 0)
                Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Theme.eteint)
            }
            .padding(.horizontal, Pas.l).padding(.vertical, Pas.m).background(Theme.carte, in: .rect(cornerRadius: Forme.carte)).contentShape(.rect)
        }
        .buttonStyle(.plain).accessibilityHint("Ouvre le détail de l’usage")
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
        let d = maquette.suivie(s)
        let bouton = s.etat == .accord || d?.action != nil
        VStack(alignment: .leading, spacing: 0) {
            NavigationLink(value: Route.session(s.id)) {
                HStack(alignment: .top, spacing: Pas.m) {
                    Group { if let d { GlypheDemande(etat: d.etat) } else { Glyphe(etat: s.etat) } }.frame(width: 20).padding(.top, 2)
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
                        if let d {
                            HStack(spacing: Pas.s) { Text(verbatim: "#\(d.numero)").font(.code(12)).foregroundStyle(Theme.eteint); EtatDemande(d: d) }
                        } else { statut }
                    }
                }
                .padding(.horizontal, Pas.bord).padding(.top, 14).padding(.bottom, bouton ? Pas.s : 14).contentShape(.rect)
            }
            .buttonStyle(.plain)
            if s.etat == .accord {
                HStack(spacing: Pas.s) {
                    Button("Refuser") { maquette.refuser(s) }.buttonStyle(Creux(petit: true))
                    Button("Accepter") { maquette.accepter(s) }.buttonStyle(Plein(petit: true))
                }
                .padding(.leading, Pas.bord + 32).padding(.bottom, 14)
            } else if let d, let action = d.action {
                Group {
                    if d.etat == .prete { Button(action) { maquette.agir(d) }.buttonStyle(Plein(petit: true)) }
                    else { Button(action) { maquette.agir(d) }.buttonStyle(Creux(petit: true)) }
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
