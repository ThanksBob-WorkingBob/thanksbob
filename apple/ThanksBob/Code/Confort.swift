#if os(macOS)
import Atelier
import AVFoundation
import SwiftUI
import UserNotifications

/// Les réglages de confort. Tous facultatifs : une sauvegarde d'avant, ou d'après, se relit toujours.
struct Confort: Codable, Equatable {
    /// Discussions : jours avant de ranger ou d'effacer, et confirmations.
    var archive: Int?, efface: Int?, sansConfirmer: Bool?
    var sansNotif: Bool?, resume: Bool?, titres: Bool?, suite: Bool?, reprise: Bool?
    /// Lecture : taille du texte en pour cent, largeur de la discussion, police (0 : celle du Mac, 1 : ronde, 2 : à empattements).
    var taille: Int?, large: Int?, police: Int?, diffusion: Bool?
    /// Navigateur : laisser l'IA s'en servir, page d'accueil.
    var navia: Bool?, accueil: String?
    /// Git : consignes de relecture, style des messages de version, début du nom des branches.
    var revue: String?, style: String?, prefixe: String?
    /// La voix de Bob.
    var voix: String?
    /// Suites d'étapes : plusieurs demandes préparées d'avance.
    var flux: [Flux]?
    struct Flux: Codable, Equatable, Identifiable { var id = UUID(), nom: String, etapes: [String] }

    var k: CGFloat { CGFloat(min(160, max(80, taille ?? 100))) / 100 }
    var largeur: CGFloat { [760, 960, 4000][min(2, max(0, large ?? 0))] }
    var dessin: Font.Design { police == 1 ? .rounded : police == 2 ? .serif : .default }
}
extension EnvironmentValues { @Entry var confort = Confort() }

/// Un message du Mac quand Bob a fini ou a besoin de la personne, seulement si elle regarde ailleurs.
@MainActor
final class Alerte: NSObject, UNUserNotificationCenterDelegate {
    static let commune = Alerte(); weak var chantier: Chantier?
    private var essai: Bool { ProcessInfo.processInfo.environment["THANKSBOB_ESSAI"] != nil }
    /// Ce qui aurait été montré, pour les essais.
    private(set) var dernier: String?
    func dire(_ titre: String, _ t: String, _ fil: UUID?, essai force: Bool = false) {
        guard force || !NSApp.isActive, chantier?.donnees.confort?.sansNotif != true else { return }; dernier = titre; if essai { return }
        let c = UNUserNotificationCenter.current(); c.delegate = self
        let n = UNMutableNotificationContent(); n.title = titre; n.body = String(t.prefix(180)); n.sound = .default; if let fil { n.userInfo = ["fil": fil.uuidString] }
        Task { guard (try? await c.requestAuthorization(options: [.alert, .sound])) == true else { return }; try? await c.add(UNNotificationRequest(identifier: UUID().uuidString, content: n, trigger: nil)) }
    }
    nonisolated func userNotificationCenter(_ c: UNUserNotificationCenter, didReceive r: UNNotificationResponse) async {
        let id = (r.notification.request.content.userInfo["fil"] as? String).flatMap(UUID.init(uuidString:))
        await MainActor.run { NSApp.activate(); if let id { Alerte.commune.chantier?.aller(id) } }
    }
}

extension Chantier {
    var aise: Confort { get { donnees.confort ?? Confort() } set { donnees.confort = newValue == Confort() ? nil : newValue } }
    /// Ce que la personne veut qu'une relecture regarde.
    var revue: String { aise.revue.map { "\n\n" + $0 } ?? "" }
    func voile(_ t: String) -> String { aise.diffusion == true ? Affiche.voiler(t) : t }

    // MARK: Ranger les discussions

