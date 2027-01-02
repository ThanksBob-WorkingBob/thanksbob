#if os(macOS)
import Atelier
import SwiftUI
import UniformTypeIdentifiers
import WebKit

/// Working Bob : les projets à gauche, la discussion au milieu, les fichiers à droite, le terminal en bas.
struct AtelierVue: View {
    @Environment(Chantier.self) private var c

    var body: some View {
        @Bindable var c = c
        GeometryReader { g in
            let menu = c.donnees.cote ? min(420, max(200, c.aise.tailles?.menu ?? 250)) : 0, reste = g.size.width - menu - 8, panneau = c.donnees.droite && c.fil != nil || c.visitePanneau, droite = largeurDroite(reste), bas = min(max(140, c.aise.tailles?.bas ?? 250), max(140, g.size.height - 240))
            HStack(spacing: 0) {
                if c.donnees.cote {
                    Cote().frame(width: menu).verre(22).padding([.leading, .vertical], 8)
                    Poignee(taille: menu, sens: 1, nom: L("Largeur du menu")) { c.aise.tailles = avec { $0.menu = min(420, max(200, $1)) }($0) }.padding(.leading, -3).padding(.trailing, -5).zIndex(2)
                }
                if panneau, c.aise.ide == true { panneauDroit(droite, reste, inverse: true) }
                milieu(g, bas).frame(width: panneau ? max(240, reste - droite - 2) : nil, alignment: .leading).environment(\.etroit, (panneau ? reste - droite : reste) / Double(c.cotes.isEmpty ? 1 : 2) < 620)
                if panneau, c.aise.ide != true { panneauDroit(droite, reste, inverse: false) }
            }
            // Dans une petite fenêtre, deux discussions prennent la place du panneau. Il se rouvre d'un clic.
            .onChange(of: c.cotes.isEmpty) { if !c.cotes.isEmpty, reste < 1080 { c.donnees.droite = false; c.grand = false } }
        }
        .modifier(FenetresConfort()).navigationTitle(c.aise.titrefil == true ? c.fil?.titre ?? "Working Bob" : "Working Bob")
        .sheet(item: $c.feuilleClasseur) { FeuillesClasseur(f: $0) }.sheet(isPresented: $c.rejoindre) { RejoindreVue() }
        .sheet(item: $c.feuilleSkill) { FeuillesSkill(f: $0) }
        .sheet(item: $c.relecture) { RelectureVue(r: $0) }
        .sheet(item: $c.retour) { RetourVue(r: $0) }
        .sheet(isPresented: $c.concours) { ConcoursVue() }
        .sheet(isPresented: $c.choixCotes) { CotesVue() }
        .sheet(isPresented: Binding { c.compare != nil } set: { if !$0 { c.compare = nil } }) { if let i = c.compare { ComparerVue(id: i) } }
        .sheet(item: $c.partageDe) { PartagerFil(f: $0) }
        .sheet(isPresented: Binding { c.github.relier } set: { c.github.relier = $0 }) { RelierGitHub() }
        .sheet(item: Binding { c.github.envoi_ } set: { c.github.envoi_ = $0 }) { EnregistrerGitHub(e: $0) }
        .sheet(isPresented: Binding { c.github.proposer } set: { c.github.proposer = $0 }) { ProposerVue() }
        .background { Decor(); Feux().accessibilityHidden(true) }.foregroundStyle(Palette.encre).tint(Palette.accent).preferredColorScheme(Palette.schema)
        .overlay(alignment: .bottomTrailing) { ApercuFlottant() }.overlay(alignment: .bottom) { FilmVue() }
        .accessibilityHidden(c.visite != nil)
        .overlay { if let n = c.visite { VisiteVue(n: n, neuves: c.visiteNeuve) } }
        .ignoresSafeArea(.container, edges: .top).toolbar(removing: .title).toolbarBackgroundVisibility(.hidden, for: .windowToolbar)
        .sheet(item: $c.relier) { RelierVue(chez: $0) }
        .sheet(item: Binding { c.question.flatMap { $0.carte ? nil : $0 } } set: { if $0 == nil { c.repondre(false) } }) { q in
            VStack(alignment: .leading, spacing: 14) {
                Text(q.titre).font(.title3.bold())
                ScrollView { Text(q.dit).font(.wb(size: 13, design: q.oui == L("Lancer") ? .monospaced : .default)).textSelection(.enabled).frame(maxWidth: .infinity, alignment: .leading) }.frame(maxHeight: 220).fixedSize(horizontal: false, vertical: true)
                // La touche Entrée ne valide pas : une commande se lit avant d'être lancée.
                HStack { Spacer(); Button(L("Annuler")) { c.repondre(false) }.buttonStyle(Second()).keyboardShortcut(.cancelAction); if let t = q.toujours { Button(t.0) { t.1() }.buttonStyle(Second()) }; Button(q.oui, role: q.danger ? .destructive : nil) { c.repondre(true) }.buttonStyle(Premier()) }
            }
            .environment(\.surVerre, true).padding(22).frame(width: 440).foregroundStyle(Palette.encre).preferredColorScheme(Palette.schema)
        }
        .environment(\.confort, c.aise)
        .environment(\.openURL, OpenURLAction { c.ouvrirDemande($0) ? .handled : .systemAction })
        .task { await c.relire() }
        .task { c.vivre() }
        .onOpenURL { c.ouvrirLien($0) }
        .sheet(item: Binding { c.ecart.map { Ecart(id: $0) } } set: { c.ecart = $0?.id }) { x in
            Feuille(L("\((x.id as NSString).lastPathComponent) a changé ailleurs"), large: 460) { Text(L("Un autre programme a modifié ce fichier pendant que vous l’écriviez.")) } bas: {
                Button(L("Prendre l’autre")) { Task { await c.trancher(x.id, garder: false) } }.buttonStyle(Second()); Button(L("Garder ma version")) { Task { await c.trancher(x.id, garder: true) } }.buttonStyle(Premier())
            }
        }
        .sheet(isPresented: Binding { c.signe != nil } set: { if !$0 { c.signe = nil } }) { SignerVue() }
        .sheet(isPresented: $c.sens) { SensVue() }.sheet(isPresented: $c.listeFautes) { FautesVue() }
        .sheet(isPresented: $c.copiesVues) { CopiesVue() }
        .sheet(item: $c.pause) { PauseVue(p: $0) }
        .onReceive(NotificationCenter.default.publisher(for: NSApplication.didBecomeActiveNotification)) { _ in Task { await c.relire() } }
    }
    private func milieu(_ g: GeometryProxy, _ bas: Double) -> some View {
        VStack(spacing: 0) {
            centreHaut.frame(maxHeight: .infinity)
            if c.donnees.bas {
                Poignee(debout: false, taille: bas, sens: -1, nom: L("Hauteur du terminal")) { c.aise.tailles = avec { $0.bas = max(140, $1) }($0) }.padding(.vertical, -4).zIndex(2)
                // Il se fait plus bas le temps d'un accord dans une petite fenêtre, et sous le schéma d'un flux : la carte reste entière, le schéma se voit.
                let flux = c.page == .agents && c.feuilleAgent?.flux != nil
                PanneauBas().frame(height: c.question?.carte == true || flux ? min(bas, max(110, g.size.height - (flux ? 660 : 570))) : bas)
            }
        }
        .overlay(alignment: .top) { AnnonceVue() }
        // Hors d'une discussion, la demande d'accord se pose en bas de la page.
        .overlay(alignment: .bottom) { if c.fil == nil, let q = c.question, q.carte { CarteAccord(q: q).frame(maxWidth: 720).padding(20) } }
        .frame(maxWidth: .infinity).ignoresSafeArea(.container, edges: .top)
    }
    /// Le panneau de droite et sa poignée. Avec l'éditeur au milieu, il passe à gauche de la discussion.
    @ViewBuilder private func panneauDroit(_ droite: Double, _ reste: Double, inverse: Bool) -> some View {
        let p = PanneauDroit().repere(.panneau).ignoresSafeArea(.container, edges: .top).frame(width: droite)
        let t = Poignee(taille: droite, sens: inverse ? 1 : -1, nom: L("Largeur du panneau de droite")) { v in
            c.grand = false; let w = max(300, min(v, reste - 430))
            if c.aise.panfil == "1", let f = c.fil { c.changer(f.id) { $0.droite = w } } else { c.aise.tailles = avec { $0.droite = $1 }(w) }
        }
        .padding(.horizontal, -3).zIndex(2)
        if inverse { p; t } else { t; p }
    }
    private func avec(_ f: @escaping (inout Confort.Tailles, Double) -> Void) -> (Double) -> Confort.Tailles { { v in var t = c.aise.tailles ?? .init(); f(&t, v); return t } }
    /// Le panneau de droite : ce que la personne a tiré, sinon le réglage. Il laisse toujours de la place à la discussion.
    private func largeurDroite(_ reste: Double) -> Double {
        if c.grand { return max(300, reste - 430) }
        let a = c.aise, voulu = (a.panfil == "1" ? c.fil?.droite : nil) ?? a.tailles?.droite ?? (a.pd == "etroit" ? 440 : a.pd == "large" ? 780 : a.ide == true ? max(600, reste * 0.6) : 600)
        return max(300, min(c.cotes.isEmpty ? voulu : min(voulu, 440), reste - (c.cotes.isEmpty ? 430 : 780)))
    }
    /// Le contenu défile sous la barre du haut.
    private var centreHaut: some View { centre.frame(maxWidth: .infinity, maxHeight: .infinity).modifier(AvecVoix()).safeAreaInset(edge: .top, spacing: 0) { Haut() }.scrollEdgeEffectStyle(.soft, for: .all) }
    @ViewBuilder private var centre: some View {
        switch c.page {
        case .accueil: AccueilWB()
        case .classeur(let id): if let k = c.classeur(id) { ClasseurVue(k: k).id(id) } else { AccueilWB() }
        case .projets: ProjetsVue()
        case .github: GitHubVue()
        case .applications: ApplicationsVue()
        case .outils: OutilsVue()
        case .usage: Utilisation()
        case .agents: PageAgents()
        case .reglages: ReglagesWB(c: c)
        case .fil:
            if let f = c.fil {
                // Deux : l'une à côté de l'autre. Trois ou quatre : sur deux rangs, pour rester lisibles.
                let l = c.cotes.compactMap { c.filDe($0) }
                VStack(spacing: 0) {
                    HStack(spacing: 0) { FilVue(fil: f).id(f.id); if let x = l.first { Trait(debout: true); tuile(x, f) } }
                    if l.count > 1 { Trait(); HStack(spacing: 0) { tuile(l[1], f); if l.count > 2 { Trait(debout: true); tuile(l[2], f) } } }
                }
            } else { AccueilWB() }
        }
    }
    /// Une discussion à côté : son nom, son IA, et ses boutons.
    private func tuile(_ x: Fil, _ f: Fil) -> some View {
        VStack(spacing: 0) {
            HStack(spacing: 4) {
                VStack(alignment: .leading, spacing: 1) { Text(c.voile(x.titre)).fontWeight(.semibold).lineLimit(1); Text([c.projet(x.projet)?.nom, (c.ia(x.modele) ?? c.ia)?.nom].compactMap { $0 }.joined(separator: " · ")).font(.wb(size: 11)).foregroundStyle(Palette.doux).lineLimit(1) }; Spacer()
                if c.occupe(x.id) { Bouton("stop.fill", L("Arrêter")) { c.arreter(x.id) } }
                Bouton("arrow.up.left.and.arrow.down.right", L("Mettre au premier plan")) { let a = f.id; c.cotes.removeAll { $0 == x.id }; c.aller(x.id); c.acote(a) }; Bouton("xmark", L("Fermer")) { c.cotes.removeAll { $0 == x.id } }
            }.font(.wb(size: 13)).padding(.leading, 14).padding(.trailing, 8).frame(height: 42)
            FilVue(fil: x)
        }
        .frame(minWidth: 240).id(x.id)
    }
}

