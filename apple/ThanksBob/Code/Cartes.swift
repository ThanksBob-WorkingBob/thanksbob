#if os(macOS)
import AppKit
import Atelier
import SwiftUI

// Ce qui se pose près de la discussion : la demande d'accord au-dessus de la saisie, la file des messages en attente, et la capsule des annonces.

/// Une commande ou un outil demandé par l'IA attend l'accord de la personne, ici et non dans une fenêtre.
struct CarteAccord: View {
    @Environment(Chantier.self) private var c
    let q: Chantier.Question
    /// Un message s'écrit : ⌘ Entrée reste alors celle du message.
    var ecrit = false
    @State private var toujours = false
    private var commande: Bool { q.oui == L("Lancer") }
    private var second: Color { Palette.sens(.accordTexte) }
    /// La partie d'une commande qui efface, en rouge.
    static func montrer(_ t: String) -> AttributedString {
        Danger.parties(t).reduce(into: AttributedString()) { r, x in var y = AttributedString(x.t); if x.efface { y.backgroundColor = Palette.sens(.efface); y.foregroundColor = Palette.sens(.effaceTexte) }; r += y }
    }
    var body: some View {
        VStack(alignment: .leading, spacing: 11) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Image(systemName: "key.fill").foregroundStyle(Palette.sens(.accordSigne)).accessibilityHidden(true)
                Text(q.titre).fontWeight(.semibold).fixedSize(horizontal: false, vertical: true)
                if c.questions.count > 1 { Text(L("1 sur \(String(c.questions.count))")).font(.wb(size: 12)).foregroundStyle(second) }
                Spacer(minLength: 0)
                Bouton("xmark", L("Refuser")) { c.repondreCarte(false) }
            }
            if let t = q.pourquoi { Text(t).foregroundStyle(second).fixedSize(horizontal: false, vertical: true) }
            if !q.dit.isEmpty {
                ScrollView { Text(commande ? Self.montrer(q.dit) : AttributedString(q.dit)).font(.wb(size: 12.5, design: commande ? .monospaced : .default)).textSelection(.enabled).frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal, 12).padding(.vertical, 10) }
                    .frame(maxHeight: 150).fixedSize(horizontal: false, vertical: true).background(Palette.sens(.accordCode), in: .rect(cornerRadius: 10, style: .continuous))
            }
            if let t = q.toujours { Toggle(t.0, isOn: $toujours).toggleStyle(.checkbox).font(.wb(size: 12.5)).foregroundStyle(second) }
            HStack(spacing: 10) {
                Button { c.repondreCarte(true, toujours: toujours) } label: { HStack(spacing: 7) { Text(q.oui); Text(verbatim: "⌘ ⏎").font(.wb(size: 11)).opacity(0.65).accessibilityHidden(true) } }
                    .buttonStyle(Premier()).keyboardShortcut(ecrit ? nil : KeyboardShortcut(.return, modifiers: .command))
                Button(L("Refuser")) { c.repondreCarte(false) }.buttonStyle(Second())
            }
        }
        // Orange : Bob a besoin de la personne. Le fond est plein, pour que le texte se lise dans tous les thèmes.
        .font(.wb(size: 13.5)).padding(14).environment(\.surVerre, true).background(Palette.sens(.accord), in: .rect(cornerRadius: 18, style: .continuous)).id(q.id)
        .accessibilityElement(children: .contain).accessibilityLabel(q.titre)
        .onAppear { AccessibilityNotification.Announcement(q.titre).post() }
    }
}