    /// Celles du menu : ni rangées, ni reportées, ni essais.
    func visible(_ f: Fil) -> Bool { f.essaiDe == nil && f.range != true && (f.revient ?? .distantPast) <= Date() && (!f.messages.isEmpty || page == .fil(f.id)) }
    var groupes: [String] { Array(Set(donnees.fils.compactMap(\.groupe))).sorted { $0.localizedStandardCompare($1) == .orderedAscending } }
    func renommer(_ id: UUID, _ n: String) { let x = n.trimmingCharacters(in: .whitespacesAndNewlines); changer(id) { $0.nom = x.isEmpty ? nil : String(x.prefix(120)) } }
    func ranger(_ id: UUID) {
        guard let f = donnees.fils.first(where: { $0.id == id }) else { return }; let r = f.range != true
        changer(id) { $0.range = r ? true : nil; if r { $0.epingle = nil } }; if r, page == .fil(id) { accueillir() }; cotes.removeAll { $0 == id }
        annonce = r ? L("Discussion archivée") : L("Discussion sortie des archives"); defaire = { [weak self] in self?.changer(id) { $0.range = f.range; $0.epingle = f.epingle } }
    }
    func reporter(_ id: UUID, _ d: Date) {
        changer(id) { $0.revient = d }; if page == .fil(id) { accueillir() }; cotes.removeAll { $0 == id }
        annonce = L("La discussion reviendra \(d.formatted(.dateTime.weekday(.wide).day().month().hour().minute()))"); defaire = { [weak self] in self?.changer(id) { $0.revient = nil } }
    }
    static var moments: [(String, Date)] {
        let c = Calendar.current, d = Date(), matin = { (n: Int) in c.date(bySettingHour: 9, minute: 0, second: 0, of: c.date(byAdding: .day, value: n, to: d)!)! }
        var l = [(L("Dans une heure"), d.addingTimeInterval(3600))]; if let s = c.date(bySettingHour: 18, minute: 0, second: 0, of: d), s > d.addingTimeInterval(3600) { l.append((L("Ce soir"), s)) }
        return l + [(L("Demain matin"), matin(1)), (L("Dans une semaine"), matin(7))]
    }
    /// Les discussions reportées qui reviennent, celles à ranger, et celles à effacer. Une discussion épinglée, au travail ou qui attend un accord ne bouge pas.
    func entretenir(_ d: Date = Date()) {
        for f in donnees.fils where f.revient.map({ $0 <= d }) == true { changer(f.id) { $0.revient = nil }; annonce = L("Discussion revenue : \(String(f.titre.prefix(50)))"); Alerte.commune.dire(L("Discussion revenue"), f.titre, f.id) }
        func vieille(_ f: Fil, _ j: Int) -> Bool {
            guard f.essaiDe == nil, f.epingle != true, f.attente.isEmpty, f.revient == nil else { return false }
            guard !occupe(f.id), page != .fil(f.id), !cotes.contains(f.id), let q = f.dernierAppel else { return false }
            return d.timeIntervalSince(q) > Double(j) * 86400
        }
        if let j = aise.efface { for f in donnees.fils where vieille(f, j) { supprimer(f.id) } }
        if let j = aise.archive { for f in donnees.fils where f.range != true && vieille(f, j) { changer(f.id) { $0.range = true } } }
    }
    func confirmerSupprimer(_ id: UUID) {
        if aise.sansConfirmer == true { return supprimer(id) }
        demander(L("Supprimer cette discussion ?"), L("Les fichiers du projet ne changent pas."), oui: L("Supprimer"), danger: true) { if $0 { self.supprimer(id) } }
    }

    // MARK: Après une réponse

