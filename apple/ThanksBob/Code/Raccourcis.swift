#if os(macOS)
import AppKit
import Atelier
import SwiftUI

/// Les commandes de Working Bob et leurs touches, les mêmes que sur PC (docs/js/raccourcis.js). « ctrl » veut dire ⌘.
struct Raccourci: Identifiable {
    let id: String, nom: String, debut: String, projet: Bool
    init(_ i: String, _ n: String, _ t: String = "", projet: Bool = false) { id = i; nom = n; debut = t; self.projet = projet }

    static var groupes: [(nom: String, l: [Raccourci])] { [navigation, consommation, discussions, ecriture, terminal, fichiers, pages, apparence] }
    static var tous: [Raccourci] { groupes.flatMap(\.l) }
    private static var navigation: (nom: String, l: [Raccourci]) { (L("Navigation"), [
        .init("palette", L("Toutes les commandes"), "ctrl+k"), .init("dossier", L("Ouvrir un dossier"), "ctrl+o"), .init("fichier", L("Chercher un fichier"), "ctrl+p", projet: true), .init("cherche", L("Chercher dans le dépôt"), "ctrl+shift+f", projet: true),
        .init("droite", L("Panneau de droite"), "ctrl+b"), .init("grand", L("Agrandir le panneau de droite")), .init("dispo", L("Éditeur au milieu ou à droite"), "ctrl+alt+e", projet: true), .init("vscode", L("Reprendre de VS Code ou Cursor")), .init("menu", L("Menu de gauche"), "ctrl+shift+h"),
        .init("param", L("Réglages"), "ctrl+,"), .init("usage", L("Utilisation"), "ctrl+shift+u"), .init("details", L("Détails de la discussion"), "ctrl+shift+b"), .init("zone", L("Zone suivante"), "f6"), .init("zoneprec", L("Zone précédente"), "shift+f6"),
        .init("prs", L("Pull requests")), .init("tickets", L("Tickets")), .init("reglecopies", L("Réglages des worktrees")), .init("copies", L("Voir les worktrees"), projet: true), .init("reglepartage", L("Réglages du partage")),
    ]) }
    private static var consommation: (nom: String, l: [Raccourci]) { (L("Utilisation"), [.init("consojour", L("Voir les dernières 24 heures")), .init("consosem", L("Voir 7 jours")), .init("consomois", L("Voir 30 jours"))]) }
    private static var discussions: (nom: String, l: [Raccourci]) { (L("Discussions"), [
        .init("neuve", L("Nouvelle discussion"), "ctrl+n"), .init("sansprojet", L("Nouvelle discussion sans dépôt")), .init("chercherfil", L("Rechercher une discussion"), "ctrl+shift+o"), .init("suiv", L("Discussion suivante"), "ctrl+alt+arrowdown"), .init("prec", L("Discussion précédente"), "ctrl+alt+arrowup"),
        .init("cotefils", L("Discussions côte à côte"), "ctrl+alt+c"), .init("epingler", L("Épingler ou désépingler"), "ctrl+shift+p"), .init("archiver", L("Archiver"), "ctrl+shift+s"), .init("reporter", L("Reporter la discussion")),
        .init("grouper", L("Ranger dans un groupe")), .init("fenetre", L("Ouvrir dans une fenêtre à part")), .init("inviter", L("Copier un lien à partager")), .init("partager", L("Partager en direct")), .init("agents", L("Agents : voir, créer ou lancer"), "ctrl+alt+a"), .init("agentneuf", L("Nouvel agent")), .init("nuit", L("Confier un travail pour la nuit")), .init("arreter", L("Arrêter la réponse"), "ctrl+."), .init("refaire", L("Refaire la dernière réponse")),
        .init("copier", L("Copier la dernière réponse"), "ctrl+shift+c"), .init("citer", L("Citer le texte choisi")), .init("lu", L("Marquer comme non lue")), .init("retitrer", L("Refaire le titre")), .init("renommer", L("Renommer la discussion")), .init("nomfil", L("Copier le numéro de la discussion")),
    ]) }
    private static var ecriture: (nom: String, l: [Raccourci]) { (L("Zone d’écriture"), [
        .init("ecrire", L("Écrire à Bob"), "ctrl+l"), .init("dictee", L("Dicter"), "ctrl+shift+d"), .init("appel", L("Appeler Bob"), "ctrl+shift+y"), .init("raconte", L("Raconte-moi")), .init("yaps", L("Mes yaps")),
        .init("capture", L("Joindre une capture d’écran"), "ctrl+shift+x"), .init("video", L("Enregistrer une vidéo de l’écran")), .init("ia", L("Changer d’IA"), "ctrl+shift+m"), .init("mode", L("Mode suivant : agent, question, plan"), "alt+m"), .init("concours", L("La même demande à plusieurs IA")),
        .init("acces", L("Changer l’accès de Bob"), "ctrl+shift+a", projet: true), .init("branche", L("Changer de branche"), "ctrl+shift+g", projet: true), .init("effortplus", L("Réfléchir davantage")), .init("effortmoins", L("Réfléchir moins")),
        .init("fond", L("Envoyer et laisser Bob travailler"), "ctrl+alt+enter"), .init("fondsuiv", L("Envoyer et passer à la discussion suivante")), .init("joindre", L("Joindre un fichier")), .init("compacter", L("Résumer la discussion")),
    ]) }
    private static var terminal: (nom: String, l: [Raccourci]) { (L("Terminal"), [.init("terminal", L("Afficher ou masquer le terminal"), "ctrl+j"), .init("neufterm", L("Nouveau terminal")), .init("cote", L("Terminaux côte à côte")), .init("fermeterm", L("Arrêter ce terminal"))]) }
    private static var fichiers: (nom: String, l: [Raccourci]) { (L("Fichiers et modifications"), [
        .init("enregistrer", L("Enregistrer"), "ctrl+s", projet: true), .init("surplace", L("Modifier le passage avec l’IA"), "ctrl+i", projet: true), .init("tab", L("Allumer ou éteindre la complétion avec Tab"), projet: true), .init("fautes", L("Voir les erreurs"), "f8", projet: true),
        .init("relire", L("Relire passage par passage")), .init("sens", L("Chercher par le sens"), "ctrl+alt+f", projet: true), .init("version", L("Enregistrer une version"), projet: true), .init("choisirel", L("Choisir un élément de la page"), "ctrl+shift+k"), .init("annoter", L("Dessiner sur la page")), .init("modifs", L("Voir les modifications"), "ctrl+shift+e", projet: true),
        .init("nav", L("Ouvrir le navigateur")), .init("recharger", L("Recharger la page du navigateur")), .init("rouvrir", L("Rouvrir le dernier onglet fermé"), "ctrl+shift+t", projet: true), .init("fermer", L("Fermer l’onglet"), projet: true), .init("explorer", L("Ouvrir le dossier"), projet: true),
    ]) }
    private static var pages: (nom: String, l: [Raccourci]) { (L("Navigateur"), [.init("adresse", L("Aller à la barre d’adresse")), .init("navcherche", L("Chercher dans la page")), .init("navarriere", L("Page précédente")), .init("navavant", L("Page suivante")), .init("navdehors", L("Ouvrir dans votre navigateur"))]) }
    private static var apparence: (nom: String, l: [Raccourci]) { (L("Apparence"), [.init("jeu", L("Passer du sombre au clair")), .init("themesuiv", L("Thème suivant")), .init("zoomplus", L("Agrandir le texte"), "ctrl+="), .init("zoommoins", L("Réduire le texte"), "ctrl+-"), .init("zoomzero", L("Taille normale du texte"), "ctrl+0")]) }
    static var quand: [(String, String)] { [("", L("Toujours")), ("sansterm", L("Hors du terminal")), ("term", L("Dans le terminal")), ("nav", L("Navigateur affiché")), ("discussion", L("Dans une discussion"))] }