/// Les étapes annoncées par l'IA : le signe de chacune est à gauche, en couleur (demande du propriétaire).
struct AvanceVue: View {
    @Environment(Chantier.self) private var c
    let l: [EtapePlan], k: Chantier.Cours?
    /// Une carte d'accord attend la personne.
    let attend: Bool
    private enum Vue { case venir, cours, faite, ratee, accord }
    private func vue(_ e: EtapePlan) -> Vue { switch e.e { case .faite: .faite; case .ratee: .ratee; case .cours: k == nil ? .venir : attend ? .accord : .cours; default: .venir } }
    /// La couleur, le signe et le nom de chaque état.
    private func signe(_ v: Vue) -> (teinte: String, image: String, dit: String) {
        switch v {
        case .venir: ("gris", "circle.dotted", L("À faire")); case .cours: ("travail", "circle", L("En cours")); case .faite: ("vert", "checkmark.circle.fill", L("Terminé"))
        case .ratee: ("rouge", "xmark.circle.fill", L("raté")); case .accord: ("orange", "pause.circle.fill", L("attend votre accord"))
        }
    }
    private func teinte(_ v: Vue) -> Color { SigneVue.teinte(signe(v).teinte) }
    private func duree(_ s: Int) -> String { s < 60 ? L("\(String(s)) s") : L("\(String(s / 60)) min \(String(s % 60))") }
    private var titre: String { let n = String(l.count), f = l.count { $0.e == .faite }; return f == 0 ? L("\(n) étapes") : f == 1 ? L("\(n) étapes · 1 faite") : L("\(n) étapes · \(String(f)) faites") }
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Button { c.avancePliee.toggle() } label: {
                HStack(spacing: 12) {
                    Text(titre).fontWeight(.medium).lineLimit(1).fixedSize()
                    HStack(spacing: 3) { ForEach(Array(l.enumerated()), id: \.offset) { _, e in let v = vue(e); Capsule().fill(teinte(v).opacity(v == .venir ? 0.35 : 1)).frame(height: 4) } }.frame(maxWidth: 120).accessibilityHidden(true)
                    Spacer(minLength: 0); Image(systemName: "chevron.right").font(.wb(size: 10, weight: .semibold)).rotationEffect(.degrees(c.avancePliee ? 0 : 90))
                }
                .contentShape(.rect)
            }
            .buttonStyle(.plain).foregroundStyle(Palette.doux).accessibilityLabel(titre).accessibilityValue(c.avancePliee ? L("Fermé") : L("Ouvert"))
            if !c.avancePliee {
                ScrollView { VStack(alignment: .leading, spacing: 10) { ForEach(Array(l.enumerated()), id: \.offset) { _, e in ligne(e) } }.padding(.vertical, 4) }
                    .scrollBounceBehavior(.basedOnSize).frame(maxHeight: 220).fixedSize(horizontal: false, vertical: true)
            }
        }
        .font(.wb(size: 13)).padding(.horizontal, 14).padding(.vertical, 10).verre(18).accessibilityElement(children: .contain).accessibilityLabel(L("Étapes du travail"))
    }
    private func ligne(_ e: EtapePlan) -> some View {
        let v = vue(e)
        return HStack(alignment: .firstTextBaseline, spacing: 10) {
            Group { if v == .cours { Tourne(teinte: teinte(v)) } else { Image(systemName: signe(v).image).font(.wb(size: 15)).foregroundStyle(teinte(v)) } }
                .frame(width: 18).alignmentGuide(.firstTextBaseline) { $0[VerticalAlignment.center] + 4.5 }
                .accessibilityLabel(signe(v).dit)
            Group { if v == .cours { Lueur(t: c.voile(e.t)) } else { Text(c.voile(e.t)).foregroundStyle(v == .venir || v == .faite ? Palette.doux : Palette.encre) } }.fixedSize(horizontal: false, vertical: true).frame(maxWidth: .infinity, alignment: .leading)
            if v == .accord { Text(L("attend votre accord")).fontWeight(.medium).foregroundStyle(teinte(v)).accessibilityHidden(true) }
            else if v == .ratee { Text(L("raté")).fontWeight(.medium).foregroundStyle(teinte(v)).accessibilityHidden(true) }
            else if v == .cours, let d = k?.avanceDe { TimelineView(.periodic(from: d, by: 1)) { t in Text(duree(max(0, Int(t.date.timeIntervalSince(d))))).monospacedDigit().foregroundStyle(Palette.doux) } }
        }
        .accessibilityElement(children: .combine)
    }
    /// L'étape en cours : une lueur violette glisse sur ses mots, et sur eux seuls (demande du propriétaire). Immobile si le Mac demande moins de mouvement.
    private struct Lueur: View {
        let t: String
        @Environment(\.accessibilityReduceMotion) private var calme
        var body: some View {
            TimelineView(.animation(minimumInterval: 1 / 30, paused: calme)) { x in
                let p = x.date.timeIntervalSinceReferenceDate.truncatingRemainder(dividingBy: 3.2) / 3.2, d = calme ? -0.75 : 2.5 * p - 2.5, n = Palette.encre, v = Palette.sens(.lueur)
                Text(t).fontWeight(.medium).foregroundStyle(LinearGradient(stops: [.init(color: n, location: 0.25), .init(color: v, location: 0.48), .init(color: v, location: 0.58), .init(color: n, location: 0.8)], startPoint: UnitPoint(x: d, y: 0.5), endPoint: UnitPoint(x: d + 2.5, y: 0.5)))
            }
        }
    }
    /// L'anneau de l'étape en cours. Immobile si le Mac demande moins de mouvement.
    private struct Tourne: View {
        let teinte: Color
        @State private var va = false
        @Environment(\.accessibilityReduceMotion) private var calme
        var body: some View {
            ZStack { Circle().stroke(teinte.opacity(0.28), lineWidth: 2); Circle().trim(from: 0, to: 0.25).stroke(teinte, style: .init(lineWidth: 2, lineCap: .round)).rotationEffect(.degrees(va ? 360 : 0)).animation(va ? .linear(duration: 1).repeatForever(autoreverses: false) : nil, value: va) }
                .frame(width: 13, height: 13).onAppear { va = !calme }
        }
    }
}

