import SwiftUI

/// Une session : ce que Bob a lu, écrit et lancé, dans l'ordre. En bas, ce qui attend une décision, puis de quoi lui répondre.
struct SessionVue: View {
    @Environment(Maquette.self) private var maquette
    let id: UUID
    @Binding var chemin: [Route]
    @State private var message = ""

    var body: some View {
        if let s = maquette.session(id) { contenu(s) } else { Theme.fond.ignoresSafeArea() }
    }

    private func contenu(_ s: Session) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Pas.l) {
                if !s.demande.isEmpty { Bulle(texte: s.demande) }
                ForEach(s.etapes) { EtapeVue(e: $0) }
                if s.etat == .marche {
                    HStack(spacing: Pas.s) {
                        ProgressView().controlSize(.small).tint(Theme.bleu)
                        Text(verbatim: s.ligne).font(.code(12.5)).foregroundStyle(Theme.bleu).lineLimit(1)
                    }
                    .padding(.top, Pas.xs)
                }
            }
            .padding(.horizontal, Pas.bord).padding(.vertical, Pas.l)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .defaultScrollAnchor(.bottom, for: .initialOffset)
        .background(Theme.fond)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(.hidden, for: .tabBar)
        .toolbar {
            ToolbarItem(placement: .principal) {
                VStack(spacing: 2) {
                    Text(s.titre).font(.subheadline.weight(.semibold)).foregroundStyle(Theme.encre).lineLimit(1)
                    Branche(projet: s.projet, branche: s.branche)
                }
            }
            ToolbarItem(placement: .topBarTrailing) {
                Menu {
                    Section(s.outil.nom + " · " + s.lieu.nom) {
                        Button("Copier le nom de la branche", systemImage: "doc.on.doc") {}
                        Button("Reprendre sur mon ordinateur", systemImage: "laptopcomputer") {}
                        Button("Ouvrir dans GitHub", systemImage: "arrow.up.right") {}
                    }
                    if s.etat == .marche || s.etat == .accord {
                        Button("Arrêter la session", systemImage: "stop.fill", role: .destructive) { maquette.arreter(s) }
                    }
                } label: { Image(systemName: "ellipsis") }
                .accessibilityLabel("Autres actions")
            }
        }
        .safeAreaInset(edge: .bottom, spacing: 0) { bas(s) }
    }

    private func bas(_ s: Session) -> some View {
        VStack(spacing: Pas.m) {
            if s.etat == .accord { Accord(s: s) }
            if s.etat == .relire { Relire(s: s) { chemin.append(.diff(s.id)) } }
            if let d = maquette.suivie(s) { Suivi(d: d) { chemin.append(.demande(d.id)) } }
            HStack(alignment: .bottom, spacing: Pas.s) {
                TextField(s.etat == .fini || s.etat == .arrete ? "Reprendre avec un message…" : "Répondre à Bob…", text: $message, axis: .vertical)
                    .lineLimit(1...4).font(.callout).foregroundStyle(Theme.encre).padding(.vertical, 9)
                if message.isEmpty {
                    Button("Dicter", systemImage: "mic") {}.labelStyle(.iconOnly).font(.body).foregroundStyle(Theme.doux).frame(width: 36, height: 36)
                }
                if s.etat == .marche, message.isEmpty {
                    Button { maquette.arreter(s) } label: {
                        Image(systemName: "stop.fill").font(.footnote.weight(.bold)).foregroundStyle(.black).frame(width: 36, height: 36).background(Color.white, in: .circle)
                    }
                    .accessibilityLabel("Arrêter")
                } else {
                    Button { maquette.repondre(s, message); message = "" } label: {
                        Image(systemName: "arrow.up").font(.subheadline.weight(.bold)).foregroundStyle(.black).frame(width: 36, height: 36)
                            .background(Color.white.opacity(message.isEmpty ? 0.25 : 1), in: .circle)
                    }
                    .disabled(message.isEmpty).accessibilityLabel("Envoyer")
                }
            }
            .buttonStyle(.plain)
            .padding(.leading, Pas.l).padding(.trailing, 6).padding(.vertical, 6)
            .background(Theme.carte, in: .rect(cornerRadius: 24))
            .overlay(RoundedRectangle(cornerRadius: 24).strokeBorder(Theme.trait))
        }
        .padding(.horizontal, Pas.l).padding(.top, Pas.m).padding(.bottom, Pas.s)
        .background(Theme.fond)
    }
}

/// Ce que vous avez écrit : à droite, dans une bulle.
struct Bulle: View {
    let texte: String

    var body: some View {
        Text(texte).font(.callout).foregroundStyle(Theme.encre).lineSpacing(3)
            .padding(.horizontal, 14).padding(.vertical, 10)
            .background(Theme.champ, in: .rect(cornerRadius: 18))
            .frame(maxWidth: .infinity, alignment: .trailing).padding(.leading, 48)
    }
}

/// Une étape de Bob. Lire et écrire tiennent sur une ligne ; une commande montre sa sortie.
struct EtapeVue: View {
    let e: Etape