private struct Cote: View {
    @Environment(Chantier.self) private var c
    @State private var cherche = ""

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            HStack(spacing: 8) { Enseigne().frame(width: 148, height: 23).padding(.leading, 8); Spacer(); Bouton("sidebar.left", L("Cacher le menu")) { c.donnees.cote = false } }.padding(.top, 38).padding(.bottom, 8)
            // En haut, trois choses en mots ; en bas, une ligne de logos (le choix du propriétaire).
            let non = c.aise.sansnav ?? [], touche = Raccourci.tous.first { $0.id == "palette" }.map(c.touches) ?? ""
            if !non.contains("home") { LigneMenu("square.and.pencil", L("Nouvelle discussion"), choisie: c.page == .accueil) { if let k = c.portee { Task { await c.nouvelleDans(k.id) } } else { c.accueillir() } } }
            HStack(spacing: 10) {
                Image(systemName: "magnifyingglass").foregroundStyle(Palette.doux).frame(width: 18); TextField(L("Rechercher"), text: $cherche).textFieldStyle(.plain).vise("menu")
                if cherche.isEmpty, !touche.isEmpty { Text(Touches.ecrit(touche)).font(.wb(size: 12)).foregroundStyle(Palette.doux).accessibilityHidden(true) }
            }
            .font(.wb(size: 13.5)).padding(.horizontal, 10).frame(height: 34).repere(.recherche)
            if !non.contains("agents") { LigneMenu("clock", L("Agents"), choisie: c.page == .agents) { c.listeAgents = true }.repere(.agents) }
            if cherche.trimmingCharacters(in: .whitespaces).isEmpty { TeteMenu().padding(.top, 8) }
            ScrollView { VStack(alignment: .leading, spacing: 2) { ListeFils(cherche: cherche) } }
            BasMenu().padding(.top, 6)
        }
        .padding(.horizontal, 10).padding(.bottom, 10)
    }
}

private struct Haut: View {
    @Environment(Chantier.self) private var c
    var body: some View {
        @Bindable var c = c
        HStack(spacing: 6) {
            if !c.donnees.cote { Bouton("sidebar.left", L("Montrer le menu")) { c.donnees.cote = true }.padding(3).verre(18).padding(.leading, 84) }
            if let f = c.fil, let p = c.projet { HStack(spacing: 6) { PuceClasseur(fil: f).buttonStyle(.plain); if c.classeur(f.classeur) != nil { Text(verbatim: "/").foregroundStyle(Palette.doux) }; Text(p.nom).foregroundStyle(Palette.doux).lineLimit(1); Text(verbatim: "/").foregroundStyle(Palette.doux); Text(c.voile(c.fil?.titre ?? "")).fontWeight(.semibold).lineLimit(1) }.padding(.horizontal, 14).frame(height: 36).verre(18, plein: 0.35) }
            Spacer()
            HStack(spacing: 2) {
            Bouton("rectangle.bottomthird.inset.filled", L("Terminal"), actif: c.donnees.bas) { c.donnees.bas.toggle() }.repere(.terminal)
            if let f = c.fil { EpinglesBouton(fil: f) }
            if let f = c.fil { Bouton("info.circle", L("Détails"), actif: c.details) { c.details.toggle() }.popover(isPresented: $c.details, arrowEdge: .bottom) { DetailsVue(fil: f) { c.details = false } } }
            if c.fil != nil { Bouton("sidebar.right", L("Fichiers"), actif: c.donnees.droite) { c.donnees.droite.toggle() } }
            }
            .padding(3).verre(18)
        }
        .font(.wb(size: 13.5)).padding(.horizontal, 12).frame(height: 54).id(Palette.t.clair) // refait au changement clair ou sombre : le verre gardait l'ancien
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
                    Text(PhrasesBob.dire(c.phrase)).font(.wb(size: 26, weight: .bold)).multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true).frame(maxWidth: 560)
                    if c.ias.allSatisfy(\.surCeMac) {
                        Lignes { ForEach([Fournisseur.anthropic, .openai, .google]) { f in Button { c.relier = f } label: { HStack { LogoIA(nom: f.famille, cote: 20); Text(L("Relier \(f.nom)")) } }.buttonStyle(Second()) }; Button(L("Autres…")) { c.relier = .mistral }.buttonStyle(Second()) }
                    }
                    VStack(alignment: .leading, spacing: 8) {
                        HStack(spacing: 8) {
                            Menu {
                                ForEach(c.donnees.projets.reversed()) { p in Button(p.nom) { c.choisir(p.id) } }
                                Divider(); Button(L("Ouvrir un dossier")) { c.ouvrirDossier() }; Button(L("Sans dépôt")) { Task { if let p = await c.lieuSans() { let k = c.classeurNeuf; c.choisir(p); c.classeurNeuf = k } } }
                            } label: { Label(c.projet?.nom ?? L("Choisir un dépôt"), systemImage: c.projet?.image ?? "shippingbox") }
                                .menuStyle(.button).buttonStyle(Second()).fixedSize().repere(.projet)
                            PuceClasseur(fil: nil).buttonStyle(Second())
                            if c.classeurNeuf != nil { Bouton("xmark", L("Sans classeur")) { c.prendreClasseur(nil) } }
                        }
                        .padding(.leading, 24)
                        Saisie(fil: nil)
                    }
                    .padding(.top, 10)
                    Lignes {
                        Button { c.ouvrirDossier() } label: { Label(L("Ouvrir un dossier"), systemImage: "folder.badge.plus") }.buttonStyle(Second())
                        Button { c.terminal() } label: { Label(L("Ouvrir un terminal"), systemImage: "terminal") }.buttonStyle(Second())
                        Button { c.page = .github } label: { Label(L("Ouvrir un dépôt GitHub"), systemImage: "arrow.triangle.pull") }.buttonStyle(Second())
                        if let neuves = c.guideAVoir { Button { c.visiter(0, neuves: neuves) } label: { Label(neuves ? L("Voir les nouveautés") : L("Visite guidée"), systemImage: "sparkles") }.buttonStyle(Second()) }
                    }
                }
                .frame(maxWidth: 760).padding(.vertical, 24).frame(maxWidth: .infinity, minHeight: g.size.height)
            }
        }
    }
}