    /// Les touches d'un appui, comme « ctrl+shift+k ». Les chiffres sont ceux de la touche : un clavier français n'a pas besoin de ⇧.
    static func touches(_ e: NSEvent) -> String {
        let m = e.modifierFlags; if m.contains(.control) { return "" }
        let chiffres: [UInt16: String] = [18: "1", 19: "2", 20: "3", 21: "4", 23: "5", 22: "6", 26: "7", 28: "8", 25: "9", 29: "0"]
        let noms: [UInt16: String] = [36: "enter", 76: "enter", 48: "tab", 49: "espace", 51: "backspace", 117: "delete", 53: "escape", 123: "arrowleft", 124: "arrowright", 125: "arrowdown", 126: "arrowup", 122: "f1", 120: "f2", 99: "f3", 118: "f4", 96: "f5", 97: "f6", 98: "f7", 100: "f8", 101: "f9", 109: "f10", 103: "f11", 111: "f12"]
        var maj = m.contains(.shift), k = noms[e.keyCode] ?? ""
        if k.isEmpty { k = (e.characters(byApplyingModifiers: []) ?? e.charactersIgnoringModifiers ?? "").lowercased(); if m.contains(.command) || m.contains(.option), let c = chiffres[e.keyCode], k != "-" || maj { k = c } }
        // « ⌘ + » : le plus demande ⇧ sur bien des claviers.
        if k == "+" || maj && k == "=" { k = "="; maj = false }
        guard !k.isEmpty else { return "" }
        return (m.contains(.command) ? "ctrl+" : "") + (m.contains(.option) ? "alt+" : "") + (maj ? "shift+" : "") + k
    }
}

