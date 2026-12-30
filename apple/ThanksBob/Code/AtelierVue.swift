#if os(macOS)
import Atelier
import SwiftUI
import UniformTypeIdentifiers

/// Working Bob : les projets à gauche, la discussion au milieu, les fichiers à droite, le terminal en bas.
struct AtelierVue: View {
    @Environment(Chantier.self) private var c

    var body: some View {
        @Bindable var c = c
        HStack(spacing: 0) {
            if c.donnees.cote { Cote().frame(width: 250).verre(22).padding([.leading, .vertical], 8) }
            HSplitView {
                VStack(spacing: 0) {
                    if c.donnees.bas { VSplitView { centreHaut.frame(minHeight: 220, maxHeight: .infinity); PanneauBas().frame(minHeight: 140, idealHeight: 250, maxHeight: .infinity) } } else { centreHaut }
                }
                .frame(minWidth: 420, maxWidth: .infinity).ignoresSafeArea(.container, edges: .top)
                if c.donnees.droite && c.fil != nil || c.visitePanneau { PanneauDroit().repere(.panneau).ignoresSafeArea(.container, edges: .top).frame(minWidth: c.cotes.isEmpty ? 440 : 300, idealWidth: c.cotes.isEmpty ? 620 : 340, maxWidth: .infinity) }
            }
        }
        .environment(\.confort, c.aise).modifier(FenetresConfort())
        .sheet(item: $c.relecture) { RelectureVue(r: $0) }
        .sheet(item: $c.retour) { RetourVue(r: $0) }
        .sheet(isPresented: $c.concours) { ConcoursVue() }
        .sheet(isPresented: Binding { c.github.relier } set: { c.github.relier = $0 }) { RelierGitHub() }
        .sheet(isPresented: Binding { c.github.proposer } set: { c.github.proposer = $0 }) { ProposerVue() }
        .background { Decor(); Feux().accessibilityHidden(true) }.foregroundStyle(Palette.encre).tint(Palette.accent).preferredColorScheme(Palette.schema)
        .accessibilityHidden(c.visite != nil)
        .overlay { if let n = c.visite { VisiteVue(n: n) } }
        .ignoresSafeArea(.container, edges: .top).toolbar(removing: .title).toolbarBackgroundVisibility(.hidden, for: .windowToolbar)
        .overlay(alignment: .top) { if let a = c.annonce { HStack(spacing: 14) { Text(a); if let d = c.defaire { Button(L("Annuler")) { c.annonce = nil; d() }.buttonStyle(.plain).foregroundStyle(Palette.accent).bold() } }.foregroundStyle(Palette.encre).padding(.horizontal, 16).padding(.vertical, 11).verre(20).padding(.top, 58).task(id: a) { try? await Task.sleep(for: .seconds(c.defaire == nil ? 5 : 12)); if !Task.isCancelled, c.annonce == a { c.annonce = nil } } } }
        .sheet(item: $c.relier) { RelierVue(chez: $0) }
        .sheet(item: Binding { c.question } set: { if $0 == nil { c.repondre(false) } }) { q in
            VStack(alignment: .leading, spacing: 14) {
                Text(q.titre).font(.title3.bold())
                ScrollView { Text(q.dit).font(.system(size: 13, design: q.oui == L("Lancer") ? .monospaced : .default)).textSelection(.enabled).frame(maxWidth: .infinity, alignment: .leading) }.frame(maxHeight: 220).fixedSize(horizontal: false, vertical: true)
                // La touche Entrée ne valide pas : une commande se lit avant d'être lancée.
                HStack { Spacer(); Button(L("Annuler")) { c.repondre(false) }.buttonStyle(Second()).keyboardShortcut(.cancelAction); Button(q.oui, role: q.danger ? .destructive : nil) { c.repondre(true) }.buttonStyle(Premier()) }
            }
            .environment(\.surVerre, true).padding(22).frame(width: 440).foregroundStyle(Palette.encre).preferredColorScheme(Palette.schema)
        }
        .task { await c.relire() }
        .task { await c.serveurs.toutOuvrir() }
        .task { await c.surveiller() }
        .task { await c.chercherAbonnements() }
        .onReceive(NotificationCenter.default.publisher(for: NSApplication.didBecomeActiveNotification)) { _ in Task { await c.relire() } }
    }
    /// Le contenu défile sous la barre du haut.
    private var centreHaut: some View { centre.frame(maxWidth: .infinity, maxHeight: .infinity).modifier(AvecVoix()).safeAreaInset(edge: .top, spacing: 0) { Haut() }.scrollEdgeEffectStyle(.soft, for: .all) }
    @ViewBuilder private var centre: some View {
        switch c.page {
        case .accueil: AccueilWB()
        case .projets: ProjetsVue()
        case .github: GitHubVue()
        case .outils: OutilsVue()
        case .usage: Utilisation()
        case .reglages: VStack(alignment: .leading, spacing: 0) { Text(L("Réglages")).font(.system(size: 20, weight: .semibold)).padding(.top, 20).padding(.horizontal, 20); Reglages() }.frame(maxWidth: 720).frame(maxWidth: .infinity)
        case .fil:
            if let f = c.fil {
                HStack(spacing: 0) {
                    FilVue(fil: f).id(f.id)
                    ForEach(c.cotes.compactMap { id in c.donnees.fils.first { $0.id == id } }) { x in
                        Trait(debout: true)
                        VStack(spacing: 0) {
                            HStack { Text(x.titre).fontWeight(.semibold).lineLimit(1); Spacer(); Bouton("arrow.up.left.and.arrow.down.right", L("Mettre au premier plan")) { let a = f.id; c.cotes.removeAll { $0 == x.id }; c.aller(x.id); c.acote(a) }; Bouton("xmark", L("Fermer")) { c.cotes.removeAll { $0 == x.id } } }.font(.system(size: 13)).padding(.leading, 14).padding(.trailing, 8).frame(height: 38)
                            FilVue(fil: x)
                        }
                        .frame(minWidth: 240).id(x.id)
                    }
                }
            } else { AccueilWB() }
        }
    }
}

