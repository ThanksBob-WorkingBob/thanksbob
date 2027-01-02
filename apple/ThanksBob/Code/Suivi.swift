#if os(macOS)
import AppKit
import Atelier
import SwiftUI

// Où en est chaque discussion : ses petits logos dans le menu, ses détails, les réglages de son dépôt et ses copies de travail.

/// Un logo d'état ou de branche. Les mêmes dessins et les mêmes couleurs que sur PC.
struct SigneVue: View {
    let s: Signe
    var cote: CGFloat = 15
    @State private var tourne = false
    @Environment(\.accessibilityReduceMotion) private var calme
    @MainActor private static var images: [Signe: NSImage] = [:]
    @MainActor private static func image(_ s: Signe) -> NSImage {
        if let i = images[s] { return i }; let i = NSImage(data: Data(s.svg.utf8)) ?? NSImage(); i.isTemplate = true; images[s] = i; return i
    }
    /// Les teintes de GitHub (demande du propriétaire) : vert ouverte, violet réunie, rouge fermée, gris brouillon, jaune en attente.
    private var couleur: Color { Self.teinte(s.couleur) }
    static func teinte(_ n: String) -> Color {
        let c = Palette.t.clair
        if n == "travail" { return Palette.sens(.violet) }
        let t: UInt32 = switch n { case "bleu": c ? 0x0969da : 0x58a6ff; case "orange": c ? 0x9a6700 : 0xd29922; case "vert": c ? 0x1a7f37 : 0x3fb950; case "rouge": c ? 0xcf222e : 0xf85149; case "violet": c ? 0x8250df : 0xa371f7; default: c ? 0x656d76 : 0x8b949e }
        return Palette.couleur(t)
    }
    var body: some View {
        Image(nsImage: Self.image(s)).resizable().renderingMode(.template).scaledToFit().foregroundStyle(couleur).frame(width: cote, height: cote)
            .rotationEffect(.degrees(tourne ? 360 : 0)).animation(tourne ? .linear(duration: 1.1).repeatForever(autoreverses: false) : nil, value: tourne)
            .onAppear { tourne = s == .run && !calme }.help(s.nom).accessibilityLabel(s.nom)
    }
}
extension Signe {
    static let etats: [Signe] = [.run, .quest, .ok, .rate, .cle, .plan, .oeil, .stop, .lune, .sable], branches: [Signe] = [.dossier, .branche, .copie, .brouillon, .ouverte, .verif, .prete, .conflit, .fusion, .fermee]
    var nom: String {
        switch self {
        case .run: L("En cours"); case .quest: L("Attend votre réponse"); case .ok: L("C’est bon"); case .rate: L("Pas bon"); case .cle: L("Attend votre accord"); case .plan: L("Plan à valider"); case .oeil: L("Fichiers à relire"); case .stop: L("Arrêté par vous"); case .lune: L("Reprend plus tard"); case .sable: L("En file")
        case .bulle: L("Sans dépôt"); case .dossier: L("Dossier sans Git"); case .branche: L("Branche"); case .copie: L("Worktree"); case .brouillon: L("Pull request en brouillon"); case .ouverte: L("Pull request ouverte"); case .verif: L("Vérifications"); case .prete: L("Prête à fusionner"); case .conflit: L("En conflit"); case .fusion: L("Fusionnée"); case .fermee: L("Fermée sans fusion")
        }
    }
    var dit: String {
        switch self {
        case .run: L("L’IA travaille."); case .quest: L("L’IA vous a posé une question."); case .ok: L("Terminé, et vous ne l’avez pas encore ouvert."); case .rate: L("L’IA n’a pas pu finir."); case .cle: L("L’IA est arrêtée tant que vous ne cliquez pas."); case .plan: L("Bob a proposé un plan. Rien n’est changé."); case .oeil: L("Des changements attendent votre accord."); case .stop: L("Vous avez appuyé sur Stop."); case .lune: L("Limite de l’IA atteinte : Bob réessaie seul."); case .sable: L("Attend que l’autre discussion ait fini.")
        case .bulle: L("Une simple discussion."); case .dossier: L("Pas de branche ici."); case .branche: L("Le travail est sur une branche."); case .copie: L("La discussion a sa propre copie du dépôt."); case .brouillon: L("Proposée, pas encore finie."); case .ouverte: L("Proposée sur GitHub."); case .verif: L("Des essais tournent encore ou ne passent pas."); case .prete: L("Tout est passé, sans conflit."); case .conflit: L("Quelqu’un a changé les mêmes lignes."); case .fusion: L("Le travail est dans la branche visée."); case .fermee: L("La proposition n’a pas été gardée.")
        }
    }
}
/// Ce que veulent dire les logos.
struct LegendeSignes: View {
    @Environment(\.dismiss) private var fermer
    var body: some View {
        Feuille(L("Que veulent dire ces logos ?")) {
            ScrollView { VStack(alignment: .leading, spacing: 9) { groupe(L("Le point devant le nom : l’état"), Signe.etats, points: true); groupe(L("La branche"), Signe.branches) } }.frame(height: 440)
        } bas: { Button(L("Fermer")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction) }
    }
    @ViewBuilder private func groupe(_ t: String, _ l: [Signe], points: Bool = false) -> some View {
        Text(t).font(.headline).padding(.top, 6)
        ForEach(l, id: \.self) { s in HStack(alignment: .top, spacing: 10) { if points { PointVue(s: s).frame(width: 18, height: 18) } else { SigneVue(s: s, cote: 18) }; VStack(alignment: .leading, spacing: 1) { Text(s.nom).bold(); Text(s.dit).font(.callout).foregroundStyle(Palette.doux) } } }
    }
}