extension Chantier {
    /// Les touches d'une commande : celles choisies, sinon celles du début.
    func touches(_ x: Raccourci) -> String { aise.touches?[x.id] ?? x.debut }
    /// Donne des touches à une commande. Rend le nom de celle qui les avait et les perd.
    @discardableResult func donner(_ id: String, _ t: String) -> String {
        var l = aise.touches ?? [:], perd = ""; let tous = Raccourci.tous
        if !t.isEmpty { for x in tous where x.id != id && (l[x.id] ?? x.debut) == t && (aise.quand?[x.id] ?? "") == (aise.quand?[id] ?? "") { l[x.id] = ""; perd = x.nom } }
        l[id] = tous.first { $0.id == id }?.debut == t ? nil : t; aise.touches = l.isEmpty ? nil : l; return perd
    }
    /// La commande que lancent ces touches, ici et maintenant. ⌘ 1 … 9 ouvre la discussion de ce rang, sauf si la personne a donné ces touches à autre chose.
    func commande(_ t: String, terminal: Bool) -> String? {
        guard !t.isEmpty else { return nil }; let nav = donnees.droite && volet == .navigateur && fil != nil
        for x in Raccourci.tous where touches(x) == t && Touches.vaut(aise.quand?[x.id], terminal: terminal, navigateur: nav, discussion: fil != nil) { return x.projet && projet == nil ? nil : x.id }
        if !choixOuvert, t.count == 6, t.hasPrefix("ctrl+"), let n = t.last?.wholeNumberValue, n > 0 { return "fil:\(n)" }
        return nil
    }
    /// Un appui arrive. Vrai : il est servi, il ne va pas plus loin.
    func appui(_ e: NSEvent) -> Bool {
        let t = Raccourci.touches(e)
        if let id = prise {
            if t == "escape" { prise = nil } else if t == "backspace" { donner(id, ""); prise = nil }
            else if Touches.gardees.contains(t) { annonce = L("Le Mac garde ces touches pour lui.") } else if Touches.possible(t) { let p = donner(id, t); prise = nil; if !p.isEmpty { annonce = L("Ces touches étaient à « \(p) », qui n’a plus de raccourci.") } }
            return true
        }
        // Une feuille ouverte garde le clavier.
        guard e.window?.sheetParent == nil, e.window?.attachedSheet == nil, let k = commande(t, terminal: e.window?.firstResponder?.estTerminal == true) else { return false }
        faire(k); return true
    }
    /// Un seul guet pour toute l'application.
    func ecouterClavier() { guard guet == nil else { return }; guet = NSEvent.addLocalMonitorForEvents(matching: .keyDown) { [weak self] e in MainActor.assumeIsolated { self?.appui(e) == true } ? nil : e } }