private struct Cote: View {
    @Environment(Chantier.self) private var c
    @State private var cherche = ""

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            HStack(spacing: 8) { Enseigne().frame(width: 148).padding(.leading, 8); Spacer(); Bouton("sidebar.left", L("Cacher le menu")) { c.donnees.cote = false } }.padding(.top, 38).padding(.bottom, 8)
            HStack { Image(systemName: "magnifyingglass").foregroundStyle(Palette.doux); TextField(L("Rechercher"), text: $cherche).textFieldStyle(.plain) }.font(.system(size: 13.5)).padding(.horizontal, 10).frame(height: 34).background(Palette.touche.opacity(0.7), in: .capsule).repere(.recherche).padding(.bottom, 4)
            LigneMenu("square.and.pencil", L("Nouveau travail"), choisie: c.page == .accueil) { c.accueillir() }
            LigneMenu("plus", L("Ouvrir un dossier")) { c.ouvrirDossier() }
            LigneMenu("folder", L("Projets"), choisie: c.page == .projets) { c.page = .projets }
            LigneMenu("arrow.triangle.pull", "GitHub", choisie: c.page == .github) { c.page = .github }
            LigneMenu("wrench.and.screwdriver", L("Outils de Bob"), choisie: c.page == .outils) { c.page = .outils }
            ScrollView {
                VStack(alignment: .leading, spacing: 2) {
                    ListeFils(cherche: cherche)
                }
            }
            Trait().padding(.vertical, 6)
            HStack(spacing: 4) {
                Bouton("gauge.with.dots.needle.33percent", L("Utilisation"), actif: c.page == .usage) { c.page = .usage }
                Bouton("gearshape", L("Réglages"), actif: c.page == .reglages) { c.page = .reglages }.keyboardShortcut(",", modifiers: .command)
                Spacer()
            }
        }
        .padding(.horizontal, 10).padding(.bottom, 10)
    }
}

private struct Haut: View {
    @Environment(Chantier.self) private var c
    var body: some View {
        HStack(spacing: 6) {
            if !c.donnees.cote { Bouton("sidebar.left", L("Montrer le menu")) { c.donnees.cote = true }.padding(3).verre(18).padding(.leading, 84) }
            if c.fil != nil, let p = c.projet { HStack(spacing: 6) { Text(p.nom).foregroundStyle(Palette.doux).lineLimit(1); Text(verbatim: "/").foregroundStyle(Palette.doux); Text(c.voile(c.fil?.titre ?? "")).fontWeight(.semibold).lineLimit(1) }.padding(.horizontal, 14).frame(height: 36).verre(18) }
            Spacer()
            HStack(spacing: 2) {
            Bouton("rectangle.bottomthird.inset.filled", L("Terminal"), actif: c.donnees.bas) { c.donnees.bas.toggle() }.keyboardShortcut("j", modifiers: .command).repere(.terminal)
            if c.fil != nil { Bouton("sidebar.right", L("Fichiers"), actif: c.donnees.droite) { c.donnees.droite.toggle() }.keyboardShortcut("b", modifiers: [.command, .option]) }
            }
            .padding(3).verre(18)
        }
        .font(.system(size: 13.5)).padding(.horizontal, 12).frame(height: 54).id(Palette.t.clair) // refait au changement clair ou sombre : le verre gardait l'ancien
    }
}

