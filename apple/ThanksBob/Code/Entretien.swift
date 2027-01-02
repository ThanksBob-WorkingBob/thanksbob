#if os(macOS)
import AppKit
import Atelier
import SwiftUI
import UniformTypeIdentifiers

// L'entretien de l'application : journal, ménage, versions des outils, sauvegarde des données, commande de terminal. Même travail que bureau/entretien.js.

/// Le journal ne garde que les erreurs de l'application, un fichier par jour, sans adresse ni clé. Il ne quitte jamais ce Mac.
enum Carnet {
    static let place = URL.applicationSupportDirectory.appending(path: "journaux")
    private static func fichier(_ d: Date = Date()) -> URL { place.appending(path: d.formatted(.iso8601.year().month().day()) + ".log") }
    static func noter(_ t: String) {
        try? FileManager.default.createDirectory(at: place, withIntermediateDirectories: true); let d = Data((Date().formatted(date: .omitted, time: .standard) + " " + Entretien.sansSecret(String(t.prefix(4000))) + "\n").utf8), u = fichier()
        if let f = try? FileHandle(forWritingTo: u) { _ = try? f.seekToEnd(); try? f.write(contentsOf: d); try? f.close() } else { try? d.write(to: u) }
    }
    static var texte: String { String(((try? String(contentsOf: fichier(), encoding: .utf8)) ?? "").suffix(12000)) }
    @discardableResult static func vider(_ jours: Int) -> Int { let l = Entretien.vieux((try? FileManager.default.contentsOfDirectory(atPath: place.path(percentEncoded: false))) ?? [], jours); for n in l { try? FileManager.default.removeItem(at: place.appending(path: n)) }; return l.count }
}

/// Les suites d'étapes écrites en Markdown, dans un dossier de l'application.
enum Suites {
    static let place = URL.applicationSupportDirectory.appending(path: "suites")
    struct Une: Identifiable { let nom: String, texte: String; var id: String { nom } }
    static func lire() -> [Une] {
        ((try? FileManager.default.contentsOfDirectory(at: place, includingPropertiesForKeys: [.fileSizeKey])) ?? []).filter { $0.pathExtension.lowercased() == "md" && ((try? $0.resourceValues(forKeys: [.fileSizeKey]))?.fileSize ?? 0) < 200_000 }
            .sorted { $0.lastPathComponent < $1.lastPathComponent }.prefix(100).compactMap { u in (try? String(contentsOf: u, encoding: .utf8)).map { Une(nom: u.deletingPathExtension().lastPathComponent, texte: $0) } }
    }
    @MainActor static func ouvrir() {
        try? FileManager.default.createDirectory(at: place, withIntermediateDirectories: true)
        if lire().isEmpty { try? exemple.write(to: place.appending(path: "Relire avant de publier.md"), atomically: true, encoding: .utf8) }; NSWorkspace.shared.open(place)
    }
    static let exemple = """
    # Relire avant de publier

    Chaque titre « ## » est une étape. Bob les fait l'une après l'autre, dans la même discussion.
    {{sujet}} est demandé au départ.

    ## Comprendre
    Lis les fichiers modifiés et résume ce qui change à propos de : {{sujet}}. Ne modifie rien.

    ## Vérifier
    Cherche les erreurs et les cas oubliés, du plus grave au moins grave.

    ## Corriger
    Corrige ce qui est grave, puis dis ce qu'il reste à faire.

    """
}

extension Chantier {
    /// Toutes les combien l'application regarde ce qui l'attend.
    var souffle: Duration { .seconds(aise.fond == "eco" ? 120 : aise.fond == "vif" ? 10 : 30) }