    private func dire(_ g: String) { NotificationCenter.default.post(name: .geste, object: g) }
    private func montrer(_ v: Volet) { donnees.droite = true; volet = v }
    private func voisin(_ d: Int) { let l = vues; guard !l.isEmpty else { return }; let i = l.firstIndex { $0.id == fil?.id } ?? (d > 0 ? -1 : 0); aller(l[(i + d + l.count) % l.count].id) }
    /// Les discussions dans l'ordre du menu.
    var vues: [Fil] { let l = donnees.fils.reversed().filter { visible($0) }; return l.filter { $0.epingle == true } + l.filter { $0.epingle != true } }
    /// Fait une commande. Elle ne dit rien quand il n'y a rien à faire.
    func faire(_ k: String) {
        if k.hasPrefix("fil:"), let n = Int(k.dropFirst(4)) { if vues.indices.contains(n - 1) { aller(vues[n - 1].id) }; return }
        if faireFil(k) || faireVue(k) { return }
        switch k {
        case "ecrire", "ia", "mode", "joindre", "fond", "fondsuiv": if !voixIci { accueillir() }; Task { try? await Task.sleep(for: .milliseconds(60)); dire(k) }
        case "dictee": if voixIci { Voix.commune.dicter() }
        case "appel": if voixIci { Task { await Voix.commune.commencer(.appel) } }
        case "raconte": if voixIci { Voix.commune.raconter() }
        case "yaps": Voix.commune.boite = true
        case "capture": Task { await capturer() }
        case "video": filmer()
        case "concours": if projet != nil, !occupe(fil?.id) { concours = true }
        case "acces": if let p = projet, p.loin == nil, !occupe(fil?.id) { changerAcces(p) }
        case "effortplus", "effortmoins":
            guard let x = ia else { return }; let l = efforts(x); guard let i = l.firstIndex(of: effort(x)), l.indices.contains(i + (k == "effortplus" ? 1 : -1)) else { return }
            let e = l[i + (k == "effortplus" ? 1 : -1)]; donnees.efforts[x.id] = e; annonce = L("Réflexion : \(e.nom)")
        case "terminal": donnees.bas.toggle(); if donnees.bas, sessions.isEmpty { terminal() }
        case "neufterm": terminal()
        case "cote": aise.termcote = aise.termcote == true ? nil : true; donnees.bas = true; if aise.termcote == true { while sessions.count < 2 { terminal() } }
        case "sansprojet": Task { await sansDossier() }
        case "sens": sens = true
        case "copies": copiesVues = true
        case "dispo": aise.ide = aise.ide == true ? nil : true; if fil != nil { donnees.droite = true }; annonce = aise.ide == true ? L("L’éditeur au milieu, Bob à droite") : L("Bob au milieu, l’éditeur à droite")
        case "fermeterm": if let s = sessions.first(where: { $0.id == session }) { fermer(s) }
        case "enregistrer": if let a = actif { Task { await enregistrer(a) } }
        case "surplace": if let a = actif, textes[a] != nil, donnees.droite, volet == .fichiers { retouche = .init(p: a, r: NSRange(location: 0, length: 0), avant: ""); if let s = choisi { retouche?.r = s.r; retouche?.avant = s.t } } else { annonce = L("Ouvrez d’abord un fichier.") }
        case "tab": donnees.completion = donnees.completion == true ? false : true; annonce = donnees.completion == true ? L("Complétion avec Tab allumée") : L("Complétion avec Tab éteinte")
        case "fautes": if let f = fautes.values.flatMap({ $0 }).first { montrer(.fichiers); Task { await montrer(f.p, ligne: f.l) } } else { annonce = L("Aucune erreur connue.") }
        case "rouvrir": if let p = fermes.popLast() { Task { await montrer(p) } }
        case "fermer": if let a = actif { fermer(a) }
        case "explorer": if let x = projet?.loin { if let u = URL(string: "https://github.com/" + x.d) { NSWorkspace.shared.open(u) } } else if let p = projet { NSWorkspace.shared.selectFile(nil, inFileViewerRootedAtPath: p.chemin) }
        case "jeu": var x = donnees.couleurs ?? Couleurs(); x.jeu = Palette.t.clair ? .sombre : .clair; donnees.couleurs = x
        case "themesuiv": var x = donnees.couleurs ?? Couleurs(); let l = Teintes.themes.map(\.id); x.theme = l[((l.firstIndex(of: x.theme) ?? -1) + 1) % l.count]; donnees.couleurs = x
        case "zoomplus": aise.taille = min(160, (aise.taille ?? 100) + 10)
        case "zoommoins": aise.taille = max(80, (aise.taille ?? 100) - 10)
        case "zoomzero": aise.taille = nil
        default: break
        }
    }
    /// Les pages, les panneaux et le navigateur.
    private func faireVue(_ k: String) -> Bool {
        switch k {
        case "palette": palette = true
        case "dossier": ouvrirDossier()
        case "fichier", "cherche": guard fil != nil else { return true }; montrer(.fichiers); Task { try? await Task.sleep(for: .milliseconds(80)); dire("fichiers") }
        case "droite": if fil != nil { donnees.droite.toggle() }
        case "grand": if fil != nil { donnees.droite = true; grand.toggle() }
        case "vscode": reprendVS = true
        case "menu": donnees.cote.toggle()
        case "param": page = .reglages
        case "usage": page = .usage
        case "consojour", "consosem", "consomois": page = .usage; periode = k == "consojour" ? .jour : k == "consosem" ? .semaine : .mois
        case "prs", "tickets": github.onglet = k == "prs" ? .demandes : .tickets; page = .github
        case "reglecopies": rubrique = .copies; page = .reglages
        case "reglepartage": rubrique = .partage; page = .reglages
        case "agents": listeAgents = true
        case "agentneuf": var a = AgentNeuf(); a.projet = projet.map { souche($0).id }; feuilleAgent = a
        case "nuit": rubrique = .nuit; page = .reglages
        case "zone", "zoneprec": zone(k == "zone" ? 1 : -1)
        case "modifs", "branche", "version": if fil != nil { montrer(.modifications) }
        case "nav": if fil != nil { montrer(.navigateur) }
        case "adresse", "navcherche": guard fil != nil else { return true }; montrer(.navigateur); Task { try? await Task.sleep(for: .milliseconds(80)); dire(k) }
        case "recharger": navigateur.actualiser()
        case "navarriere": navigateur.vue.goBack()
        case "navavant": navigateur.vue.goForward()
        case "navdehors": if let u = navigateur.vue.url, ["http", "https"].contains(u.scheme ?? "") { NSWorkspace.shared.open(u) }
        case "choisirel": if fil != nil { montrer(.navigateur); if !navigateur.adresse.isEmpty { Task { await navigateur.pointer() } } }
        case "annoter": if fil != nil { montrer(.navigateur); if !navigateur.adresse.isEmpty { navigateur.traces = []; navigateur.dessine.toggle() } }
        default: return false
        }
        return true
    }
    /// Les gestes sur la discussion ouverte.
    private func faireFil(_ k: String) -> Bool {
        switch k {
        case "neuve": accueillir(); return true
        case "chercherfil": donnees.cote = true; Task { try? await Task.sleep(for: .milliseconds(80)); dire("menu") }; return true
        case "suiv": voisin(1); return true
        case "prec": voisin(-1); return true
        case "epingler", "archiver", "reporter", "grouper", "fenetre", "inviter", "partager", "arreter", "refaire", "copier", "citer", "lu", "retitrer", "renommer", "nomfil", "cotefils", "details", "relire", "compacter": break
        default: return false
        }
        guard let f = fil else { return true }; let plein = !f.messages.isEmpty
        switch k {
        case "epingler": epingler(f.id)
        case "archiver": if plein, !occupe(f.id) { ranger(f.id) }
        case "reporter": reporte = f.id
        case "grouper": groupeNeuf = f.id
        case "fenetre": ouvrirFenetre?(f.id)
        case "inviter": if plein { partager(f.id) }
        case "partager": partageDe = f
        case "arreter": arreter(f.id)
        case "refaire": if plein, !occupe(f.id) { refuser(f.id); refaire(f.id) }
        case "copier": if let m = f.messages.last(where: { !$0.deMoi }) { NSPasteboard.general.clearContents(); NSPasteboard.general.setString(m.texte, forType: .string); annonce = L("Copié") }
        case "citer": dire("citer")
        case "lu": if plein { accueillir(); changer(f.id) { $0.neuf = true } }
        case "retitrer": if plein { Task { await titrer(f.id, sur: true) } }
        case "renommer": nomme = f.id
        case "nomfil": NSPasteboard.general.clearContents(); NSPasteboard.general.setString(f.id.uuidString, forType: .string); annonce = L("Numéro copié")
        case "cotefils": choixCotes = true
        case "details": details.toggle()
        case "relire": if !f.attente.isEmpty { Task { await relirePassages(f.id) } }
        default: compacter(f.id)
        }
        return true
    }
    /// F6 passe d'une partie de la fenêtre à l'autre : le menu, la zone d'écriture, le panneau de droite, le terminal.
    private func zone(_ d: Int) {
        var l = [String](); if donnees.cote { l.append("menu") }; if voixIci { l.append("ecrire") }; if fil != nil, donnees.droite { l.append(volet == .navigateur ? "adresse" : "fichiers") }; if donnees.bas, session != nil { l.append("terminal") }
        guard !l.isEmpty else { return }; let i = l.firstIndex(of: endroit) ?? (d > 0 ? -1 : 0); endroit = l[(i + d + l.count) % l.count]
        if endroit == "terminal", let s = sessions.first(where: { $0.id == session }) { s.vue.window?.makeFirstResponder(s.vue) } else { dire(endroit) }
    }
}
extension Notification.Name { static let geste = Notification.Name("workingbob.geste") }

