#if os(macOS)
import Atelier
import AVFoundation
import SwiftUI

// Les réglages de Working Bob, rangés comme sur PC : les rubriques à gauche, les réglages à droite.

enum Rubrique: String, CaseIterable {
    case general, apparence, clavier, fournisseurs, auto, usage, outils, savoir, skills, mcp, navigateur, discussion, convs, voix, captures, archives, projets, editeur, versions, copies, taches, nuit, flux, appareils, distants, partage, compte, cles, prive, bien, maintenance, labo, propos
    var nom: String {
        switch self {
        case .general: L("Général"); case .apparence: L("Apparence"); case .clavier: L("Raccourcis clavier"); case .fournisseurs: L("Fournisseurs"); case .auto: L("Mode Auto"); case .usage: L("Utilisation"); case .outils: L("Outils"); case .savoir: L("Savoir"); case .skills: "Skills"; case .mcp: L("Serveurs MCP"); case .navigateur: L("Navigateur")
        case .discussion: L("Discussion"); case .convs: L("Habitudes"); case .voix: L("Voix et yap"); case .captures: L("Captures d’écran"); case .archives: L("Archives")
        case .projets: L("Dépôts"); case .editeur: L("Éditeur"); case .versions: L("Modifications et GitHub"); case .copies: L("Worktrees"); case .taches: L("Agents"); case .nuit: L("Travail de nuit"); case .flux: L("Suites d’étapes")
        case .appareils: L("Appareils et simulateurs"); case .distants: L("Environnements distants"); case .partage: L("Partage et tunnels")
        case .compte: L("Compte"); case .cles: L("Clés"); case .bien: L("Bien-être")
        case .prive: L("Confidentialité"); case .maintenance: L("Maintenance"); case .labo: L("En cuisine"); case .propos: L("À propos")
        }
    }
    var image: String {
        switch self {
        case .general: "switch.2"; case .apparence: "paintpalette"; case .clavier: "keyboard"; case .fournisseurs: "sparkles"; case .auto: "wand.and.sparkles"; case .usage: "gauge.with.dots.needle.33percent"; case .outils: "cube"; case .savoir: "books.vertical"; case .skills: "book"; case .mcp: "powerplug"; case .navigateur: "globe"
        case .discussion: "bubble.left"; case .convs: "bubble.left.and.bubble.right"; case .voix: "mic"; case .captures: "camera.viewfinder"; case .archives: "archivebox"
        case .projets: "folder"; case .editeur: "pencil"; case .versions: "arrow.triangle.branch"; case .copies: "square.on.square"; case .taches: "clock"; case .nuit: "moon"; case .flux: "forward"
        case .appareils: "iphone"; case .distants: "terminal"; case .partage: "link"
        case .compte: "person.crop.circle"; case .cles: "key"; case .bien: "heart"
        case .prive: "lock"; case .maintenance: "wrench.and.screwdriver"; case .labo: "frying.pan"; case .propos: "info.circle"
        }
    }
    static var groupes: [(nom: String, l: [Rubrique])] { [("", [.general, .apparence, .clavier]), (L("IA"), [.fournisseurs, .auto, .usage, .outils, .savoir, .skills, .mcp, .navigateur]), (L("Discussions"), [.discussion, .convs, .voix, .captures, .archives]), (L("Code"), [.projets, .editeur, .versions, .copies]), (L("Travail automatique"), [.taches, .nuit, .flux]), (L("Autres appareils"), [.appareils, .distants, .partage]), (L("Compte"), [.compte, .cles, .prive, .bien]), (L("Aide et maintenance"), [.maintenance, .labo, .propos])] }
}
/// Un réglage, retrouvé par son nom dans la recherche.
struct Rang: Identifiable { let titre: String, vue: AnyView; var id: String { titre }; init<V: View>(_ t: String, @ViewBuilder _ v: () -> V) { titre = t; vue = AnyView(v()) } }
struct Carte: Identifiable { let titre: String, rangs: [Rang]; var id: String { titre + "/" + (rangs.first?.titre ?? "") }; init(_ t: String, _ l: [Rang]) { titre = t; rangs = l } }

struct ReglagesWB: View {
    @Bindable var c: Chantier
    @Environment(Etat.self) private var etat
    @State private var cherche = ""
    @State private var legal = false
    @State private var licences = false
    @State private var langue = Langue.ici
    @State private var variables: Abonnement?
    @State private var serveur = false
    @FocusState private var loupe: Bool

