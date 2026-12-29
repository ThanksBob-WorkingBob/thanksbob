import SwiftUI

/// Les pull requests et les tickets de tous les projets. GitHub répond directement au téléphone : cet écran marche sans ordinateur ni serveur.
struct Demandes: View {
    @Environment(Maquette.self) private var maquette
    @State private var tickets: Bool

    init(tickets: Bool) { _tickets = State(initialValue: tickets) }

    var body: some View {
        let aVous = maquette.demandes.filter { [.prete, .rate, .conflit].contains($0.etat) }
        let attente = maquette.demandes.filter { [.essais, .brouillon].contains($0.etat) }
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: Pas.s) {
                    Puce(titre: "Pull requests", nombre: maquette.demandes.count, choisie: !tickets) { tickets = false }
                    Puce(titre: "Tickets", nombre: maquette.tickets.count, choisie: tickets) { tickets = true }
                }
                .padding(.horizontal, Pas.bord).padding(.bottom, Pas.l)

                if tickets {
                    ForEach(maquette.tickets) { t in LigneTicket(t: t); Trait(retrait: Pas.bord + 32) }
                } else {
                    if !aVous.isEmpty { groupe("À vous", aVous) }
                    if !attente.isEmpty { groupe("En attente", attente) }
                }
            }
            .padding(.bottom, Pas.xl)
        }
        .background(Theme.fond)
        .toolbar(.hidden, for: .navigationBar)
        .safeAreaInset(edge: .top, spacing: 0) { Entete { Text("GitHub") } }
    }

    private func groupe(_ titre: String, _ liste: [Demande]) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Rubrique(titre).padding(.horizontal, Pas.bord).padding(.bottom, Pas.xs)
            ForEach(liste) { d in
                LigneDemande(d: d)
                Trait(retrait: Pas.bord + 32)
            }
        }
        .padding(.bottom, Pas.xl)
    }
}

struct GlypheDemande: View {
    let etat: Demande.Etat

    var body: some View {
        switch etat {
        case .prete: Image(systemName: "checkmark.circle.fill").foregroundStyle(Theme.vert)
        case .rate: Image(systemName: "xmark.circle.fill").foregroundStyle(Theme.rouge)
        case .conflit: Image(systemName: "exclamationmark.triangle.fill").foregroundStyle(Theme.ambre)
        case .essais: ProgressView().controlSize(.small).tint(Theme.bleu)
        case .brouillon: Image(systemName: "circle.dashed").foregroundStyle(Theme.eteint)
        }
    }
}

/// L'état d'une pull request, en mots et en nombres : vérifications passées, ratées, conflit.
struct EtatDemande: View {
    let d: Demande

    var body: some View {
        HStack(spacing: Pas.s) {
            switch d.etat {
            case .prete: Text(verbatim: "✓ \(d.passees)/\(d.verifications.count)").font(.code(12, .medium)).foregroundStyle(Theme.vert); Text("Prête à fusionner").foregroundStyle(Theme.vert)
            case .rate: Text(verbatim: "✕ " + d.ratee).font(.code(12, .medium)).foregroundStyle(Theme.rouge); Text("Vérification ratée").foregroundStyle(Theme.rouge)
            case .conflit: Text("Conflit avec main").foregroundStyle(Theme.ambre)
            case .essais: Text("Vérifications en cours").foregroundStyle(Theme.bleu)
            case .brouillon: Text("Brouillon").foregroundStyle(Theme.eteint)
            }
            Compte(plus: d.plus, moins: d.moins)
        }
        .font(.footnote.weight(.medium)).lineLimit(1)
    }
}