    /// Le titre écrit par l'IA, la demande suivante proposée, et le résumé d'une discussion presque pleine.
    func apres(_ id: UUID) async {
        guard let f = donnees.fils.first(where: { $0.id == id }), f.essaiDe == nil, let r = f.messages.last, !r.deMoi, r.panne != true, !r.texte.isEmpty else { return }
        if aise.titres == true, f.nom == nil, let x = petite, let q = f.messages.first?.texte {
            let t = try? await courte(x, L("Donne un titre court à cette discussion : six mots au plus, sans guillemets ni point. Réponds seulement le titre."), String(q.prefix(2000)) + "\n\n" + String(r.texte.prefix(1500)), max: 60)
            if let t = t?.split(separator: "\n").first.map({ $0.trimmingCharacters(in: CharacterSet(charactersIn: " «»\"“”.\u{A0}*#")) }), !t.isEmpty { changer(id) { if $0.nom == nil { $0.nom = String(t.prefix(80)) } } }
        }
        if aise.suite == true, r.suite != .attente, let x = petite {
            let t = try? await courte(x, L("Voici une demande et la réponse reçue. Écris la prochaine demande que la personne enverrait sans doute, en une phrase courte, à sa place. Réponds seulement cette phrase. S’il n’y a rien d’utile à demander, réponds : rien"), String((f.messages.last { $0.deMoi }?.texte ?? "").prefix(2000)) + "\n\n---\n\n" + String(r.texte.prefix(4000)), max: 100)
            if let t = t?.trimmingCharacters(in: .whitespacesAndNewlines), t.count > 4, t.count < 300, !t.contains("\n"), donnees.fils.first(where: { $0.id == id })?.messages.last?.id == r.id { proposees[id] = t }
        }
        if aise.resume == true, let k = donnees.fils.first(where: { $0.id == id })?.contexte, k.max > 1, Double(k.pris) / Double(k.max) > 0.7, !occupe(id), f.suite?.isEmpty != false { await resumer(id) }
    }
    /// Le message d'une version, écrit par l'IA d'après ce qui a changé. La personne le relit.
    func rediger() async -> String? {
        guard let g = git, let p = projetGit, let x = petite else { return nil }
        var t = ""
        for f in g.fichiers.prefix(30) where !Depot.secret(f.p) && t.count < 14000 {
            let a: String? = try? await Liaison.commune.faire(.base(p.chemin, f.p), String?.self), l: [Lecture]? = try? await Liaison.commune.faire(.lire(p.chemin, [f.p])), b = l?.first?.h
            t += "--- \(f.p)\n"; if a != nil || b != nil { t += Depot.differences(a, b, max: 60).l.filter { $0.g != " " }.map { $0.g + $0.t }.joined(separator: "\n").prefix(3000) + "\n" }
        }
        let style = switch aise.style { case "conv": L("Commence par un type et deux-points : feat, fix, docs, style, refactor, perf, test ou chore."); case "simple": L("Écris une phrase simple."); default: L("Reste simple et précis.") }
        do { let r = try await courte(x, L("Écris le message de version Git de ces modifications. Une seule ligne de moins de 72 caractères, sans guillemets, qui dit ce qui change.") + " " + style, t, max: 80); return r.split(separator: "\n").first.map { $0.trimmingCharacters(in: CharacterSet(charactersIn: " \"«»`\u{A0}")) } } catch { annonce = x.chez.map { Self.panne(error, $0) } ?? L("L’IA n’a pas répondu. Réessayez."); return nil }
    }
    /// Envoie des étapes l'une après l'autre : chacune attend la fin de la précédente.
    func derouler(_ x: Confort.Flux) {
        guard let premiere = x.etapes.first else { return }
        if let f = fil { for e in x.etapes { envoyer(e, dans: f.id) } } else { commencer(premiere); if let f = fil { for e in x.etapes.dropFirst() { envoyer(e, dans: f.id) } } }
    }

    // MARK: Captures d'écran

    /// La personne choisit une zone ou une fenêtre. L'image se joint à la demande, elle ne part pas toute seule.
    func capturer() async {
        do {
            let d: Data? = try await Liaison.commune.faire(.capture); guard let d else { return }
            guard let i = NSImage(data: d), let r = Images.reduire(i) else { annonce = L("La capture n’a pas marché. Autorisez Working Bob dans Réglages Système, Confidentialité et sécurité, Enregistrement de l’écran."); return }
            if !voixIci { accueillir(); try? await Task.sleep(for: .milliseconds(300)) }; NSApp.activate(); NotificationCenter.default.post(name: .joindre, object: Jointe(nom: L("Capture d’écran"), texte: nil, image: r))
        } catch { annonce = L("La capture n’a pas marché. Autorisez Working Bob dans Réglages Système, Confidentialité et sécurité, Enregistrement de l’écran.") }
    }
    /// L'outil du Mac sait filmer l'écran, avec ou sans la voix.
    func filmer() { NSWorkspace.shared.open(URL(fileURLWithPath: "/System/Applications/Utilities/Screenshot.app")) }
}