    var body: some View {
        switch e.genre {
        case .dit:
            if e.suite == "vous" { Bulle(texte: e.titre) } else {
                Text(e.titre).font(.callout).foregroundStyle(Theme.encre).lineSpacing(4).fixedSize(horizontal: false, vertical: true)
            }
        case .lu:
            VStack(alignment: .leading, spacing: Pas.xs) {
                ligne("doc.text.magnifyingglass", "Lu", e.titre)
                if !e.suite.isEmpty { Text(e.suite).font(.code(11.5)).foregroundStyle(Theme.eteint).lineLimit(1).padding(.leading, 26) }
            }
        case .ecrit:
            HStack(spacing: Pas.s) { ligne("pencil.line", "Écrit", e.titre); Compte(plus: e.plus, moins: e.moins) }
        case .commande:
            VStack(alignment: .leading, spacing: Pas.s) {
                HStack(spacing: Pas.s) {
                    ligne("terminal", "Lancé", e.titre)
                    if !e.suite.isEmpty { Text(e.suite).font(.caption).foregroundStyle(Theme.eteint) }
                }
                if !e.sortie.isEmpty { Bloc(lignes: e.sortie) }
            }
        }
    }

    private func ligne(_ image: String, _ verbe: String, _ cible: String) -> some View {
        HStack(spacing: Pas.s) {
            Image(systemName: image).font(.footnote).foregroundStyle(Theme.eteint).frame(width: 18)
            Text(verbe).font(.footnote).foregroundStyle(Theme.doux)
            Text(cible).font(.code(12.5)).foregroundStyle(Theme.encre).lineLimit(1).truncationMode(.middle)
            Spacer(minLength: 0)
        }
    }
}

/// Bob veut lancer une commande. On peut l'accepter une fois, ou pour toujours dans ce projet.
struct Accord: View {
    @Environment(Maquette.self) private var maquette
    let s: Session

    var body: some View {
        let debut = s.ligne.split(separator: " ").prefix(2).joined(separator: " ")
        VStack(alignment: .leading, spacing: Pas.m) {
            Label("Bob demande votre accord", systemImage: "exclamationmark.circle.fill").font(.footnote.weight(.semibold)).foregroundStyle(Theme.ambre)
            Bloc(lignes: [s.ligne], invite: true)
            VStack(alignment: .leading, spacing: 6) {
                if !s.raison.isEmpty { Text(s.raison).font(.footnote).foregroundStyle(Theme.encre).fixedSize(horizontal: false, vertical: true) }
                ForEach(s.touche, id: \.self) { t in
                    Label(t, systemImage: t.hasPrefix("Télécharge") ? "network" : "doc.badge.gearshape").font(.caption).foregroundStyle(Theme.doux).lineLimit(1)
                }
            }
            HStack(spacing: Pas.s) {
                Button { maquette.refuser(s) } label: { Text("Refuser").frame(maxWidth: .infinity) }.buttonStyle(Creux())
                Button { maquette.accepter(s) } label: { Text("Accepter").frame(maxWidth: .infinity) }.buttonStyle(Plein())
            }
            Button { maquette.accepter(s, toujours: true) } label: {
                Text("Toujours accepter « \(debut) » dans \(s.projet)").font(.footnote).foregroundStyle(Theme.bleu).frame(maxWidth: .infinity)
            }
            .buttonStyle(.plain)
        }
        .padding(Pas.l).background(Theme.carte, in: .rect(cornerRadius: 20))
        .overlay(RoundedRectangle(cornerRadius: 20).strokeBorder(Theme.ambre.opacity(0.35)))
    }
}

/// La pull request de la session : son état, ses vérifications, et le geste qui la fait avancer.
struct Suivi: View {
    @Environment(Maquette.self) private var maquette
    let d: Demande
    let ouvrir: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Pas.m) {
            HStack {
                Text(verbatim: "Pull request #\(d.numero)").font(.subheadline.weight(.semibold)).foregroundStyle(Theme.encre)
                Spacer(minLength: Pas.s)
                Button(action: ouvrir) {
                    HStack(spacing: 4) { Text("Vérifications"); Image(systemName: "chevron.right").font(.caption2.weight(.bold)) }.font(.footnote).foregroundStyle(Theme.bleu)
                }
                .buttonStyle(.plain)
            }
            EtatDemande(d: d)
            if let action = d.action {
                Button { maquette.agir(d) } label: { Text(action).frame(maxWidth: .infinity) }.buttonStyle(Plein())
            }
        }
        .padding(Pas.l).background(Theme.carte, in: .rect(cornerRadius: 20))
        .overlay(RoundedRectangle(cornerRadius: 20).strokeBorder(d.etat == .rate ? Theme.rouge.opacity(0.35) : Theme.trait))
    }
}

/// Bob a fini : le compte des changements, et le diff à un doigt.
struct Relire: View {
    let s: Session
    let ouvrir: () -> Void

    var body: some View {
        HStack(spacing: Pas.m) {
            VStack(alignment: .leading, spacing: 6) {
                Text("Prête à relire").font(.subheadline.weight(.semibold)).foregroundStyle(Theme.encre)
                HStack(spacing: Pas.s) {
                    Text("\(s.fichiers.count) fichiers").font(.footnote).foregroundStyle(Theme.doux)
                    Compte(plus: s.plus, moins: s.moins)
                    Text(verbatim: "✓ \(s.essais)").font(.code(12, .medium)).foregroundStyle(Theme.vert)
                }
            }
            Spacer(minLength: 0)
            Button("Voir le diff", action: ouvrir).buttonStyle(Plein())
        }
        .padding(Pas.l).background(Theme.carte, in: .rect(cornerRadius: 20))
        .overlay(RoundedRectangle(cornerRadius: 20).strokeBorder(Theme.trait))
    }
}