/// Donne le clavier à un champ quand une commande le demande.
private struct Vise: ViewModifier {
    let noms: [String]; @FocusState private var la: Bool
    func body(content: Content) -> some View { content.focused($la).onReceive(NotificationCenter.default.publisher(for: .geste)) { n in if let g = n.object as? String, noms.contains(g) { la = true } } }
}
extension View {
    func vise(_ n: String...) -> some View { modifier(Vise(noms: n)) }
    /// Les touches choisies par la personne, montrées dans la barre des menus.
    @MainActor func touche(_ c: Chantier, _ id: String) -> some View {
        let x = Raccourci.tous.first { $0.id == id }, k: KeyboardShortcut? = c.aise.quand?[id] == nil ? x.flatMap { Self.clavier(c.touches($0)) } : nil
        return keyboardShortcut(k)
    }
    private static func clavier(_ t: String) -> KeyboardShortcut? {
        var l = Touches.morceaux(t); guard let k = l.popLast() else { return nil }; var m: EventModifiers = []
        if l.contains("ctrl") { m.insert(.command) }; if l.contains("alt") { m.insert(.option) }; if l.contains("shift") { m.insert(.shift) }
        let noms: [String: KeyEquivalent] = ["enter": .return, "tab": .tab, "espace": .space, "delete": .deleteForward, "backspace": .delete, "arrowup": .upArrow, "arrowdown": .downArrow, "arrowleft": .leftArrow, "arrowright": .rightArrow]
        if let e = noms[k] { return KeyboardShortcut(e, modifiers: m) }; guard k.count == 1, let c = k.first else { return nil }; return KeyboardShortcut(KeyEquivalent(c), modifiers: m)
    }
}