/// La page d'ouverture : Bob, sa phrase, le projet, et la demande.
private struct AccueilWB: View {
    @Environment(Chantier.self) private var c
    var body: some View {
        GeometryReader { g in
            ScrollView {
                VStack(spacing: 14) {
                    Mascotte(geste: .salut, cote: min(190, max(120, g.size.height * 0.28))).zIndex(1)
                    Text(PhrasesBob.dire(c.phrase)).font(.system(size: 26, weight: .bold)).multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true).frame(maxWidth: 560)
                    if c.ias.allSatisfy(\.surCeMac) {
                        HStack { ForEach([Fournisseur.anthropic, .openai, .google]) { f in Button { c.relier = f } label: { HStack { LogoIA(nom: f.famille, cote: 20); Text(L("Relier \(f.nom)")) } }.buttonStyle(Second()) }; Button(L("Autres…")) { c.relier = .mistral }.buttonStyle(Second()) }
                    }
                    VStack(alignment: .leading, spacing: 8) {
                        Menu {
                            ForEach(c.donnees.projets.reversed()) { p in Button(p.nom) { c.choisir(p.id) } }
                            Divider(); Button(L("Ouvrir un dossier")) { c.ouvrirDossier() }
                        } label: { Label(c.projet?.nom ?? L("Choisir un projet"), systemImage: "folder") }
                            .menuStyle(.button).buttonStyle(Second()).fixedSize().repere(.projet).padding(.leading, 24)
                        Saisie(fil: nil)
                    }
                    .padding(.top, 10)
                    HStack {
                        Button { c.ouvrirDossier() } label: { Label(L("Ouvrir un dossier"), systemImage: "folder.badge.plus") }.buttonStyle(Second())
                        Button { c.terminal() } label: { Label(L("Ouvrir un terminal"), systemImage: "terminal") }.buttonStyle(Second())
                        Button { c.page = .github } label: { Label(L("Ouvrir un dépôt GitHub"), systemImage: "arrow.triangle.pull") }.buttonStyle(Second())
                        if c.donnees.visiteVue != true { Button { c.visiter(0) } label: { Label(L("Visite guidée"), systemImage: "sparkles") }.buttonStyle(Second()) }
                    }
                }
                .frame(maxWidth: 760).padding(.vertical, 24).frame(maxWidth: .infinity, minHeight: g.size.height)
            }
        }
    }
}

private struct ProjetsVue: View {
    @Environment(Chantier.self) private var c
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                Text(L("Projets")).font(.title.bold())
                Text(L("Ouvrez le dossier d’un projet. Bob lit le code, le modifie et lance vos commandes, toujours avec votre accord.")).foregroundStyle(Palette.doux)
                HStack { Button(L("Ouvrir un dossier")) { c.ouvrirDossier() }.buttonStyle(Premier()); Button(L("Ouvrir un terminal")) { c.terminal() }.buttonStyle(Second()) }
                if !c.donnees.projets.isEmpty {
                    VStack(spacing: 0) {
                        ForEach(c.donnees.projets.reversed()) { p in
                            HStack {
                                Button { if let f = c.donnees.fils.last(where: { $0.projet == p.id && $0.essaiDe == nil }) { c.aller(f.id) } else { c.nouveau(p.id) } } label: { HStack(spacing: 12) { Image(systemName: "folder").foregroundStyle(Palette.doux); VStack(alignment: .leading, spacing: 2) { Text(p.nom).bold(); Text(p.chemin).font(.callout).foregroundStyle(Palette.doux).lineLimit(1).truncationMode(.middle) }; Spacer() }.contentShape(.rect) }.buttonStyle(.plain)
                                if p.copieDe != nil { Button(L("Retirer la copie")) { c.demander(L("Retirer cette copie de travail ?"), L("Son dossier disparaît du Mac. Sa branche reste dans le dépôt. Git refuse s’il y reste des modifications."), oui: L("Retirer"), danger: true) { if $0 { Task { await c.retirerCopie(p) } } } }.buttonStyle(Second()) }
                                Bouton("xmark", L("Retirer \(p.nom) de la liste")) { c.demander(L("Retirer \(p.nom) de la liste ?"), L("Ses discussions seront supprimées. Le dossier reste sur votre Mac."), oui: L("Retirer"), danger: true) { if $0 { c.oublier(p) } } }
                            }
                            .padding(12)
                            if p.id != c.donnees.projets.first?.id { Trait() }
                        }
                    }
                    .cadre()
                }
            }
            .frame(maxWidth: 760).padding(28).frame(maxWidth: .infinity)
        }
    }
}

struct FilVue: View {
    @Environment(Chantier.self) private var c
    let fil: Fil
    private var ici: Bool { c.occupe(fil.id) }