extension Chantier {
    /// L'état d'une discussion, ou nil au repos. Le plus pressant d'abord.
    func etat(_ f: Fil, _ d: Date = Date()) -> Signe? {
        if occupe(f.id) || donnees.fils.contains(where: { $0.essaiDe == f.id && occupe($0.id) }) { return questions.contains { $0.fil == f.id } ? .cle : cours[f.id]?.dort == true ? .lune : .run }
        guard let r = f.messages.last, !r.deMoi || f.arret == true else { return f.neuf == true ? .ok : nil }
        let recent = f.dernierAppel.map { d.timeIntervalSince($0) < 3 * 86400 } ?? false
        if f.arret == true { return recent ? .stop : nil }
        if r.panne == true { return .rate }
        if !f.attente.isEmpty { return .oeil }
        if !files.liste(f.id).isEmpty { return .sable }
        if recent, r.plan == true { return .plan }
        if recent, Preferences.question(r.texte) { return .quest }
        return f.neuf == true ? .ok : nil
    }
    /// Le logo de gauche : la pull request si elle est connue, sinon la branche.
    func branche(_ f: Fil) -> Signe {
        if let e = f.prEtat { return e }; let p = donnees.projets.first { $0.id == f.projet }
        return p?.copieDe != nil ? .copie : p?.loin == nil && p?.sansGit == true ? .dossier : .branche
    }
    /// Un script du projet, dans un terminal ouvert dans son dossier.
    func lancerScript(_ s: String, _ p: Projet) { guard p.loin == nil else { return }; donnees.bas = true; let x = Session(self, p.chemin, commande: s); sessions.append(x); session = x.id }
    /// Les scripts écrits dans package.json, avec l'outil dont le projet se sert.
    func scripts(_ p: Projet) async -> [String] {
        let l: [Lecture] = (try? await Liaison.commune.faire(.lire(p.chemin, ["package.json", "pnpm-lock.yaml", "yarn.lock"]))) ?? []
        guard let h = l.first?.h, case .objet(let d)? = J.lire(h)?["scripts"] else { return [] }
        let outil = l.count > 1 && l[1].e == nil && l[1].h != nil ? "pnpm" : l.count > 2 && l[2].h != nil ? "yarn" : "npm"
        return d.map(\.0).filter { $0.range(of: #"^[\w:.@/-]{1,60}$"#, options: .regularExpression) != nil && !$0.hasPrefix("-") }.sorted().prefix(20).map { outil + " run " + $0 }
    }
    /// Le ménage des copies choisi dans les réglages : seulement celles de Working Bob, jamais un travail non enregistré. La discussion et la branche restent.
    @discardableResult func menageCopies() async -> Int {
        let a = aise; guard a.copfils == true || a.copfusion == true || a.copjours != nil else { return 0 }; var n = 0
        for p in donnees.projets where p.copieDe != nil && p.id != projet?.id {
            let fils = donnees.fils.filter { $0.projet == p.id }; guard !fils.contains(where: { occupe($0.id) }), let de = donnees.projets.first(where: { $0.id == p.copieDe }) else { continue }
            guard let e: CopieEtat = try? await Liaison.commune.faire(.copieEtat(de.chemin, p.chemin)), e.part(utile: !fils.isEmpty, vides: a.copfils == true, fusions: a.copfusion == true, jours: a.copjours ?? 0) else { continue }
            guard (try? await Liaison.commune.faire(.copieRetire(de.chemin, p.chemin))) != nil else { continue }
            for f in fils { changer(f.id) { $0.projet = de.id } }; donnees.projets.removeAll { $0.id == p.id }; n += 1
        }
        return n
    }
    /// Copie une adresse Git dans un dossier choisi, puis l'ouvre. Rend ce qui n'a pas marché.
    func cloner(_ u: String) async -> String? {
        let p = NSOpenPanel(); p.canChooseDirectories = true; p.canChooseFiles = false; p.canCreateDirectories = true; p.prompt = L("Copier ici"); p.directoryURL = depart ?? p.directoryURL
        guard p.runModal() == .OK, var ou = p.url?.path(percentEncoded: false) else { return "" }; if ou.count > 1, ou.hasSuffix("/") { ou.removeLast() }
        do { let r: String = try await Liaison.commune.faire(.clonerAdresse(u, ou, aise.clonehote == true)); await ouvrir(dossier: r); return nil }
        catch { return (error as? Atelier.Panne)?.code == "adresse" ? L("Écrivez une adresse Git qui commence par https:// ou git@.") : (error as? Atelier.Panne)?.code == "existe" ? L("Un dossier de ce nom est déjà là.") : L("Git n’a pas pu cloner cette adresse.") }
    }
}

/// Une ligne du menu : le logo de la branche, le nom, l'état ou l'heure.
/// Le point devant une discussion : il dit s'il se passe quelque chose. Violet : l'IA travaille ; orange : elle attend la personne ; vert : terminé, pas encore lu ; rouge : raté. Plus pâle : ça attend son tour.
struct PointVue: View {
    let s: Signe?
    @MainActor static func teinte(_ s: Signe) -> Color? { switch s.point { case "violet": Palette.sens(.violet); case "orange": Palette.sens(.pointOrange); case "vert": Palette.sens(.pointVert); case "rouge": Palette.sens(.pointRouge); default: nil } }
    var body: some View {
        let t = s.flatMap(Self.teinte), p = Circle().fill(t ?? .clear).opacity(s?.pale == true ? 0.5 : 1).frame(width: 7, height: 7)
        if let s, t != nil { p.help(s.nom).accessibilityLabel(s.nom) } else { p.accessibilityHidden(true) }
    }
}
struct LigneFil: View {
    @Environment(Chantier.self) private var c
    let f: Fil
    /// Ce que la recherche a trouvé dans ses messages.
    var extrait: String? = nil
    @State private var dessus = false
    /// Le temps passé, comme sur PC.
    static func depuis(_ d: Date) -> String {
        let m = Int(Date().timeIntervalSince(d) / 60)
        return m < 1 ? L("À l’instant") : m < 60 ? L("\(String(m)) min") : m < 1440 ? L("\(String(m / 60)) h") : L("\(String(m / 1440)) j")
    }
    var body: some View {
        let sans = c.aise.lignefil ?? [], plus = c.aise.lignefilplus ?? [], ia = c.ia(f.dernierModele)?.nom, e = sans.contains("etat") ? nil : c.etat(f), choisie = c.page == .fil(f.id)
        let bas = extrait ?? [c.aise.lignes == "d" ? c.projet(f.projet).map { c.souche($0).nom } : nil, plus.contains("branche") || c.aise.lignes == "d" ? f.surBranche : nil, plus.contains("ia") ? ia : nil].compactMap { $0 }.joined(separator: " · ")
        Button { c.changer(f.id) { $0.revient = nil }; c.aller(f.id) } label: {
            HStack(spacing: 8) {
                PointVue(s: e)
                if plus.contains("logo") { SigneVue(s: c.branche(f)) }
                if plus.contains("logoia"), let ia { LogoIA(nom: ia, cote: 18) }
                VStack(alignment: .leading, spacing: 0) { Text(c.voile(f.titre)).lineLimit(1); if !bas.isEmpty { Text(bas).font(.wb(size: 11)).foregroundStyle(Palette.doux).lineLimit(1) } }
                Spacer(minLength: 0)
                if c.projet(f.projet)?.loin != nil { Image(systemName: "cloud").font(.wb(size: 11)).foregroundStyle(Palette.doux).accessibilityLabel(L("Sur GitHub")).help(L("Sur GitHub")) }
                // L'heure et les options viennent au survol ; l'heure reste si la personne l'a demandé.
                if dessus { Menu { GestesFil(f: f) } label: { Image(systemName: "ellipsis").foregroundStyle(Palette.doux).frame(width: 20, height: 20).contentShape(.rect) }.menuStyle(.button).buttonStyle(.plain).menuIndicator(.hidden).fixedSize().help(L("Options")).accessibilityLabel(L("Options")) }
                if dessus || plus.contains("heure"), let d = f.dernierAppel { Text(Self.depuis(d)).font(.wb(size: 11)).foregroundStyle(Palette.doux).lineLimit(1).fixedSize() }
            }
            .font(.wb(size: 13.5)).padding(.horizontal, 10).frame(minHeight: bas.isEmpty ? 34 : 42).background(choisie ? Palette.touche : dessus ? Palette.touche.opacity(0.5) : .clear, in: .rect(cornerRadius: 11, style: .continuous)).contentShape(.rect)
        }
        .buttonStyle(.plain).onHover { dessus = $0 }.accessibilityAddTraits(choisie ? .isSelected : []).contextMenu { GestesFil(f: f) }
    }
}

/// Les détails d'une discussion : son IA, son projet, ses scripts, ses documents et la mémoire.
struct DetailsVue: View {
    @Environment(Chantier.self) private var c
    @Environment(Etat.self) private var etat
    let fil: Fil
    let fermer: () -> Void
    @State private var scripts: [String] = []
    @State private var neuf = ""
    var body: some View {
        let sans = c.aise.sanscarte ?? [], p = c.donnees.projets.first { $0.id == fil.projet }, docs = fil.messages.compactMap(\.nomPiece)
        ScrollView {
            VStack(alignment: .leading, spacing: 6) {
                if !sans.contains("ia") {
                    titre(L("IA et confidentialité")); let x = c.ia(fil.modele) ?? c.ia
                    HStack(spacing: 8) { if let x { LogoIA(nom: x.nom, cote: 20); Text(x.nom).bold() } else { Text(L("L’IA la plus adaptée est choisie à chaque demande.")) } }
                    if let x { Label(x.surCeMac ? L("Reste sur cet appareil") : L("Envoyé à \(x.serveur ? L("votre serveur") : x.abo?.chez ?? x.chez?.nom ?? x.nom)"), systemImage: x.surCeMac ? "lock.shield" : "cloud").foregroundStyle(Palette.doux) }
                }
                if !sans.contains("projet"), let p {
                    titre(L("Dépôt")); Label { Text(c.voile(p.lieu)).lineLimit(2).truncationMode(.middle) } icon: { Image(systemName: p.image) }.help(p.lieu)
                    if let x = p.loin { Text(L("L’IA lit et modifie ce dépôt directement sur GitHub, sans dossier sur votre Mac.")).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true); if let u = URL(string: "https://github.com/" + x.d) { Link(L("Voir sur GitHub"), destination: u) } } else { geste("arrow.up.forward.app", L("Ouvrir le dossier")) { NSWorkspace.shared.selectFile(nil, inFileViewerRootedAtPath: p.chemin) } }
                    if let g = c.git, c.projet?.id == p.id { geste("arrow.triangle.branch", (g.branche ?? "?") + (g.fichiers.isEmpty ? "" : " · \(g.fichiers.count)")) { c.donnees.droite = true; c.volet = .modifications } }
                    if let u = fil.pr.flatMap(URL.init(string:)) { HStack { SigneVue(s: c.branche(fil)); Link(L("Pull request"), destination: u) } }
                    geste("gearshape", L("Régler ce dépôt")) { fermer(); c.regle = p }
                }
                if !sans.contains("scripts"), let p, p.loin == nil {
                    titre(L("Scripts"))
                    ForEach(p.scripts ?? [], id: \.self) { s in HStack { geste("play", s) { fermer(); c.lancerScript(s, p) }; Bouton("xmark", L("Retirer")) { c.changerProjet(p.id) { $0.scripts?.removeAll { $0 == s } } } } }
                    ForEach(scripts, id: \.self) { s in geste("play", s) { fermer(); c.lancerScript(s, p) } }
                    HStack { TextField(L("Ajouter un script"), text: $neuf, prompt: Text(verbatim: "npm test")).textFieldStyle(.plain).onSubmit(ajouter); Bouton("plus", L("Ajouter un script")) { ajouter() } }.padding(.horizontal, 10).frame(height: 32).cadre(Palette.champ)
                }
                if !sans.contains("versions"), let v = c.git?.fichiers.count, v > 0, c.projet?.id == fil.projet { titre(L("Versions")); geste("clock.arrow.circlepath", L("\(String(v)) fichiers modifiés")) { fermer(); c.donnees.droite = true; c.volet = .modifications } }
                if !sans.contains("documents"), !docs.isEmpty { titre(L("Documents")); ForEach(Array(docs.enumerated()), id: \.offset) { _, d in Label(d, systemImage: "doc").lineLimit(1) } }
                if !sans.contains("memoire") {
                    titre(L("Mémoire")); ForEach(etat.donnees.souvenirs.suffix(6)) { s in Text(s.texte).lineLimit(2).foregroundStyle(Palette.doux) }
                    geste("plus", L("Ajouter")) { fermer(); c.rubrique = .prive; c.page = .reglages }
                }
            }
            .padding(16).frame(maxWidth: .infinity, alignment: .leading)
        }
        .font(.wb(size: 13)).frame(width: 330).frame(maxHeight: 560).environment(\.surVerre, true).foregroundStyle(Palette.encre).preferredColorScheme(Palette.schema)
        .task { if let p { scripts = await c.scripts(p) } }
    }
    private func ajouter() { let s = neuf.trimmingCharacters(in: .whitespacesAndNewlines); guard !s.isEmpty else { return }; c.changerProjet(fil.projet) { $0.scripts = Array(([s] + ($0.scripts ?? []).filter { $0 != s }).prefix(12)) }; neuf = "" }
    private func titre(_ t: String) -> some View { Text(t).font(.wb(size: 12, weight: .medium)).foregroundStyle(Palette.doux).padding(.top, 8) }
    private func geste(_ i: String, _ t: String, _ f: @escaping () -> Void) -> some View { Button(action: f) { Label(t, systemImage: i).lineLimit(1).frame(maxWidth: .infinity, minHeight: 28, alignment: .leading).contentShape(.rect) }.buttonStyle(.plain) }
}

/// Les réglages d'un seul projet.
struct RegleProjet: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    @State var p: Projet
    private static let images = ["folder", "chevron.left.forwardslash.chevron.right", "globe", "iphone", "server.rack", "sparkles", "heart", "cube", "paintpalette", "bubble.left"]
    var body: some View {
        Feuille(L("Régler ce dépôt")) {
            Form {
                TextField(L("Nom"), text: $p.nom, prompt: Text(p.nomDepart))
                LabeledContent(L("Icône")) { HStack(spacing: 2) { ForEach(Self.images, id: \.self) { i in Bouton(i, i, actif: p.image == i) { p.icone = i == "folder" ? nil : i } } } }
                Picker(L("IA de départ"), selection: $p.ia) { Text(L("Comme partout")).tag(String?.none); ForEach(c.ias) { Text($0.nom).tag(Optional($0.id)) } }
                if p.loin == nil { Picker(L("Accès de Bob"), selection: $p.acces) { Text(L("Comme partout")).tag(String?.none); ForEach(Acces.allCases, id: \.self) { Text($0.court).tag(Optional($0.rawValue)) } } }
                VStack(alignment: .leading) { Text(L("Instructions")); TextField("", text: Binding { p.consignes ?? "" } set: { p.consignes = $0.isEmpty ? nil : String($0.prefix(2000)) }, prompt: Text(L("Par exemple : ce dépôt s’écrit en TypeScript")), axis: .vertical).labelsHidden().accessibilityLabel(L("Instructions")).lineLimit(3...8) }
                Text(L("Ce qui suit ne vaut que pour ce dépôt, sur cet ordinateur.")).font(.callout).foregroundStyle(.secondary)
            }
            .formStyle(.grouped).scrollContentBackground(.hidden).frame(height: 400)
        } bas: {
            Button(L("Annuler")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            Button(L("Enregistrer")) { fermer(); c.accorder(p.acces.map(Acces.lu) ?? .auto) { let n = p.nom.trimmingCharacters(in: .whitespacesAndNewlines), q = p; c.changerProjet(p.id) { $0.nom = n.isEmpty ? q.nomDepart : String(n.prefix(60)); $0.icone = q.icone; $0.ia = q.ia; $0.acces = q.acces; $0.consignes = q.consignes } } }.buttonStyle(Premier())
        }
    }
}
/// Cloner un dépôt depuis n'importe quelle adresse Git.
struct ClonerVue: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    @State private var u = ""
    @State private var e = ""
    @State private var attend = false
    var body: some View {
        Feuille(L("Cloner un dépôt")) {
            TextField(L("Adresse"), text: $u, prompt: Text(verbatim: "https://github.com/equipe/projet.git")).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 38).cadre(Palette.champ).onSubmit(faire)
            Text(L("Git utilise les accès déjà réglés sur cet ordinateur.")).foregroundStyle(Palette.doux)
            if !e.isEmpty { Text(e).foregroundStyle(Palette.rouge) }
        } bas: {
            Button(L("Annuler")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            Button(attend ? L("Je clone…") : L("Cloner"), action: faire).buttonStyle(Premier()).disabled(attend || u.isEmpty)
        }
    }
    private func faire() { let a = u.trimmingCharacters(in: .whitespacesAndNewlines); guard !attend, !a.isEmpty else { return }; attend = true; e = ""; Task { let r = await c.cloner(a); attend = false; if let r { e = r } else { fermer() } } }
}