struct ProjetsVue: View {
    @Environment(Chantier.self) private var c
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                Text(L("Dépôts")).font(.title.bold())
                Text(L("Ouvrez le dossier d’un dépôt. Bob lit le code, le modifie et lance vos commandes, toujours avec votre accord.")).foregroundStyle(Palette.doux)
                HStack { Button(L("Ouvrir un dossier")) { c.ouvrirDossier() }.buttonStyle(Premier()); Button(L("Cloner un dépôt")) { c.clone = true }.buttonStyle(Second()); Button(L("Ouvrir un dépôt GitHub")) { c.github.onglet = .depots; c.page = .github }.buttonStyle(Second()); Button(L("Retrouver mes dépôts de Claude Code et Codex")) { c.partieOutils = .reprendre; c.page = .outils }.buttonStyle(Second()) }
                if !c.donnees.projets.isEmpty {
                    VStack(spacing: 0) {
                        ForEach(c.donnees.projets.reversed()) { p in
                            HStack {
                                Button { if let f = c.donnees.fils.last(where: { $0.projet == p.id && $0.essaiDe == nil }) { c.aller(f.id) } else { c.nouveau(p.id) } } label: { HStack(spacing: 12) { Image(systemName: p.image).foregroundStyle(Palette.doux).frame(width: 20); VStack(alignment: .leading, spacing: 2) { Text(p.nom).bold(); Text(p.lieu).font(.callout).foregroundStyle(Palette.doux).lineLimit(1).truncationMode(.middle) }; Spacer() }.contentShape(.rect) }.buttonStyle(.plain)
                                if p.copieDe != nil { Button(L("Retirer la copie")) { c.demander(L("Retirer ce worktree ?"), L("Son dossier disparaît du Mac. Sa branche reste dans le dépôt. Git refuse s’il y reste des modifications."), oui: L("Retirer"), danger: true) { if $0 { Task { await c.retirerCopie(p) } } } }.buttonStyle(Second()) }
                                Button(L("Régler")) { c.regle = p }.buttonStyle(Second())
                                Bouton("xmark", L("Retirer \(p.nom) de la liste")) { c.demander(L("Retirer \(p.nom) de la liste ?"), p.loin != nil ? L("Ses discussions seront supprimées. Le dépôt reste sur GitHub.") : L("Ses discussions seront supprimées. Le dossier reste sur votre Mac."), oui: L("Retirer"), danger: true) { if $0 { c.oublier(p) } } }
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
    /// Le message où l'on vient d'être mené.
    @State private var vise: UUID?
    @State private var vus = VusFil()
    /// Où commence ce qui flotte en bas, depuis le haut de la discussion.
    @State private var pied: CGFloat = 4000
    @Environment(\.accessibilityReduceMotion) private var calme

    var body: some View {
        VStack(spacing: 0) {
            ScrollViewReader { s in ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    if fil.messages.isEmpty { debut }
                    if fil.mere != nil { MereVue(f: fil) }
                    ForEach(fil.messages) { m in if m.deMoi { demande(m).id(m.id).onScrollVisibilityChange(threshold: 0.01) { voir(m.id, $0) }; if let t = m.prepa { PrepareVue(t: t, ia: m.prepaPar).padding(.top, m.points != nil && !ici ? 8 : -8) } } else { ReponseVue(fil: fil, m: m, derniere: m.id == fil.messages.last?.id).padding(6).background(vise == m.id ? Palette.accent.opacity(0.14) : .clear, in: .rect(cornerRadius: 12, style: .continuous)).padding(-6).id(m.id).onScrollVisibilityChange(threshold: 0.01) { voir(m.id, $0) } }; if let o = fil.branche, o.apres == m.id { OrigineVue(o: o) } }
                    // La réponse est là : elle ne se montre pas une deuxième fois pendant que les fichiers se relisent.
                    if let k = c.cours[fil.id], k.prevu == nil || fil.messages.last?.deMoi != false { enCours(k) }
                }
                .frame(maxWidth: c.aise.largeur, alignment: .leading).padding(24).frame(maxWidth: .infinity)
            }
            // La discussion s'efface dès la première barre du bas (boutons d'accord ou zone de texte), sans bande sombre : rien ne se voit entre les deux.
            .scrollEdgeEffectHidden(true, for: .bottom).mask { GeometryReader { g in VStack(spacing: 0) { Color.black.frame(height: max(0, pied - 40 - g.frame(in: .named("fil")).minY)); LinearGradient(colors: [.black, .clear], startPoint: .top, endPoint: .bottom).frame(height: 40); Spacer(minLength: 0) } }.ignoresSafeArea() }
            .defaultScrollAnchor(.bottom)
            .onReceive(NotificationCenter.default.publisher(for: .versMessage)) { n in
                guard let m = n.object as? UUID, fil.messages.contains(where: { $0.id == m }) else { return }
                withAnimation(calme ? nil : .smooth) { s.scrollTo(m, anchor: .top); vise = m }; Task { try? await Task.sleep(for: .seconds(1.6)); if vise == m { withAnimation { vise = nil } } }
            }
            // Un message envoyé se voit toujours, même si on relisait plus haut.
            .onChange(of: fil.messages.last(where: \.deMoi)?.id) { _, m in if let m { DispatchQueue.main.async { withAnimation { s.scrollTo(m, anchor: .top) } } } }
            .onAppear { if c.aise.fin != true, !ici, let m = fil.messages.last(where: \.deMoi) { DispatchQueue.main.async { s.scrollTo(m.id, anchor: .top) } } }
            .background(alignment: .top) { if c.aise.groupefond == true { LinearGradient(colors: [teinte.opacity(0.22), .clear], startPoint: .top, endPoint: .bottom).frame(height: 170).ignoresSafeArea().allowsHitTesting(false).accessibilityHidden(true) } }
            .overlay(alignment: .leading) { if c.cotes.isEmpty { GraduationVue(fil: fil, vus: vus).padding(.top, c.donnees.voix?.barre != false ? 180 : 24).padding(.bottom, 24) } }
            .safeAreaInset(edge: .bottom, spacing: 0) { VStack(spacing: 0) { // la discussion défile sous la zone de texte
            if !fil.attente.isEmpty, !ici {
                Souple { GarderVue(fil: fil).repere(.ecrire); Button(L("Tout annuler")) { c.refuser(fil.id) }.buttonStyle(Second()); Button(L("Relire")) { Task { await c.relirePassages(fil.id) } }.buttonStyle(Second()) }
                    .frame(maxWidth: .infinity, alignment: .leading).padding(10).verre(24).frame(maxWidth: c.aise.largeur).padding(.horizontal, 24).padding(.bottom, 8)
            }
            Saisie(fil: fil)
            }.onGeometryChange(for: CGFloat.self) { $0.frame(in: .named("fil")).minY } action: { pied = $0 } }
            } }
            .coordinateSpace(.named("fil"))
            .environment(\.fichiersCites, c.aise.oufichier == "non" ? [] : c.noms)
            .environment(\.openURL, OpenURLAction { u in
                if c.ouvrirDemande(u) || c.ouvrirLien(u) { return .handled }
                guard u.scheme == "bob-fichier", let k = URLComponents(url: u, resolvingAgainstBaseURL: false), let p = k.queryItems?.first(where: { $0.name == "p" })?.value else { return .systemAction }
                if c.page != .fil(fil.id) { c.aller(fil.id) }; if c.aise.oufichier == "grand" { c.grand = true }
                Task { await c.montrer(p, ligne: k.queryItems?.first { $0.name == "l" }?.value.flatMap(Int.init)) }; return .handled
            })
    }
    private func voir(_ id: UUID, _ oui: Bool) { if oui { vus.l.insert(id) } else { vus.l.remove(id) } }
    /// Une couleur propre au groupe ou au projet, toujours la même.
    private var teinte: Color { let n = (fil.groupe ?? c.donnees.projets.first { $0.id == fil.projet }?.nom ?? "").unicodeScalars.reduce(7) { ($0 &* 31 &+ Int($1.value)) % 360 }; return Color(hue: Double(n) / 360, saturation: 0.65, brightness: 0.85) }
    private var debut: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(L("Que voulez-vous faire ?")).font(.title2.bold())
            ForEach(Saisie.modeles.prefix(3), id: \.0) { _, titre, texte in Button { c.envoyer(texte, dans: fil.id) } label: { Text(titre).frame(maxWidth: .infinity, alignment: .leading).padding(12).cadre().contentShape(.rect) }.buttonStyle(.plain) }
        }
    }
    private func demande(_ m: MessageCode) -> some View {
        VStack(alignment: .leading, spacing: 6) { if let n = m.par, n != c.nomPartage { Label(n, systemImage: "person").font(.callout).foregroundStyle(Palette.doux) }; if let v = m.venu { VenuVue(v: v) }; if let r = m.repond { CitationVue(fil: fil.id, r: r) }; Text(c.voile(m.texte)).textSelection(.enabled); if let n = m.nomPiece { Label(n, systemImage: "paperclip").font(.callout).foregroundStyle(Palette.doux) }; ForEach(m.images ?? [], id: \.self) { n in if let i = Images.lire(n).flatMap(NSImage.init(data:)) { Image(nsImage: i).resizable().scaledToFit().frame(maxWidth: 320, maxHeight: 220).clipShape(.rect(cornerRadius: 10, style: .continuous)).accessibilityLabel(L("Image jointe")) } else { Label(L("Son joint"), systemImage: "waveform").font(.callout).foregroundStyle(Palette.doux) } } }
            .font(.wb(size: 14 * c.aise.k)).padding(.horizontal, 13).padding(.vertical, 9).background(Palette.touche, in: .rect(cornerRadius: 18, style: .continuous)).frame(maxWidth: .infinity, alignment: .trailing).padding(.leading, 60)
            .overlay(alignment: .bottomTrailing) { if m.points != nil, !ici { Button { Task { await c.voirRetour(fil.id, m) } } label: { Label(L("Revenir ici"), systemImage: "arrow.uturn.backward").font(.wb(size: 11.5)).foregroundStyle(Palette.doux).contentShape(.rect) }.buttonStyle(.plain).help(L("Remettre les fichiers comme avant ce message")).offset(y: 18) } }
    }
    private func enCours(_ k: Chantier.Cours) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 10) { Katana(); VStack(alignment: .leading, spacing: 2) { LigneBobVue(k: k, code: c.projet(fil.projet)?.sans != true); if let p = k.prevu { Text(p.ia + (p.choix.map { " · Auto · " + Auto.niveaux[$0.n] } ?? "")).font(.callout).foregroundStyle(Palette.doux) } } }
            if c.aise.etapes != "zen" { ForEach(Array(k.gestes.filter { c.aise.etapes != "rate" || $0.rate == true }.enumerated()), id: \.offset) { _, e in EtapeVue(e: e) } }
            if !k.direct.isEmpty { TexteIA(t: Agents.sans(k.direct)) }
            if let l = fil.filles { FillesVue(l: l, mere: fil.id) }
        }
    }
}