    var body: some View {
        VStack(spacing: 0) {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    if fil.messages.isEmpty { debut }
                    ForEach(fil.messages) { m in if m.deMoi { demande(m) } else { ReponseVue(fil: fil, m: m, derniere: m.id == fil.messages.last?.id) } }
                    if let k = c.cours[fil.id] { enCours(k) }
                }
                .frame(maxWidth: c.aise.largeur, alignment: .leading).padding(24).frame(maxWidth: .infinity)
            }
            .defaultScrollAnchor(.bottom)
            .safeAreaInset(edge: .bottom, spacing: 0) { VStack(spacing: 0) { // la discussion défile sous la zone de texte
            if !fil.attente.isEmpty, !ici {
                HStack { Button(L("Écrire dans les fichiers")) { Task { await c.accepter(fil.id) } }.buttonStyle(Premier()); Button(L("Tout annuler")) { c.refuser(fil.id) }.buttonStyle(Second()); Spacer(); Button(L("Relire")) { Task { await c.relirePassages(fil.id) } }.buttonStyle(Second()) }
                    .padding(10).verre(24).frame(maxWidth: c.aise.largeur).padding(.horizontal, 24).padding(.bottom, 8)
            }
            Saisie(fil: fil)
            } }
        }
    }
    private var debut: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(L("Que voulez-vous faire ?")).font(.title2.bold())
            ForEach(Saisie.modeles.prefix(3), id: \.0) { _, titre, texte in Button { c.envoyer(texte, dans: fil.id) } label: { Text(titre).frame(maxWidth: .infinity, alignment: .leading).padding(12).cadre().contentShape(.rect) }.buttonStyle(.plain) }
        }
    }
    private func demande(_ m: MessageCode) -> some View {
        VStack(alignment: .leading, spacing: 6) { Text(c.voile(m.texte)).textSelection(.enabled); if let n = m.nomPiece { Label(n, systemImage: "paperclip").font(.callout).foregroundStyle(Palette.doux) }; ForEach(m.images ?? [], id: \.self) { n in if let i = Images.lire(n).flatMap(NSImage.init(data:)) { Image(nsImage: i).resizable().scaledToFit().frame(maxWidth: 320, maxHeight: 220).clipShape(.rect(cornerRadius: 10, style: .continuous)).accessibilityLabel(L("Image jointe")) } } }
            .font(.system(size: 14 * c.aise.k)).padding(.horizontal, 13).padding(.vertical, 9).background(Palette.touche, in: .rect(cornerRadius: 18, style: .continuous)).frame(maxWidth: .infinity, alignment: .trailing).padding(.leading, 60)
            .overlay(alignment: .bottomTrailing) { if m.points != nil, !ici { Button { Task { await c.voirRetour(fil.id, m) } } label: { Label(L("Revenir ici"), systemImage: "arrow.uturn.backward").font(.system(size: 11.5)).foregroundStyle(Palette.doux).contentShape(.rect) }.buttonStyle(.plain).help(L("Remettre les fichiers comme avant ce message")).offset(y: 18) } }
    }
    private func enCours(_ k: Chantier.Cours) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 10) { Katana(); VStack(alignment: .leading, spacing: 2) { Text(L("Je réfléchis…")); if let p = k.prevu { Text(p.ia + (p.choix.map { " · Auto · " + Auto.niveaux[$0.n] } ?? "")).font(.callout).foregroundStyle(Palette.doux) } } }
            ForEach(Array(k.gestes.enumerated()), id: \.offset) { _, e in EtapeVue(e: e) }
            if !k.direct.isEmpty { TexteIA(t: k.direct) }
        }
    }
}

struct EtapeVue: View {
    let e: Etape
    private var dit: (String, String) { switch e.g { case .liste: ("list.bullet", L("Regarde les fichiers")); case .lu: ("doc.text", L("Lit le fichier")); case .cherche: ("magnifyingglass", L("Cherche")); case .ecrit: ("pencil", L("Modifie")); case .lance: ("chevron.left.forwardslash.chevron.right", L("Lance")); case .note: ("sparkle", "") } }
    var body: some View { HStack(alignment: .firstTextBaseline, spacing: 9) { Image(systemName: dit.0).font(.system(size: 11)).foregroundStyle(Palette.doux).frame(width: 16); if !dit.1.isEmpty { Text(dit.1).bold() }; Text(e.t).foregroundStyle(Palette.doux).lineLimit(e.g == .note ? 4 : 1).truncationMode(.middle) }.font(.system(size: 13)).accessibilityElement(children: .combine) }
}
/// Texte de l'IA : gras, italique et blocs de code.
struct TexteIA: View {
    let brut: String
    @Environment(\.confort) private var a
    init(t: String) { brut = t }
    private var t: String { a.diffusion == true ? Affiche.voiler(brut) : brut }
    /// Hors du code, les formules se lisent en signes.
    private static func riche(_ x: String) -> AttributedString { let y = Affiche.formules(x); return (try? AttributedString(markdown: y, options: .init(interpretedSyntax: .inlineOnlyPreservingWhitespace))) ?? AttributedString(y) }
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            ForEach(Array(t.components(separatedBy: "```").enumerated()), id: \.offset) { i, x in
                if i % 2 == 1 { ScrollView(.horizontal) { Text(x.drop { $0 != "\n" }.trimmingCharacters(in: .newlines)).font(.system(size: 12.5 * a.k, design: .monospaced)).padding(12) }.frame(maxWidth: .infinity, alignment: .leading).cadre(Palette.nuit) }
                else if !x.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { let y = x.trimmingCharacters(in: .whitespacesAndNewlines); Text(Self.riche(y)).font(.system(size: 14 * a.k, design: a.dessin)).lineSpacing(3) }
            }
        }
        .textSelection(.enabled)
    }
}