    /// Les demandes coupées quand l'application s'est fermée : elles repartent, si la personne l'a choisi. Sinon, elles sont montrées arrêtées.
    /// Ce qui vit avec l'application, pas avec sa fenêtre : la fermer n'arrête ni une réponse, ni les agents à l'heure, ni la copie. Une seule fois.
    func vivre() {
        guard !vit else { return }; vit = true; reprendreCoupees()
        Task { await cles.ouvrir() }; Task { await serveurs.toutOuvrir() }; Task { await surveiller() }; Task { await compte.echanger() }; Task { await chercherAbonnements() }
    }
    func reprendreCoupees() {
        auRetour()
        for f in donnees.fils where f.travaille == true {
            changer(f.id) { $0.travaille = nil }; if f.lan?.vivant == true { continue }; if f.mere != nil { changer(f.id) { $0.arret = true }; continue }; guard f.essaiDe == nil, let m = f.messages.last, m.deMoi else { continue }
            guard aise.reprendre == true, !ias.isEmpty, donnees.projets.contains(where: { $0.id == f.projet }) else { changer(f.id) { $0.arret = true }; continue }
            let images = (m.images ?? []).compactMap(Images.lire); changer(f.id) { $0.messages.removeLast() }; envoyer(m.texte, piece: m.piece, nomPiece: m.nomPiece, images: images, dans: f.id); Images.jeter(m.images ?? [])
        }
    }

    // MARK: Claude Code et Codex

    /// Une version plus neuve ? Le numéro vient du registre public où l'éditeur la publie.
    func chercherOutils(dire: Bool = false) async {
        aise.clivu = Date(); var l: [Abonnement] = []; if abonnements.isEmpty { await chercherAbonnements() }
        for x in abonnements {
            do {
                let (d, r) = try await URLSession.shared.data(for: URLRequest(url: Entretien.paquet(x.outil), timeoutInterval: 15)); guard (r as? HTTPURLResponse)?.statusCode == 200, let v = J.lire(String(decoding: d, as: UTF8.self))?["version"]?.string else { throw URLError(.badServerResponse) }
                if Entretien.plusNeuve(x.version, v) { l.append(x.outil) }
            } catch { Carnet.noter("\(x.outil.nom) : \(error)"); if dire { annonce = L("Le registre des versions ne répond pas. Vérifiez votre connexion."); return } }
        }
        outilsNeufs = l
        if !l.isEmpty, aise.climajauto == true, cours.isEmpty { for o in l { await mettreANiveau(o) } }
        else if !l.isEmpty { annonce = L("Une mise à jour est prête pour \(l.map(\.nom).joined(separator: ", ")) : Réglages, Fournisseurs.") } else if dire { annonce = L("Vos outils sont à jour.") }
    }
    func mettreANiveau(_ o: Abonnement) async {
        guard let p = try? await Liaison.commune.faire(.racine(NSHomeDirectoryForUser(NSUserName()) ?? "/")) as String else { return }
        let r = try? await lancer(o == .claude ? "claude update" : "codex update", dossier: p); outilsNeufs.removeAll { $0 == o }
        annonce = r?.fin == 0 ? L("\(o.nom) est à jour.") : L("La mise à jour de \(o.nom) n’a pas abouti. Regardez le terminal."); await chercherAbonnements()
    }
    /// Une fois par jour, ou au rythme choisi : versions des outils, journaux et images.
    func menager(_ d: Date = Date()) {
        if aise.climajint != "non", !abonnements.isEmpty, d.timeIntervalSince(aise.clivu ?? .distantPast) > Double(Int(aise.climajint ?? "") ?? 24) * 3600 { aise.clivu = d; Task { await chercherOutils() } }
        if let j = aise.menage, d.timeIntervalSince(nettoyeLe) > 6 * 3600 { nettoyeLe = d; nettoyer(images: j, journaux: j) }
    }
    @discardableResult func nettoyer(images: Int, journaux: Int) -> Int {
        var n = Carnet.vider(journaux); let vieux = Date().addingTimeInterval(-Double(images) * 86400)
        for u in (try? FileManager.default.contentsOfDirectory(at: Images.place, includingPropertiesForKeys: [.contentModificationDateKey])) ?? [] where ((try? u.resourceValues(forKeys: [.contentModificationDateKey]))?.contentModificationDate ?? Date()) < vieux { if (try? FileManager.default.removeItem(at: u)) != nil { n += 1 } }
        return n
    }

    // MARK: Mes données