    private func sans(_ t: String) -> String { t.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: nil) }
    /// La recherche lit aussi le contenu de chaque rubrique : « branche » trouve Modifications et GitHub.
    private func montree(_ r: Rubrique) -> Bool {
        let q = sans(cherche.trimmingCharacters(in: .whitespaces)); if q.isEmpty { return true }
        if sans(r.nom).contains(q) { return true }
        return cartes(r).contains { x in sans(x.titre).contains(q) || x.rangs.contains { sans($0.titre).contains(q) } }
    }
    var body: some View {
        HStack(spacing: 0) {
            VStack(alignment: .leading, spacing: 8) {
                HStack { Image(systemName: "magnifyingglass").foregroundStyle(Palette.doux); TextField(L("Rechercher un réglage"), text: $cherche).textFieldStyle(.plain).focused($loupe).onSubmit { if let r = Rubrique.allCases.first(where: montree) { c.rubrique = r } } }.font(.wb(size: 13)).padding(.horizontal, 10).frame(height: 32).cadre(Palette.champ, coins: 16)
                ScrollView {
                    VStack(alignment: .leading, spacing: 2) {
                        ForEach(Rubrique.groupes, id: \.nom) { g in
                            let l = g.l.filter(montree)
                            if !l.isEmpty {
                                if !g.nom.isEmpty { Text(g.nom).font(.wb(size: 12, weight: .medium)).foregroundStyle(Palette.doux).padding(.leading, 10).padding(.top, 10) }
                                ForEach(l, id: \.self) { r in LigneMenu(r.image, r.nom, choisie: c.rubrique == r) { c.rubrique = r }.repere(c.rubrique == r ? .rubrique : nil) }
                            }
                        }
                    }
                }
            }
            .padding(.horizontal, 10).padding(.top, 14).frame(width: 215)
            Trait(debout: true)
            page.frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .sheet(isPresented: $legal) { InfosLegales() }
        .sheet(isPresented: $licences) { LicencesVue() }
        .sheet(item: $variables) { VariablesOutil(o: $0) }
        .sheet(isPresented: $serveur) { ServeurVue() }
    }
    @ViewBuilder private var page: some View {
        switch c.rubrique {
        case .usage: Utilisation()
        case .clavier: ClavierVue()
        case .projets: ProjetsVue()
        case .savoir: OutilsVue(seule: .regles)
        case .skills: SkillsVue()
        case .mcp: OutilsVue(seule: .mcp)
        case .voix: OutilsVue(seule: .voix)
        case .taches: OutilsVue(seule: .taches)
        case .nuit: OutilsVue(seule: .nuit)
        case .flux: OutilsVue(seule: .flux)
        case .archives: ArchivesVue()
        case .appareils: AppareilsVue()
        case .distants: DistantsVue()
        case .partage: PartageVue()
        case .maintenance: MaintenanceVue()
        case .compte: ComptePage()
        case .cles: ClesReglages()
        case .bien: BienVue()
        default:
            VStack(alignment: .leading, spacing: 0) {
                HStack { Text(c.rubrique.nom).font(.wb(size: 20, weight: .semibold)); Spacer(); if [.general, .apparence, .discussion, .convs, .versions, .copies, .navigateur, .captures, .labo].contains(c.rubrique) { Button(L("Rétablir les réglages")) { retablir() }.buttonStyle(Second()) } }.padding(.top, 16).padding(.horizontal, 20)
                Form {
                    if c.rubrique == .apparence { ApparenceWB(c: c) }
                    ForEach(cartes(c.rubrique)) { x in Section { ForEach(x.rangs) { $0.vue } } header: { if !x.titre.isEmpty { Text(x.titre) } } }
                    if c.rubrique == .prive { Souvenirs(); CompteurEau(litres: etat.donnees.eau ?? 0) }
                }
                .formStyle(.grouped).scrollContentBackground(.hidden).id(c.rubrique)
            }
            .frame(maxWidth: 760).frame(maxWidth: .infinity)
        }
    }
    private func retablir() {
        c.demander(L("Rétablir les réglages ?"), L("Tous les réglages de Working Bob reviennent à ceux du début. Vos dépôts, vos discussions et vos clés restent."), oui: L("Rétablir")) { oui in
            guard oui else { return }; let v = c.aise; var n = Confort(); n.flux = v.flux; n.outils = v.outils; n.guides = v.guides; n.skok = v.skok; n.skoff = v.skoff; n.skman = v.skman; n.skapp = v.skapp; n.revue = v.revue; n.souhaits = v.souhaits; n.touches = v.touches; n.quand = v.quand; n.prenom = v.prenom; n.pause = v.pause; n.soir = v.soir; c.aise = n; c.donnees.couleurs = nil
        }
    }

    // MARK: Les pièces

    private func oui(_ t: String, _ d: String = "", _ k: WritableKeyPath<Confort, Bool?>, inverse: Bool = false) -> Rang { lie(t, d, Binding { (c.aise[keyPath: k] == true) != inverse } set: { c.aise[keyPath: k] = $0 != inverse ? true : nil }) }
    private func lie(_ t: String, _ d: String, _ b: Binding<Bool>) -> Rang { Rang(t) { Toggle(isOn: b) { Text(t); if !d.isEmpty { Text(d) } } } }
    /// Plusieurs éléments à montrer ou non : ceux qui sont cachés sont écrits dans le réglage.
    private func cases(_ k: WritableKeyPath<Confort, [String]?>, _ l: [(String, String)], cache: Bool = true) -> [Rang] {
        l.map { x, t in lie(t, "", Binding { (c.aise[keyPath: k] ?? []).contains(x) != cache } set: { montre in
            var v = (c.aise[keyPath: k] ?? []).filter { $0 != x }; if montre == !cache { v.append(x) }; c.aise[keyPath: k] = v.isEmpty ? nil : v
        }) }
    }
    private func choix(_ t: String, _ d: String = "", _ k: WritableKeyPath<Confort, String?>, _ l: [(String, String)], dessin: String? = nil, _ noms: [String: String] = [:]) -> Rang {
        if let dessin { return Rang(t) { ChoixDessine(t, d, dessin: dessin, l.map { ($0, $1, noms[$0] ?? $0) }, Binding { c.aise[keyPath: k] ?? "" } set: { c.aise[keyPath: k] = $0.isEmpty ? nil : $0 }) } }
        return Rang(t) { Picker(selection: Binding { c.aise[keyPath: k] ?? "" } set: { c.aise[keyPath: k] = $0.isEmpty ? nil : $0 }) { ForEach(l, id: \.0) { x, n in Text(n).tag(x) } } label: { Text(t); if !d.isEmpty { Text(d) } } }
    }
    private func nombre(_ t: String, _ d: String = "", _ k: WritableKeyPath<Confort, Int?>, _ defaut: Int, _ l: [(Int, String)], dessin: String? = nil, _ noms: [Int: String] = [:]) -> Rang {
        if let dessin { return Rang(t) { ChoixDessine(t, d, dessin: dessin, l.map { ($0, $1, noms[$0] ?? String($0)) }, Binding { c.aise[keyPath: k] ?? defaut } set: { c.aise[keyPath: k] = $0 == defaut ? nil : $0 }) } }
        return Rang(t) { Picker(selection: Binding { c.aise[keyPath: k] ?? defaut } set: { c.aise[keyPath: k] = $0 == defaut ? nil : $0 }) { ForEach(l, id: \.0) { x, n in Text(n).tag(x) } } label: { Text(t); if !d.isEmpty { Text(d) } } }
    }
    private func champ(_ t: String, _ d: String, _ k: WritableKeyPath<Confort, String?>, _ ex: String) -> Rang { texte(t, d, Binding { c.aise[keyPath: k] ?? "" } set: { c.aise[keyPath: k] = $0.isEmpty ? nil : $0 }, ex) }
    private func texte(_ t: String, _ d: String, _ b: Binding<String>, _ ex: String) -> Rang { Rang(t) { TextField(text: b, prompt: Text(verbatim: ex)) { Text(t); if !d.isEmpty { Text(d) } } } }
    private func zone(_ t: String, _ d: String, _ k: WritableKeyPath<Confort, String?>, _ ex: String, _ n: Int = 5) -> Rang {
        Rang(t) { VStack(alignment: .leading, spacing: 4) { Text(t); Text(d).font(.callout).foregroundStyle(.secondary); TextField("", text: Binding { c.aise[keyPath: k] ?? "" } set: { c.aise[keyPath: k] = $0.isEmpty ? nil : String($0.prefix(8000)) }, prompt: Text(verbatim: ex), axis: .vertical).labelsHidden().accessibilityLabel(t).lineLimit(n...14) } }
    }
    private func glisse(_ t: String, _ d: String, _ k: WritableKeyPath<Confort, Int?>, _ r: ClosedRange<Double>, pas: Double, _ defaut: Int, _ u: String) -> Rang {
        Rang(t) { LabeledContent { HStack { Slider(value: Binding { Double(c.aise[keyPath: k] ?? defaut) } set: { c.aise[keyPath: k] = Int($0) == defaut ? nil : Int($0) }, in: r, step: pas).frame(width: 170).accessibilityLabel(t); Text(verbatim: "\(c.aise[keyPath: k] ?? defaut)\(u)").monospacedDigit().frame(width: 52, alignment: .trailing) } } label: { Text(t); if !d.isEmpty { Text(d) } } }
    }
    private func bouton(_ t: String, _ d: String = "", _ n: String, _ f: @escaping () -> Void) -> Rang { Rang(t) { LabeledContent { Button(n, action: f) } label: { Text(t); if !d.isEmpty { Text(d) } } } }
    private func uneIA(_ t: String, _ d: String, _ k: WritableKeyPath<Confort, String?>, _ vide: String, _ l: [IA]) -> Rang { choix(t, d, k, [("", vide)] + l.map { ($0.id, $0.nom) }) }

    // MARK: Les pages

    private func cartes(_ r: Rubrique) -> [Carte] {
        switch r {
        case .general: general
        case .apparence: apparence
        case .fournisseurs: fournisseurs
        case .auto: niveauxAuto
        case .outils: outils
        case .navigateur: pagesWeb
        case .discussion: discussion
        case .convs: convs
        case .captures: captures
        case .editeur: editeur
        case .versions: versions
        case .copies: copies
        case .prive: [Carte("", [Rang(L("Vos discussions")) { LabeledContent(L("Vos discussions"), value: c.compte.copie != nil ? L("Copiées chiffrées entre vos appareils") : L("Restent sur cet appareil")).repere(.prive) }]),
            Carte(L("Ce qui sort de l’appareil"), [Rang(L("Ce qui sort de l’appareil")) { VStack(alignment: .leading, spacing: 8) { ForEach(c.sorties, id: \.self) { Text($0).fixedSize(horizontal: false, vertical: true) } } }])]
        case .maintenance: [L("Reprendre après un redémarrage"), L("Activité en arrière-plan"), L("Outils en ligne de commande"), L("Garder les journaux et les images jointes"), L("Diagnostics"), L("Canal de mise à jour"), L("Télécharger mes données"), L("Restaurer mes données"), L("Effacer toutes mes discussions"), L("Alléger les anciennes discussions"), L("Garder l’ordinateur éveillé")].map { t in Carte("", [Rang(t) { EmptyView() }]) }
        case .compte: [Carte("", [L("Synchronisation"), L("Mot de passe"), L("Double authentification"), L("Prénom")].map { t in Rang(t) { EmptyView() } })]
        case .cles: [Carte("", [L("Ajouter une clé"), L("Données à un programme")].map { t in Rang(t) { EmptyView() } })]
        case .labo: [Carte("", [Rang(L("Fonctionnalités en bêta et en test")) { VStack(alignment: .leading, spacing: 3) { Text(L("Fonctionnalités en bêta et en test")).bold(); Text(L("Bob les teste encore : elles peuvent changer, ou rater de temps en temps. Allumez celles que vous voulez goûter.")).foregroundStyle(.secondary) } },
            oui(L("Mode diffusion"), L("Masque à l’écran les adresses e-mail, les adresses IP et les clés reconnues, pour partager votre écran. Certaines peuvent rester visibles. Le texte envoyé et copié ne change pas."), \.diffusion),
            oui(L("Couleur du groupe"), L("Le haut d’une discussion prend une teinte propre à son groupe ou à son dépôt."), \.groupefond),
            oui(L("Résumer en arrière-plan"), L("Juste après une réponse, si la discussion est presque pleine : la demande suivante n’attend pas. Une petite demande de plus."), \.compactfond),
            oui(L("Oublier les anciennes étapes"), L("Les étapes de Bob quittent toutes seules les discussions de plus de 30 jours. Les messages et les réponses restent."), \.etapesvieux)])]
        case .propos: [Carte("", [Rang("Working Bob") { LabeledContent("Working Bob", value: Version.ici) }, Rang(L("Informations légales")) { Button(L("Informations légales")) { legal = true }.buttonStyle(.link) }, Rang(L("Licences des composants")) { Button(L("Licences des composants")) { licences = true }.buttonStyle(.link) }, Rang(L("Commande « workingbob »")) { CommandeVue() },
            Rang(L("Revoir la visite guidée")) { Button(L("Revoir la visite guidée"), systemImage: "sparkles") { c.visiter(0, neuves: false) }.buttonStyle(.link).repere(.revoir) }, Rang(L("Voir les nouveautés")) { Button(L("Voir les nouveautés"), systemImage: "sparkles") { c.visiter(0, neuves: true) }.buttonStyle(.link) }, Rang(L("Page d’accueil du site")) { Link(L("Page d’accueil du site"), destination: URL(string: "https://thanksbob.app/")!) }])]
        case .clavier: [Carte("", Raccourci.tous.map { x in Rang(x.nom) { EmptyView() } })]
        case .usage, .savoir, .skills, .mcp, .voix, .archives, .projets, .taches, .nuit, .flux, .appareils, .distants, .partage, .bien: []
        }
    }
    private var pagesWeb: [Carte] {
        let l = Pages.profils(c.aise.profils)
        var d: [Rang] = [champ(L("Profils"), L("Des noms séparés par des virgules. Chaque profil garde ses propres connexions : un pour le travail, un pour vous."), \.profils, L("Travail, Perso"))]
        if !l.isEmpty { d.append(choix(L("Profil utilisé"), L("Le navigateur se rouvre avec les connexions de ce profil."), \.profil, [("", L("Par défaut"))] + l.map { ($0, $0) })) }
        d.append(oui(L("Garder un aperçu flottant"), L("Panneau fermé, la page reste visible en petit, dans un coin."), \.navflotte))
        d.append(oui(L("Voir l’application pendant qu’elle se construit"), L("Sa page s’ouvre à côté de la discussion, et se recharge à chaque fichier modifié."), \.sansvif, inverse: true))
        d.append(oui(L("Laisser l’IA utiliser le navigateur"), L("Elle ouvre, lit et essaie les sites de cet ordinateur (localhost). Avec votre clé ou votre abonnement."), \.navia))
        if c.aise.navia == true {
            d.append(oui(L("Aussi sur les vrais sites"), L("Pour les services sans MCP. Bob demande votre accord pour chaque site, puis avant d’envoyer, de payer ou de supprimer."), \.navsites))
            if c.aise.navsites == true { d.append(champ(L("Sites toujours autorisés"), L("Séparés par des virgules. Retirez-en un pour que Bob redemande."), \.sitesia, "exemple.fr")) }
        }
        d.append(oui(L("Navigation sans traces"), L("Connexions, cookies et pages gardées sont effacés à chaque ouverture de Working Bob."), \.navprive))
        d.append(bouton(L("Effacer les données du navigateur"), L("Connexions, cookies et pages gardées. Vos dépôts ne changent pas."), L("Effacer")) { c.demander(L("Effacer les données du navigateur"), L("Connexions, cookies et pages gardées. Vos dépôts ne changent pas."), oui: L("Effacer"), danger: true) { if $0 { Task { await c.viderNavigateur() } } } })
        return [Carte("", [champ(L("Page d’accueil"), L("Ouverte avec le navigateur du panneau de droite."), \.accueil, "localhost:3000"),
            choix(L("Moteur de recherche"), L("Ce que la barre d’adresse cherche quand vous n’y écrivez pas une adresse."), \.moteur, [("", "DuckDuckGo"), ("google", "Google"), ("bing", "Bing"), ("qwant", "Qwant"), ("ecosia", "Ecosia"), ("brave", "Brave")], dessin: "moteur"),
            Rang(L("Ouvrir les liens des réponses dans")) { ChoixDessine(L("Ouvrir les liens des réponses dans"), L("Les adresses de votre ordinateur (localhost) s’ouvrent toujours dans Working Bob."), dessin: "liens", [(false, L("Le navigateur de l’ordinateur"), ""), (true, "Working Bob", "1")], Binding { c.aise.liens == true } set: { c.aise.liens = $0 ? true : nil }) }]), Carte(L("Données"), d)]
    }
    private var captures: [Carte] {
        let touche = Raccourci.tous.first { $0.id == "capture" }.map(c.touches) ?? ""
        var l: [Rang] = [oui(L("Captures d’écran"), L("Rien n’est capturé sans votre clic. L’ordinateur demande votre accord la première fois."), \.sanscap, inverse: true),
            bouton(L("Joindre une capture d’écran"), L("Montrez à Bob ce que vous voyez : l’image d’une fenêtre ou de tout l’écran se joint à votre message."), L("Essayer")) { Task { await c.capturer() } },
            bouton(L("Raccourci de capture"), Touches.ecrit(touche), L("Modifier")) { c.rubrique = .clavier },
            lie(L("Depuis toutes les applications"), L("Le même raccourci marche quand Working Bob est derrière : il prend la fenêtre devant."), Binding { c.aise.capglobal == true } set: { v in if v, !Captures.possible(touche) { c.annonce = L("Choisissez d’abord un raccourci avec ⌘ et une lettre.") } else { c.aise.capglobal = v ? true : nil } }),
            oui(L("Son de capture"), L("Un son bref quand l’image est prise."), \.capmuet, inverse: true)]
        if c.aise.capmuet != true { l.append(Rang(L("Choix du son")) { Picker(L("Choix du son"), selection: Binding { c.aise.capson ?? "" } set: { c.aise.capson = $0.isEmpty ? nil : $0; Captures.son($0) }) { Text(L("Clic")).tag(""); Text(L("Doux")).tag("doux"); Text(L("Cloche")).tag("cloche") } }) }
        l.append(oui(L("Joindre aussi le texte de la fenêtre"), L("Ce que votre Mac lit dans l’image. Plus fidèle que l’image pour un long texte."), \.captexte))
        l.append(oui(L("Flash de capture"), L("Un bref éclair à l’écran quand l’image est prise."), \.capsansflash, inverse: true))
        return [Carte("", l), Carte(L("Vidéos"), [bouton(L("Enregistrer une vidéo de l’écran"), L("Une fenêtre ou tout l’écran, gardé dans un fichier sur votre ordinateur."), Film.commun.debut == nil ? L("Commencer") : L("Arrêter")) { c.filmer() },
            oui(L("Avec votre voix"), L("Le micro est enregistré avec l’image."), \.vidvoix), choix(L("Fluidité"), L("60 images par seconde donnent un fichier plus lourd."), \.vidfps, [("", "30"), ("60", "60")]),
            oui(L("Montrer les clics et les touches"), L("Dans le navigateur de Working Bob et dans ses fenêtres. Ce qui est tapé dans un mot de passe n’apparaît jamais."), \.vidtouches)])]
    }
    private var general: [Carte] {
        var menu: [Rang] = [oui(L("Regrouper par classeur"), L("Sans classeur, les discussions d’un même dépôt restent ensemble."), \.aplat, inverse: true), choix(L("Ordre des blocs"), "", \.ordre, [("", L("Dernier message")), ("nom", L("Nom")), ("main", L("À la main"))], dessin: "ordre")]
        menu.append(oui(L("Section En cours"), L("Les discussions où Bob travaille, ou qui vous attendent, passent en haut."), \.encours))
        menu += cases(\.sansnav, [("home", L("Nouvelle discussion")), ("agents", L("Agents")), ("cx", L("Applications")), ("prs", L("Pull requests")), ("tickets", L("Tickets")), ("usage", L("Utilisation"))])
        return [
        Carte(L("Notifications"), [oui(L("Notifications"), L("Un message de l’ordinateur quand Bob a fini, échoue ou attend votre accord, si vous êtes dans une autre fenêtre."), \.sansNotif, inverse: true),
            oui(L("Seulement quand Bob a besoin de vous"), L("Accords et échecs. Les réponses terminées restent silencieuses."), \.besoin),
            oui(L("Message dans l’application"), L("Quand une autre discussion se termine pendant que vous travaillez."), \.sansappli, inverse: true), oui(L("IA installée"), "", \.nins)]),
        Carte(L("Menu de gauche"), menu),
        Carte(L("Confirmations"), [oui(L("Avant de supprimer une discussion"), "", \.sansConfirmer, inverse: true), oui(L("Avant d’archiver une discussion"), "", \.carch), oui(L("Avant de désépingler une discussion"), "", \.cepingle), oui(L("Avant d’arrêter un terminal"), L("Ce qui tourne dedans s’arrête avec lui."), \.cterm)]),
        Carte(L("Affichage"), [oui(L("Montrer ce qui reste"), L("Les jauges du contexte et de la limite du mois se vident au lieu de se remplir."), \.reste), nombre(L("Format de l’heure"), "", \.heure, 0, [(0, L("Celui de l’ordinateur")), (12, L("12 h")), (24, L("24 h"))], dessin: "heure", [0: ""])]),
        Carte(L("Fermer l’application"), [choix(L("Quitter avec ⌘Q"), L("Pour ne pas tout fermer par erreur."), \.quitter, [("", L("Tout de suite")), ("double", L("Deux appuis")), ("long", L("Appui long"))])]),
        ]
    }
    private var apparence: [Carte] { [
        Carte("", [glisse(L("Opacité du verre"), L("Plus bas, les menus et les fenêtres laissent voir ce qui est derrière, flouté."), \.verre, 0...100, pas: 10, 0, " %")]),
        Carte(L("Lignes du menu"), cases(\.lignefil, [("etat", L("Point de couleur"))]) + cases(\.lignefilplus, [("heure", L("Dernier message")), ("logo", L("Logo de la branche")), ("branche", L("Branche")), ("logoia", L("Logo de l’IA")), ("ia", L("IA"))], cache: false)
            + [bouton(L("Que veulent dire ces logos ?"), "", L("Voir")) { c.legende = true }]),
        Carte(L("Détails de la discussion"), cases(\.sanscarte, [("ia", L("IA et confidentialité")), ("projet", L("Dépôt")), ("scripts", L("Scripts")), ("versions", L("Versions")), ("documents", L("Documents")), ("memoire", L("Mémoire"))])),
        Carte(L("Interface"), [
            Rang(L("Langue")) { Picker(L("Langue"), selection: $langue) { ForEach(Langue.toutes, id: \.self) { Text(verbatim: Langue.nom($0)).tag($0) } }.onChange(of: langue) { Langue.choisir(langue) }; if langue != Langue.ici { Text(L("Fermez Working Bob, puis rouvrez-le pour changer de langue.")).foregroundStyle(.secondary) } },
            lie(L("Animations"), L("La mascotte et les transitions"), Binding { etat.donnees.sansAnimations != true } set: { etat.donnees.sansAnimations = !$0 }),
            nombre(L("Largeur de la discussion"), "", \.large, 0, [(0, L("Confortable")), (1, L("Large")), (2, L("Toute la place"))], dessin: "largeur", [0: "", 1: "large", 2: "pleine"]),
            choix(L("Largeur du panneau de droite"), L("Fichiers, modifications et navigateur."), \.pd, [("etroit", L("Étroit")), ("", L("Normal")), ("large", L("Large"))], dessin: "pd"),
            Rang(L("Taille des sections")) { LabeledContent { if c.aise.tailles != nil { Button(L("Remettre")) { c.aise.tailles = nil } } } label: { Text(L("Taille des sections")); Text(L("Tirez le bord d’une section : menu, panneau de droite, liste des fichiers, terminal, zone d’écriture.")) } },
            choix(L("Largeurs du panneau de droite"), L("Quand vous tirez son bord."), \.panfil, [("", L("La même partout")), ("1", L("Une par discussion"))]),
            choix(L("Aperçu des pages"), L("La hauteur des pages que Bob crée dans la discussion."), \.apercuh, [("", L("Normale")), ("haut", L("Haute")), ("plein", L("Toute la hauteur"))]),
            choix(L("Réflexion de l’IA"), L("Sous la zone d’écriture."), \.effortvue, [("", L("Masquée")), ("mot", L("En un mot")), ("barres", L("En barres"))]),
            oui(L("Formules mathématiques"), L("Ce que l’IA écrit en LaTeX s’affiche comme dans un livre."), \.sansmaths, inverse: true)]),
        Carte(L("Typographie"), [
            champ(L("Police de l’interface"), L("Le nom d’une police installée sur cet ordinateur. Vide : celle de Working Bob."), \.policeNom, "Avenir Next"),
            glisse(L("Taille du texte"), L("Celle des menus. Les discussions suivent."), \.corps, 12...20, pas: 1, 14, " px"),
            nombre(L("Taille du texte des discussions"), "", \.taille, 100, [80, 90, 100, 110, 125, 140, 160].map { ($0, "\($0) %") }),
            nombre(L("Police des réponses"), "", \.police, 0, [(0, L("Celle du Mac")), (1, L("Ronde")), (2, L("À empattements"))]),
            Rang("apercu") { Text(L("Bob lit votre dépôt, propose une modification et attend votre accord.")).font(.wb(size: 14)).foregroundStyle(Palette.encre) },
            champ(L("Police du code"), L("Pour le code, les modifications et les commandes. Le terminal garde la sienne."), \.mono, "Menlo"),
            glisse(L("Taille du code"), L("Dans l’éditeur et le terminal."), \.tcode, 11...18, pas: 1, 13, " px"),
            Rang("apercu-code") { DifferencesVue(d: .init(l: [.init("-", "const total = prix * 1.2;"), .init("+", "const total = prix * (1 + tva);")])).environment(\.confort, c.aise) },
            oui(L("Revenir à la ligne"), L("Dans l’éditeur, pour les lignes longues"), \.retour)]),
    ] }
    private var discussion: [Carte] {
        var haut = [choix(L("Envoyer avec"), L("Maj + Entrée va toujours à la ligne."), \.envoi, [("", L("Entrée")), ("ctrl", L("⌘ Entrée"))], dessin: "envoi"),
            oui(L("Suivre les règles du dépôt"), L("Bob lit les fichiers AGENTS.md, CLAUDE.md, .cursorrules et .cursor/rules du dépôt. Ils ne donnent jamais un accord à votre place."), \.sansregles, inverse: true),
            oui(L("Chercher par le sens"), L("Bob trouve un passage par ce qu’il fait, et voit quels fichiers dépendent les uns des autres. L’index se fait sur cet ordinateur, sans rien envoyer."), \.sansindex, inverse: true),
            choix(L("Pendant que Bob répond"), L("Les messages en attente partent un par un, dans l’ordre. Une erreur ou « Arrêter » met la file en pause."), \.relance, [("non", L("Ne rien envoyer")), ("", L("Mettre en attente")), ("stop", L("Arrêter Bob et envoyer"))], dessin: "relance")]
        if c.aise.relance != "non", c.aise.envoi != "ctrl" { haut.append(oui(L("Faire l’inverse avec ⌘ Entrée"), c.aise.relance == nil ? L("Arrête Bob et envoie, juste pour ce message.") : L("Met en attente, juste pour ce message."), \.ctrlinverse)) }
        haut += [oui(L("Mise en forme pendant l’écriture"), L("Le gras, le code et les listes se voient dans la zone d’écriture."), \.riche),
            nombre(L("Images jointes"), L("Une grande image est lue plus finement, et plus lentement."), \.img, 0, [(640, L("Petites")), (0, L("Normales")), (2000, L("Grandes"))], dessin: "img", [0: ""]),
            oui(L("Ouvrir les discussions à votre dernier message"), L("Sinon, tout en bas de la discussion."), \.fin, inverse: true)]
        var bob: [Rang] = [choix(L("Longueur des réponses"), "", \.longueur, [("court", L("Courtes")), ("", L("Normales")), ("long", L("Détaillées"))], dessin: "lg"), choix(L("Ton"), "", \.ton, [("", L("Chaleureux")), ("doux", L("Doux")), ("direct", L("Direct"))], dessin: "ton")]
        if Langue.ici != "en" { bob.append(oui(L("Bob me tutoie"), "", \.tu)) }
        bob.append(zone(L("Vos instructions pour chaque dépôt"), "", \.souhaits, L("Par exemple : couleurs douces, gros boutons"), 3))
        return [Carte("", haut),
            Carte(L("Discussions entre elles"), [choix(L("Messages d’une discussion à l’autre"), L("L’IA peut lire vos autres discussions et leur écrire, même si le dépôt n’est pas le même. Une discussion interrogée ne modifie rien sans votre accord. Celles restées sur ce Mac ne partent pas vers une IA en ligne."), \.fils, [("", L("Toutes seules")), ("demande", L("Avec mon accord")), ("non", L("Jamais"))])]),
            Carte(L("Activité de Bob"), [choix(L("Étapes de Bob"), L("Les fichiers lus, les recherches et les commandes."), \.etapes, [("", L("Repliées")), ("1", L("Ouvertes")), ("rate", L("Seulement les ratées")), ("zen", L("Masquées"))], dessin: "etapes"), oui(L("Tokens et coût"), L("Sous chaque réponse"), \.sanscout, inverse: true),
                choix(L("Fichiers cités par Bob"), L("Un clic sur leur nom les ouvre."), \.oufichier, [("", L("Dans le panneau")), ("grand", L("En grand")), ("non", L("Pas de lien"))])]),
            Carte(L("Lecteur d’écran"), [choix(L("Annonce à la fin d’une réponse"), "", \.annonce, [("statut", L("« Bob a répondu »")), ("", L("Avec le texte de la réponse"))], dessin: "annonce"), oui(L("Nom de la discussion dans le titre de la fenêtre"), "", \.titrefil)]),
            Carte(L("Réponses de Bob"), bob)]
    }
    private var convs: [Carte] {
        let l = c.ias, compris = c.aise.reports.map { !Preferences.moments($0).isEmpty } ?? true
        return [
            Carte(L("Rangement"), [nombre(L("Archiver toute seule"), L("Une discussion sans message depuis ce temps. Rien n’est effacé."), \.archive, 0, [(0, L("Jamais")), (7, L("7 jours")), (30, L("30 jours")), (90, L("90 jours"))], dessin: "clos", [0: ""]),
                oui(L("Garder les discussions épinglées et celles qui vous attendent"), L("Elles ne sont jamais archivées toutes seules."), \.closToutes, inverse: true),
                oui(L("Archiver après la fusion"), L("Quand vous fusionnez ici la pull request d’une discussion."), \.closfusion),
                nombre(L("Effacer mes discussions après"), "", \.efface, 0, [(0, L("Jamais")), (30, L("30 jours")), (90, L("90 jours")), (365, L("365 jours"))], dessin: "rggarde")]),
            Carte(L("Reporter"), [nombre(L("Le matin commence à"), L("Pour « Demain matin » et « Lundi matin », quand vous reportez une discussion."), \.matin, 9, [(7, L("7 h")), (8, L("8 h")), (9, L("9 h")), (10, L("10 h"))], dessin: "matin", [9: ""]),
                champ(L("Moments proposés"), compris ? L("Séparés par des virgules. Vide : 1 heure, 3 heures, demain, lundi.") : L("Bob n’a pas compris. Écrivez par exemple : 30 min, 2 h, vendredi, 18:30."), \.reports, L("30 min, 2 h, vendredi"))]),
            Carte(L("Nouvelles discussions"), [uneIA(L("IA de départ"), L("Vide : la dernière choisie."), \.iadef, L("La dernière choisie"), l),
                choix(L("Réflexion de départ"), L("Pour les IA qui ont ce réglage."), \.effdef, [("", L("La dernière choisie"))] + Effort.allCases.map { ($0.rawValue, $0.nom) }),
                choix(L("Où travailler"), L("Dans une copie, le dossier ouvert ne change pas tant que vous ne fusionnez pas."), \.lieudef, [("", L("Dans le dossier")), ("copie", L("Dans une copie neuve"))]),
                oui(L("Titre écrit par l’IA"), L("Sinon, le début de votre premier message."), \.titres)]),
            Carte(L("Nouveaux dépôts"), [oui(L("Ranger les dépôts clonés par site"), L("Par exemple Code/github.com/equipe/boutique."), \.clonehote), champ(L("Dossier de départ"), L("Celui qui s’ouvre quand vous choisissez un dossier. Vide : celui de l’ordinateur."), \.depart, "~/Projets")]),
            Carte(L("Quand une IA ne répond pas"), [uneIA(L("IA de secours"), L("Elle reprend la même demande, une fois, si l’IA choisie est en panne, à sa limite ou sans crédit."), \.secours, L("Aucune"), l.filter { $0.abo == nil }),
                oui(L("Réessayer après une limite"), L("Quand l’IA dit que vous avez trop demandé, Bob renvoie la demande tout seul : après 1 minute, puis 5, puis 15."), \.reprise)]),
            Carte(L("Longues discussions"), [oui(L("Résumer toute seule une discussion presque pleine"), L("À 80 % de ce que l’IA peut garder en tête, Bob résume le début avant de répondre. Cela coûte une petite demande de plus."), \.resume)]),
            Carte(L("Après une réponse"), [oui(L("Proposer la réponse suivante"), L("En gris dans le message vide. La touche Tab la prend, rien ne part tout seul. C’est une petite demande de plus à l’IA après chaque réponse."), \.sanssug, inverse: true)]),
        ]
    }
    private var editeur: [Carte] {
        let l = c.ias.filter { $0.abo == nil }
        return [
            Carte(L("Venir d’un autre éditeur"), [bouton(L("VS Code ou Cursor"), L("Reprend la taille, la police, les couleurs et les raccourcis. Vous voyez ce qui change avant d’accepter."), L("Reprendre")) { c.reprendVS = true }]),
            Carte(L("Bob dans l’éditeur"), [lie(L("Compléter avec Tab"), L("L’IA propose la suite pendant que vous écrivez. Tab l’accepte, Échap l’ignore."), Binding { c.donnees.completion == true } set: { c.donnees.completion = $0 }),
                uneIA(L("IA de l’éditeur"), L("Pour la touche Tab. Prenez une IA rapide et peu chère : elle répond à chaque pause."), \.tabia, L("Celle des petits textes"), l),
                Rang(L("Modifier sur place")) { LabeledContent { Text(verbatim: "⌘ I") } label: { Text(L("Modifier sur place")); Text(L("Choisissez un passage, appuyez sur ces touches et dites ce que vous voulez.")) } }]),
            Carte(L("Ce que Bob peut consulter"), [bouton(L("Documentations"), L("Bob les consulte aussi seul."), L("Ouvrir")) { c.partieOutils = .docs; c.page = .outils },
                bouton("Skills", L("Vos façons de faire, pour toutes les IA"), L("Ouvrir")) { c.rubrique = .skills }]),
            Carte(L("Points de retour"), [oui(L("Garder l’état des fichiers avant chaque demande"), L("Sous chacun de vos messages, « Revenir ici » remet les fichiers comme avant. Les copies restent sur cet ordinateur, hors de votre dépôt ; les fichiers de clés n’en font pas partie."), \.sanspoints, inverse: true)]),
        ]
    }
    private var versions: [Carte] {
        let g = Preferences.guides(c.aise.guides ?? "")
        return [
            Carte("", [Rang(L("Accès de Bob")) { ChoixDessine(L("Accès de Bob"), c.accesGeneral.dit, dessin: "rgacces", Acces.allCases.map { ($0, $0.court, $0.rawValue) }, Binding { c.accesGeneral } set: { a in c.accorder(a) { c.aise.acces = a == .auto ? nil : a.rawValue } }).repere(.acces) },
                bouton(L("Commandes toujours autorisées"), L("Celles que vous avez cochées sur une demande de Bob, dépôt par dépôt."), L("Ouvrir")) { c.feuilleCommandes = true },
                champ(L("Début du nom des branches"), L("Proposé quand vous créez une branche."), \.prefixe, "bob/"),
                oui(L("Mettre le dépôt à jour à l’ouverture"), L("Reprend les dernières versions avec Git, seulement si rien n’a changé sur cet ordinateur."), \.tirer),
                oui(L("Commandes sur cet ordinateur"), L("Sinon, Bob lit et modifie les fichiers, mais ne lance rien. Vos terminaux ne changent pas. Claude Code et Codex gardent leurs propres règles."), \.sanslocal, inverse: true)]),
            Carte(L("Relecture"), [zone(L("Instructions de relecture"), L("Ce que Bob doit regarder quand vous lui demandez de relire ou de vérifier du code."), \.revue, L("Par exemple : chercher les fautes de sécurité, vérifier que chaque fonction a un essai"), 2),
                zone(L("Guides de relecture"), g.isEmpty ? L("Un titre « # » par guide, puis ses instructions. Tapez / dans un message pour en choisir un.") : L("Tapez / dans un message pour en choisir un : \(g.map(\.nom).joined(separator: ", "))."), \.guides, L("# Sécurité"), 5)]),
            Carte(L("Messages de version"), [choix(L("Style"), L("Quand Bob écrit pour vous le message d’une version ou d’une pull request."), \.style, [("", L("Comme le dépôt")), ("conv", "feat: …"), ("simple", L("Une phrase"))]),
                oui(L("Retirer la signature des IA"), L("Les lignes « Co-Authored-By: Claude » et semblables ne sont pas gardées dans vos versions."), \.sanscredit)]),
            Carte(L("Modifications"), [oui(L("Avant et après côte à côte"), L("L’ancien texte à gauche, le nouveau à droite."), \.difcote), oui(L("Masquer les changements d’espaces"), L("Une ligne où seuls les espaces changent n’est plus signalée."), \.difesp), oui(L("Montrer les modifications dépliées"), L("Dans la discussion, sous chaque réponse."), \.difouvert),
                choix(L("Couleurs des modifications"), "", \.difcoul, [("", L("Rouge et vert")), ("bo", L("Orange et bleu"))], dessin: "difcoul"), oui(L("Ouvrir les fichiers après une grosse modification"), L("Dès 3 fichiers ou 50 lignes changés."), \.difpan)]),
            Carte(L("Pull requests et tickets"), [oui(L("Ouvrir les pull requests ici"), L("Dans le navigateur de Working Bob. Sinon, dans le vôtre."), \.prici), choix(L("Méthode de fusion"), L("Celle qui est choisie d’avance quand vous fusionnez une pull request."), \.fusion, Self.methodes), bouton(L("Compte GitHub"), c.github.relie ? L("Connecté") : L("Avec la connexion de cet ordinateur, ou dans votre navigateur"), L("Ouvrir")) { c.page = .github },
                bouton(L("GitLab, Bitbucket, Azure, Forgejo, Linear, Jira"), L("Relier un autre service"), L("Ouvrir")) { c.github.onglet = .autres; c.page = .github }]),
        ]
    }
    static var methodes: [(String, String)] { [("", L("Fusion simple")), ("squash", L("Une seule version")), ("rebase", L("À la suite")), ("derniere", L("La dernière utilisée"))] }
    private var copies: [Carte] { [
        Carte("", [Rang(L("Worktrees")) { Text(L("Un worktree est un dossier à part, sur sa propre branche : plusieurs discussions avancent sur le même dépôt sans se gêner.")).foregroundStyle(.secondary) }]),
        Carte(L("Nouvelles copies"), [champ(L("Emplacement"), L("Vide : à côté du dépôt."), \.copou, "~/Copies"), champ(L("Début du nom des branches"), L("Proposé quand vous créez une branche ou une copie."), \.prefixe, "bob/"),
            oui(L("Partir de la dernière version en ligne"), L("Sinon, la copie part de ce que vous avez sur cet ordinateur."), \.copdistant), oui(L("Préparation rapide"), L("Reprend les dépendances déjà installées et les fichiers de réglages du dépôt, au lieu de tout réinstaller."), \.copvite)]),
        Carte(L("Ménage"), [oui(L("Retirer la copie d’une discussion supprimée"), L("Dès qu’aucune discussion ne s’en sert, après un jour."), \.copfils), oui(L("Retirer les copies dont le travail est fusionné"), "", \.copfusion),
            nombre(L("Retirer les copies inactives"), "", \.copjours, 0, [(0, L("Jamais")), (7, L("7 jours")), (30, L("30 jours")), (90, L("90 jours"))]),
            bouton(L("Faire le ménage maintenant"), L("Seules les copies créées par Working Bob sont retirées, jamais celles qui contiennent un travail non enregistré. La branche reste."), L("Lancer")) { Task { let n = await c.menageCopies(); c.annonce = n == 0 ? L("Rien à retirer.") : L("Copies retirées : \(String(n))") } }]),
    ] }
    private var rangServeur: Rang {
        let n = c.donnees.serveur?.l.count ?? 0
        return bouton(L("Serveur d’IA"), n == 0 ? L("Ollama ou un hébergeur") : n == 1 ? L("Une IA disponible") : L("\(String(n)) IA disponibles"), n == 0 ? L("Relier") : L("Changer")) { serveur = true }
    }
    private var outils: [Carte] {
        [Carte(L("Chercher sur Internet"), [Rang(L("Chercher sur Internet")) {
            Picker(selection: Binding { c.donnees.web.map { $0 ? "oui" : "non" } ?? "" } set: { c.donnees.web = $0.isEmpty ? nil : $0 == "oui" }) { Text(L("Demander")).tag(""); Text(L("Auto")).tag("oui"); Text(L("Jamais")).tag("non") } label: { Text(L("Chercher sur Internet")); Text(L("Dans une discussion sans dépôt. Seuls vos mots partent, vers Exa, un moteur de recherche.")) }
        }]), Carte(L("Souvenirs"), [lie(L("Utiliser mes souvenirs"), "", Binding { etat.donnees.memoireActive } set: { etat.donnees.memoireActive = $0 })]), Carte(L("Autres IA"), [rangServeur])]
    }

    // MARK: Le mode Auto

    /// Les IA rangées comme dans la liste : par fournisseur, abonnement, serveur, puis ce Mac.
    private var parties: [(nom: String, l: [IA])] {
        var r: [(nom: String, l: [IA])] = []
        for x in c.ias {
            let n = x.abo.map { L("\($0.chez), avec votre abonnement") } ?? x.chez?.nom ?? (x.serveur ? L("Votre serveur") : L("Sur cet appareil"))
            if let i = r.firstIndex(where: { $0.nom == n }) { r[i].l.append(x) } else { r.append((n, [x])) }
        }
        return r
    }
    private func niveauAuto(_ n: Int, _ ex: String) -> Rang {
        let k = String(n), v = c.donnees.autoChoix?[k] ?? "", parti = !v.isEmpty && c.ia(v) == nil
        let b = Binding<String> { v } set: { x in
            var d = c.donnees.autoChoix ?? [:]; d[k] = x.isEmpty ? nil : x; c.donnees.autoChoix = d.isEmpty ? nil : d
            if let y = c.ia(x) { c.donnees.autoNoms = (c.donnees.autoNoms ?? [:]).merging([x: y.nom]) { $1 } } else if d.isEmpty { c.donnees.autoNoms = nil }
        }
        return Rang(Auto.niveaux[n]) {
            Picker(selection: b) {
                Text(L("Automatique : \(c.autoPrend(n, seul: true)?.nom ?? "-")")).tag("")
                if parti { Text(L("\(c.donnees.autoNoms?[v] ?? v) (indisponible)")).tag(v) }
                ForEach(parties, id: \.nom) { p in Section(p.nom) { ForEach(p.l) { x in Text(x.nom).tag(x.id) } } }
            } label: { Text(Auto.niveaux[n]); Text(ex) }
        }
    }
    private var niveauxAuto: [Carte] {
        let dit = Rang(L("Mode Auto")) { Text(L("Bob classe chaque demande sur cet appareil, aussitôt et sans dépenser de token, puis prend l’IA de son niveau. Si elle ne peut pas répondre, une autre la remplace.")).foregroundStyle(.secondary) }
        guard c.ias.count > 1 else { return [Carte("", [dit, Rang(L("Deux IA")) { Text(L("Le mode Auto demande au moins deux IA. Reliez-en une autre, ou installez-la.")) }])] }
        var l = [niveauAuto(0, L("Une question, une traduction, un petit changement")), niveauAuto(1, L("Créer, corriger, expliquer, écrire")), niveauAuto(2, L("Une application entière, la sécurité, un grand changement"))]
        if c.donnees.autoChoix != nil { l.append(Rang(L("Tout remettre en automatique")) { Button(L("Tout remettre en automatique")) { c.donnees.autoChoix = nil; c.donnees.autoNoms = nil } }) }
        return [Carte("", [dit]), Carte(L("L’IA de chaque niveau"), l)]
    }

    private var fournisseurs: [Carte] {
        var r = [Carte(L("Avec une clé API"), Fournisseur.allCases.map { f in Rang(f.nom) { LabeledContent { Button((c.donnees.ouvertes[f.rawValue] ?? []).isEmpty ? L("Relier") : L("Changer")) { c.relier = f }; if !(c.donnees.ouvertes[f.rawValue] ?? []).isEmpty { Button(L("Retirer")) { c.debrancher(f) } } } label: { HStack(spacing: 8) { LogoIA(nom: f.famille, cote: 20); Text(f.nom) }; if !(c.donnees.ouvertes[f.rawValue] ?? []).isEmpty { Text(L("Reliée")) } } } }),
            Carte(L("Autres IA"), [bouton(L("IA installées et en ligne"), "", L("Ouvrir")) { etat.listeIA = true }, rangServeur]),
            Carte(L("Petits textes"), [Rang(L("IA qui écrit les titres et les messages de version")) { Picker(selection: Binding { c.donnees.petite ?? "" } set: { c.donnees.petite = $0.isEmpty ? nil : $0 }) { Text(L("La moins chère")).tag(""); ForEach(c.ias.filter { $0.abo == nil }) { Text($0.nom).tag($0.id) } } label: { Text(L("IA qui écrit les titres et les messages de version")); Text(L("Une petite demande de plus à chaque fois. Prenez la moins chère.")) } }])]
        for (o, cmd, dir, ex, opt) in [(Abonnement.claude, "claude", "~/.claude", "sonnet", "--add-dir ../commun"), (.codex, "codex", "~/.codex", "", "--search")] {
            let e = c.abonnements.first { $0.outil == o }, n = o.nom
            func t(_ k: WritableKeyPath<ReglagesOutil, String?>) -> Binding<String> { Binding { c.aise.outils?[o.rawValue]?[keyPath: k] ?? "" } set: { v in var d = c.aise.outils ?? [:], x = d[o.rawValue] ?? ReglagesOutil(); x[keyPath: k] = v.isEmpty ? nil : v; d[o.rawValue] = x.vide ? nil : x; c.aise.outils = d.isEmpty ? nil : d } }
            var l = [Rang(n) { LabeledContent { if e == nil { Button(L("Installer")) { c.auTerminal(o.installer) } } else { Button(e?.connecte == false ? L("Se connecter") : L("Reconnecter")) { c.auTerminal(o.connecter) }; Button(L("Chercher")) { Task { await c.chercherAbonnements() } } } } label: { Text(L("Avec votre abonnement \(o.chez)")); Text(e == nil ? L("Installez \(n), l’outil officiel. Il répond ici, sans clé.") : e?.connecte == false ? L("\(n) est installé. Connectez-le à votre compte.") : L("Connecté") + " · " + (e?.version ?? "")) } },
                texte(L("Commande de lancement"), L("Laissez vide pour « \(cmd) ». Écrivez un chemin entier si l’outil est installé ailleurs."), t(\.commande), cmd), texte(L("Dossier de configuration"), L("Laissez vide pour celui de \(n). Un autre dossier, c’est un autre compte."), t(\.dossier), dir),
                texte(L("Modèle"), L("Laissez vide pour celui que \(n) choisit."), t(\.modele), ex), texte(L("Options de lancement"), L("Ajoutées à la commande, comme dans un terminal."), t(\.options), opt),
                bouton(L("Variables d’environnement"), L("Données à \(n) à chaque lancement"), L("Modifier")) { variables = o }]
            l.append(lie(L("Compter dans Utilisation"), L("Les tokens de \(n) s’ajoutent à vos chiffres."), Binding { !(c.aise.sansusage ?? []).contains(o.rawValue) } set: { v in var s = (c.aise.sansusage ?? []).filter { $0 != o.rawValue }; if !v { s.append(o.rawValue) }; c.aise.sansusage = s.isEmpty ? nil : s }))
            if e != nil { l.insert(lie(L("Se servir de cet abonnement"), L("Éteint, Bob ne propose plus ses IA et le mode Auto ne les prend plus. \(n) reste connecté sur ce Mac."), Binding { c.sertAbo(o) } set: { c.servirAbo(o, $0) }), at: 1) }
            if e != nil { l.append(bouton(L("Mise à jour"), L("Prend la dernière version de \(n)."), L("Mettre à jour")) { c.auTerminal((t(\.commande).wrappedValue.isEmpty ? cmd : "'" + t(\.commande).wrappedValue.replacingOccurrences(of: "'", with: "'\\''") + "'") + " update") }) }
            r.append(Carte(L("Réglages de \(n)"), l))
        }
        return r
    }
}