struct EtapeVue: View {
    let e: Etape
    private var dit: (String, String) { switch e.g { case .liste: ("list.bullet", L("Regarde les fichiers")); case .lu: ("doc.text", L("Lit le fichier")); case .cherche: ("magnifyingglass", L("Cherche")); case .ecrit: ("pencil", L("Modifie")); case .lance: ("chevron.left.forwardslash.chevron.right", L("Lance")); case .note: ("sparkle", "") } }
    var body: some View { HStack(alignment: .firstTextBaseline, spacing: 9) { Image(systemName: dit.0).font(.wb(size: 11)).foregroundStyle(Palette.doux).frame(width: 16); if !dit.1.isEmpty { Text(dit.1).bold() }; Text(e.t).foregroundStyle(Palette.doux).lineLimit(e.g == .note ? 4 : 1).truncationMode(.middle); if e.rate == true { Text(L("N’a pas marché")).foregroundStyle(Palette.rouge) } }.font(.wb(size: 13)).accessibilityElement(children: .combine) }
}
/// Texte de l'IA : gras, italique et blocs de code.
/// Une page écrite dans la réponse : elle se voit, à part du reste de l'application.
struct PageCreee: View {
    @Environment(\.confort) private var a
    let html: String
    @State private var code = false
    /// Seulement une page entière, dans un bloc fini.
    static func html(_ bloc: String) -> String? {
        let l = bloc.split(separator: "\n", maxSplits: 1, omittingEmptySubsequences: false); guard l.count == 2, l[0].trimmingCharacters(in: .whitespaces).lowercased() == "html" else { return nil }
        let d = l[1].prefix(400).lowercased(); return d.contains("<!doctype html") || d.contains("<html") ? String(l[1]) : nil
    }
    var body: some View {
        VStack(spacing: 0) {
            HStack { Label(L("Aperçu"), systemImage: "macwindow").font(.callout); Spacer(); Bouton("chevron.left.forwardslash.chevron.right", L("Voir le code"), actif: code) { code.toggle() } }.padding(.horizontal, 10).frame(height: 36)
            Trait()
            if code { ScrollView([.horizontal, .vertical]) { Text(html).font(.wb(size: 12.5 * a.k, design: .monospaced)).padding(12).frame(maxWidth: .infinity, alignment: .leading) }.frame(height: haut) } else { Cadre(html: html).frame(height: haut) }
        }
        .clipShape(.rect(cornerRadius: 12, style: .continuous)).cadre()
    }
    private var haut: CGFloat { a.apercuh == "plein" ? 820 : a.apercuh == "haut" ? 600 : 360 }
    private struct Cadre: NSViewRepresentable {
        let html: String
        final class Garde: NSObject, WKNavigationDelegate {
            var vu = ""
            // La page reste chez elle : un lien s'ouvre dans le navigateur de la personne, après son clic.
            func webView(_ w: WKWebView, decidePolicyFor n: WKNavigationAction) async -> WKNavigationActionPolicy {
                guard let u = n.request.url, u.absoluteString != "about:blank", n.targetFrame?.isMainFrame != false else { return .allow }
                if n.navigationType == .linkActivated, u.scheme == "https" { NSWorkspace.shared.open(u) }; return u.scheme == "about" ? .allow : .cancel
            }
        }
        func makeCoordinator() -> Garde { Garde() }
        func makeNSView(context: Context) -> WKWebView { let g = WKWebViewConfiguration(); g.websiteDataStore = .nonPersistent(); let w = WKWebView(frame: .zero, configuration: g); w.navigationDelegate = context.coordinator; return w }
        func updateNSView(_ w: WKWebView, context: Context) { if context.coordinator.vu != html { context.coordinator.vu = html; w.loadHTMLString(html, baseURL: nil) } }
    }
}

struct TexteIA: View {
    let brut: String
    @Environment(\.confort) private var a
    @Environment(\.fichiersCites) private var fichiers
    init(t: String) { brut = t }
    private var t: String { a.diffusion == true ? Affiche.voiler(brut) : brut }
    /// Hors du code, les formules se lisent en signes.
    private func riche(_ x: String) -> AttributedString {
        let y = a.sansmaths == true ? x : Affiche.formules(x); guard var t = try? AttributedString(markdown: y, options: .init(interpretedSyntax: .inlineOnlyPreservingWhitespace)) else { return AttributedString(y) }
        guard !fichiers.isEmpty else { return t }
        // Un fichier cité s'ouvre d'un clic.
        var liens: [(Range<AttributedString.Index>, URL)] = []
        for r in t.runs where r.inlinePresentationIntent?.contains(.code) == true && r.link == nil {
            let n = String(t[r.range].characters), l = n.split(separator: ":"); guard let p = l.first.map(String.init), l.count < 3, fichiers.contains(p) else { continue }
            var k = URLComponents(); k.scheme = "bob-fichier"; k.path = "ouvrir"; k.queryItems = [.init(name: "p", value: p)] + (l.count == 2 && Int(l[1]) != nil ? [.init(name: "l", value: String(l[1]))] : []); if let u = k.url { liens.append((r.range, u)) }
        }
        for (r, u) in liens { t[r].link = u }
        return t
    }
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            ForEach(Array(t.components(separatedBy: "```").enumerated()), id: \.offset) { i, x in
                if i % 2 == 1, i < t.components(separatedBy: "```").count - 1, let h = PageCreee.html(x) { PageCreee(html: h) }
                else if i % 2 == 1 { ScrollView(.horizontal) { Text(x.drop { $0 != "\n" }.trimmingCharacters(in: .newlines)).font(.wb(size: 12.5 * a.k, design: .monospaced)).padding(12) }.frame(maxWidth: .infinity, alignment: .leading).cadre(Palette.nuit) }
                else if !x.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { let y = x.trimmingCharacters(in: .whitespacesAndNewlines); Text(riche(y)).font(.wb(size: 14 * a.k, design: a.dessin)).lineSpacing(3) }
            }
        }
        .textSelection(.enabled)
    }
}

private struct ReponseVue: View {
    @Environment(Chantier.self) private var c
    let fil: Fil, m: MessageCode, derniere: Bool
    @State private var etapes = false
    /// Une image prise par l'IA, avec ce qu'elle montre.
    @ViewBuilder private func photo(_ n: String, _ dit: String) -> some View {
        if let x = Images.lire(n).flatMap(NSImage.init(data:)) {
            VStack(alignment: .leading, spacing: 4) {
                Image(nsImage: x).resizable().scaledToFit().frame(maxWidth: 520, maxHeight: 360, alignment: .leading).clipShape(.rect(cornerRadius: 10, style: .continuous)).accessibilityLabel(dit.isEmpty ? L("Image jointe") : dit)
                if !dit.isEmpty { Text(c.voile(dit)).font(.callout).foregroundStyle(Palette.doux) }
            }
        }
    }
    /// Les fichiers changés d'état par la personne : ouverts si le réglage les ferme, fermés s'il les ouvre.
    @State private var ouverts: Set<String> = []
    private func deplie(_ p: String) -> Bool { ouverts.contains(p) != (c.aise.difouvert == true) }
    @State private var compte = false
    @State private var choix = false
    @Environment(\.etroit) private var etroit
    /// Ce que sont devenues les modifications de cette réponse.
    @ViewBuilder private var suite: some View {
        if m.suite == .ecrit { Text(L("Écrit dans les fichiers")).foregroundStyle(Palette.vert).lineLimit(1); if m.avant != nil { Button(L("Relire")) { Task { await c.relirePassages(fil.id, m) } }.buttonStyle(Second()); Button(L("Revenir en arrière")) { Task { await c.revenir(fil.id, m) } }.buttonStyle(Second()) } }
        if m.suite == .annule { Text(L("Modifications annulées")).foregroundStyle(Palette.doux) }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            if let e = m.etapes?.filter({ c.aise.etapes != "rate" || $0.rate == true }), !e.isEmpty, c.aise.etapes != "zen" { DisclosureGroup(isExpanded: Binding { etapes != (c.aise.etapes == "1" || c.aise.etapes == "rate") } set: { etapes = $0 != (c.aise.etapes == "1" || c.aise.etapes == "rate") }) { VStack(alignment: .leading, spacing: 7) { ForEach(Array(e.enumerated()), id: \.offset) { _, x in EtapeVue(e: x) } }.frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 8) } label: { Text(c.aise.etapes == "rate" ? e.count > 1 ? L("\(String(e.count)) étapes ratées") : L("Une étape ratée") : e.count > 1 ? L("\(String(e.count)) étapes") : L("Une étape")).foregroundStyle(Palette.doux).font(.wb(size: 13)) } }
            if let r = m.trouve { Text(L("Recherche : « \(c.voile(r.q)) »")).font(.callout).foregroundStyle(Palette.doux) }
            if !m.texte.isEmpty { TexteIA(t: m.trouve.map { Recherche.renvois(m.texte, $0.s.map(\.u)) } ?? m.texte).foregroundStyle(m.panne == true ? Palette.rouge : Palette.encre) }
            if let l = m.trouve?.s, !l.isEmpty, m.panne != true { SourcesVue(l: l) }
            if let r = m.choix?.rel, m.panne != true { Text(L("\(r) ne répondait pas : \(m.modele ?? "") a répondu.")).font(.callout).foregroundStyle(Palette.doux) }
            if let r = m.coupee { HStack { Text(L("Réponse interrompue.") + (r.isEmpty ? "" : " " + r)).foregroundStyle(Palette.doux); if derniere, !c.occupe(fil.id) { Button(L("Continuer")) { c.envoyer(Chantier.voulue, dans: fil.id, suivre: true) }.buttonStyle(Second()) } }.font(.callout) }
            ForEach(Array((m.images ?? []).enumerated()), id: \.offset) { i, n in photo(n, m.legendes.flatMap { $0.indices.contains(i) ? $0[i] : nil } ?? "") }
            ForEach(m.bilan ?? []) { b in
                VStack(spacing: 0) {
                    Button { if ouverts.contains(b.p) { ouverts.remove(b.p) } else { ouverts.insert(b.p) } } label: { HStack { Image(systemName: deplie(b.p) ? "chevron.down" : "chevron.right").font(.wb(size: 10)); Text(b.p).bold().lineLimit(1); Text("+\(b.d.plus) −\(b.d.moins)").foregroundStyle(Palette.doux); Spacer(); if b.retire == true { Text(L("Retiré")).foregroundStyle(Palette.rouge) } else if b.neuf { Text(L("nouveau")).foregroundStyle(Palette.vert) } }.font(.wb(size: 13)).padding(11).contentShape(.rect) }.buttonStyle(.plain)
                    if deplie(b.p) { Trait(); DifferencesVue(d: b.d).padding(.vertical, 6) }
                }
                .cadre()
            }
            if let y = (m.legere ?? m.maligne).flatMap(Modele.trouver), derniere, c.donnees.modele != y.id { HStack {
                Text(m.legere != nil ? L("Bob est lent sur cet appareil.") : L("Bob va vite sur cet appareil.")).foregroundStyle(Palette.doux)
                Button((m.legere != nil ? L("Prendre une IA plus légère") : L("Prendre une IA plus maligne")) + (c.etat.installe(y) ? "" : " · " + y.taille)) { c.prendreIA(y) }.buttonStyle(Second())
            }.font(.callout) }
            if m.lot != nil { LotVue(m: m) }
            if m.travaux != nil { TravauxVue(fil: fil.id, m: m) }
            if m.agents != nil { AgentsCarte(f: fil, m: m) }
            if let l = m.filles { FillesVue(l: l, mere: fil.id) }
            if m.plan == true, derniere, !c.occupe(fil.id) { PlanVue(fil: fil.id, m: m) }
            if etroit, m.suite == .ecrit || m.suite == .annule { HStack(spacing: 8) { suite }.font(.wb(size: 12)) }
            HStack(spacing: 8) {
                if !etroit { suite }
                if let x = m.modele { Button { choix = m.choix != nil } label: { HStack(spacing: 6) { LogoIA(nom: x, cote: 16); Text(x + (m.choix.map { " · Auto · " + Auto.niveaux[$0.n] } ?? "")).lineLimit(1) } }.buttonStyle(.plain).popover(isPresented: $choix) { if let k = m.choix { PourquoiVue(k: k, ia: x) } } }
                if let k = m.compte, c.aise.sanscout != true { Button(L("\(Chiffres.nombre(k.u.i + k.u.c + k.u.w + k.u.o)) tokens") + (k.dollars.map { $0 > 0 && !etroit ? " · " + Chiffres.argent($0) : "" } ?? "")) { compte = true }.buttonStyle(.plain).lineLimit(1).fixedSize().popover(isPresented: $compte) { CompteVue(nom: m.modele ?? "", k: k) } }
                if let l = m.skills { ForEach(l, id: \.self) { x in Button { c.feuilleSkill = .reponse(fil.id, m.id) } label: { Label(x.n, systemImage: "book").lineLimit(1) }.buttonStyle(.plain).help(x.a == 2 ? L("Lue par l’IA") : x.a == 1 ? L("Choisie par Bob") : L("Demandée par vous")) } }
                Spacer()
                if m.skills == nil, !m.texte.isEmpty, m.panne != true { Bouton("book", "Skills") { c.feuilleSkill = .reponse(fil.id, m.id) } }
                if !m.texte.isEmpty { GestesReponse(fil: fil.id, m: m) }
                if derniere, m.suite != .ecrit, m.lot == nil, m.garde != true { Bouton("arrow.clockwise", c.auto ? L("Refaire avec une IA plus forte") : L("Refaire")) { c.refuser(fil.id); c.refaire(fil.id) } }
            }
            .font(.wb(size: 12)).foregroundStyle(Palette.doux)
        }
    }
}