// MARK: Le menu de gauche

/// Les gestes d'une discussion, au clic droit.
struct GestesFil: View {
    @Environment(Chantier.self) private var c
    let f: Fil
    var body: some View {
        Button(L("Ouvrir à côté")) { c.acote(f.id) }.disabled(c.page == .fil(f.id))
        FenetreAPart(id: f.id)
        Divider()
        Button(L("Renommer…")) { c.nomme = f.id }
        Button(f.epingle == true ? L("Désépingler") : L("Épingler")) { c.changer(f.id) { $0.epingle = f.epingle == true ? nil : true; $0.range = nil } }
        Menu(L("Groupe")) {
            ForEach(c.groupes, id: \.self) { g in Button { c.changer(f.id) { $0.groupe = g } } label: { if f.groupe == g { Label(g, systemImage: "checkmark") } else { Text(g) } } }
            if !c.groupes.isEmpty { Divider() }
            Button(L("Nouveau groupe…")) { c.groupeNeuf = f.id }
            if f.groupe != nil { Button(L("Sortir du groupe")) { c.changer(f.id) { $0.groupe = nil } } }
        }
        Menu(L("Reporter")) { ForEach(Chantier.moments, id: \.0) { n, d in Button(n) { c.reporter(f.id, d) } } }
        Button(f.range == true ? L("Sortir des archives") : L("Archiver")) { c.ranger(f.id) }.disabled(c.occupe(f.id))
        Divider()
        Button(L("Copier un lien à partager")) { c.partager(f.id) }.disabled(f.messages.isEmpty)
        Button(L("Supprimer"), role: .destructive) { c.confirmerSupprimer(f.id) }
    }
}
struct FenetreAPart: View {
    @Environment(\.openWindow) private var ouvrir
    let id: UUID
    var body: some View { Button(L("Ouvrir dans une fenêtre à part")) { ouvrir(value: id) } }
}
/// Une discussion dans sa propre fenêtre.
struct FenetreFil: View {
    @Environment(Chantier.self) private var c
    let id: UUID?
    var body: some View {
        Group {
            if let f = c.donnees.fils.first(where: { $0.id == id }) { VStack(spacing: 0) { Text(f.titre).font(.system(size: 13, weight: .semibold)).lineLimit(1).padding(.horizontal, 80).frame(height: 40); FilVue(fil: f) }.navigationTitle(f.titre) }
            else { Text(L("Cette discussion n’existe plus.")).foregroundStyle(Palette.doux).frame(maxWidth: .infinity, maxHeight: .infinity) }
        }
        .environment(\.confort, c.aise).background { Decor() }.foregroundStyle(Palette.encre).tint(Palette.accent).preferredColorScheme(Palette.schema)
        .ignoresSafeArea(.container, edges: .top).toolbar(removing: .title).toolbarBackgroundVisibility(.hidden, for: .windowToolbar).frame(minWidth: 380, minHeight: 420)
    }
}