// MARK: La page des réglages

struct ClavierVue: View {
    @Environment(Chantier.self) private var c
    @State private var q = ""
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                HStack { Text(L("Raccourcis clavier")).font(.wb(size: 20, weight: .semibold)); Spacer(); if c.aise.touches != nil || c.aise.quand != nil { Button(L("Rétablir les raccourcis")) { c.aise.touches = nil; c.aise.quand = nil; c.prise = nil }.buttonStyle(Second()) } }
                Text(L("Cliquez sur un raccourci, puis appuyez sur les nouvelles touches. Échap annule, Retour arrière retire le raccourci.")).foregroundStyle(Palette.doux)
                HStack { Image(systemName: "magnifyingglass").foregroundStyle(Palette.doux); TextField(L("Rechercher un raccourci"), text: $q).textFieldStyle(.plain) }.padding(.horizontal, 10).frame(height: 34).cadre(Palette.champ, coins: 8)
                ForEach(Raccourci.groupes, id: \.nom) { g in let l = g.l.filter { q.isEmpty || $0.nom.localizedStandardContains(q) || Touches.ecrit(c.touches($0)).localizedStandardContains(q) }; if !l.isEmpty { groupe(g.nom) { ForEach(l) { x in rang(x); if x.id != l.last?.id { Trait() } } } } }
                if q.isEmpty { groupe(L("Toujours là")) { fixe("⌘ 1 … 9", L("Ouvrir la discussion de ce rang dans le menu")); Trait(); fixe("⌘ ⇧ ↩", L("Écrire dans les fichiers")) } }
            }
            .padding(20).frame(maxWidth: 760).frame(maxWidth: .infinity)
        }
        .onDisappear { c.prise = nil }
    }
    private func groupe(_ t: String, @ViewBuilder _ d: () -> some View) -> some View { VStack(alignment: .leading, spacing: 6) { Text(t).font(.wb(size: 13, weight: .semibold)).foregroundStyle(Palette.doux).padding(.leading, 4); VStack(spacing: 0) { d() }.frame(maxWidth: .infinity).cadre() } }
    private func fixe(_ k: String, _ t: String) -> some View { HStack { Text(t); Spacer(); Text(k).font(.wb(size: 12.5, design: .rounded)).foregroundStyle(Palette.doux) }.padding(.horizontal, 14).frame(minHeight: 42) }
    private func rang(_ x: Raccourci) -> some View {
        let t = c.touches(x), pris = c.prise == x.id
        return HStack(spacing: 10) {
            VStack(alignment: .leading, spacing: 2) { Text(x.nom); if x.projet { Text(L("Quand un dossier est ouvert")).font(.wb(size: 11.5)).foregroundStyle(Palette.doux) } }
            Spacer()
            if c.aise.touches?[x.id] != nil, !pris { Bouton("arrow.uturn.backward", L("Rétablir le raccourci de \(x.nom)")) { c.donner(x.id, x.debut) } }
            if !t.isEmpty { Picker("", selection: Binding { c.aise.quand?[x.id] ?? "" } set: { v in var l = c.aise.quand ?? [:]; l[x.id] = v.isEmpty ? nil : v; c.aise.quand = l.isEmpty ? nil : l }) { ForEach(Raccourci.quand, id: \.0) { Text($0.1).tag($0.0) } }.labelsHidden().fixedSize().accessibilityLabel(L("Quand : \(x.nom)")) }
            Button { c.prise = pris ? nil : x.id } label: { Text(pris ? L("Appuyez sur les touches…") : t.isEmpty ? L("Non attribué") : Touches.ecrit(t)).font(.wb(size: 12.5, design: .rounded)).foregroundStyle(pris ? Palette.accent : t.isEmpty ? Palette.doux : Palette.encre).padding(.horizontal, 10).frame(minWidth: 92, minHeight: 28).cadre(Palette.champ, coins: 8) }
                .buttonStyle(.plain).accessibilityLabel(L("Changer le raccourci de \(x.nom)"))
        }
        .padding(.horizontal, 14).frame(minHeight: 46)
    }
}