/// La zone de texte : « / » pour une demande toute prête, « @ » pour citer un fichier.
/// Quand la place manque, un bouton ne garde que son image.
private struct Serre: LabelStyle { let oui: Bool; func makeBody(configuration k: Configuration) -> some View { if oui { Label(k).labelStyle(.iconOnly) } else { Label(k).labelStyle(.titleAndIcon) } } }
/// Des boutons côte à côte, au milieu ; ceux qui ne tiennent pas passent à la ligne.
struct Lignes: Layout {
    var ecart: CGFloat = 8, aGauche = false
    private func ranger(_ l: Subviews, _ large: CGFloat) -> [[(Int, CGSize)]] {
        var r: [[(Int, CGSize)]] = [], x: CGFloat = 0
        for i in l.indices { let t = l[i].sizeThatFits(.unspecified); if r.isEmpty || x + t.width > large { r.append([]); x = 0 }; r[r.count - 1].append((i, t)); x += t.width + ecart }
        return r
    }
    private func large(_ l: [(Int, CGSize)]) -> CGFloat { l.reduce(-ecart) { $0 + $1.1.width + ecart } }
    private func haut(_ l: [(Int, CGSize)]) -> CGFloat { l.map(\.1.height).max() ?? 0 }
    func sizeThatFits(proposal p: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let r = ranger(subviews, p.width ?? .infinity); return CGSize(width: r.map(large).max() ?? 0, height: r.reduce(r.isEmpty ? 0 : -ecart) { $0 + haut($1) + ecart })
    }
    func placeSubviews(in b: CGRect, proposal p: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var y = b.minY
        for l in ranger(subviews, b.width + 0.5) { let h = haut(l); var x = aGauche ? b.minX : b.midX - large(l) / 2; for (i, t) in l { subviews[i].place(at: CGPoint(x: x, y: y + (h - t.height) / 2), proposal: ProposedViewSize(t)); x += t.width + ecart }; y += h + ecart }
    }
}
/// Des boutons sur une ligne ; l'un sous l'autre quand la place manque.
struct Souple<C: View>: View { @ViewBuilder let c: C; var body: some View { ViewThatFits(in: .horizontal) { HStack { c }; VStack(alignment: .leading) { c } } } }
/// Combien l'IA réfléchit : en un mot, ou en barres.
private struct ReflexionVue: View {
    let e: Effort, barres: Bool
    var body: some View { let n = (Effort.allCases.firstIndex(of: e) ?? 0) + 1; Group { if barres { HStack(alignment: .bottom, spacing: 2) { ForEach(1...5, id: \.self) { i in RoundedRectangle(cornerRadius: 1).fill(i <= n ? Palette.accent : Palette.doux.opacity(0.35)).frame(width: 3, height: 3 + CGFloat(i) * 2) } } } else { Text(e.nom) } }.help(L("Réflexion de l’IA")).accessibilityElement().accessibilityLabel(L("Réflexion de l’IA") + " : " + e.nom) }
}
extension EnvironmentValues { @Entry var fichiersCites: Set<String> = []; /** La colonne de la discussion est étroite : ses boutons gardent leur seul dessin. */ @Entry var etroit = false }
private struct Saisie: View {
    @Environment(Chantier.self) private var c
    @Environment(\.etroit) private var etroit
    /// Vide à l'accueil : la demande ouvre alors une nouvelle discussion.
    let fil: Fil?
    private var serre: Bool { etroit || !c.cotes.isEmpty }
    /// Plusieurs discussions à l'écran : la dernière ligne ne garde que ses dessins.
    private var tuile: Bool { fil != nil && !c.cotes.isEmpty }
    @State private var texte = ""
    @State private var choixIA = false
    /// Une image attend, et l'IA choisie ne lit que du texte.
    @State private var aveugle = false
    @State private var contexte = false
    @State private var fichier = false
    @State private var piece: (nom: String, texte: String)?
    /// Un fichier est en cours de lecture.
    @State private var lit = false
    @State private var images: [Data] = []
    /// La fin du texte, encore en train d'être dite : elle est remplacée au fur et à mesure.
    @State private var enCours = ""
    /// Change pour rendre le curseur à la zone de texte.
    @State private var appel = 0
    @State private var environ = false
    /// Une clé est dans le message : il attend le choix de la personne.
    @State private var collee: Collee?
    @State private var acces = false
    @State private var copie = false
    @State private var nomCopie = ""
    /// Chercher sur Internet pour le prochain message. Sans dépôt seulement : comme sur PC.
    @State private var net = false
    private var libre: Bool { projet.map { $0.sans == true } ?? (c.classeurNeuf != nil) }
    /// Le projet de cette discussion, même quand elle est montrée à côté.
    private var projet: Projet? { fil.flatMap { f in c.donnees.projets.first { $0.id == f.projet } } ?? c.projet }
    private var mode: Mode { fil == nil ? c.modeNeuf : fil?.mode ?? .agent }
    private func poser(_ m: Mode) { if let fil { c.changer(fil.id) { $0.mode = m == .agent ? nil : m } } else { c.modeNeuf = m } }
    private var autres: [UUID] { fil == nil ? c.plusNeuf : fil?.plus ?? [] }
    private func basculer(_ id: UUID) {
        var l = autres; if let fil, l.contains(id), let x = c.lieux(fil).first(where: { $0.projet.id == id }), !x.pre.isEmpty, fil.attente.keys.contains(where: { $0.hasPrefix(x.pre) }) { c.annonce = L("Des modifications attendent dans ce dépôt. Écrivez-les ou annulez-les d’abord."); return }
        if l.contains(id) { l.removeAll { $0 == id } } else if l.count < 6 { l.append(id) }
        if let fil { c.changer(fil.id) { $0.plus = l.isEmpty ? nil : l }; Task { await c.relire() } } else { c.plusNeuf = l }
    }

    /// Ce que la personne veut qu'une relecture regarde.
    static var revue: String { Alerte.commune.chantier?.revue ?? "" }
    static var modeles: [(String, String, String)] { [
        ("expliquer", L("Explique ce dépôt"), L("Explique ce dépôt : à quoi il sert, comment il est rangé et par où commencer.")),
        ("revue", L("Relit le code et signale les problèmes"), L("Relis le code et dis ce qui peut poser problème, du plus grave au moins grave. Ne modifie rien.") + revue),
        ("tester", L("Écrit des essais"), L("Écris des essais pour ")),
        ("corriger", L("Cherche et corrige une erreur"), L("Cherche l’erreur suivante, trouve sa cause et corrige-la : ")),
        ("nettoyer", L("Simplifie sans rien changer"), L("Simplifie ce code sans changer ce qu’il fait : ")),
    ] }
    /// Les guides de relecture écrits par la personne.
    static var guides: [(String, String, String)] {
        let a = Alerte.commune.chantier?.aise
        return Preferences.guides(a?.guides ?? "").map { (Preferences.mot($0.nom), $0.nom, L("Relis le code et dis ce qui peut poser problème, du plus grave au moins grave. Ne modifie rien.") + "\n\n" + $0.texte) } 
    }
    private var mot: Substring { texte.split(omittingEmptySubsequences: false) { $0 == " " || $0 == "\n" }.last ?? "" }
    /// Les agents et les skills, dans le menu « / ».
    private var plus: [(String, String, () -> Void)] {
        let q = texte.lowercased().dropFirst(); var l: [(String, String, () -> Void)] = "agents".hasPrefix(q) ? [("/agents", L("Voir, créer ou lancer un agent"), { texte = ""; c.listeAgents = true })] : []
        for (n, d, f) in [("version", L("Enregistre une version avec Git"), { c.faire("version") }), ("terminal", L("Ouvre le terminal"), { if !c.donnees.bas { c.faire("terminal") } }), ("nouveau", L("Commence une discussion neuve"), { if let p = projet { c.nouveau(p.id) } else { c.accueillir() } }), ("contexte", L("Montre ce que l’IA a en tête"), { if fil?.contexte != nil { contexte = true } })] as [(String, String, () -> Void)] where n.hasPrefix(q) { l.append(("/" + n, d, { texte = ""; f() })) }
        for t in c.donnees.taches ?? [] { let n = "agent-" + Agents.court(t.titre); if n.hasPrefix(q) { l.append(("/" + n, L("Lance l’agent « \(t.titre) »"), { texte = ""; c.lancerTache(t) })) } }
        for x in c.skillsProposees(projet) where x.nom.hasPrefix(q) && x.nom != q { l.append(("/" + x.nom, x.dit, { texte = "/" + x.nom + " " })) }; return Array(l.prefix(14))
    }
    private var propose: [(String, String, () -> Void)] {
        if texte.hasPrefix("/"), !texte.contains(" ") { return (Self.modeles + Self.guides).filter { ("/" + $0.0).hasPrefix(texte.lowercased()) }.map { m in ("/" + m.0, m.1, { texte = m.2 }) } + plus }
        // Une skill : $nom l'appelle, :nom colle son texte dans le message.
        if let s = mot.first, s == "$" || s == ":" && mot.count > 1, mot.dropFirst().allSatisfy({ $0.isLetter || $0.isNumber || $0 == "-" }), mot.dropFirst().first?.isNumber != true {
            let q = mot.dropFirst().lowercased(), l = c.skillsProposees(projet).filter { $0.nom.contains(q) }; return (l.filter { $0.nom.hasPrefix(q) } + l.filter { !$0.nom.hasPrefix(q) }).filter { s == ":" || $0.nom != q }.prefix(10).map { x in (String(s) + x.nom, x.dit, { texte = String(texte.dropLast(mot.count)) + (s == "$" ? "$" + x.nom + " " : x.t) }) }
        }
        guard mot.hasPrefix("@"), !mot.contains("`") else { return [] }
        let q = mot.dropFirst().lowercased(), l = c.fichiers.map(\.p).filter { q.isEmpty || $0.lowercased().contains(q) }
        if l.count == 1, l[0].lowercased() == q || "@" + q == l[0].lowercased() { return [] }
        return c.donnees.fils.reversed().filter { !q.isEmpty && $0.id != fil?.id && $0.essaiDe == nil && !$0.messages.isEmpty && $0.titre.lowercased().contains(q) }.prefix(3).map { f in let n = OrdresIA.titre(f.titre); return ("@[\(n)]", L("Discussion"), { texte = String(texte.dropLast(mot.count)) + "@[\(n)] " }) } + l.sorted { $0.count < $1.count }.prefix(7).map { p in ("@" + (p as NSString).lastPathComponent, p, { texte = String(texte.dropLast(mot.count)) + (p.hasPrefix("@") ? p : "@" + p) + " " }) }
    }