/// La liste des discussions : épinglées, groupes, puis par dépôt.
struct ListeFils: View {
    @Environment(Chantier.self) private var c
    let cherche: String
    @State private var archives = false
    private func trouve(_ f: Fil) -> Bool { cherche.isEmpty || f.titre.localizedCaseInsensitiveContains(cherche) || f.messages.contains { $0.texte.localizedCaseInsensitiveContains(cherche) } }
    var body: some View {
        let l = Array(c.donnees.fils.reversed().filter { c.visible($0) && trouve($0) }), haut = l.filter { $0.epingle == true }, reste = l.filter { $0.epingle != true }
        if !haut.isEmpty { titre(L("Épinglées")); ForEach(haut) { ligne($0) } }
        ForEach(c.groupes, id: \.self) { g in let y = reste.filter { $0.groupe == g }; if !y.isEmpty { titre(g); ForEach(y) { ligne($0) } } }
        ForEach(c.donnees.projets.reversed()) { p in
            let y = reste.filter { $0.projet == p.id && $0.groupe == nil }
            if cherche.isEmpty || !y.isEmpty { titre(p.nom) { Bouton("square.and.pencil", L("Nouvelle discussion dans \(p.nom)")) { c.nouveau(p.id) } }; ForEach(y) { ligne($0) } }
        }
        let tard = c.donnees.fils.filter { ($0.revient ?? .distantPast) > Date() && trouve($0) }, vieux = c.donnees.fils.reversed().filter { $0.range == true && trouve($0) }
        if !tard.isEmpty { titre(L("Reportées")); ForEach(tard) { f in ligne(f).help(f.revient?.formatted(date: .abbreviated, time: .shortened) ?? "") } }
        if !vieux.isEmpty {
            LigneMenu("archivebox", L("Archives"), action: { archives.toggle() }) { Text(String(vieux.count)).foregroundStyle(Palette.doux) }.padding(.top, 8)
            if archives || !cherche.isEmpty { ForEach(Array(vieux)) { ligne($0) } }
        }
    }
    private func titre(_ t: String, @ViewBuilder _ d: () -> some View) -> some View { HStack { Text(c.voile(t)).font(.system(size: 12, weight: .medium)).foregroundStyle(Palette.doux).lineLimit(1); Spacer(); d() }.frame(minHeight: 30).padding(.leading, 10).padding(.top, 10) }
    private func titre(_ t: String) -> some View { titre(t) { EmptyView() } }
    private func ligne(_ f: Fil) -> some View {
        LigneMenu("", c.voile(f.titre), choisie: c.page == .fil(f.id), action: { c.changer(f.id) { $0.revient = nil }; c.aller(f.id) }) { if c.occupe(f.id) || c.donnees.fils.contains(where: { $0.essaiDe == f.id && c.occupe($0.id) }) { ProgressView().controlSize(.mini) } else if !f.attente.isEmpty { Text("+\(f.attente.count)").font(.system(size: 11)).foregroundStyle(Palette.vert) } }
            .contextMenu { GestesFil(f: f) }
    }
}
/// Les petites fenêtres du menu : renommer, nouveau groupe, toutes les commandes.
struct FenetresConfort: ViewModifier {
    @Environment(Chantier.self) private var c
    @State private var t = ""
    func body(content: Content) -> some View {
        @Bindable var c = c
        content
            .alert(L("Renommer la discussion"), isPresented: Binding { c.nomme != nil } set: { if !$0 { c.nomme = nil } }) { TextField(L("Nom"), text: $t); Button(L("Annuler"), role: .cancel) {}; Button(L("Renommer")) { [id = c.nomme] in if let id { c.renommer(id, t) } } }
            .alert(L("Nouveau groupe"), isPresented: Binding { c.groupeNeuf != nil } set: { if !$0 { c.groupeNeuf = nil } }) { TextField(L("Nom"), text: $t); Button(L("Annuler"), role: .cancel) {}; Button(L("Créer")) { [id = c.groupeNeuf] in let g = t.trimmingCharacters(in: .whitespacesAndNewlines); if let id, !g.isEmpty { c.changer(id) { $0.groupe = String(g.prefix(40)) } } } }
            .onChange(of: c.nomme) { if let n = c.nomme { t = c.donnees.fils.first { $0.id == n }?.titre ?? "" } }.onChange(of: c.groupeNeuf) { if c.groupeNeuf != nil { t = "" } }
            .sheet(isPresented: $c.palette) { ToutesCommandes() }
    }
}

// MARK: Toutes les commandes