/// Les variables d'un outil peuvent contenir une clé : elles vont dans le trousseau, jamais dans la sauvegarde.
private struct VariablesOutil: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    let o: Abonnement
    @State private var t = ""
    var body: some View {
        Feuille(L("Variables de \(o.nom)")) {
            let l = c.cles.liste("cli/" + o.rawValue + "/")
            if !l.isEmpty { VStack(alignment: .leading, spacing: 6) { ForEach(l) { k in HStack { Text(k.v).font(.wb(size: 12.5, design: .monospaced)); Spacer(); Button(L("Supprimer")) { c.cles.retirer(k.place) }.buttonStyle(Second()).accessibilityLabel(L("Supprimer \(k.v)")) } } } }
            Text(L("Une par ligne, sous la forme NOM=valeur. Une valeur enregistrée ne se relit pas : écrivez à nouveau son nom pour la remplacer.")).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true)
            TextEditor(text: $t).font(.wb(size: 13, design: .monospaced)).scrollContentBackground(.hidden).padding(8).frame(height: 160).cadre(Palette.champ).accessibilityLabel(L("Variables d’environnement"))
        } bas: {
            Button(L("Annuler")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            Button(L("Enregistrer")) { do { try CoffreMac.poser(Preferences.variables(t), "cli/" + o.rawValue + "/"); c.annonce = L("Variables enregistrées"); fermer() } catch { c.annonce = ClesMac.motif(error) } }.buttonStyle(Premier())
        }
        .onAppear { CoffreMac.demenager() }
    }
}