private struct ReponseVue: View {
    @Environment(Chantier.self) private var c
    let fil: Fil, m: MessageCode, derniere: Bool
    @State private var etapes = false
    @State private var ouvert: String?
    @State private var compte = false
    @State private var choix = false

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            if let e = m.etapes, !e.isEmpty { DisclosureGroup(isExpanded: $etapes) { VStack(alignment: .leading, spacing: 7) { ForEach(Array(e.enumerated()), id: \.offset) { _, x in EtapeVue(e: x) } }.frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 8) } label: { Text(L("\(String(e.count)) étapes")).foregroundStyle(Palette.doux).font(.system(size: 13)) } }
            if !m.texte.isEmpty { TexteIA(t: m.texte).foregroundStyle(m.panne == true ? Palette.rouge : Palette.encre) }
            ForEach(m.bilan ?? []) { b in
                VStack(spacing: 0) {
                    Button { ouvert = ouvert == b.p ? nil : b.p } label: { HStack { Image(systemName: ouvert == b.p ? "chevron.down" : "chevron.right").font(.system(size: 10)); Text(b.p).bold().lineLimit(1); Text("+\(b.d.plus) −\(b.d.moins)").foregroundStyle(Palette.doux); Spacer(); if b.retire == true { Text(L("Retiré")).foregroundStyle(Palette.rouge) } else if b.neuf { Text(L("nouveau")).foregroundStyle(Palette.vert) } }.font(.system(size: 13)).padding(11).contentShape(.rect) }.buttonStyle(.plain)
                    if ouvert == b.p { Trait(); DifferencesVue(d: b.d).padding(.vertical, 6) }
                }
                .cadre()
            }
            if let l = m.lot { LotVue(lot: l) }
            if m.plan == true, derniere, !c.occupe(fil.id) { Button(L("Réaliser ce plan")) { c.changer(fil.id) { $0.mode = nil }; c.envoyer(L("Réalisez ce plan."), dans: fil.id) }.buttonStyle(Premier()) }
            HStack(spacing: 8) {
                if m.suite == .ecrit { Text(L("Écrit dans les fichiers")).foregroundStyle(Palette.vert).lineLimit(1); if m.avant != nil { Button(L("Relire")) { Task { await c.relirePassages(fil.id, m) } }.buttonStyle(Second()); Button(L("Revenir en arrière")) { Task { await c.revenir(fil.id, m) } }.buttonStyle(Second()) } }
                if m.suite == .annule { Text(L("Modifications annulées")).foregroundStyle(Palette.doux) }
                if let x = m.modele { Button { choix = m.choix != nil } label: { HStack(spacing: 6) { LogoIA(nom: x, cote: 16); Text(x + (m.choix.map { " · Auto · " + Auto.niveaux[$0.n] } ?? "")).lineLimit(1) } }.buttonStyle(.plain).popover(isPresented: $choix) { if let k = m.choix { Text(Auto.dire(k.p)).padding(14).foregroundStyle(Palette.encre) } } }
                if let k = m.compte { Button(L("\(Chiffres.nombre(k.u.i + k.u.c + k.u.w + k.u.o)) tokens") + (k.dollars.map { $0 > 0 ? " · " + Chiffres.argent($0) : "" } ?? "")) { compte = true }.buttonStyle(.plain).lineLimit(1).fixedSize().popover(isPresented: $compte) { CompteVue(nom: m.modele ?? "", k: k) } }
                Spacer()
                if !m.texte.isEmpty { Bouton(Voix.commune.lue == m.id ? "stop.circle" : "speaker.wave.2", Voix.commune.lue == m.id ? L("Arrêter la lecture") : L("Lire à voix haute"), actif: Voix.commune.lue == m.id) { Voix.commune.lire(m.texte, m.id) } }
                Bouton("doc.on.doc", L("Copier")) { NSPasteboard.general.clearContents(); NSPasteboard.general.setString(m.texte, forType: .string) }
                if derniere, m.suite != .ecrit, m.lot == nil { Bouton("arrow.clockwise", c.auto ? L("Refaire avec une IA plus forte") : L("Refaire")) { c.refuser(fil.id); c.refaire(fil.id) } }
            }
            .font(.system(size: 12)).foregroundStyle(Palette.doux)
        }
    }
}

/// La zone de texte : « / » pour une demande toute prête, « @ » pour citer un fichier.
/// Quand la place manque, un bouton ne garde que son image.
private struct Serre: LabelStyle { let oui: Bool; func makeBody(configuration k: Configuration) -> some View { if oui { Label(k).labelStyle(.iconOnly) } else { Label(k).labelStyle(.titleAndIcon) } } }
private struct Saisie: View {
    @Environment(Chantier.self) private var c
    /// Vide à l'accueil : la demande ouvre alors une nouvelle discussion.
    let fil: Fil?
    @State private var texte = ""
    @State private var choixIA = false
    @State private var contexte = false
    @State private var fichier = false
    @State private var piece: (nom: String, texte: String)?
    @State private var images: [Data] = []
    /// La fin du texte, encore en train d'être dite : elle est remplacée au fur et à mesure.
    @State private var enCours = ""
    @FocusState private var ici: Bool
    @State private var copie = false
    @State private var nomCopie = ""
    /// Le projet de cette discussion, même quand elle est montrée à côté.
    private var projet: Projet? { fil.flatMap { f in c.donnees.projets.first { $0.id == f.projet } } ?? c.projet }
    private var mode: Mode { fil == nil ? c.modeNeuf : fil?.mode ?? .agent }
    private func poser(_ m: Mode) { if let fil { c.changer(fil.id) { $0.mode = m == .agent ? nil : m } } else { c.modeNeuf = m } }
    private var autres: [UUID] { fil == nil ? c.plusNeuf : fil?.plus ?? [] }
    private func basculer(_ id: UUID) {
        var l = autres; if l.contains(id) { l.removeAll { $0 == id } } else if l.count < 6 { l.append(id) }
        if let fil { c.changer(fil.id) { $0.plus = l.isEmpty ? nil : l }; Task { await c.relire() } } else { c.plusNeuf = l }
    }