/// Les messages écrits pendant une réponse : ils partent un par un, se modifient, passent devant ou se retirent.
struct FileVue: View {
    @Environment(Chantier.self) private var c
    let fil: UUID, modifier: (Int) -> Void
    /// Les notes que la personne lit en entier.
    @State private var notes: Notes?
    struct Notes: Identifiable { let id = UUID(), p: Preparation }
    var body: some View {
        let l = c.files.liste(fil), pause = c.files.enPause(fil)
        if !l.isEmpty {
            VStack(alignment: .leading, spacing: 2) {
                if l.count > 1 || pause {
                    HStack(spacing: 12) {
                        Text(pause ? L("File en pause : \(String(l.count))") : L("En attente : \(String(l.count))"))
                        if pause, !c.occupe(fil) { Button(L("Reprendre")) { c.reprendreFile(fil) }.underline() }
                        Button(L("Tout retirer")) { c.viderFile(fil) }.underline()
                        Spacer(minLength: 0)
                    }
                    .buttonStyle(.plain).foregroundStyle(Palette.doux).frame(minHeight: 26)
                }
                ScrollView {
                    VStack(spacing: 2) {
                        ForEach(Array(l.enumerated()), id: \.offset) { i, e in
                            HStack(spacing: 2) {
                                Text(l.count > 1 ? "\(i + 1). \(titre(e))" : L("En attente : \(titre(e))")).lineLimit(1); Spacer(minLength: 8)
                                if i > 0 { Bouton("arrow.up", L("Envoyer en premier")) { c.files.premier(fil, i) } }
                                Bouton("pencil", L("Modifier ce message")) { modifier(i) }
                                Bouton("xmark", L("Ne pas envoyer ce message")) { c.retirerFile(fil, i) }
                            }
                            if let p = e.pr { preparation(p, i) }
                        }
                    }
                }
                .frame(maxHeight: 184).fixedSize(horizontal: false, vertical: true)
            }
            .font(.wb(size: 12.5)).padding(.leading, 14).padding(.trailing, 6).padding(.vertical, 5).verre(18)
            .sheet(item: $notes) { n in NotesVue(p: n.p) }
        }
    }
    /// Sous un message qui attend : ce que l'autre IA est en train de faire, puis la première ligne de ses notes.
    @ViewBuilder private func preparation(_ p: Preparation, _ i: Int) -> some View {
        if p.etat == .cours {
            HStack(spacing: 7) {
                Image(systemName: "magnifyingglass").accessibilityHidden(true)
                let t = Preparation.apercu(Agents.sans(p.fil.flatMap { c.cours[$0]?.direct } ?? "")); Text(t.isEmpty ? L("Une autre IA prépare cette demande, sans rien modifier…") : c.voile(t)).lineLimit(1)
                if i == 0, !c.occupe(fil) { Button(L("Envoyer sans attendre")) { c.partirSansAttendre(fil) }.buttonStyle(.plain).underline().fixedSize() }
                Spacer(minLength: 0)
            }
            .font(.wb(size: 11.5)).foregroundStyle(Palette.doux).padding(.bottom, 4)
        } else if p.etat == .fait {
            Button { notes = Notes(p: p) } label: { HStack(spacing: 7) { Image(systemName: "checkmark").accessibilityHidden(true); Text(L("Préparé : \(c.voile(Preparation.apercu(p.t)))")).lineLimit(1); Spacer(minLength: 0) }.contentShape(.rect) }
                .buttonStyle(.plain).font(.wb(size: 11.5)).foregroundStyle(Palette.doux).padding(.bottom, 4).help(L("Voir les notes"))
        }
    }
    private func titre(_ e: Chantier.EnAttente) -> String { c.voile(String(e.t.prefix(80)).replacingOccurrences(of: "\n", with: " ")) + ([e.nomPiece, e.images.isEmpty ? nil : L("image")].compactMap { $0 }.first.map { " · " + $0 } ?? "") }
}