struct LigneDemande: View {
    @Environment(Maquette.self) private var maquette
    let d: Demande

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            NavigationLink(value: Route.demande(d.id)) {
                HStack(alignment: .top, spacing: Pas.m) {
                    GlypheDemande(etat: d.etat).frame(width: 20).padding(.top, 2)
                    VStack(alignment: .leading, spacing: 6) {
                        HStack(alignment: .firstTextBaseline, spacing: Pas.s) {
                            Text(d.titre).font(.body.weight(.medium)).foregroundStyle(Theme.encre).lineLimit(2).multilineTextAlignment(.leading)
                            Spacer(minLength: 0)
                            Text(verbatim: "#\(d.numero)").font(.code(12)).foregroundStyle(Theme.eteint)
                        }
                        HStack(spacing: Pas.s) {
                            Branche(projet: d.projet, branche: d.branche)
                            Spacer(minLength: 0)
                            Text(d.age).font(.caption).foregroundStyle(Theme.eteint).fixedSize()
                        }
                        EtatDemande(d: d)
                    }
                }
                .padding(.horizontal, Pas.bord).padding(.top, 14).padding(.bottom, action == nil ? 14 : Pas.s).contentShape(.rect)
            }
            .buttonStyle(.plain)
            if let action {
                Group {
                    if d.etat == .prete { Button(action) { maquette.fusionner(d) }.buttonStyle(Plein(petit: true)) }
                    else { Button(action) { maquette.corriger(d) }.buttonStyle(Creux(petit: true)) }
                }
                .padding(.leading, Pas.bord + 32).padding(.bottom, 14)
            }
        }
    }

    private var action: String? {
        switch d.etat {
        case .prete: return "Fusionner"
        case .rate: return "Corriger avec Bob"
        case .conflit: return "Régler le conflit avec Bob"
        default: return nil
        }
    }
}

struct LigneTicket: View {
    @Environment(Maquette.self) private var maquette
    let t: Ticket

    var body: some View {
        HStack(alignment: .top, spacing: Pas.m) {
            Image(systemName: "smallcircle.filled.circle").foregroundStyle(Theme.vert).frame(width: 20).padding(.top, 2)
            VStack(alignment: .leading, spacing: 6) {
                HStack(alignment: .firstTextBaseline, spacing: Pas.s) {
                    Text(t.titre).font(.body.weight(.medium)).foregroundStyle(Theme.encre).lineLimit(2)
                    Spacer(minLength: 0)
                    Text(verbatim: "#\(t.numero)").font(.code(12)).foregroundStyle(Theme.eteint)
                }
                HStack(spacing: Pas.s) {
                    Text(t.projet).font(.code()).foregroundStyle(Theme.doux)
                    Text("\(t.reponses) réponses · \(t.age)").font(.caption).foregroundStyle(Theme.eteint)
                }
                Button("Ouvrir une session") {
                    maquette.lancer(t.titre, projet: t.projet, outil: .auto, lieu: maquette.serveur ? .serveur : .enLigne, plan: true)
                    withAnimation(.snappy) { maquette.tickets.removeAll { $0.id == t.id } }
                }
                .buttonStyle(Creux(petit: true)).padding(.top, 2)
            }
        }
        .padding(.horizontal, Pas.bord).padding(.vertical, 14)
    }
}

/// Une pull request : sa branche, son résumé, et chaque vérification avec la sortie de celle qui a raté.
struct DemandeVue: View {
    @Environment(Maquette.self) private var maquette
    let id: UUID
    @Binding var chemin: [Route]

    var body: some View {
        if let d = maquette.demande(id) { contenu(d) } else { Theme.fond.ignoresSafeArea() }
    }

