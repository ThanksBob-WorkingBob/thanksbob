#if os(iOS)
import Suivi
import SwiftUI

/// Ce qui s'ouvre au toucher : relire le diff, voir les essais, lire la discussion. En bas : fusionner, ou demander un changement.
struct DetailMobile: View {
    @Environment(SuiviMobile.self) private var suivi
    @Environment(\.dismiss) private var fermer
    let depart: Travail
    @State private var detail: Detail?
    @State private var charge = true
    @State private var question: Question?

    /// Le plus frais des trois : la liste, la page, puis ce qu'on a touché.
    private var travail: Travail { suivi.travail(depart.id) ?? detail?.travail ?? depart }

    var body: some View {
        let t = travail
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                entete(t)
                if t.sorte == .demande, t.ouvert, !t.lancers.isEmpty { essais(t) }
                if let d = detail {
                    if !d.texte.isEmpty { texteRiche(d.texte).foregroundStyle(Palette.encre).textSelection(.enabled).carteMobile(16) }
                    if t.sorte == .demande { modifications(d) }
                    if !d.commentaires.isEmpty { discussion(d) }
                } else if charge {
                    ProgressView().frame(maxWidth: .infinity).padding(.top, 20)
                }
            }
            .colonne()
        }
        .fondMobile()
        .navigationTitle(Text(verbatim: "#" + String(t.numero)))
        .navigationBarTitleDisplayMode(.inline)
        .toolbar { ToolbarItem(placement: .topBarTrailing) { menu(t) } }
        .safeAreaBar(edge: .bottom) { bas(t).voileBas() }
        // Recharge quand le travail bouge : essais finis, commentaire ajouté, fusion.
        .task(id: t.maj) { await charger() }
        .refreshable { await charger() }
        .question($question)
        .disabled(suivi.occupe(t))
    }

    private func charger() async {
        if let d = await suivi.detail(travail) { detail = d }
        charge = false
    }

    private func entete(_ t: Travail) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(t.titre).font(.title2.bold()).foregroundStyle(Palette.encre).textSelection(.enabled)
            Text(verbatim: origine(t)).font(.subheadline).foregroundStyle(Palette.doux)
            EtatTravail(travail: t)
        }
    }
    private func origine(_ t: Travail) -> String {
        var l = [t.projet]
        if let b = t.branche, let base = t.base { l.append(b + " → " + base) }
        if !t.auteur.isEmpty { l.append(t.auteur) }
        return l.joined(separator: " · ")
    }

    /// Les essais, un par ligne, avec de quoi les arrêter ou les relancer.
    private func essais(_ t: Travail) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(t.lancers) { l in
                let (image, texte, teinte) = l.etat.dit
                HStack(spacing: 10) {
                    Image(systemName: image).foregroundStyle(teinte).frame(width: 22)
                    Text(l.nom.isEmpty ? L("Essais") : l.nom).foregroundStyle(Palette.encre)
                    Spacer(minLength: 8)
                    Text(texte).font(.subheadline).foregroundStyle(Palette.doux)
                }
                .padding(.vertical, 9)
                .accessibilityElement(children: .combine)
            }
            if t.essais == .enCours {
                Button(L("Arrêter les essais"), systemImage: "stop.fill") { Task { await suivi.arreter(t) } }.buttonStyle(.glass).padding(.top, 8)
            } else if t.essais == .rates || t.essais == .arretes {
                Button(L("Relancer les essais"), systemImage: "arrow.clockwise") { Task { await suivi.relancer(t) } }.buttonStyle(.glass).padding(.top, 8)
            }
        }
        .carteMobile(16)
    }

    private func modifications(_ d: Detail) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .firstTextBaseline, spacing: 10) {
                Text(L("Modifications")).font(.title3.bold()).foregroundStyle(Palette.encre)
                Spacer(minLength: 0)
                Text(verbatim: "+" + String(d.ajouts)).foregroundStyle(Palette.vert)
                Text(verbatim: "−" + String(d.retraits)).foregroundStyle(Palette.rouge)
            }
            .font(.subheadline.monospacedDigit().weight(.semibold))
            ForEach(d.fichiers) { FichierMobile(fichier: $0) }
            if d.fichiersChanges > d.fichiers.count { Text(L("Les autres fichiers se lisent sur l’ordinateur.")).font(.subheadline).foregroundStyle(Palette.doux) }
            if d.fichiers.isEmpty { Text(L("Aucun fichier modifié.")).foregroundStyle(Palette.doux) }
        }
    }

    private func discussion(_ d: Detail) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(L("Commentaires")).font(.title3.bold()).foregroundStyle(Palette.encre)
            ForEach(d.commentaires) { c in
                VStack(alignment: .leading, spacing: 6) {
                    HStack(spacing: 6) {
                        Text(verbatim: c.auteur).font(.subheadline.weight(.semibold)).foregroundStyle(Palette.accent)
                        Text(c.quand.formatted(.relative(presentation: .named))).font(.subheadline).foregroundStyle(Palette.doux)
                    }
                    texteRiche(c.texte).foregroundStyle(Palette.encre).textSelection(.enabled)
                }
                .carteMobile()
            }
        }
    }

    /// En bas, sous le pouce : la décision, puis la saisie.
    @ViewBuilder private func bas(_ t: Travail) -> some View {
        if t.ouvert {
            VStack(spacing: 2) {
                if t.fusionnable {
                    Button { question = .fusionner(t, suivi) { fermer() } } label: { Text(L("Fusionner")).font(.headline).frame(maxWidth: 728).padding(.vertical, 2) }
                        .buttonStyle(.glassProminent)
                        .controlSize(.large)
                        .padding(.horizontal, 16)
                }
                SaisieMobile(invite: t.sorte == .demande ? L("Demander un changement") : L("Ajouter une précision")) { texte in
                    guard await suivi.commenter(t, texte) else { return false }
                    await charger()
                    return true
                }
            }
        }
    }

    private func menu(_ t: Travail) -> some View {
        Menu(L("Plus"), systemImage: "ellipsis") {
            if !suivi.exemple, let u = URL(string: t.adresse) { Link(destination: u) { Label(L("Voir sur GitHub"), systemImage: "safari") } }
            if t.ouvert, t.sorte == .demande {
                Button(L("Refuser"), systemImage: "xmark.circle", role: .destructive) { question = .refuser(t, suivi) { fermer() } }
            } else if t.ouvert {
                Button(L("Terminer le ticket"), systemImage: "checkmark.circle") { Task { if await suivi.fermer(t) { fermer() } } }
            } else if !t.fusionne {
                Button(L("Rouvrir"), systemImage: "arrow.uturn.backward") { Task { await suivi.rouvrir(t) } }
            }
        }
    }
}