/// Une case pour tout trouver : une commande, une discussion, un fichier.
struct ToutesCommandes: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    @State private var q = ""
    @State private var ici = 0
    @FocusState private var saisie: Bool
    private struct Un: Identifiable { let id: String, image: String, nom: String, dit: String, faire: () -> Void }
    private var tout: [Un] {
        let v = Voix.commune
        var l = [Un(id: "neuf", image: "square.and.pencil", nom: L("Nouveau travail"), dit: "⌘N") { c.accueillir() }, Un(id: "dossier", image: "plus", nom: L("Ouvrir un dossier"), dit: "⌘O") { c.ouvrirDossier() }, Un(id: "terminal", image: "terminal", nom: L("Ouvrir un terminal"), dit: "⇧⌘T") { c.terminal() },
                 Un(id: "github", image: "arrow.triangle.pull", nom: "GitHub", dit: "") { c.page = .github }, Un(id: "outils", image: "wrench.and.screwdriver", nom: L("Outils de Bob"), dit: "") { c.page = .outils }, Un(id: "usage", image: "gauge.with.dots.needle.33percent", nom: L("Utilisation"), dit: "") { c.page = .usage }, Un(id: "reglages", image: "gearshape", nom: L("Réglages"), dit: "⌘,") { c.page = .reglages },
                 Un(id: "capture", image: "camera.viewfinder", nom: L("Joindre une capture d’écran"), dit: "") { Task { await c.capturer() } }, Un(id: "film", image: "record.circle", nom: L("Enregistrer une vidéo de l’écran"), dit: "") { c.filmer() }]
        if c.voixIci { l += [Un(id: "yap", image: "mic", nom: L("Parler sans s’arrêter"), dit: "⇧⌘D") { v.dicter() }, Un(id: "raconte", image: "speaker.wave.2", nom: L("Raconte-moi"), dit: "") { v.raconter() }, Un(id: "yaps", image: "waveform", nom: L("Mes yaps"), dit: "") { v.boite = true }] }
        if let f = c.fil {
            l += [Un(id: "renommer", image: "pencil", nom: L("Renommer la discussion"), dit: "") { c.nomme = f.id }, Un(id: "archiver", image: "archivebox", nom: L("Archiver"), dit: "") { c.ranger(f.id) }, Un(id: "resumer", image: "text.append", nom: L("Résumer la discussion"), dit: "") { Task { await c.resumer(f.id) } }, Un(id: "plusieurs", image: "person.2", nom: L("La même demande à plusieurs IA"), dit: "") { c.concours = true }]
            for (n, i, w) in [(L("Fichiers"), "doc", Chantier.Volet.fichiers), (L("Modifications"), "plusminus", .modifications), (L("Navigateur"), "globe", .navigateur)] { l.append(Un(id: "v" + i, image: i, nom: n, dit: "") { c.donnees.droite = true; c.volet = w }) }
        }
        return l
    }
    private var trouves: [Un] {
        let m = q.trimmingCharacters(in: .whitespaces).split(separator: " ").map(String.init), va = { (t: String) in m.allSatisfy { t.localizedStandardContains($0) } }
        var l = tout.filter { va($0.nom) }
        l += c.donnees.fils.reversed().filter { $0.essaiDe == nil && !$0.messages.isEmpty && va($0.titre) }.prefix(m.isEmpty ? 5 : 20).map { f in Un(id: f.id.uuidString, image: "bubble.left", nom: c.voile(f.titre), dit: c.donnees.projets.first { $0.id == f.projet }?.nom ?? "") { c.aller(f.id) } }
        if !m.isEmpty, c.fil != nil { l += c.fichiers.filter { va($0.p) }.sorted { $0.p.count < $1.p.count }.prefix(20).map { x in Un(id: "f:" + x.p, image: "doc", nom: (x.p as NSString).lastPathComponent, dit: x.p) { Task { await c.montrer(x.p) } } } }
        return l
    }
    var body: some View {
        let l = trouves
        VStack(spacing: 10) {
            HStack { Image(systemName: "magnifyingglass").foregroundStyle(Palette.doux); TextField(L("Une commande, une discussion, un fichier"), text: $q).textFieldStyle(.plain).font(.system(size: 16)).focused($saisie).onSubmit { lancer(l) } }.padding(.horizontal, 12).frame(height: 42).cadre(Palette.champ)
                .onKeyPress(.downArrow) { ici = min(ici + 1, max(0, l.count - 1)); return .handled }.onKeyPress(.upArrow) { ici = max(0, ici - 1); return .handled }
            ScrollViewReader { s in
                ScrollView { VStack(spacing: 2) { ForEach(Array(l.enumerated()), id: \.element.id) { i, x in LigneMenu(x.image, x.nom, choisie: i == ici, action: { ici = i; lancer(l) }) { Text(x.dit).font(.system(size: 12)).foregroundStyle(Palette.doux).lineLimit(1).truncationMode(.head) } } } }.frame(height: 380).onChange(of: ici) { if l.indices.contains(ici) { s.scrollTo(l[ici].id) } }
            }
            if l.isEmpty { Text(L("Rien trouvé.")).foregroundStyle(Palette.doux) }
        }
        .environment(\.surVerre, true).padding(16).frame(width: 560).foregroundStyle(Palette.encre).preferredColorScheme(Palette.schema).onAppear { saisie = true }.onChange(of: q) { ici = 0 }.onExitCommand { fermer() }
    }
    private func lancer(_ l: [Un]) { guard l.indices.contains(ici) else { return }; let f = l[ici].faire; fermer(); Task { try? await Task.sleep(for: .milliseconds(350)); f() } }
}