    /// Ce que la personne veut qu'une relecture regarde.
    static var revue: String { Alerte.commune.chantier?.revue ?? "" }
    static var modeles: [(String, String, String)] { [
        ("expliquer", L("Explique ce projet"), L("Explique ce projet : à quoi il sert, comment il est rangé et par où commencer.")),
        ("revue", L("Relit le code et signale les problèmes"), L("Relis le code et dis ce qui peut poser problème, du plus grave au moins grave. Ne modifie rien.") + revue),
        ("tester", L("Écrit des essais"), L("Écris des essais pour ")),
        ("corriger", L("Cherche et corrige une erreur"), L("Cherche l’erreur suivante, trouve sa cause et corrige-la : ")),
        ("nettoyer", L("Simplifie sans rien changer"), L("Simplifie ce code sans changer ce qu’il fait : ")),
    ] }
    private var mot: Substring { texte.split(omittingEmptySubsequences: false) { $0 == " " || $0 == "\n" }.last ?? "" }
    private var propose: [(String, String, () -> Void)] {
        if texte.hasPrefix("/"), !texte.contains(" ") { return Self.modeles.filter { ("/" + $0.0).hasPrefix(texte.lowercased()) }.map { m in ("/" + m.0, m.1, { texte = m.2 }) } }
        guard mot.hasPrefix("@"), !mot.contains("`") else { return [] }
        let q = mot.dropFirst().lowercased(), l = c.fichiers.map(\.p).filter { q.isEmpty || $0.lowercased().contains(q) }
        if l.count == 1, l[0].lowercased() == q || "@" + q == l[0].lowercased() { return [] }
        return l.sorted { $0.count < $1.count }.prefix(7).map { p in ("@" + (p as NSString).lastPathComponent, p, { texte = String(texte.dropLast(mot.count)) + (p.hasPrefix("@") ? p : "@" + p) + " " }) }
    }