    /// Le même fichier que sur PC : l'un lit celui de l'autre.
    var mesDonnees: J {
        let iso = { (d: Date) in J.texte(d.ISO8601Format()) }
        let fils = donnees.fils.filter { !$0.messages.isEmpty && $0.essaiDe == nil }.map { f -> J in
            var o: [(String, J)] = [("titre", .texte(f.titre)), ("outil", "Code"), ("cle", "code")]; if let k = f.classeur, classeur(k) != nil { o.append(("classeur", .texte(k.mot))) } else if let n = f.collection { o.append(("collection", .texte(n))) }; if let d = f.dernierAppel { o.append(("date", iso(d))) }
            o.append(("messages", .liste(f.messages.map { m in
                var k: [(String, J)] = [("de", .texte(m.deMoi ? "moi" : m.modele ?? "Bob")), ("texte", .texte(m.texte))]; if let n = m.nomPiece { k.append(("fichier", .texte(n))) }; if let d = m.piece { k.append(("document", .texte(d))) }; if m.panne == true { k.append(("erreur", true)) }; return .objet(k)
            }))); return .objet(o)
        }
        return .objet([("format", .nombre("2")), ("profil", .texte(aise.prenom ?? "")), ("le", iso(Date())), ("souhaits", ""), ("souhaitsCode", .texte(aise.souhaits ?? "")), ("souvenirs", .liste(etat.donnees.souvenirs.filter { $0.classeur == nil }.map { .texte($0.texte) })), ("classeurs", .liste((donnees.classeurs ?? []).map(classeurSauve))), ("collections", .liste(collections.map(J.texte))), ("discussions", .liste(fils))])
    }
    private func classeurSauve(_ k: Classeur) -> J {
        .plein([("cle", .texte(k.id.mot)), ("nom", .texte(k.nom)), ("icone", .texte(k.icone)), ("couleur", .texte(k.couleur)), ("collection", k.collection.map(J.texte)), ("archive", k.archive == true ? true : nil), ("instructions", .liste(k.instructions.map(J.texte))),
            ("souvenirs", .liste(etat.donnees.souvenirs.filter { $0.classeur == k.id }.map { .texte($0.texte) })), ("depots", .liste(k.aDire(k.depots.compactMap { origines[$0] }, branches: branchesLoin).map { .plein([("depot", .texte($0.d)), ("branche", $0.b.map(J.texte))]) }))])
    }
    /// Les classeurs du fichier qui ne sont pas déjà ici, avec leurs souvenirs. Un dépôt GitHub déjà ouvert sur ce Mac s'y rattache tout seul.
    func relireClasseurs(_ j: J) -> [(k: Classeur, souvenirs: [String])] {
        (j["classeurs"]?.array ?? []).prefix(200).compactMap { x in
            guard let n = x["nom"]?.string, !n.trimmingCharacters(in: .whitespaces).isEmpty, let id = x["cle"]?.string.flatMap(UUID.init(uuidString:)), classeur(id) == nil else { return nil }
            var k = Classeur(nom: n, icone: x["icone"]?.string.flatMap { Classeur.icones.contains($0) ? $0 : nil }, couleur: x["couleur"]?.string.flatMap { Classeur.couleurs.contains($0) ? $0 : nil } ?? Classeur.couleurs[0]); k.id = id
            k.collection = x["collection"]?.string.map { String($0.prefix(40)) }; if x["archive"]?.bool == true { k.archive = true }; for t in x["instructions"]?.array ?? [] { if let t = t.string { k.instruire(t) } }
            k.recevoir((x["depots"]?.array ?? []).prefix(Classeur.depotsMax).compactMap { d in d["depot"]?.string.flatMap { $0.range(of: #"^[\w.-]+/[\w.-]+$"#, options: .regularExpression) == nil ? nil : .init(d: $0, b: d["branche"]?.string) } }, ici: origines, loin: sansDossiers)
            return (k, (x["souvenirs"]?.array ?? []).prefix(500).compactMap { $0.string.map { String($0.prefix(500)) } }.filter { !$0.isEmpty })
        }
    }
    func telechargerDonnees() {
        let p = NSSavePanel(); p.nameFieldStringValue = "working-bob-\(Date().formatted(.iso8601.year().month().day())).json"; p.allowedContentTypes = [.json]; guard p.runModal() == .OK, let u = p.url else { return }
        do { try Data(mesDonnees.ecrit.utf8).write(to: u, options: .atomic); annonce = L("Vos données sont enregistrées.") } catch { Carnet.noter("sauvegarde : \(error)"); annonce = L("Le fichier n’a pas pu être écrit.") }
    }
    func restaurerDonnees() {
        let p = NSOpenPanel(); p.allowedContentTypes = [.json]; guard p.runModal() == .OK, let u = p.url else { return }
        guard let t = try? String(contentsOf: u, encoding: .utf8), let j = J.lire(t), let (f, s) = relire(j) else { annonce = L("Ce fichier n’est pas une sauvegarde de Thanks Bob."); return }; let k = relireClasseurs(j), cols = (j["collections"]?.array ?? []).prefix(200).compactMap { $0.string.map { String($0.prefix(40)) } }.filter { !$0.isEmpty }
        guard !f.isEmpty || !s.isEmpty || !k.isEmpty || cols.contains(where: { !collections.contains($0) }) else { annonce = L("Tout ce que contient ce fichier est déjà là."); return }; guard f.isEmpty || !donnees.projets.isEmpty else { annonce = L("Ouvrez un dossier d’abord."); return }
        demander(L("Restaurer ces données ?"), L("À ajouter. Discussions : \(String(f.count)). Souvenirs : \(String(s.count)). Rien n’est effacé.") + (k.isEmpty ? "" : " " + L("Classeurs : \(String(k.count)).")), oui: L("Restaurer")) { oui in
            guard oui else { return }; for x in cols + k.compactMap(\.k.collection) + f.compactMap(\.collection) { self.creerCollection(x) }; if !k.isEmpty { self.donnees.classeurs = (self.donnees.classeurs ?? []) + k.map(\.k); for x in k { self.etat.donnees.souvenirs += x.souvenirs.map { var s = Souvenir(texte: $0); s.classeur = x.k.id; return s } } }; self.donnees.fils = f + self.donnees.fils; self.etat.donnees.souvenirs += s.map { Souvenir(texte: $0) }; self.annonce = f.isEmpty ? k.isEmpty ? L("Souvenirs restaurés") : L("Classeurs restaurés : \(String(k.count))") : L("Discussions restaurées : \(String(f.count))")
        }
    }
    /// Ce que le fichier contient et qui n'est pas déjà ici. Rien : ce n'est pas une sauvegarde.
    func relire(_ j: J) -> (fils: [Fil], souvenirs: [String])? {
        guard let l = j["discussions"]?.array else { return nil }; let projet = projet?.id ?? donnees.projets.last?.id ?? UUID(), marque = { (f: Fil) in f.titre + "\u{1}\(f.messages.count)\u{1}" + (f.messages.first?.texte.prefix(80) ?? "") }, deja = Set(donnees.fils.map(marque)), dates = ISO8601DateFormatter(), fines = ISO8601DateFormatter(); fines.formatOptions.insert(.withFractionalSeconds)
        let connus = Set((donnees.classeurs ?? []).map(\.id) + relireClasseurs(j).map(\.k.id))
        let f = l.prefix(5000).compactMap { c -> Fil? in
            var f = Fil(projet: projet); f.classeur = c["classeur"]?.string.flatMap(UUID.init(uuidString:)).flatMap { connus.contains($0) ? $0 : nil }; if f.classeur == nil { f.collection = c["collection"]?.string.flatMap { $0.isEmpty ? nil : String($0.prefix(40)) } }; f.nom = c["titre"]?.string.map { String($0.prefix(120)) }; f.dernierAppel = c["date"]?.string.flatMap { fines.date(from: $0) ?? dates.date(from: $0) }
            f.messages = (c["messages"]?.array ?? []).compactMap { m in m["texte"]?.string.map { t in let moi = m["de"]?.string == "moi"; var x = MessageCode(deMoi: moi, texte: t, modele: moi ? nil : m["de"]?.string.map { String($0.prefix(60)) }, piece: m["document"]?.string.map { String($0.prefix(200_000)) }, nomPiece: m["fichier"]?.string.map { String($0.prefix(200)) }); if m["erreur"]?.bool == true { x.panne = true }; return x } }
            return f.messages.isEmpty || deja.contains(marque(f)) ? nil : f
        }
        let la = Set(etat.donnees.souvenirs.map(\.texte)); var vus = la; return (f, (j["souvenirs"]?.array ?? []).compactMap { $0.string.map { String($0.prefix(90)) } }.filter { !$0.isEmpty && vus.insert($0).inserted })
    }
    func toutEffacer() {
        demander(L("Effacer vos discussions ?"), L("Elles seront perdues. Vos souvenirs restent."), oui: L("Effacer"), danger: true) { oui in
            guard oui else { return }; guard self.cours.isEmpty else { self.annonce = L("Attendez la fin de la réponse."); return }; for f in self.donnees.fils { self.supprimer(f.id) }; self.accueillir(); self.annonce = L("Discussions effacées")
        }
    }

    // MARK: La commande « workingbob »

    /// Un dossier ouvert depuis le terminal. Le jeton prouve que l'ordre vient de la commande posée ici.
    func ouvrirLien(_ u: URL) { if let d = Entretien.dossier(u, jeton: Trousseau.lire("commande")) { Task { await ouvrir(dossier: d) } } }
}

// MARK: Les pages

/// Trouve un passage par ce qu'il fait.
struct SensVue: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    @State private var q = ""
    @State private var l: [(p: String, l: Int, t: String)] = []
    @State private var attend = false
    @State private var vu = false
    var body: some View {
        Feuille(L("Chercher par le sens"), large: 620) {
            TextField(L("Décrivez ce que fait le code : « calcule la TVA »"), text: $q).textFieldStyle(.plain).padding(.horizontal, 10).frame(height: 34).cadre(Palette.champ, coins: 8).onSubmit(chercher)
            if attend { HStack { ProgressView().controlSize(.small); Text(L("Je cherche…")).foregroundStyle(Palette.doux) } } else if vu, l.isEmpty { Text(L("Rien trouvé.")).foregroundStyle(Palette.doux) }
            ScrollView { VStack(spacing: 8) { ForEach(Array(l.enumerated()), id: \.offset) { _, x in
                Button { fermer(); if c.fil == nil, let p = c.projet { c.nouveau(p.id) }; c.donnees.droite = true; c.volet = .fichiers; Task { try? await Task.sleep(for: .milliseconds(300)); await c.montrer(x.p, ligne: x.l) } } label: {
                    VStack(alignment: .leading, spacing: 4) { Text(verbatim: "\(x.p):\(x.l)").bold(); Text(x.t).font(.caption.monospaced()).foregroundStyle(Palette.doux).lineLimit(4) }.frame(maxWidth: .infinity, alignment: .leading).padding(10).contentShape(.rect)
                }.buttonStyle(.plain).cadre()
            } } }.frame(maxHeight: 340)
        } bas: { Button(L("Fermer")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction); Button(L("Chercher"), action: chercher).buttonStyle(Premier()).disabled(attend || q.trimmingCharacters(in: .whitespaces).isEmpty) }
    }
    private func chercher() { guard !attend, !q.trimmingCharacters(in: .whitespaces).isEmpty else { return }; attend = true; Task { l = await c.chercherSens(q); attend = false; vu = true } }
}
/// Les copies de travail : ouvrir, ou retirer.
struct CopiesVue: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    var body: some View {
        let l = c.donnees.projets.filter { $0.copieDe != nil }
        Feuille(L("Worktrees")) {
            if l.isEmpty { Text(L("Aucun worktree.")).foregroundStyle(Palette.doux) }
            ScrollView { VStack(spacing: 2) { ForEach(l) { p in LigneMenu("square.on.square", p.nom) { fermer(); c.nouveau(p.id) } } } }.frame(maxHeight: 320)
        } bas: { Button(L("Réglages")) { fermer(); c.faire("reglecopies") }.buttonStyle(Second()); Button(L("Fermer")) { fermer() }.buttonStyle(Premier()).keyboardShortcut(.cancelAction) }
    }
}

struct MaintenanceVue: View {
    @Environment(Chantier.self) private var c
    @State private var diag = false
    private func oui(_ k: WritableKeyPath<Confort, Bool?>, _ t: String, _ d: String, inverse: Bool = false) -> some View { Toggle(isOn: Binding { (c.aise[keyPath: k] == true) != inverse } set: { c.aise[keyPath: k] = $0 != inverse ? true : nil }) { Text(t); Text(d) } }
    private func choix(_ k: WritableKeyPath<Confort, String?>, _ t: String, _ d: String, _ l: [(String, String)]) -> some View { Picker(selection: Binding { c.aise[keyPath: k] ?? "" } set: { c.aise[keyPath: k] = $0.isEmpty ? nil : $0 }) { ForEach(l, id: \.0) { Text($0.1).tag($0.0) } } label: { Text(t); if !d.isEmpty { Text(d) } } }
    var body: some View {
        PageReglage(L("Maintenance")) {
            Section(L("Pendant que Bob travaille")) { oui(\.sanseveil, L("Garder l’ordinateur éveillé"), L("Il ne se met pas en veille avant la fin de la réponse. Fermer le capot d’un portable le met quand même en veille."), inverse: true) }
            Section(L("Au démarrage et en arrière-plan")) {
                oui(\.reprendre, L("Reprendre après un redémarrage"), L("Si Working Bob se ferme pendant une réponse, la même demande repart à l’ouverture suivante."))
                choix(\.fond, L("Activité en arrière-plan"), L("Économe : Bob vérifie moins souvent ce qui l’attend, pour ménager la batterie."), [("eco", L("Économe")), ("", L("Équilibrée")), ("vif", L("Réactive"))])
            }
            Section(L("Outils en ligne de commande")) {
                oui(\.climajauto, L("Mettre à jour tout seul"), L("Claude Code et Codex, quand Bob ne travaille pas."))
                choix(\.climajint, L("Chercher une nouvelle version"), "", [("non", L("Jamais")), ("6", L("Toutes les 6 heures")), ("", L("Chaque jour")), ("168", L("Chaque semaine"))])
                Button(L("Chercher maintenant")) { Task { await c.chercherOutils(dire: true) } }
                ForEach(c.outilsNeufs, id: \.self) { o in RangBoutons(o.nom, L("Une nouvelle version est prête.")) { Button(L("Mettre à jour")) { Task { await c.mettreANiveau(o) } } } }
            }
            Section(L("Ménage")) {
                Picker(selection: Binding { c.aise.menage ?? 0 } set: { c.aise.menage = $0 == 0 ? nil : $0 }) { Text(L("Toujours")).tag(0); Text(L("90 jours")).tag(90); Text(L("30 jours")).tag(30); Text(L("7 jours")).tag(7) } label: { Text(L("Garder les journaux et les images jointes")); Text(L("Les journaux disent ce qui n’a pas marché. Les images sont celles de vos anciens messages.")) }
                RangBoutons(L("Supprimer maintenant"), L("Les journaux, et les images de plus de 7 jours")) { Button(L("Supprimer")) { let n = c.nettoyer(images: 7, journaux: 0); c.annonce = n == 0 ? L("Rien à supprimer.") : L("Fichiers supprimés : \(String(n))") } }
                RangBoutons(L("Diagnostics"), L("Ce qui tourne, la mémoire et le journal")) { Button(L("Ouvrir")) { diag = true } }
            }
            Section(L("Discussions")) { RangBoutons(L("Alléger les anciennes discussions"), L("Retire les étapes de Bob des discussions de plus de 30 jours. Les messages et les réponses restent.")) { Button(L("Alléger")) { let n = c.alleger(); c.annonce = n == 0 ? L("Rien à alléger.") : L("\(String(n)) discussions allégées") } } }
            Section(L("Application")) {
                RangBoutons(L("Chercher une mise à jour"), "Working Bob \(Version.ici)") { Button(L("Chercher")) { MiseAJour.commune.chercher() } }
                choix(\.canal, L("Canal de mise à jour"), L("En avant-première, vous recevez les nouveautés plus tôt, avec plus de défauts."), [("", L("Stable")), ("avance", L("Avant-première"))])
                RangBoutons(L("Télécharger mes données"), L("Vos discussions et vos souvenirs, dans un fichier")) { Button(L("Télécharger")) { c.telechargerDonnees() } }
                RangBoutons(L("Restaurer mes données"), L("Depuis un fichier téléchargé ici ou sur un autre appareil")) { Button(L("Restaurer")) { c.restaurerDonnees() } }
                Button(L("Effacer toutes mes discussions"), role: .destructive) { c.toutEffacer() }
            }
        }
        .sheet(isPresented: $diag) { DiagnosticsVue() }
    }
}
struct DiagnosticsVue: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    @State private var journal = ""
    @State private var tour = 0
    private static func go(_ n: Int64) -> String { ByteCountFormatter.string(fromByteCount: n, countStyle: .memory) }
    /// Ce que l'application prend, et ce qui reste au Mac.
    private static var memoire: (moi: Int64, libre: Int64) {
        var i = task_vm_info_data_t(), n = mach_msg_type_number_t(MemoryLayout<task_vm_info_data_t>.size / MemoryLayout<natural_t>.size); _ = withUnsafeMutablePointer(to: &i) { $0.withMemoryRebound(to: integer_t.self, capacity: Int(n)) { task_info(mach_task_self_, task_flavor_t(TASK_VM_INFO), $0, &n) } }
        var v = vm_statistics64(), m = mach_msg_type_number_t(MemoryLayout<vm_statistics64>.size / MemoryLayout<integer_t>.size); _ = withUnsafeMutablePointer(to: &v) { $0.withMemoryRebound(to: integer_t.self, capacity: Int(m)) { host_statistics64(mach_host_self(), HOST_VM_INFO64, $0, &m) } }
        return (Int64(i.phys_footprint), (Int64(v.free_count) + Int64(v.inactive_count)) * Int64(getpagesize()))
    }
    private var lignes: [(String, String)] {
        _ = tour; let p = ProcessInfo.processInfo, m = Self.memoire, d = Duration.seconds(Date().timeIntervalSince(Self.debut))
        return [(L("Version"), Version.ici), (L("Ordinateur"), "macOS " + p.operatingSystemVersionString + " · " + L("\(String(p.processorCount)) cœurs")), (L("Mémoire libre"), Self.go(m.libre) + " / " + Self.go(Int64(p.physicalMemory))), (L("Working Bob utilise"), Self.go(m.moi)), (L("Ouvert depuis"), d.formatted(.units(allowed: [.days, .hours, .minutes], width: .abbreviated))),
            (L("En cours"), L("IA : \(String(c.cours.count)), terminaux : \(String(c.sessions.count)), sites : \(String(c.portail.tunnels.count))"))]
    }
    static let debut = Date()
    var body: some View {
        Feuille(L("Diagnostics"), large: 620) {
            ForEach(lignes, id: \.0) { a, b in LabeledContent(a, value: b) }
            Text(L("Journal du jour")).bold()
            ScrollView { Text(journal.isEmpty ? L("Rien à signaler.") : journal).font(.caption.monospaced()).textSelection(.enabled).frame(maxWidth: .infinity, alignment: .leading).padding(10) }.frame(height: 200).cadre(Palette.champ, coins: 8)
        } bas: {
            Button(L("Actualiser")) { tour += 1; journal = Carnet.texte }.buttonStyle(Second())
            Button(L("Copier pour le support")) { PortailMac.copier("Working Bob (Mac)\n" + lignes.map { "\($0.0) : \($0.1)" }.joined(separator: "\n") + "\n\n" + journal); c.annonce = L("Copié, sans vos clés ni vos messages") }.buttonStyle(Second())
            Button(L("Fermer")) { fermer() }.buttonStyle(Premier()).keyboardShortcut(.cancelAction)
        }
        .onAppear { journal = Carnet.texte }
    }
}
/// Les composants open source livrés dans cette application.
struct LicencesVue: View {
    @Environment(\.dismiss) private var fermer
    @State private var lu: String?
    private static let l: [(nom: String, v: String, licence: String, adresse: String)] = [
        ("llama.cpp", "", "MIT", "https://github.com/ggml-org/llama.cpp/blob/master/LICENSE"), ("SwiftTerm", "1.10.1", "MIT", "https://github.com/migueldeicaza/SwiftTerm/blob/main/LICENSE"), ("Sparkle", "", "MIT", "https://github.com/sparkle-project/Sparkle/blob/2.x/LICENSE"),
        ("ONNX Runtime Web", "1.31.0", "MIT", ""), ("Parakeet TDT 0.6B v3 (NVIDIA)", "", "CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/legalcode.fr")]
    var body: some View {
        Feuille(L("Licences des composants")) {
            Text(L("Working Bob s’appuie sur ces composants open source. Merci à celles et ceux qui les écrivent. L’application elle-même n’est pas open source.")).foregroundStyle(Palette.doux)
            if let t = lu { ScrollView { Text(t).font(.caption.monospaced()).textSelection(.enabled).frame(maxWidth: .infinity, alignment: .leading) }.frame(height: 280); Button(L("Retour")) { lu = nil }.buttonStyle(Second()) }
            else {
                ForEach(Self.l, id: \.nom) { x in
                    HStack { VStack(alignment: .leading) { Text(x.nom).bold(); Text((x.v.isEmpty ? "" : L("Version \(x.v)") + " · ") + x.licence).font(.callout).foregroundStyle(Palette.doux) }; Spacer()
                        if let u = URL(string: x.adresse), !x.adresse.isEmpty { Link(L("Lire"), destination: u) } else { Button(L("Lire")) { lu = Bundle.main.url(forResource: "LICENCE-onnxruntime", withExtension: "txt").flatMap { try? String(contentsOf: $0, encoding: .utf8) } }.buttonStyle(.link) }
                    }
                }
                Text(L("Chaque IA du catalogue indique son éditeur et sa licence dans sa fiche.")).font(.callout).foregroundStyle(Palette.doux)
            }
        } bas: { Button(L("Fermer")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction) }
    }
}
struct CommandeVue: View {
    @Environment(Chantier.self) private var c
    @State private var ou = ""
    @State private var la = false
    private func voir(_ j: String?) async {
        do { let r: String = try await Liaison.commune.faire(.commandeWB(j)); la = r.hasPrefix("1"); ou = String(r.dropFirst(2)) } catch { c.annonce = (error as? Atelier.Panne)?.code == "existe" ? L("Une autre commande porte déjà ce nom.") : L("La commande n’a pas pu être installée.") }
    }
    var body: some View {
        Toggle(isOn: Binding { la } set: { v in
            guard v else { Task { await voir(""); Trousseau.poser("commande", nil) }; return }
            c.demander(L("Installer la commande « workingbob » ?"), ou + "\n\n" + L("Tapée dans un terminal, elle ouvre dans Working Bob le dossier où vous êtes."), oui: L("Installer")) { oui in guard oui else { return }; let j = UUID().uuidString.lowercased(); Trousseau.poser("commande", j); Task { await voir(j) } }
        }) { Text(L("Commande « workingbob »")); Text(la ? L("Installée dans \(ou). Ajoutez ce dossier à votre PATH pour l’utiliser partout.") : L("Dans un terminal, « workingbob . » ouvre le dossier où vous êtes.")) }.task { await voir(nil) }
    }
}
/// Les suites écrites en fichiers : ce qu'elles demandent, puis leurs étapes.
struct SuitesFichiers: View {
    @Environment(Chantier.self) private var c
    @State private var l: [Suites.Une] = []
    @State private var ouverte: Suites.Une?
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack { VStack(alignment: .leading, spacing: 3) { Text(L("Suites écrites en fichiers")).bold(); Text(L("Des fichiers Markdown : chaque titre « ## » est une étape, et {{sujet}} est demandé au départ.")).foregroundStyle(Palette.doux) }; Spacer(); Button(L("Ouvrir le dossier")) { Suites.ouvrir(); l = Suites.lire() }.buttonStyle(Second()) }
            ForEach(l) { x in let n = Entretien.etapes(x.texte).count; HStack { Text(x.nom).bold(); Text(L("\(String(n)) étapes")).foregroundStyle(Palette.doux); Spacer(); Button(L("Lancer")) { if Entretien.trous(x.texte).isEmpty { c.derouler(.init(nom: x.nom, etapes: Entretien.etapes(x.texte))) } else { ouverte = x } }.buttonStyle(Second()).disabled(n == 0 || c.donnees.projets.isEmpty) } }
        }
        .padding(14).frame(maxWidth: .infinity, alignment: .leading).cadre()
        .onAppear { l = Suites.lire() }.onReceive(NotificationCenter.default.publisher(for: NSApplication.didBecomeActiveNotification)) { _ in l = Suites.lire() }
        .sheet(item: $ouverte) { TrousVue(x: $0) }
    }
}
private struct TrousVue: View {
    let x: Suites.Une
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    @State private var v: [String: String] = [:]
    var body: some View {
        let l = Entretien.trous(x.texte)
        Feuille(x.nom, large: 440) { ForEach(l, id: \.self) { t in TextField(t, text: Binding { v[t] ?? "" } set: { v[t] = $0 }).textFieldStyle(.plain).padding(.horizontal, 10).frame(height: 32).cadre(Palette.champ, coins: 8) } } bas: {
            Button(L("Annuler")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            Button(L("Lancer")) { fermer(); c.derouler(.init(nom: x.nom, etapes: Entretien.etapes(Entretien.remplir(x.texte, v)))) }.buttonStyle(Premier()).disabled(l.contains { (v[$0] ?? "").trimmingCharacters(in: .whitespaces).isEmpty })
        }
    }
}
#endif
