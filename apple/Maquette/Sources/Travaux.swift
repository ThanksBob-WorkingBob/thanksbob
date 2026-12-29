import SwiftUI

/// L'écran d'ouverture répond à une question : qu'est-ce qui m'attend ? D'abord ce qu'il faut décider, puis ce qui tourne, puis ce qui est fini.
struct Travaux: View {
    @Environment(Maquette.self) private var maquette
    @Binding var relu: Travail?
    var suite = false
    @State private var ouvert = false

    var body: some View {
        let decider = maquette.ceux(.accord, .relire)
        let pretes = maquette.demandes.filter { $0.etat == .prete }
        let marche = maquette.ceux(.marche)
        let finis = maquette.ceux(.fini, .arrete)
        NavigationStack {
            ScrollViewReader { defile in
                ScrollView {
                    VStack(alignment: .leading, spacing: 26) {
                        Bandeau()
                        if !decider.isEmpty || !pretes.isEmpty {
                            VStack(alignment: .leading, spacing: 12) {
                                Titre("À décider", nombre: decider.count + pretes.count)
                                ForEach(decider) { t in
                                    if t.etat == .accord { CarteAccord(travail: t) } else { CarteRelire(travail: t) { relu = t } }
                                }
                                ForEach(pretes) { CartePrete(demande: $0) }
                            }
                        }
                        VStack(alignment: .leading, spacing: 12) {
                            Titre("En cours", nombre: marche.count)
                            if marche.isEmpty { Text("Rien ne tourne. Confiez un travail à Bob, en bas de l’écran.").font(.subheadline).foregroundStyle(Palette.doux) }
                            ForEach(marche) { LigneEnCours(travail: $0) }
                        }
                        .id("encours")
                        VStack(alignment: .leading, spacing: 0) {
                            Button { withAnimation(.snappy) { ouvert.toggle() } } label: {
                                HStack(spacing: 8) {
                                    Text("Terminé").font(.title3.bold()).foregroundStyle(Palette.encre)
                                    Spacer()
                                    Text(verbatim: "\(finis.count)").foregroundStyle(Palette.doux)
                                    Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Palette.doux).rotationEffect(.degrees(ouvert ? 90 : 0))
                                }
                                .padding(.vertical, 6).contentShape(.rect)
                            }
                            .buttonStyle(.plain)
                            .accessibilityHint(ouvert ? "Replie la liste" : "Montre la liste")
                            if ouvert { ForEach(finis) { LigneFinie(travail: $0) } }
                        }
                    }
                    .padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 24)
                }
                // Le logo reste en haut : rien ne passe sous l'heure et la batterie.
                .safeAreaInset(edge: .top, spacing: 0) {
                    HStack { Enseigne().frame(height: 30); Spacer() }
                        .padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 12).background(Palette.fond)
                }
                .onAppear { if suite { ouvert = true; defile.scrollTo("encours", anchor: .top) } }
            }
            .background(Palette.fond)
            .toolbar(.hidden, for: .navigationBar)
        }
    }
}

/// Où Bob travaille en ce moment, et ce qui reste de l'abonnement : la réponse à « puis-je lancer un travail ? », sans onglet à part.
struct Bandeau: View {
    @Environment(Maquette.self) private var maquette

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 12) {
                Image(systemName: maquette.serveur ? "server.rack" : "cloud").font(.title3).foregroundStyle(Palette.vert).frame(width: 30)
                VStack(alignment: .leading, spacing: 2) {
                    Text("Ordinateur éteint").font(.subheadline.weight(.semibold)).foregroundStyle(Palette.encre)
                    Text(maquette.serveur ? "Le serveur de Paris prend le relais." : "Les travaux partent en ligne, avec votre abonnement.").font(.footnote).foregroundStyle(Palette.doux)
                }
            }
            .accessibilityElement(children: .combine)
            Rectangle().fill(Palette.trait).frame(height: 1)
            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Text("Claude Code").font(.subheadline.weight(.semibold)).foregroundStyle(Palette.encre)
                    Spacer()
                    Text("62 % restant").font(.subheadline.weight(.semibold).monospacedDigit()).foregroundStyle(Palette.encre)
                }
                ProgressView(value: 0.62).tint(Palette.bleu)
                Text("Repart dans 2 h 10 · dans les temps").font(.footnote).foregroundStyle(Palette.doux)
            }
            .accessibilityElement(children: .combine)
        }
        .padding(16).carte()
    }
}