    private func contenu(_ d: Demande) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Pas.xl) {
                VStack(alignment: .leading, spacing: Pas.m) {
                    Text(d.titre).font(.title3.weight(.semibold)).foregroundStyle(Theme.encre).fixedSize(horizontal: false, vertical: true)
                    HStack(spacing: 6) {
                        Text(d.branche).foregroundStyle(Theme.encre)
                        Image(systemName: "arrow.right").font(.system(size: 10, weight: .bold)).foregroundStyle(Theme.eteint)
                        Text(verbatim: "main").foregroundStyle(Theme.doux)
                    }
                    .font(.code()).lineLimit(1)
                    HStack(spacing: Pas.s) {
                        EtatDemande(d: d)
                        Spacer(minLength: 0)
                        Text("\(d.auteur) · \(d.age)").font(.caption).foregroundStyle(Theme.eteint)
                    }
                }
                if !d.resume.isEmpty {
                    Text(d.resume).font(.callout).foregroundStyle(Theme.doux).lineSpacing(4).fixedSize(horizontal: false, vertical: true)
                }
                if !d.verifications.isEmpty {
                    VStack(alignment: .leading, spacing: Pas.s) {
                        HStack {
                            Rubrique("Vérifications")
                            Spacer()
                            Text(verbatim: "\(d.passees)/\(d.verifications.count)").font(.code(12)).foregroundStyle(Theme.eteint)
                        }
                        VStack(spacing: 0) {
                            ForEach(Array(d.verifications.enumerated()), id: \.element.id) { i, v in
                                if i > 0 { Trait(retrait: Pas.l + 28) }
                                LigneVerification(v: v)
                            }
                        }
                        .background(Theme.carte, in: .rect(cornerRadius: 16))
                    }
                }
            }
            .padding(.horizontal, Pas.bord).padding(.vertical, Pas.l)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .background(Theme.fond)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(.hidden, for: .tabBar)
        .toolbar {
            ToolbarItem(placement: .principal) {
                Text(verbatim: "\(d.projet) #\(d.numero)").font(.code(13, .medium)).foregroundStyle(Theme.encre)
            }
            ToolbarItem(placement: .topBarTrailing) {
                Menu {
                    Button("Voir les fichiers changés", systemImage: "plus.forwardslash.minus") {}
                    Button("Ouvrir dans GitHub", systemImage: "arrow.up.right") {}
                } label: { Image(systemName: "ellipsis") }
                .accessibilityLabel("Autres actions")
            }
        }
        .safeAreaInset(edge: .bottom, spacing: 0) { bas(d) }
    }

    @ViewBuilder private func bas(_ d: Demande) -> some View {
        if [.prete, .rate, .conflit].contains(d.etat) {
            VStack(spacing: Pas.m) {
                Text(d.etat == .prete ? "Fusion en un seul commit dans main. La branche est supprimée." : "Bob ouvre une session sur cette branche, avec la sortie des vérifications.")
                    .font(.caption).foregroundStyle(Theme.doux).frame(maxWidth: .infinity, alignment: .leading)
                Button {
                    if d.etat == .prete { maquette.fusionner(d) } else { maquette.corriger(d) }
                    chemin.removeAll()
                } label: {
                    Text(d.etat == .prete ? "Fusionner" : d.etat == .rate ? "Corriger avec Bob" : "Régler le conflit avec Bob").frame(maxWidth: .infinity)
                }
                .buttonStyle(Plein())
            }
            .padding(.horizontal, Pas.l).padding(.top, Pas.m).padding(.bottom, Pas.s)
            .background(Theme.fond).overlay(alignment: .top) { Trait() }
        }
    }
}

struct LigneVerification: View {
    let v: Verification

    var body: some View {
        VStack(alignment: .leading, spacing: Pas.m) {
            HStack(spacing: Pas.m) {
                Group {
                    switch v.etat {
                    case .passe: Image(systemName: "checkmark").foregroundStyle(Theme.vert)
                    case .rate: Image(systemName: "xmark").foregroundStyle(Theme.rouge)
                    case .tourne: ProgressView().controlSize(.mini).tint(Theme.bleu)
                    }
                }
                .font(.footnote.weight(.bold)).frame(width: 16)
                Text(v.nom).font(.code(13, .medium)).foregroundStyle(Theme.encre)
                Spacer()
                Text(v.duree).font(.caption).monospacedDigit().foregroundStyle(Theme.eteint)
            }
            if !v.sortie.isEmpty { Bloc(lignes: v.sortie) }
        }
        .padding(Pas.l)
    }
}