// MARK: Pull requests et tickets

extension GitHubMac {
    var clef: String { onglet == .demandes ? "prs" : "tickets" }
    /// La recherche, le tri et les filtres de la page ouverte.
    var vue: VueSujets { get { chantier?.donnees.suivi?[clef] ?? VueSujets() } set { var d = chantier?.donnees.suivi ?? [:]; d[clef] = newValue == VueSujets() ? nil : newValue; chantier?.donnees.suivi = d.isEmpty ? nil : d } }
    var vues: [VueSujets] { get { chantier?.donnees.vues?[clef] ?? [] } set { var d = chantier?.donnees.vues ?? [:]; d[clef] = newValue.isEmpty ? nil : newValue; chantier?.donnees.vues = d.isEmpty ? nil : d } }
    /// Les conflits et les lignes changées se demandent un par un, pour les 80 premières. GitHub calcule un conflit à la première demande : on repasse une fois.
    func precisions(_ l: [SujetGH]) async {
        guard let g = try? client() else { return }
        for tour in 0..<2 {
            let reste = l.prefix(80).filter { faits[$0.id]?.conflit == nil }; if reste.isEmpty { return }; if tour == 1 { try? await Task.sleep(for: .seconds(2)) }
            await withTaskGroup(of: (String, (signe: Signe, plus: Int, moins: Int, conflit: Bool?, vers: String)?).self) { t in
                var i = reste.makeIterator(); for _ in 0..<6 { if let s = i.next() { t.addTask { (s.id, try? await g.etat(s.depot, s.numero)) } } }
                for await (id, r) in t { if let r { faits[id] = Fait(signe: r.signe, plus: r.plus, moins: r.moins, conflit: r.conflit, vers: r.vers) }; if let s = i.next() { t.addTask { (s.id, try? await g.etat(s.depot, s.numero)) } } }
            }
        }
    }
    /// Où en est la pull request d'une discussion : son logo dans le menu.
    func suivre(_ id: UUID) async {
        guard relie, let c = chantier, let f = c.donnees.fils.first(where: { $0.id == id }), f.prEtat != .fusion, let p = c.donnees.projets.first(where: { $0.id == f.projet }), let g = try? client() else { return }
        guard let d = try? await Liaison.commune.faire(.origine(p.chemin), String?.self) else { return }
        let e: EtatGit? = try? await Liaison.commune.faire(.git(p.chemin)); var n: (String, Int)?
        if let b = e?.branche, !["main", "master", ""].contains(b), let s = try? await g.demandeDe(d, branche: b) { n = (d, s.numero) }
        if n == nil, let x = Signe.citee(f.messages.filter { !$0.deMoi }.map(\.texte), [d.lowercased()]) { n = (x.depot, x.numero) }
        guard let n, let r = try? await g.etat(n.0, n.1) else { return }
        c.changer(id) { $0.pr = "https://github.com/\(n.0)/pull/\(n.1)"; $0.prEtat = r.signe }
    }
}
struct SuiviVue: View {
    @Environment(Chantier.self) private var c
    @State private var nomme = false
    @State private var nom = ""
    private var g: GitHubMac { c.github }
    private var prs: Bool { g.onglet == .demandes }
    private var tris: [(String, String)] { [("", L("Dernière activité")), ("neuf", L("Les plus récentes d’abord")), ("vieux", L("Les plus anciennes d’abord")), prs ? ("gros", L("Les plus gros changements")) : ("mots", L("Les plus commentés"))] }
    private var genres: [(String, String)] { prs ? [("", L("Toutes")), ("conflit", L("En conflit")), ("brouillon", L("Brouillons")), ("prete", L("Prêtes à relire"))] : [("", L("Tous")), ("moi", L("Confiés à moi")), ("muet", L("Sans réponse"))] }
    var body: some View {
        @Bindable var g = c.github
        let tous = prs ? g.demandes : g.tickets, moi = c.donnees.compteGH ?? "", l = g.vue.trier(tous, moi: moi, conflits: g.faits.compactMapValues(\.conflit), tailles: g.faits.mapValues { $0.plus + $0.moins })
        HStack(spacing: 6) {
            HStack { Image(systemName: "magnifyingglass").foregroundStyle(Palette.doux); TextField(prs ? L("Rechercher des pull requests, ou label:bug") : L("Rechercher des tickets, ou label:bug"), text: $g.vue.q).textFieldStyle(.plain) }.padding(.horizontal, 12).frame(height: 36).cadre(Palette.champ)
            Menu(L("Trier")) { Picker(L("Trier"), selection: $g.vue.tri) { ForEach(tris, id: \.0) { Text($0.1).tag($0.0) } }.pickerStyle(.inline) }.modifier(Pastille())
            Menu(L("Filtres")) {
                Picker(L("État"), selection: Binding { g.vue.ferme } set: { g.vue.ferme = $0; Task { await g.charger() } }) { Text(prs ? L("Ouvertes") : L("Ouverts")).tag(false); Text(prs ? L("Fermées") : L("Fermés")).tag(true) }.pickerStyle(.inline)
                Picker(L("Genre"), selection: $g.vue.genre) { ForEach(genres, id: \.0) { Text($0.1).tag($0.0) } }.pickerStyle(.inline)
            }.modifier(Pastille())
            Menu(g.vue.projet.isEmpty ? L("Dépôts") : g.vue.projet) { Picker(L("Dépôts"), selection: $g.vue.projet) { Text(L("Tous les dépôts")).tag(""); ForEach(Array(Set(tous.map(\.depot))).sorted(), id: \.self) { Text($0).tag($0) } }.pickerStyle(.inline) }.modifier(Pastille())
            Menu(L("Vues")) {
                Button(L("Tout voir")) { poser(VueSujets()) }
                ForEach(g.vues, id: \.nom) { v in Button(v.nom) { poser(v) } }
                Divider(); Button(L("Enregistrer cette vue")) { nom = g.vue.q; nomme = true }
                if !g.vues.isEmpty { Menu(L("Supprimer une vue")) { ForEach(g.vues, id: \.nom) { v in Button(v.nom) { g.vues.removeAll { $0.nom == v.nom } } } } }
            }.modifier(Pastille())
        }
        .alert(L("Enregistrer cette vue"), isPresented: $nomme) { TextField(L("Nom"), text: $nom); Button(L("Annuler"), role: .cancel) {}; Button(L("Enregistrer")) { let n = String(nom.trimmingCharacters(in: .whitespacesAndNewlines).prefix(40)); guard !n.isEmpty else { return }; var v = g.vue; v.nom = n; g.vues = Array((g.vues.filter { $0.nom != n } + [v]).suffix(20)); c.annonce = L("Vue enregistrée : \(n)") } } message: { Text(L("La recherche, le tri et les filtres d’aujourd’hui reviennent d’un clic.")) }
        if prs { groupe(L("Créées par moi"), l.filter { $0.auteur == moi }); groupe(L("Autres"), l.filter { $0.auteur != moi }) } else { groupe("GitHub", l) }
        if l.isEmpty, !g.attend { Text(!tous.isEmpty ? L("Aucun résultat.") : prs ? L("Aucune pull request dans vos dépôts.") : L("Aucun ticket dans vos dépôts.")).foregroundStyle(Palette.doux) }
        if g.manque { Text(L("GitHub ne donne que les 100 plus récents de chaque compte.")).foregroundStyle(Palette.doux) }
    }
    private func poser(_ v: VueSujets) { let avant = g.vue.ferme; var x = v; x.nom = ""; g.vue = x; if avant != x.ferme { Task { await g.charger() } } }
    @ViewBuilder private func groupe(_ t: String, _ l: [SujetGH]) -> some View {
        if !l.isEmpty { HStack { Text(t).font(.headline); Text("\(l.count)").foregroundStyle(Palette.doux) }.padding(.top, 4); LazyVStack(spacing: 0) { ForEach(l) { s in ligne(s); Trait() } }.font(.wb(size: 13.5)).cadre() }
    }
    private func ligne(_ s: SujetGH) -> some View {
        let f = g.faits[s.id], signe: Signe = f?.signe ?? (s.fusionnee ? .fusion : !s.ouvert ? .fermee : s.brouillon ? .brouillon : .ouverte)
        return HStack(spacing: 10) {
            Button { if s.demande { Task { await g.voir(s) } } else { g.ticket = s } } label: {
                HStack(spacing: 10) {
                    if s.demande { SigneVue(s: signe, cote: 18).id(signe) } else { Image(systemName: s.ouvert ? "smallcircle.filled.circle" : "checkmark.circle").foregroundStyle(s.ouvert ? Palette.vert : Color.purple).frame(width: 18) }
                    VStack(alignment: .leading, spacing: 2) {
                        Text(s.titre).bold().lineLimit(1); Text("\(s.depot) #\(s.numero) · \(s.auteur)" + (s.labels.isEmpty ? "" : " · " + s.labels.prefix(4).joined(separator: ", "))).font(.callout).foregroundStyle(Palette.doux).lineLimit(1)
                    }
                    Spacer()
                    VStack(alignment: .trailing, spacing: 2) {
                        if let f { HStack(spacing: 5) { Text("+\(f.plus)").foregroundStyle(Palette.vert); Text("−\(f.moins)").foregroundStyle(Palette.rouge) }.monospacedDigit() } else if s.mots > 0 { Label(String(s.mots), systemImage: "bubble.left").foregroundStyle(Palette.doux) }
                        if f?.conflit == true { Text(L("En conflit avec \(f?.vers ?? "")")).foregroundStyle(Palette.rouge) } else if let d = try? Date(s.maj, strategy: .iso8601) { Text(d, format: .relative(presentation: .numeric)).foregroundStyle(Palette.doux) }
                    }
                    .font(.callout).lineLimit(1).fixedSize()
                }
                .contentShape(.rect)
            }.buttonStyle(.plain)
        }
        .padding(10)
    }
    private struct Pastille: ViewModifier { func body(content: Content) -> some View { content.menuStyle(.button).buttonStyle(Second()).fixedSize() } }
}
#endif