/// D'où vient un travail : projet, IA, lieu.
struct Origine: View {
    let t: Travail
    init(_ t: Travail) { self.t = t }
    var body: some View {
        Label("\(t.projet) · \(t.outil.nom) · \(t.lieu.nom)", systemImage: t.lieu.image).font(.footnote).foregroundStyle(Palette.doux).lineLimit(1)
    }
}

/// Bob veut lancer une commande : on voit laquelle, pourquoi, et on répond d'un geste.
struct CarteAccord: View {
    @Environment(Maquette.self) private var maquette
    let travail: Travail

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Etiquette("Bob attend votre accord", "hand.raised.fill", Palette.ambre)
            Text(travail.titre).font(.headline).foregroundStyle(Palette.encre)
            Text(travail.commande).font(.system(.callout, design: .monospaced)).foregroundStyle(Palette.encre)
                .frame(maxWidth: .infinity, alignment: .leading).padding(12).background(Palette.champ, in: .rect(cornerRadius: 12))
            Text(travail.raison).font(.subheadline).foregroundStyle(Palette.doux)
            Origine(travail)
            HStack(spacing: 10) {
                Button("Refuser") { maquette.refuser(travail) }.buttonStyle(Second())
                Button("Accepter") { maquette.accepter(travail) }.buttonStyle(Premier())
            }
        }
        .padding(16).carte()
    }
}

/// Un travail fini, à relire avant de le garder.
struct CarteRelire: View {
    let travail: Travail
    let relire: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Etiquette("Terminé, à relire", "checkmark.circle.fill", Palette.vert)
            Text(travail.titre).font(.headline).foregroundStyle(Palette.encre)
            HStack(spacing: 8) {
                Text("\(travail.fichiers.count) fichiers").foregroundStyle(Palette.doux)
                Compte(plus: travail.plus, moins: travail.moins)
                Text("· \(travail.essais) essais réussis").foregroundStyle(Palette.doux)
            }
            .font(.footnote)
            Origine(travail)
            Button("Relire les changements", action: relire).buttonStyle(Premier())
        }
        .padding(16).carte()
    }
}

/// Une pull request dont les essais sont passés : il ne reste qu'à fusionner.
struct CartePrete: View {
    @Environment(Maquette.self) private var maquette
    let demande: Demande

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Etiquette("Prête à fusionner", "arrow.triangle.merge", Palette.accent)
            Text(demande.titre).font(.headline).foregroundStyle(Palette.encre)
            HStack(spacing: 8) {
                Text(verbatim: "\(demande.projet) #\(demande.numero)").foregroundStyle(Palette.doux)
                Compte(plus: demande.plus, moins: demande.moins)
                Text("· essais réussis").foregroundStyle(Palette.doux)
            }
            .font(.footnote)
            Button("Fusionner") { maquette.fusionner(demande) }.buttonStyle(Premier())
        }
        .padding(16).carte()
    }
}

struct LigneEnCours: View {
    @Environment(Maquette.self) private var maquette
    let travail: Travail

    var body: some View {
        HStack(alignment: .top, spacing: 12) {
            ProgressView().controlSize(.small).tint(Palette.accent).padding(.top, 2)
            VStack(alignment: .leading, spacing: 6) {
                Text(travail.titre).font(.headline).foregroundStyle(Palette.encre)
                Text(verbatim: "\(travail.etape) · \(travail.quand)").font(.subheadline).foregroundStyle(Palette.accent)
                HStack(spacing: 8) {
                    Label("\(travail.projet) · \(travail.lieu.nom)", systemImage: travail.lieu.image).font(.footnote).foregroundStyle(Palette.doux).lineLimit(1)
                    Spacer(minLength: 8)
                    Button("Arrêter") { maquette.arreter(travail) }.buttonStyle(Petit())
                }
            }
        }
        .padding(16).carte()
    }
}

struct LigneFinie: View {
    let travail: Travail

    var body: some View {
        HStack(alignment: .top, spacing: 12) {
            Image(systemName: travail.etat == .fini ? "checkmark.circle" : "stop.circle").foregroundStyle(travail.etat == .fini ? Palette.vert : Palette.doux).padding(.top, 2)
            VStack(alignment: .leading, spacing: 3) {
                Text(travail.titre).font(.subheadline.weight(.semibold)).foregroundStyle(Palette.encre)
                Text(verbatim: "\(travail.etape) · \(travail.projet) · \(travail.quand)").font(.footnote).foregroundStyle(Palette.doux)
            }
            Spacer(minLength: 0)
        }
        .padding(.vertical, 10)
        .accessibilityElement(children: .combine)
    }
}