// MARK: Réglages

struct ReglagesConfort: View {
    @Bindable var c: Chantier
    private func oui(_ k: WritableKeyPath<Confort, Bool?>, inverse: Bool = false) -> Binding<Bool> { Binding { (c.aise[keyPath: k] == true) != inverse } set: { c.aise[keyPath: k] = $0 != inverse ? true : nil } }
    private func mot(_ k: WritableKeyPath<Confort, String?>) -> Binding<String> { Binding { c.aise[keyPath: k] ?? "" } set: { c.aise[keyPath: k] = $0.isEmpty ? nil : $0 } }
    private func nombre(_ k: WritableKeyPath<Confort, Int?>, _ d: Int = 0) -> Binding<Int> { Binding { c.aise[keyPath: k] ?? d } set: { c.aise[keyPath: k] = $0 == d ? nil : $0 } }
    private func un(_ t: String, _ d: String, _ b: Binding<Bool>) -> some View { Toggle(isOn: b) { Text(t); Text(d) } }
    private static let voix: [AVSpeechSynthesisVoice] = AVSpeechSynthesisVoice.speechVoices().filter { $0.language.prefix(2) == Langue.voix.prefix(2) }
    var body: some View {
        Section(L("Lecture")) {
            Picker(L("Taille du texte"), selection: nombre(\.taille, 100)) { ForEach([80, 90, 100, 110, 125, 140, 160], id: \.self) { Text("\($0) %").tag($0) } }
            Picker(L("Largeur de la discussion"), selection: nombre(\.large)) { Text(L("Normale")).tag(0); Text(L("Large")).tag(1); Text(L("Toute la place")).tag(2) }
            Picker(L("Police des réponses"), selection: nombre(\.police)) { Text(L("Celle du Mac")).tag(0); Text(L("Ronde")).tag(1); Text(L("À empattements")).tag(2) }
            un(L("Mode diffusion"), L("Masque à l’écran les adresses e-mail, les adresses IP et les clés reconnues, pour partager votre écran. Certaines peuvent rester visibles. Le texte envoyé et copié ne change pas."), oui(\.diffusion))
            Picker(L("Voix de Bob"), selection: mot(\.voix)) { Text(L("La meilleure de ce Mac")).tag(""); ForEach(Self.voix, id: \.identifier) { Text($0.name).tag($0.identifier) } }
        }
        Section(L("Discussions")) {
            un(L("Notifications"), L("Un message du Mac quand Bob a fini ou a besoin de vous, si vous regardez ailleurs."), oui(\.sansNotif, inverse: true))
            un(L("Avant de supprimer une discussion"), L("Demander confirmation"), oui(\.sansConfirmer, inverse: true))
            Picker(L("Archiver toute seule"), selection: nombre(\.archive)) { Text(L("Jamais")).tag(0); ForEach([7, 30, 90], id: \.self) { Text(L("Après \(String($0)) jours")).tag($0) } }
            Picker(L("Effacer mes discussions après"), selection: nombre(\.efface)) { Text(L("Jamais")).tag(0); ForEach([30, 90, 365], id: \.self) { Text(L("Après \(String($0)) jours")).tag($0) } }
            un(L("Résumer toute seule une discussion presque pleine"), L("Les demandes suivantes coûtent moins."), oui(\.resume))
            un(L("Titre écrit par l’IA"), L("Une petite demande de plus à la première réponse."), oui(\.titres))
            un(L("Proposer le message suivant"), L("Une petite demande de plus après chaque réponse."), oui(\.suite))
            un(L("Réessayer après une limite"), L("Si l’IA reçoit trop de demandes, Bob attend une minute et recommence, trois fois au plus."), oui(\.reprise))
        }
        Section(L("Navigateur")) {
            un(L("Laisser l’IA utiliser le navigateur"), L("Elle lit la page, clique et écrit, pour essayer votre site. Sur un vrai site, elle vous demande d’abord."), oui(\.navia))
            TextField(L("Page d’accueil"), text: mot(\.accueil), prompt: Text(verbatim: "localhost:3000"))
        }
        Section(L("Modifications et GitHub")) {
            TextField(L("Début du nom des branches"), text: mot(\.prefixe), prompt: Text(verbatim: "bob/"))
            Picker(L("Messages de version"), selection: mot(\.style)) { Text(L("Comme le projet")).tag(""); Text(verbatim: "feat: …").tag("conv"); Text(L("Une phrase")).tag("simple") }
            TextField(L("Consignes de relecture"), text: mot(\.revue), prompt: Text(L("Par exemple : chercher les fautes de sécurité, vérifier que chaque fonction a un essai")), axis: .vertical).lineLimit(2...6)
        }
    }
}
/// Plusieurs demandes préparées d'avance, envoyées l'une après l'autre.
struct FluxVue: View {
    @Environment(Chantier.self) private var c
    @State private var nom = ""
    @State private var etapes = ""
    var body: some View {
        Text(L("Plusieurs demandes préparées d’avance, envoyées l’une après l’autre")).foregroundStyle(Palette.doux)
        ForEach(c.aise.flux ?? []) { x in
            HStack(alignment: .top) {
                VStack(alignment: .leading, spacing: 4) { Text(x.nom).bold(); ForEach(Array(x.etapes.enumerated()), id: \.offset) { i, e in Text("\(i + 1). \(e)").foregroundStyle(Palette.doux).lineLimit(2) } }
                Spacer()
                Button(L("Lancer")) { c.derouler(x) }.buttonStyle(Second()).disabled(c.donnees.projets.isEmpty)
                Bouton("trash", L("Supprimer")) { c.aise.flux?.removeAll { $0.id == x.id } }
            }
            .padding(14).frame(maxWidth: .infinity, alignment: .leading).cadre()
        }
        VStack(alignment: .leading, spacing: 10) {
            TextField(L("Nom de la suite"), text: $nom).textFieldStyle(.plain).padding(.horizontal, 10).frame(height: 34).cadre(Palette.champ, coins: 8)
            TextField(L("Une étape par ligne"), text: $etapes, axis: .vertical).textFieldStyle(.plain).lineLimit(4...12).padding(10).cadre(Palette.champ, coins: 8)
            Button(L("Ajouter")) { let l = etapes.split(separator: "\n").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }; c.aise.flux = (c.aise.flux ?? []) + [.init(nom: nom.trimmingCharacters(in: .whitespaces), etapes: Array(l.prefix(20)))]; nom = ""; etapes = "" }
                .buttonStyle(Premier()).disabled(nom.trimmingCharacters(in: .whitespaces).isEmpty || etapes.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
        }
        .padding(16).cadre()
    }
}
#endif