/// Un fichier modifié. Il se déplie pour montrer son diff.
struct FichierMobile: View {
    let fichier: Fichier
    @State private var ouvert: Bool

    init(fichier: Fichier) {
        self.fichier = fichier
        // Un petit diff se lit tout de suite. Un grand attend qu'on le demande.
        _ouvert = State(initialValue: fichier.lignes.count <= 40)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Button { withAnimation(.snappy) { ouvert.toggle() } } label: {
                HStack(spacing: 8) {
                    Image(systemName: "chevron.right").font(.footnote.weight(.bold)).rotationEffect(.degrees(ouvert ? 90 : 0)).foregroundStyle(Palette.doux).frame(width: 14)
                    Text(verbatim: fichier.nom).font(.subheadline.monospaced()).foregroundStyle(Palette.encre).lineLimit(1).truncationMode(.head)
                    Spacer(minLength: 6)
                    if fichier.sorte == .ajoute { Text(L("nouveau")).foregroundStyle(Palette.vert) } else if fichier.sorte == .retire { Text(L("retiré")).foregroundStyle(Palette.rouge) }
                    Text(verbatim: "+" + String(fichier.ajouts)).foregroundStyle(Palette.vert)
                    Text(verbatim: "−" + String(fichier.retraits)).foregroundStyle(Palette.rouge)
                }
                .font(.footnote.monospacedDigit().weight(.semibold))
                .padding(14)
                .contentShape(.rect)
            }
            .buttonStyle(.plain)
            .accessibilityAddTraits(ouvert ? .isSelected : [])
            if ouvert {
                if fichier.lignes.isEmpty {
                    Text(L("Pas d’aperçu pour ce fichier.")).font(.subheadline).foregroundStyle(Palette.doux).padding([.horizontal, .bottom], 14)
                } else {
                    LazyVStack(alignment: .leading, spacing: 0) {
                        ForEach(Array(fichier.lignes.enumerated()), id: \.offset) { _, l in LigneDiffMobile(ligne: l) }
                    }
                    .padding(.bottom, 8)
                }
                if fichier.coupe { Text(L("La suite se lit sur l’ordinateur.")).font(.subheadline).foregroundStyle(Palette.doux).padding([.horizontal, .bottom], 14) }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Palette.carte, in: .rect(cornerRadius: 16))
        .clipShape(.rect(cornerRadius: 16))
        .overlay { RoundedRectangle(cornerRadius: 16).strokeBorder(Palette.trait) }
    }
}

/// Une ligne de diff. Elle passe à la ligne plutôt que de faire glisser l'écran de côté.
struct LigneDiffMobile: View {
    let ligne: LigneDiff

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 6) {
            Text(verbatim: signe).foregroundStyle(teinte).frame(width: 10)
            Text(verbatim: ligne.texte.isEmpty ? " " : ligne.texte).foregroundStyle(ligne.genre == .repere ? Palette.doux : Palette.encre).frame(maxWidth: .infinity, alignment: .leading)
        }
        .font(.system(size: 12, design: .monospaced))
        .padding(.horizontal, 10)
        .padding(.vertical, 1.5)
        .background(fond)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(verbatim: (ligne.genre == .ajout ? L("Ajouté :") + " " : ligne.genre == .retrait ? L("Retiré :") + " " : "") + ligne.texte))
    }
    private var signe: String { ligne.genre == .ajout ? "+" : ligne.genre == .retrait ? "−" : " " }
    private var teinte: Color { ligne.genre == .ajout ? Palette.vert : Palette.rouge }
    private var fond: Color { ligne.genre == .ajout ? Palette.plus : ligne.genre == .retrait ? Palette.moins : ligne.genre == .repere ? Palette.champ : .clear }
}
#endif