/// Les discussions reportées et archivées.
private struct ArchivesVue: View {
    @Environment(Chantier.self) private var c
    var body: some View {
        let l = c.donnees.fils.reversed().filter { $0.range == true && $0.essaiDe == nil }, tard = c.donnees.fils.filter { ($0.revient ?? .distantPast) > Date() }
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                Text(L("Archives")).font(.title.bold())
                if !tard.isEmpty { Text(L("Reportées")).font(.headline); ForEach(tard) { f in rang(f, f.revient.map { L("Revient \(Heures.dire($0))") } ?? "") { c.changer(f.id) { $0.revient = nil } } } }
                if l.isEmpty { Text(L("Aucune discussion archivée.")).foregroundStyle(Palette.doux) } else { ForEach(Array(l)) { f in rang(f, c.donnees.projets.first { $0.id == f.projet }?.nom ?? "") { c.changer(f.id) { $0.range = nil } } } }
            }
            .frame(maxWidth: 760, alignment: .leading).padding(28).frame(maxWidth: .infinity)
        }
    }
    private func rang(_ f: Fil, _ d: String, _ remettre: @escaping () -> Void) -> some View {
        HStack { VStack(alignment: .leading, spacing: 2) { Text(c.voile(f.titre)).bold().lineLimit(1); Text(d).font(.callout).foregroundStyle(Palette.doux) }; Spacer(); Button(L("Ouvrir")) { c.aller(f.id) }.buttonStyle(Second()); Button(L("Remettre"), action: remettre).buttonStyle(Second()) }.padding(12).cadre()
    }
}

/// Les heures, sur 12 ou 24 selon le réglage.
enum Heures {
    nonisolated(unsafe) static var choix = 0
    private static var lieu: Locale { guard choix != 0 else { return .current }; var k = Locale.Components(locale: .current); k.hourCycle = choix == 12 ? .oneToTwelve : .zeroToTwentyThree; return Locale(components: k) }
    static func heure(_ d: Date) -> String { d.formatted(Date.FormatStyle(date: .omitted, time: .shortened, locale: lieu)) }
    static func dire(_ d: Date) -> String { d.formatted(Date.FormatStyle(locale: lieu).weekday(.wide).day().month().hour().minute()) }
}
#endif