// MARK: Venir d'un autre éditeur

/// Reprendre ses réglages de VS Code ou de Cursor : la personne voit ce qui change avant de l'accepter, et peut revenir en arrière.
struct ReprendreVS: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    @State private var liste: [VSCode.Trouve]?
    @State private var lu: VSCode?
    @State private var base = false
    @State private var voir = false
    var body: some View {
        Feuille(lu.map { L("Reprendre de \($0.nom)") } ?? L("Reprendre de VS Code ou Cursor")) {
            if let lu { apercu(lu) } else if let liste {
                if liste.isEmpty { Text(L("Ni VS Code ni Cursor n’a été trouvé sur cet ordinateur.")) } else {
                    Text(L("Working Bob lit ses réglages, ses raccourcis, son thème et la liste de ses extensions. Il n’y change rien.")).foregroundStyle(Palette.doux)
                    ForEach(liste) { x in LigneMenu("chevron.left.forwardslash.chevron.right", x.nom, action: { Task { do { lu = try await Liaison.commune.faire(.vscodeLire(x.id)) } catch { c.annonce = L("L’ordinateur n’a pas pu le faire.") } } }) { Image(systemName: "chevron.right").foregroundStyle(Palette.doux) } }
                }
            } else { ProgressView().controlSize(.small) }
        } bas: {
            Button(L("Annuler")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            if let lu, !lu.traduire(base: base).vide { Button(L("Appliquer")) { c.reprendre(lu.traduire(base: base)); fermer() }.buttonStyle(Premier()).keyboardShortcut(.defaultAction) }
        }
        .task { liste = (try? await Liaison.commune.faire(.vscodeListe)) ?? [] }
    }
    @ViewBuilder private func apercu(_ v: VSCode) -> some View {
        let t = v.traduire(base: base)
        VStack(alignment: .leading, spacing: 7) {
            if t.vide { Text(L("Rien à reprendre : ces réglages sont ceux du début.")) }
            ForEach(Self.dit(t), id: \.self) { Label($0, systemImage: "checkmark") }
            if let k = t.couleur { HStack { Circle().fill(Palette.couleur(k)).frame(width: 14, height: 14); Text(L("Couleur de votre thème")) } }
            if !t.touches.isEmpty {
                DisclosureGroup(L("Voir les raccourcis"), isExpanded: $voir) { ScrollView { VStack(spacing: 4) { ForEach(Raccourci.tous.filter { t.touches[$0.id] != nil }) { x in HStack { Text(x.nom); Spacer(); Text(Touches.ecrit(t.touches[x.id] ?? "")).foregroundStyle(Palette.doux) } } } }.frame(maxHeight: 160) }
            }
        }
        Toggle(L("Prendre aussi les raccourcis d’origine de \(v.nom)"), isOn: $base).toggleStyle(.switch)
        Text(v.extensions > 1 ? L("Vos \(String(v.extensions)) extensions ne fonctionnent pas dans Working Bob.") : L("Les extensions ne fonctionnent pas dans Working Bob.")).font(.callout).foregroundStyle(Palette.doux)
    }
    static func dit(_ t: VSCode.Traduit) -> [String] {
        var l: [String] = []
        if let n = t.taille { l.append(L("Taille du code : \(String(n))")) }; if let p = t.police { l.append(L("Police du code : \(p)")) }
        if let r = t.retour { l.append(r ? L("Les longues lignes passent à la ligne") : L("Les longues lignes restent entières")) }; if let r = t.tab { l.append(r ? L("Complétion avec Tab allumée") : L("Complétion avec Tab éteinte")) }
        if let j = t.jeu { l.append(j == .clair ? L("Apparence claire") : j == .systeme ? L("Apparence de l’ordinateur") : L("Apparence sombre")) }
        if !t.touches.isEmpty { l.append(t.touches.count > 1 ? L("\(String(t.touches.count)) raccourcis") : L("1 raccourci")) }
        return l
    }
}
extension Chantier {
    func reprendre(_ t: VSCode.Traduit) {
        let avant = (aise, donnees.couleurs, donnees.completion); var x = donnees.couleurs ?? Couleurs()
        if let n = t.taille { aise.tcode = n }; if let p = t.police { aise.mono = p }; if let r = t.retour { aise.retour = r ? true : nil }; if let r = t.tab { donnees.completion = r }
        if let j = t.jeu { x.jeu = j }; if let k = t.couleur { x.theme = "perso"; x.perso = k }; if x != Couleurs() { donnees.couleurs = x }
        for (k, v) in t.touches.sorted(by: { $0.key < $1.key }) { donner(k, v) }
        annonce = L("Réglages repris"); defaire = { [weak self] in self?.aise = avant.0; self?.donnees.couleurs = avant.1; self?.donnees.completion = avant.2 }
    }
}
#endif