    var body: some View {
        VStack(spacing: 6) {
            if !propose.isEmpty { VStack(spacing: 0) { ForEach(Array(propose.enumerated()), id: \.offset) { _, x in LigneMenu("", x.0, action: { x.2(); ici = true }) { Text(x.1).foregroundStyle(Palette.doux).lineLimit(1) } } }.padding(6).verre(18) }
            if let fil, let l = fil.suite, !l.isEmpty {
                VStack(spacing: 4) { ForEach(Array(l.enumerated()), id: \.offset) { i, t in HStack { Image(systemName: "clock").foregroundStyle(Palette.doux); Text(t).lineLimit(1); Spacer(); Text(L("Attend son tour")).foregroundStyle(Palette.doux); Bouton("xmark", L("Retirer cette demande")) { c.changer(fil.id) { if $0.suite?.indices.contains(i) == true { $0.suite?.remove(at: i) } } } } } }.font(.system(size: 12.5)).padding(.horizontal, 12).padding(.vertical, 4).verre(18)
            }
            if let fil, texte.isEmpty, !c.occupe(fil.id), let p = c.proposees[fil.id] {
                HStack(spacing: 4) { Button { texte = p; c.proposees[fil.id] = nil; ici = true } label: { Label(p, systemImage: "sparkles").lineLimit(1) }.buttonStyle(Second()).help(L("Reprendre cette demande proposée")); Bouton("xmark", L("Fermer")) { c.proposees[fil.id] = nil }; Spacer() }
            }
            VStack(alignment: .leading, spacing: 8) {
                if !autres.isEmpty { HStack(spacing: 6) { ForEach(autres, id: \.self) { id in if let p = c.donnees.projets.first(where: { $0.id == id }) { HStack(spacing: 2) { Label(p.nom, systemImage: "shippingbox"); Bouton("xmark", L("Retirer \(p.nom)")) { basculer(id) } }.padding(.leading, 10).background(Palette.touche, in: .capsule) } } }.font(.callout) }
                if let p = piece { HStack { Label(p.nom, systemImage: "paperclip"); Bouton("xmark", L("Retirer \(p.nom)")) { piece = nil } }.font(.callout).foregroundStyle(Palette.doux) }
                if !images.isEmpty { HStack { ForEach(Array(images.enumerated()), id: \.offset) { i, d in if let n = NSImage(data: d) { Image(nsImage: n).resizable().scaledToFill().frame(width: 64, height: 48).clipShape(.rect(cornerRadius: 8, style: .continuous)).overlay(alignment: .topTrailing) { Bouton("xmark.circle.fill", L("Retirer l’image")) { images.remove(at: i) }.scaleEffect(0.8).offset(x: 8, y: -8) } } } } }
                TextField(L("Poser une question"), text: $texte, axis: .vertical).textFieldStyle(.plain).font(.system(size: 14)).lineLimit(1...10).focused($ici)
                    .onKeyPress(.tab, phases: .down) { k in guard k.modifiers.contains(.shift) else { return .ignored }; poser(mode.suivant); return .handled }
                    .onKeyPress(.return, phases: .down) { k in
                        if k.modifiers.contains(.shift) || k.modifiers.contains(.option) { return .ignored }
                        if let p = propose.first { p.2() } else { envoyer() }; return .handled
                    }
                HStack {
                    Menu {
                        Button(L("Un document ou une image")) { fichier = true }
                        Button(L("L’image copiée")) { if let i = NSImage(pasteboard: .general), let d = Images.reduire(i) { images.append(d) } }.disabled(!NSPasteboard.general.canReadObject(forClasses: [NSImage.self], options: nil) || images.count > 5)
                        Button(L("Une capture d’écran")) { Task { await c.capturer() } }
                        if let l = c.aise.flux, !l.isEmpty { Menu(L("Une suite d’étapes")) { ForEach(l) { x in Button(x.nom) { c.derouler(x) } } } }
                        let l = c.donnees.projets.reversed().filter { $0.id != projet?.id }
                        if !l.isEmpty { Menu(L("Un autre dépôt")) { ForEach(l) { p in Button { basculer(p.id) } label: { if autres.contains(p.id) { Label(p.nom, systemImage: "checkmark") } else { Text(p.nom) } } } } }
                        Divider()
                        Button(L("La même demande à plusieurs IA")) { c.concours = true }.disabled(c.projet == nil || c.occupe(fil?.id))
                    } label: { Label(L("Ajouter"), systemImage: "plus").labelStyle(Serre(oui: !c.cotes.isEmpty)) }.menuStyle(.button).buttonStyle(Second()).menuIndicator(.hidden).fixedSize().repere(.ajouter)
                    Menu { ForEach(Mode.allCases, id: \.self) { m in Button { poser(m) } label: { Label(m.dit, systemImage: m.image) } } } label: { Label(mode.nom, systemImage: mode.image).labelStyle(Serre(oui: !c.cotes.isEmpty)) }.menuStyle(.button).buttonStyle(Second()).fixedSize().help(L("Mode suivant : ⇧ Tab"))
                    Spacer()
                    // La barre de voix a déjà le micro.
                    if c.donnees.voix?.barre == false, fil?.id == c.fil?.id { let y = Voix.commune.moment == .yap; Bouton(y ? "mic.fill" : "mic", y ? L("J’ai fini") : L("Parler sans s’arrêter"), actif: y) { Voix.commune.dicter() } }
                    Button { if c.ias.isEmpty { c.relier = .anthropic } else { choixIA = true } } label: {
                        HStack(spacing: 7) {
                            if c.auto { Image(systemName: "wand.and.sparkles"); Text(L("Auto")) } else if let x = c.ia { LogoIA(nom: x.nom, cote: 22); if c.cotes.isEmpty { Text(x.nom) }; if c.cotes.isEmpty, let a = x.api, !Prix.efforts(a).isEmpty { Text(c.effort(x).nom).foregroundStyle(Palette.doux) } } else { Text(L("Choisir une IA")) }
                        }
                        .contentShape(.rect).accessibilityLabel(c.auto ? L("Auto") : c.ia?.nom ?? L("Choisir une IA"))
                    }
                    .buttonStyle(.plain).font(.system(size: 13.5, weight: .medium)).keyboardShortcut("m", modifiers: [.command, .shift]).repere(.ia)
                    .popover(isPresented: $choixIA, arrowEdge: .top) { ChoixIA { choixIA = false } }
                    if let fil, c.occupe(fil.id) { Button { c.arreter(fil.id) } label: { Image(systemName: "stop.fill").accessibilityLabel(L("Arrêter")) }.buttonStyle(Premier()).keyboardShortcut(.cancelAction) }
                    if !c.occupe(fil?.id) || !texte.isEmpty { Button(action: envoyer) { Image(systemName: "arrow.up").accessibilityLabel(L("Envoyer")) }.buttonStyle(Premier()).disabled(texte.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty) }
                }
            }
            .padding(14).verre(24).repere(.saisie)
            HStack(spacing: 14) {
                if let g = c.git, let p = projet, p.id == c.projet?.id {
                    Menu {
                        Button(L("Voir les modifications")) { c.donnees.droite = true; c.volet = .modifications }.disabled(c.fil == nil)
                        Button(L("Travailler dans une copie…")) { nomCopie = c.aise.prefixe ?? ""; copie = true }
                    } label: { Label(g.branche.isEmpty ? "?" : g.branche, systemImage: "arrow.triangle.branch") }.menuStyle(.button).menuIndicator(.hidden).fixedSize()
                        .alert(L("Travailler dans une copie"), isPresented: $copie) { TextField(L("Nom de la branche"), text: $nomCopie); Button(L("Annuler"), role: .cancel) {}; Button(L("Créer")) { let b = nomCopie; Task { await c.copie(de: p, branche: b) } } } message: { Text(L("Bob travaille sur une nouvelle branche, dans un dossier voisin. Votre dossier ne bouge pas.")) }
                }
                if let p = projet {
                    Button { if p.direct { c.changerProjet(p.id) { $0.direct = false } } else { c.demander(L("Laisser Bob écrire directement ?"), L("Il modifiera les fichiers de \(p.nom) sans vous demander. Vous pourrez revenir en arrière. Les commandes demandent toujours votre accord."), oui: L("Autoriser")) { if $0 { c.changerProjet(p.id) { $0.direct = true } } } } }
                        label: { Label(p.direct ? L("Écrit directement") : L("Demande avant d’écrire"), systemImage: p.direct ? "bolt" : "lock") }.disabled(c.occupe(fil?.id)).repere(.accord)
                } else { Label(L("Demande avant d’écrire"), systemImage: "lock").repere(.accord) }
                Spacer()
                if let fil { Button { contexte = true } label: { let r = fil.contexte.map { Double($0.pris) / Double($0.max) } ?? 0; Label(r < 0.01 ? "< 1 %" : r.formatted(.percent.precision(.fractionLength(0))), systemImage: "circle.dotted") }.help(L("Contexte")).popover(isPresented: $contexte) { ContexteVue(fil: fil) } }
            }
            .buttonStyle(.plain).font(.system(size: 12)).foregroundStyle(Palette.doux).lineLimit(1)
        }
        .frame(maxWidth: fil == nil ? 760 : c.aise.largeur).padding(.horizontal, c.cotes.isEmpty || fil == nil ? 24 : 10).padding(.bottom, 14)
        // La discussion s'efface sous la dernière ligne : elle reste lisible.
        .background(alignment: .bottom) { if fil != nil { LinearGradient(colors: [Palette.fond.opacity(0), Palette.fond.opacity(0.96)], startPoint: .top, endPoint: .init(x: 0.5, y: 0.45)).frame(height: 62).allowsHitTesting(false) } }
        .onAppear { if fil == nil || fil?.id == c.fil?.id { ici = true } }
        .onReceive(NotificationCenter.default.publisher(for: .dicte)) { n in if fil?.id == c.fil?.id, let d = n.object as? Voix.Dit { dicter(d) } }
        .onReceive(NotificationCenter.default.publisher(for: .ecrit)) { n in
            guard fil?.id == c.fil?.id, let o = n.object as? String else { return }
            switch o { case "envoie": if texte.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { c.annonce = L("Il n’y a rien à envoyer.") } else { envoyer() }; case "ia": choixIA = true; default: texte = "" }
        }
        .onReceive(NotificationCenter.default.publisher(for: .joindre)) { n in if fil?.id == c.fil?.id, let j = n.object as? Jointe { if let t = j.texte { piece = (j.nom, [piece?.texte, t].compactMap { $0 }.joined(separator: "\n\n")) }; if let d = j.image, images.count < 6 { images.append(d) }; ici = true } }
        .onDrop(of: [.image], isTargeted: nil) { l in for p in l { _ = p.loadDataRepresentation(for: .image) { d, _ in if let d { Task { @MainActor in if let i = NSImage(data: d), let r = Images.reduire(i), images.count < 6 { images.append(r) } } } } }; return !l.isEmpty }
        .onReceive(NotificationCenter.default.publisher(for: .reprendre)) { n in if texte.isEmpty, fil?.id == c.fil?.id, let t = n.object as? String { texte = t } }
        .onReceive(NotificationCenter.default.publisher(for: .citer)) { n in if fil?.id == c.fil?.id, let p = n.object as? String { texte += (texte.isEmpty || texte.hasSuffix(" ") ? "" : " ") + (p.hasPrefix("@") ? "\(p) " : "@\(p) "); ici = true } }
        .fileImporter(isPresented: $fichier, allowedContentTypes: Document.types + [.sourceCode, .json, .text]) { r in
            guard let u = try? r.get() else { return }
            guard !Depot.secret(u.lastPathComponent) else { c.annonce = L("Ce fichier peut contenir un mot de passe : il n’est jamais montré à une IA."); return }
            if UTType(filenameExtension: u.pathExtension)?.conforms(to: .image) == true, c.auto || c.ia?.chez?.voit == true { let a = u.startAccessingSecurityScopedResource(); defer { if a { u.stopAccessingSecurityScopedResource() } }; if let i = NSImage(contentsOf: u), let d = Images.reduire(i) { images.append(d) }; return }
            Task { if let t = await Document.lire(u) { piece = (u.lastPathComponent, String(t.prefix(200_000))) } else { c.annonce = L("Aucun texte trouvé dans ce document") } }
        }
    }
    /// Ce qui est dit arrive au bout de ce qui est déjà écrit. Rien ne part : la personne relit et envoie.
    private func dicter(_ d: Voix.Dit) {
        if !enCours.isEmpty, texte.hasSuffix(enCours) { texte.removeLast(enCours.count) }; enCours = ""
        guard !d.texte.isEmpty else { return }; let n = (texte.isEmpty || texte.last?.isWhitespace == true ? "" : " ") + d.texte; texte += n; if !d.fini { enCours = n }
    }
    private func envoyer() {
        let t = texte.trimmingCharacters(in: .whitespacesAndNewlines); guard !t.isEmpty else { return }
        guard !c.ias.isEmpty else { c.relier = .anthropic; return }
        if fil == nil { let pret = c.projet != nil; c.commencer(t, piece: piece?.texte, nomPiece: piece?.nom, images: images); if !pret { return } } else { c.envoyer(t, piece: piece?.texte, nomPiece: piece?.nom, images: images, dans: fil?.id) }
        texte = ""; enCours = ""; piece = nil; images = []
    }
}
#endif