    /// La réponse proposée, en gris dans la saisie vide : rien pendant que Bob travaille, ni sous une demande d'accord.
    private var gris: String { guard let fil, texte.isEmpty, piece == nil, c.aise.sanssug != true, !c.occupe(fil.id), !c.questions.contains(where: { $0.fil == fil.id }) else { return "" }; return c.proposees[fil.id] ?? "" }
    var body: some View {
        VStack(spacing: 6) {
            if !propose.isEmpty { VStack(spacing: 0) { ForEach(Array(propose.enumerated()), id: \.offset) { _, x in LigneMenu("", x.0, action: { x.2(); appel += 1 }) { Text(x.1).foregroundStyle(Palette.doux).lineLimit(1) } } }.padding(6).verre(18) }
            if let fil, let l = c.avanceDe(fil) { AvanceVue(l: l, k: c.cours[fil.id], attend: c.questions.contains { $0.fil == fil.id && $0.carte }) }
            if let fil, fil.id == c.fil?.id, let q = c.question, q.carte { CarteAccord(q: q, ecrit: !texte.isEmpty) }
            if let fil, let x = c.cles.demandes.first(where: { $0.fil == fil.id }) { CarteCle(x: x) }
            if let fil { CarteRelier(fil: fil.id) }
            if fil?.id == c.fil?.id, let p = projet, let x = c.cles.trouvees[p.id] { CarteEnv(p: p, vu: x) }
            if let fil { FileVue(fil: fil.id, modifier: reprendre) }
            VStack(alignment: .leading, spacing: 8) {
                if !autres.isEmpty { HStack(spacing: 6) { ForEach(autres, id: \.self) { id in if let p = c.donnees.projets.first(where: { $0.id == id }) { HStack(spacing: 2) { Label(p.nom, systemImage: "shippingbox"); Bouton("xmark", L("Retirer \(p.nom)")) { basculer(id) } }.padding(.leading, 10).background(Palette.touche, in: .capsule) } } }.font(.callout) }
                if let fil, let r = c.cites[fil.id] { HStack { Label(MessageCode.bout(r.t), systemImage: "arrowshape.turn.up.left").lineLimit(1); Bouton("xmark", L("Ne plus répondre à ce message")) { c.cites[fil.id] = nil } }.font(.callout).foregroundStyle(Palette.doux) }
                if let p = piece { HStack { Label(p.nom, systemImage: "paperclip"); Bouton("xmark", L("Retirer \(p.nom)")) { piece = nil } }.font(.callout).foregroundStyle(Palette.doux) }
                AppliquesVue(fil: fil)
                if !images.isEmpty { HStack { ForEach(Array(images.enumerated()), id: \.offset) { i, d in if let n = NSImage(data: d) { Image(nsImage: n).resizable().scaledToFill().frame(width: 64, height: 48).clipShape(.rect(cornerRadius: 8, style: .continuous)).overlay(alignment: .topTrailing) { Bouton("xmark.circle.fill", L("Retirer l’image")) { images.remove(at: i) }.scaleEffect(0.8).offset(x: 8, y: -8) } } else { Image(systemName: "waveform").font(.title2).frame(width: 64, height: 48).background(Palette.touche, in: .rect(cornerRadius: 8, style: .continuous)).accessibilityLabel(L("Son joint")).overlay(alignment: .topTrailing) { Bouton("xmark.circle.fill", L("Retirer")) { images.remove(at: i); piece = nil }.scaleEffect(0.8).offset(x: 8, y: -8) } } } } }
                ChampTexte(texte: $texte, vide: L("Poser une question"), riche: c.aise.riche == true, haut: c.aise.tailles?.ecrire ?? 0, appel: appel, entree: { cmd in
                    if let p = propose.first { p.2(); return true }
                    if !cmd, c.aise.envoi == "ctrl" { return false }
                    envoyer(inverse: cmd && c.aise.envoi != "ctrl" && c.aise.ctrlinverse == true); return true
                }, majTab: { poser(mode.suivant) }, gris: gris, prendre: { guard !gris.isEmpty, let fil else { return false }; texte = gris; c.proposees[fil.id] = nil; return true }, coller: { i in if images.count < Papiers.imagesMax, let d = Images.reduire(i) { images.append(d) } }, collerFichiers: joindre)
                HStack {
                    Menu {
                        Button(L("Un document ou une image")) { fichier = true }
                        Button(L("L’image copiée")) { if let i = NSImage(pasteboard: .general), let d = Images.reduire(i) { images.append(d) } }.disabled(!NSPasteboard.general.canReadObject(forClasses: [NSImage.self], options: nil) || images.count >= Papiers.imagesMax)
                        if c.aise.sanscap != true { Button(L("Une capture d’écran")) { Task { await c.capturer() } } }
                        if let l = c.aise.flux, !l.isEmpty { Menu(L("Une suite d’étapes")) { ForEach(l) { x in Button(x.nom) { c.derouler(x) } } } }
                        let l = c.donnees.projets.reversed().filter { $0.id != projet?.id }
                        if !l.isEmpty { Menu(L("Un autre dépôt")) { ForEach(l) { p in Button { basculer(p.id) } label: { if autres.contains(p.id) { Label(p.nom, systemImage: "checkmark") } else { Text(p.nom) } } } } }
                        if c.github.relie { let ici = Set(c.donnees.projets.compactMap { $0.loin?.d }); Menu(L("Un dépôt GitHub, sans le copier")) { ForEach(c.github.depots.filter { !ici.contains($0.nom) }.prefix(40)) { d in Button(d.nom) { Task { if let p = await c.github.loin(d.nom, d.branche) { basculer(p.id) } } } } } }
                        Button(L("Relier une application")) { c.page = .applications }
                        if !c.serveurs.liste.isEmpty { Menu(L("Applications et serveurs MCP")) { ForEach(c.serveurs.liste) { s in Toggle(s.nom, isOn: Binding { c.sert(s, fil) } set: { c.poser(s, $0, fil); if $0, c.serveurs.etats[s.id] == .connexion { Task { await c.serveurs.connecter(s) } } }) } } }
                        Divider()
                        Button(L("Agents")) { c.listeAgents = true }
                        Button(L("Discussions côte à côte")) { c.choixCotes = true }.disabled(c.fil == nil)
                        Button(L("La même demande à plusieurs IA")) { c.concours = true }.disabled(c.projet == nil || c.occupe(fil?.id))
                    } label: { Label(L("Ajouter"), systemImage: "plus").labelStyle(Serre(oui: serre)) }.menuStyle(.button).buttonStyle(Second()).menuIndicator(.hidden).fixedSize().repere(.ajouter)
                    Menu { ForEach(Mode.allCases, id: \.self) { m in Button { poser(m) } label: { Label(m.dit, systemImage: m.image) } } } label: { Label(mode.nom, systemImage: mode.image).labelStyle(Serre(oui: serre)) }.menuStyle(.button).buttonStyle(Second()).fixedSize().help(L("Mode suivant : ⇧ Tab"))
                    if libre { Button { if c.compte.connecte { net.toggle() } else { Task { await c.compteWeb() } } } label: { Label(L("Internet"), systemImage: "globe").labelStyle(Serre(oui: serre)).foregroundStyle(net ? Palette.accent : Palette.encre) }.buttonStyle(Second()).fixedSize().help(L("Chercher sur Internet")).accessibilityLabel(L("Chercher sur Internet")).accessibilityAddTraits(net ? .isSelected : []) }
                    Spacer()
                    // La barre de voix a déjà le micro.
                    if c.donnees.voix?.barre == false, fil?.id == c.fil?.id { let y = Voix.commune.moment == .yap; Bouton(y ? "mic.fill" : "mic", y ? L("J’ai fini") : L("Parler sans s’arrêter"), actif: y) { Voix.commune.dicter() }.repere(.micro) }
                    Button { if c.ias.isEmpty { c.relier = .anthropic } else { choixIA = true } } label: {
                        HStack(spacing: 7) {
                            if c.auto { Image(systemName: "wand.and.sparkles"); Text(L("Auto")) } else if let x = c.ia { LogoIA(nom: x.nom, cote: 22); if c.cotes.isEmpty { Text(x.nom).lineLimit(1) }; if !serre, let a = x.api, !Prix.efforts(a).isEmpty { Text(c.effort(x).nom).foregroundStyle(Palette.doux) } } else { Text(L("Choisir une IA")) }
                        }
                        .contentShape(.rect).accessibilityLabel(c.auto ? L("Auto") : c.ia?.nom ?? L("Choisir une IA"))
                    }
                    .buttonStyle(.plain).font(.wb(size: 13.5, weight: .medium)).repere(.ia)
                    .popover(isPresented: $choixIA, arrowEdge: .top) { ChoixIA { choixIA = false }.onAppear { c.choixOuvert = true }.onDisappear { c.choixOuvert = false } }
                    if let fil, c.occupe(fil.id) { Button { c.arreter(fil.id) } label: { Image(systemName: "stop.fill").accessibilityLabel(L("Arrêter")) }.buttonStyle(Premier()).keyboardShortcut(.cancelAction) }
                    if !c.occupe(fil?.id) || !texte.isEmpty { Button { envoyer() } label: { Image(systemName: "arrow.up").accessibilityLabel(L("Envoyer")) }.buttonStyle(Premier()).disabled(texte.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty) }
                }
            }
            .padding(14).verre(24).repere(.saisie)
            .overlay(alignment: .top) { if fil != nil { Poignee(debout: false, taille: c.aise.tailles?.ecrire ?? 20, sens: -1, nom: L("Hauteur de la zone d’écriture")) { v in var t = c.aise.tailles ?? .init(); t.ecrire = v < 30 ? nil : min(v, 420); c.aise.tailles = t == .init() ? nil : t }.padding(.horizontal, 30).offset(y: -4) } }
            HStack(spacing: 14) {
                if let g = c.git, let p = projet, p.id == c.projet?.id {
                    Menu {
                        Button(L("Voir les modifications")) { c.donnees.droite = true; c.volet = .modifications }.disabled(c.fil == nil)
                        Button(L("Travailler dans une copie…")) { nomCopie = c.aise.prefixe ?? ""; copie = true }
                    } label: { Label(g.branche.isEmpty ? "?" : g.branche, systemImage: "arrow.triangle.branch") }.menuStyle(.button).menuIndicator(.hidden).fixedSize()
                        .alert(L("Travailler dans une copie"), isPresented: $copie) { TextField(L("Nom de la branche"), text: $nomCopie); Button(L("Annuler"), role: .cancel) {}; Button(L("Créer")) { let b = nomCopie; Task { await c.copie(de: p, branche: b) } } } message: { Text(L("Bob travaille sur une nouvelle branche, dans un dossier voisin. Votre dossier ne bouge pas.")) }
                }
                Button { environ = true } label: { let n = EnvironnementVue.nom(projet); Label(projet?.loin.map { "GitHub · " + $0.b } ?? n.1, systemImage: n.0) }.labelStyle(Serre(oui: tuile)).help(L("Environnement")).accessibilityLabel(L("Environnement") + ", " + (projet?.loin.map { "GitHub, " + $0.b } ?? EnvironnementVue.nom(projet).1)).popover(isPresented: $environ, arrowEdge: .top) { EnvironnementVue(fil: fil, p: projet) }.repere(.cles)
                if projet?.loin != nil {} else if let p = projet {
                    let k = fil == nil ? c.classeurNeuf : fil?.classeur, a = c.acces(classeur: k, p)
                    Button { acces = true } label: { Label(a.nom, systemImage: a.image).labelStyle(Serre(oui: tuile)).foregroundStyle(a == .auto ? Palette.sens(.autoTexte) : a == .complet ? Palette.sens(.completTexte) : Palette.doux).padding(.horizontal, 8).padding(.vertical, 2).background(a == .auto ? Palette.sens(.auto) : a == .complet ? Palette.sens(.complet) : .clear, in: .capsule) }.help(L("Accès de Bob") + " : " + a.nom).disabled(c.occupe(fil?.id))
                        .popover(isPresented: $acces, arrowEdge: .top) { AccesVue(classeur: k, p: p, codex: (fil.flatMap { c.ia($0.modele) } ?? (c.auto ? nil : c.ia))?.abo == .codex) { acces = false } }
                }
                Spacer()
                if !c.auto, let x = c.ia, x.ultra, c.donnees.ultra == true { Button("Ultracode") { choixIA = true }.bold().help(L("Ultracode est allumé : plusieurs Claude travaillent ensemble.")) }
                if let v = c.aise.effortvue, !c.auto, let x = c.ia, !c.efforts(x).isEmpty, x.abo == nil || c.effortVoulu(x) != nil { ReflexionVue(e: c.effort(x), barres: v == "barres") }
                if let fil, c.aCompacter(fil) { Button { c.compacter(fil.id) } label: { Label(L("Compacter"), systemImage: "arrow.down.right.and.arrow.up.left").fixedSize() }.layoutPriority(1).help(L("Résumer la discussion pour faire de la place")) }
                if let fil, let k = fil.contexte { Button { contexte = true } label: { let r = c.aise.reste == true ? max(0, 1 - k.part) : k.part; Label(r < 0.01 ? "< 1 %" : r.formatted(.percent.precision(.fractionLength(0))), systemImage: "circle.dotted").foregroundStyle(k.part >= 0.9 ? Palette.rouge : k.part >= 0.7 ? Palette.sens(.orange) : Palette.doux) }.help(L("Contexte")).popover(isPresented: $contexte) { ContexteVue(fil: fil) } }
            }
            .buttonStyle(.plain).font(.wb(size: 12)).foregroundStyle(Palette.doux).lineLimit(1)
        }
        .frame(maxWidth: fil == nil ? 760 : c.aise.largeur).padding(.horizontal, c.cotes.isEmpty || fil == nil ? 24 : 10).padding(.bottom, 14)
        // La discussion s'efface sous la dernière ligne : elle reste lisible.
        // Le worktree se prépare pendant que la personne écrit : à l'envoi, rien à attendre.
        .onChange(of: texte.count > 3) { if texte.count > 3 { c.chauffer(projet); if fil == nil { c.preparerCopies() } } }
        .onAppear { if fil == nil || fil?.id == c.fil?.id { appel += 1 } }
        .task(id: projet?.chemin) { if fil?.id == c.fil?.id { await c.cles.chercher(projet) } }
        .sheet(item: $collee) { x in ColleeVue(x: x, ranger: { garderCollee(x) }, oter: { for y in x.l { texte = texte.replacingOccurrences(of: y.v, with: "") }; appel += 1 }, envoyer: { c.cles.passer(x.l); envoyer(inverse: x.inverse) }) }
        .onReceive(NotificationCenter.default.publisher(for: .dicte)) { n in if fil?.id == c.fil?.id, let d = n.object as? Voix.Dit { dicter(d) } }
        .onReceive(NotificationCenter.default.publisher(for: .ecrit)) { n in
            guard fil?.id == c.fil?.id, let o = n.object as? String else { return }
            switch o { case "envoie": if texte.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { c.annonce = L("Il n’y a rien à envoyer.") } else { envoyer() }; case "ia": choixIA = true; default: texte = "" }
        }
        .onReceive(NotificationCenter.default.publisher(for: .geste)) { n in if fil?.id == c.fil?.id, let g = n.object as? String { geste(g) } }
        .onReceive(NotificationCenter.default.publisher(for: .joindre)) { n in if fil?.id == c.fil?.id, let j = n.object as? Jointe { if let t = j.texte { piece = (j.nom, [piece?.texte, t].compactMap { $0 }.joined(separator: "\n\n")) }; if let d = j.image, images.count < Papiers.imagesMax { images.append(d) }; appel += 1 } }
        .onDrop(of: [.fileURL, .image], isTargeted: nil) { l in
            let f = l.filter { $0.hasItemConformingToTypeIdentifier(UTType.fileURL.identifier) }, i = l.filter { !$0.hasItemConformingToTypeIdentifier(UTType.fileURL.identifier) }
            if !f.isEmpty { Task { var u: [URL] = []; for p in f { if let x = await Self.fichier(p) { u.append(x) } }; joindre(u) } }
            for p in i { _ = p.loadDataRepresentation(for: .image) { d, _ in if let d { Task { @MainActor in if let i = NSImage(data: d), let r = Images.reduire(i), images.count < Papiers.imagesMax { images.append(r) } } } } }
            return !l.isEmpty
        }
        .onReceive(NotificationCenter.default.publisher(for: .reprendre)) { n in if texte.isEmpty, fil?.id == c.fil?.id, let t = n.object as? String { texte = t } }
        .onReceive(NotificationCenter.default.publisher(for: .citer)) { n in if fil?.id == c.fil?.id, let p = n.object as? String { texte += (texte.isEmpty || texte.hasSuffix(" ") ? "" : " ") + (p.hasPrefix("@") ? "\(p) " : "@\(p) "); appel += 1 } }
        .confirmationDialog(L("Lire une image"), isPresented: $aveugle) {
            if let y = voyante { Button(L("Envoyer avec \(y.nom)")) { c.donnees.modele = y.id; envoyer() } }
            Button(L("Choisir une autre IA")) { choixIA = true }
            Button(L("Envoyer seulement le texte de l’image")) { texteSeul() }
            Button(L("Annuler"), role: .cancel) {}
        } message: { Text(ditAveugle) }
        .fileImporter(isPresented: $fichier, allowedContentTypes: Document.types + [.audio, .data], allowsMultipleSelection: true) { r in if let l = try? r.get() { joindre(l) } }
    }
    private var ditAveugle: String { let n = c.ia?.nom ?? ""; return voyante.map { L("\(n) ne lit que du texte. \($0.nom) lit aussi les images.") } ?? L("\(n) ne lit que du texte.") }
    private static func fichier(_ p: NSItemProvider) async -> URL? { await withCheckedContinuation { k in _ = p.loadObject(ofClass: URL.self) { u, _ in k.resume(returning: u) } } }
    /// Lit des fichiers choisis, collés ou déposés, l'un après l'autre. Rien ne part avant l'envoi du message.
    private func joindre(_ l: [URL]) {
        guard !lit else { c.annonce = L("Un fichier est déjà en cours de lecture."); return }; lit = true
        Task {
            defer { lit = false }; var dits: [String] = l.count > Papiers.imagesMax ? [L("\(String(Papiers.imagesMax)) fichiers au plus à la fois : les autres n’ont pas été lus.")] : []
            for u in l.prefix(Papiers.imagesMax) {
                let n = u.lastPathComponent, type = UTType(filenameExtension: u.pathExtension)
                guard !Depot.secret(n) else { dits.append(L("Ce fichier peut contenir un mot de passe : il n’est jamais montré à une IA.")); continue }
                if type?.conforms(to: .audio) == true { await ecouter(u); continue }
                c.annonce = L("Lecture de \(n)")
                do {
                    // Une image reste une image : si l'IA ne lit que du texte, la personne choisit au moment d'envoyer.
                    let d = try await Document.lire(u, voit: c.auto || c.ia?.voit == true || type?.conforms(to: .image) == true)
                    images += d.images.prefix(max(0, Papiers.imagesMax - images.count)); if !d.texte.isEmpty { ajouter(n, String(d.texte.prefix(200_000))) }
                    if let k = d.coupe { dits.append(L("\(n) : pages 1 à \(String(k.0)) sur \(String(k.1)) jointes.")) }
                } catch { dits.append(Document.dit(error, n)) }
            }
            var vus: Set<String> = []; let t = dits.filter { vus.insert($0).inserted }; if !t.isEmpty { c.annonce = t.joined(separator: " ") } else if c.annonce == L("Lecture de \(l.prefix(Papiers.imagesMax).last?.lastPathComponent ?? "")") { c.annonce = nil }; appel += 1
        }
    }
    /// Plusieurs documents partent ensemble : chacun garde son nom au-dessus de son texte.
    private func ajouter(_ n: String, _ t: String) {
        guard let p = piece else { piece = (n, t); return }; let entete = { (n: String) in L("Fichier « \(n) »") + "\n" }
        piece = (p.nom + ", " + n, (p.nom.contains(", ") ? p.texte : entete(p.nom) + p.texte) + "\n\n" + entete(n) + t)
    }
    /// Un fichier son : envoyé tel quel si la personne l'a choisi et si l'IA sait écouter, sinon écrit par la dictée.
    private func ecouter(_ u: URL) async {
        c.annonce = L("Lecture de \(u.lastPathComponent)")
        do { let a = u.startAccessingSecurityScopedResource(); defer { if a { u.stopAccessingSecurityScopedResource() } }
            do {
                if c.donnees.voix?.audio == true, !c.auto, let x = c.ia, let k = x.chez, let api = x.api, k.entend(api), images.count < Papiers.imagesMax {
                    let s = try await Task.detached { try Dictee.son(u) }.value; if s.count <= 16000 * 600 { images.append(Entretien.wav(s)); ajouter(u.lastPathComponent, L("(enregistrement joint)")); c.annonce = nil; return }
                }
                let t = try await Dictee.commune.fichier(u); if t.isEmpty { c.annonce = L("Aucune parole trouvée dans \(u.lastPathComponent).") } else { ajouter(u.lastPathComponent, String(t.prefix(200_000))); c.annonce = nil }
            } catch { c.annonce = (error as? Atelier.Panne).flatMap { $0.dit.isEmpty ? nil : $0.dit } ?? L("\(u.lastPathComponent) ne peut pas être lu.") }
        }
    }
    /// Une commande du clavier ou de la liste, qui agit ici.
    private func geste(_ g: String) {
        switch g {
        case "ecrire": appel += 1
        case "ia": if c.ias.isEmpty { c.relier = .anthropic } else { choixIA = true }
        case "mode": poser(mode.suivant)
        case "joindre": fichier = true
        case "citer":
            var t = (NSApp.keyWindow?.firstResponder as? NSTextView).map { ($0.string as NSString).substring(with: $0.selectedRange()) } ?? ""; if t.isEmpty { t = c.choisi?.t ?? "" }
            guard !t.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { c.annonce = L("Choisissez d’abord un passage."); return }
            texte += (texte.isEmpty ? "" : "\n\n") + t.split(separator: "\n", omittingEmptySubsequences: false).map { "> " + $0 }.joined(separator: "\n") + "\n\n"; appel += 1
        case "fond", "fondsuiv":
            guard !texte.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, !c.ias.isEmpty else { return }; let avant = c.fil?.id; envoyer(); guard texte.isEmpty else { return }
            if g == "fondsuiv", let x = c.vues.first(where: { $0.id != avant && $0.id != c.fil?.id }) { c.aller(x.id) } else { c.accueillir() }
        default: break
        }
    }
    /// Ce qui est dit arrive au bout de ce qui est déjà écrit. Rien ne part : la personne relit et envoie.
    private func dicter(_ d: Voix.Dit) {
        if !enCours.isEmpty, texte.hasSuffix(enCours) { texte.removeLast(enCours.count) }; enCours = ""
        guard !d.texte.isEmpty else { return }; let n = (texte.isEmpty || texte.last?.isWhitespace == true ? "" : " ") + d.texte; texte += n; if !d.fini { enCours = n }
    }
    /// Un message de la file revient dans la zone d'écriture, avec ce qui y était joint.
    private func reprendre(_ i: Int) {
        guard let fil else { return }
        guard texte.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, piece == nil, images.isEmpty else { c.annonce = L("Envoyez ou effacez d’abord le message en cours."); return }
        guard let e = c.retirerFile(fil.id, i) else { return }; texte = e.t; images = e.images; c.cites[fil.id] = e.repond; piece = e.piece.map { (e.nomPiece ?? "", $0) }; appel += 1
    }
    /// Une image attend, et l'IA choisie ne lit que du texte : une autre se prend d'un bouton, le message et l'image restent.
    private var voyante: IA? { c.autoPrend(1, seul: true, .init(projet: true, photo: true)).flatMap { $0.voit ? $0 : nil } }
    /// L'IA ne reçoit que ce qui est écrit sur l'image, lu sur ce Mac.
    private func texteSeul() {
        let l = images.filter(Papiers.image); lit = true
        Task {
            defer { lit = false }; var t: [String] = []; for i in l { if let x = await Document.photo(i), !x.isEmpty { t.append(x) } }
            guard !t.isEmpty else { c.annonce = L("Aucun texte trouvé sur l’image."); return }
            images.removeAll(where: Papiers.image); ajouter(L("Image"), t.joined(separator: "\n\n")); envoyer()
        }
    }
    /// La clé va au coffre, et le message part avec son nom.
    private func garderCollee(_ x: Collee) {
        do { texte = try c.cles.rangerCollees(x.l, texte, c.lieuCles(fil, projet)); c.annonce = x.l.count > 1 ? L("Clés enregistrées") : L("Clé enregistrée"); envoyer(inverse: x.inverse) } catch { c.annonce = ClesMac.motif(error) }
    }
    /// `inverse` : ⌘ Entrée fait l'autre choix, juste pour ce message.
    private func envoyer(inverse: Bool = false) {
        let t = texte.trimmingCharacters(in: .whitespacesAndNewlines); guard !t.isEmpty else { return }
        let x = c.cles.collees(t); if !x.isEmpty { collee = Collee(l: x, inverse: inverse); return }
        if piece == nil, images.isEmpty, c.agentDirect(t) { texte = ""; enCours = ""; return }
        guard !c.ias.isEmpty else { c.relier = .anthropic; return }
        if !c.auto, let x = c.ia, !x.voit, images.contains(where: Papiers.image) { aveugle = true; return }
        if let f = fil, c.occupe(f.id) {
            if c.aise.relance == "non" { c.annonce = L("Attendez la fin de la réponse."); return }
            guard c.files.liste(f.id).count < FileAttente<UUID, Chantier.EnAttente>.max else { c.annonce = L("La file d’attente est pleine : \(String(FileAttente<UUID, Chantier.EnAttente>.max)) messages."); return }
            let arrete = (c.aise.relance == "stop") != inverse; if !arrete, c.files.liste(f.id).isEmpty { c.annonce = L("Message en attente : il partira quand Bob aura fini.") }
            c.envoyer(t, piece: piece?.texte, nomPiece: piece?.nom, images: images, dans: f.id, arrete: arrete, repond: c.cites.removeValue(forKey: f.id), net: net && libre); texte = ""; enCours = ""; piece = nil; images = []; net = false; return
        }
        if fil == nil { let pret = c.projet != nil; c.commencer(t, piece: piece?.texte, nomPiece: piece?.nom, images: images, net: net && libre); if !pret { return } } else { c.envoyer(t, piece: piece?.texte, nomPiece: piece?.nom, images: images, dans: fil?.id, repond: fil.flatMap { c.cites.removeValue(forKey: $0.id) }, net: net && libre) }
        texte = ""; enCours = ""; piece = nil; images = []; net = false
    }
}