/// Les notes de l'IA qui a préparé le message, en entier.
private struct NotesVue: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    let p: Preparation
    var body: some View {
        Feuille(L("Préparé pendant l’attente"), large: 560) {
            Text(p.ia.map { L("\($0) a lu et cherché, sans rien modifier. Ces notes partiront avec votre message.") } ?? L("Ces notes partiront avec votre message.")).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true)
            ScrollView { TexteIA(t: c.voile(p.t)).textSelection(.enabled).frame(maxWidth: .infinity, alignment: .leading) }.frame(maxHeight: 420).fixedSize(horizontal: false, vertical: true)
        } bas: { Button(L("Fermer")) { fermer() }.buttonStyle(Premier()).keyboardShortcut(.cancelAction) }
    }
}
/// Sous le message parti : ce qu'une autre IA a préparé pendant l'attente. Se déplie.
struct PrepareVue: View {
    @Environment(Chantier.self) private var c
    let t: String, ia: String?
    @State private var ouvert = false
    var body: some View {
        VStack(alignment: .trailing, spacing: 7) {
            Button { ouvert.toggle() } label: { Label(ia.map { L("Préparé par \($0) pendant l’attente") } ?? L("Préparé pendant l’attente"), systemImage: ouvert ? "chevron.up" : "checkmark").font(.wb(size: 11.5)).foregroundStyle(Palette.doux).lineLimit(1).contentShape(.rect) }
                .buttonStyle(.plain).accessibilityValue(ouvert ? L("Ouvert") : L("Fermé"))
            if ouvert { TexteIA(t: c.voile(t)).textSelection(.enabled).padding(.horizontal, 13).padding(.vertical, 9).background(Palette.touche.opacity(0.6), in: .rect(cornerRadius: 14, style: .continuous)) }
        }
        .frame(maxWidth: .infinity, alignment: .trailing).padding(.leading, 60)
    }
}

/// Une annonce descend de la barre du haut, au milieu de la discussion, avec une goutte bleue. La zone d'écriture ne bouge pas.
struct AnnonceVue: View {
    @Environment(Chantier.self) private var c
    @Environment(\.accessibilityReduceMotion) private var calme
    var body: some View {
        ZStack(alignment: .top) {
            if let a = c.annonce {
                HStack(spacing: 10) {
                    Goutte().frame(width: 20, height: 20).accessibilityHidden(true)
                    Text(a).lineLimit(4).fixedSize(horizontal: false, vertical: true)
                    if let d = c.defaire { Trait(debout: true).frame(height: 18); Button(c.defaireNom ?? L("Annuler")) { c.annonce = nil; d() }.buttonStyle(.plain).fontWeight(.semibold) }
                }
                .font(.wb(size: 13.5)).foregroundStyle(Palette.encre).padding(.leading, 11).padding(.trailing, 16).padding(.vertical, 9).verre(21, plein: 0.8).frame(maxWidth: 560).padding(.horizontal, 16).padding(.top, c.fil == nil ? 8 : 58) // hors d'une discussion, la barre du haut est vide : elle s'y pose, sans couvrir le titre
                .id(a).transition(calme ? .opacity : .move(edge: .top).combined(with: .opacity).combined(with: .scale(scale: 0.6, anchor: .top)))
                .task(id: a) { AccessibilityNotification.Announcement(a).post(); try? await Task.sleep(for: .seconds(c.defaire == nil ? 5 : 12)); if !Task.isCancelled, c.annonce == a { c.annonce = nil } }
            }
        }
        .animation(calme ? .easeOut(duration: 0.15) : .spring(duration: 0.42, bounce: 0.22), value: c.annonce)
    }
}
/// La goutte bleue de Bob, un peu irrégulière, avec son reflet.
struct Goutte: View {
    var body: some View {
        UnevenRoundedRectangle(topLeadingRadius: 11.6, bottomLeadingRadius: 8, bottomTrailingRadius: 10.4, topTrailingRadius: 8.4, style: .continuous)
            .fill(LinearGradient(colors: [Palette.couleur(0x4d70ff), Palette.couleur(0x1f4bff), Palette.couleur(0x0d27e0)], startPoint: .topLeading, endPoint: .bottomTrailing))
            .overlay(alignment: .topLeading) { Circle().fill(.white.opacity(0.85)).frame(width: 3.6, height: 3.6).offset(x: 5, y: 4) }
    }
}
#endif