/// Les applications Google allumées dans cette discussion : la personne voit toujours ce que l'IA peut lire.
private struct AppliquesVue: View {
    let fil: Fil?
    @Environment(Chantier.self) private var c
    var body: some View {
        let l = c.serveurs.liste.filter { Google($0) != nil && c.sert($0, fil) }
        if !l.isEmpty { HStack(spacing: 12) { ForEach(l) { s in HStack(spacing: 4) { Label(s.nom, systemImage: "link"); Bouton("xmark", L("Retirer \(s.nom)")) { c.poser(s, false, fil) } } } }.font(.callout).foregroundStyle(Palette.doux) }
    }
}

/// Pourquoi le mode Auto a pris cette IA.
private struct PourquoiVue: View {
    let k: MessageCode.Choix, ia: String
    private func un(_ t: String, _ v: String) -> some View { VStack(alignment: .leading, spacing: 1) { Text(t).bold(); Text(v).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true) } }
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(L("Pourquoi cette IA ?")).font(.headline)
            un(L("Demande"), Auto.niveaux[k.n]); un(L("Raison"), Auto.dire(k.p))
            if k.pris == true { un(L("Choix"), L("Votre choix, dans les paramètres")) }
            un(L("IA qui a répondu"), ia)
            if let r = k.rel { un(L("Remplace"), L("\(r), qui ne répondait pas")) }
            if let e = k.eco, let q = k.contre { un(L("Économie estimée"), L("\(Chiffres.argent(e)) de moins qu’avec \(q)")) }
        }
        .frame(width: 280, alignment: .leading).padding(16).foregroundStyle(Palette.encre)
    }
}
#endif
