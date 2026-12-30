#if os(macOS)
import AppKit
import Atelier

/// Essai automatique de Working Bob (THANKSBOB_ESSAI=workingbob, THANKSBOB_PROJET=dossier) : de vrais fichiers, Git et un vrai terminal ; seule l'IA est jouée.
@MainActor
enum EssaiCode {
    private static func dire(_ t: String) { print("ESSAI " + t); fflush(stdout) }
    private static func voir(_ nom: String, _ ok: Bool, _ detail: String = "") { dire((ok ? "ok " : "RATÉ ") + nom + (ok || detail.isEmpty ? "" : " : " + detail)) }
    private static func attendre(_ s: Double, _ fini: () -> Bool) async { let d = Date(); while !fini(), Date().timeIntervalSince(d) < s { try? await Task.sleep(for: .milliseconds(100)) } }
    /// Un temps pour l'écran, puis le script prend une photo.
    private static func photo(_ nom: String) async { try? await Task.sleep(for: .seconds(1.5)); dire("PHOTO " + nom); try? await Task.sleep(for: .seconds(2)) }

    private nonisolated static func sse(_ l: [String]) -> AsyncThrowingStream<String, Error> { AsyncThrowingStream { c in for x in l { c.yield("data: " + x); c.yield("") }; c.finish() } }
    /// Comme le vrai service : un texte s'annonce vide, puis arrive par morceaux.
    private nonisolated static func claude(_ blocs: [String], fin: String) -> [String] {
        var l = [#"{"type":"message_start","message":{"model":"claude-opus-5-6","usage":{"input_tokens":2400,"cache_read_input_tokens":9000,"output_tokens":1}}}"#]
        for (i, b) in blocs.enumerated() {
            let texte = b.contains("text_delta"), debut = texte ? #"{"type":"text","text":""}"# : b
            l.append(#"{"type":"content_block_start","index":\#(i),"content_block":\#(debut)}"#)
            if texte { l.append(#"{"type":"content_block_delta","index":\#(i),"delta":\#(b)}"#) }
            l.append(#"{"type":"content_block_stop","index":\#(i)}"#)
        }
        l.append(#"{"type":"message_delta","delta":{"stop_reason":"\#(fin)"},"usage":{"output_tokens":310}}"#); l.append(#"{"type":"message_stop"}"#)
        return l
    }

    /// L'accueil, les thèmes, la visite guidée et le combat du guerrier.
    private static func visuel(_ c: Chantier) async {
        c.accueillir(); await photo("accueil")
        voir("phrase de Bob", PhrasesBob.toutes.count > 100 && !PhrasesBob.dire(c.phrase).isEmpty && (0..<200).allSatisfy { _ in PhrasesBob.autre(3) != 3 })
        // Les thèmes : chacun change vraiment les couleurs.
        c.page = .reglages; var vus: Set<UInt32> = []
        for (id, j) in [("graphite", Couleurs.Jeu.clair), ("bleu", .sombre), ("braise", .sombre), ("graphite", .sombre)] { c.donnees.couleurs = Couleurs(id, j); vus.insert(Palette.t.fond); if id != "braise" { await photo("theme-\(id)-\(j.rawValue)") } }
        voir("thèmes", vus.count == 4 && Palette.t == Teintes(Couleurs())); c.donnees.couleurs = nil
        // La visite : chaque étape trouve l'endroit dont elle parle.
        let l = EtapeVisite.toutes; c.visiter(0); await photo("visite-1")
        for (i, e) in l.enumerated().dropFirst() {
            c.visiter(i); try? await Task.sleep(for: .milliseconds(700))
            if let r = e.repere { let q = Reperes.cadre(r); voir("visite, \(e.titre)", q != nil && q == Reperes.eclaire && (e.ecran != .accueil || (q?.height ?? 999) < 160) && NSApp.windows.contains { $0.isVisible && $0.frame.height >= (q?.maxY ?? 0) - 2 }, "\(String(describing: q)), éclairé \(String(describing: Reperes.eclaire))") }
            if [2, 5, 7, 8, 10, 13].contains(i) { await photo("visite-\(i + 1)") }
        }
        c.visiter(l.count); voir("fin de la visite", c.visite == nil && !c.visitePanneau && c.page == .accueil && c.donnees.visiteVue == true)
        // Le combat : personne ne touche à rien, puis quelqu'un bouge.
        guard Peintre.commun != nil else { return dire("sans combat : pas de puce graphique") }
        // Les Mac de GitHub réduisent les animations : d'abord comme eux (il reste en garde), puis en mouvement.
        for bouge in [false, true] {
        Humeur.commune.force = bouge; try? await Task.sleep(for: .milliseconds(300))
        Humeur.commune.delaisser(); await attendre(15) { Combat.commun.visible && Combat.commun.part == 1 }
        voir("Bob part au combat", Combat.commun.visible && Combat.commun.part == 1); await photo(bouge ? "combat" : "garde"); if bouge { await photo("combat-2"); voir("le film avance", Combat.commun.temps > 2, "\(Combat.commun.temps)") }
        Humeur.commune.bouge(); await attendre(4) { !Combat.commun.visible }; voir("il rengaine quand on bouge", !Combat.commun.visible)
        }
        Humeur.commune.force = false
        // Après tous ces changements d'écran, les boutons de la fenêtre n'ont pas bougé.
        if let w = NSApp.windows.first(where: { $0.isVisible && $0.canBecomeMain }) {
            let f = w.standardWindowButton(.closeButton).map { $0.convert($0.bounds, to: nil) } ?? .zero; voir("boutons de la fenêtre dans le menu", f.minX > 16 && w.frame.height - f.maxY > 14, "\(f)")
        }
    }

    static func lancer(_ etat: Etat) async {
        guard let dossier = ProcessInfo.processInfo.environment["THANKSBOB_PROJET"] else { return dire("RATÉ pas de projet") }
        await attendre(10) { Delegue.actuel?.chantier != nil }
        guard let c = Delegue.actuel?.chantier else { return dire("RATÉ Working Bob ne s’ouvre pas") }
        c.donnees = SauvegardeCode(); c.donnees.efforts = [:]
        // Le script photographie cette fenêtre, même là où elle dépasse du petit écran de la machine d'essai.
        NSApp.activate(); if let w = NSApp.windows.first(where: { $0.isVisible && $0.canBecomeMain }) { w.setFrame(NSRect(x: 0, y: 0, width: 1280, height: 820), display: true); dire("FENETRE \(w.windowNumber)") }
        if let w = NSApp.windows.first(where: { $0.isVisible && $0.canBecomeMain }) {
            try? await Task.sleep(for: .seconds(1)); dire("transparence \(!NSWorkspace.shared.accessibilityDisplayShouldReduceTransparency)")
            // Les boutons du haut sont dans la barre de titre : un clic doit arriver jusqu'à eux.
            let p = NSPoint(x: w.frame.width - 28, y: w.frame.height - 27), v = w.contentView?.superview?.hitTest(p); voir("un clic arrive aux boutons du haut", v.map { x in w.contentView.map { x.isDescendant(of: $0) } ?? false } ?? false, "\(String(describing: v))")
        }
        let ancienne = Data(#"{"projets":[],"fils":[],"modele":"auto","efforts":{},"favoris":[],"ouvertes":{},"journal":{"l":[]},"cote":true,"droite":true,"bas":false}"#.utf8)
        voir("sauvegarde d’avant relue", (try? JSONDecoder().decode(SauvegardeCode.self, from: ancienne)) != nil || (try? JSONEncoder().encode(SauvegardeCode())).map { !String(decoding: $0, as: UTF8.self).contains("couleurs") } == true)
        await visuel(c)
        nonisolated(unsafe) var tour = 0
        c.transport = { q in
            if q.httpMethod == "GET" { return (200, AsyncThrowingStream { k in k.yield(#"{"data":[{"id":"claude-opus-5-6","display_name":"Claude Opus 5.6","max_input_tokens":1000000},{"id":"claude-haiku-5-5","display_name":"Claude Haiku 5.5","max_input_tokens":1000000}]}"#); k.finish() }) }
            tour += 1
            switch tour {
            case 1: return (200, sse(claude([#"{"type":"tool_use","id":"a","name":"chercher","input":{"texte":"prix"}}"#, #"{"type":"tool_use","id":"b","name":"lire","input":{"chemin":"src/prix.js"}}"#, #"{"type":"tool_use","id":"b2","name":"lire","input":{"chemin":".env"}}"#], fin: "tool_use")))
            case 2: return (200, sse(claude([#"{"type":"tool_use","id":"c","name":"modifier","input":{"chemin":"src/prix.js","avant":"export function prix(ht) {\n  return ht * 1.25;","apres":"export function prix(ht, taux = 0.2) {\n  return ht * (1 + taux);"}}"#], fin: "tool_use")))
            default: return (200, sse(claude([#"{"type":"text_delta","text":"Le taux de TVA peut maintenant être choisi."}"#], fin: "end_turn")))
            }
        }
        // Le projet, par le service.
        await c.ouvrir(dossier: dossier); await attendre(15) { !c.fichiers.isEmpty }; await photo("accueil-projet")
        if let p = c.projet { c.nouveau(p.id) }; await attendre(15) { !c.fichiers.isEmpty && c.actif != nil }
        voir("projet ouvert", c.fichiers.contains { $0.p == "src/prix.js" }, c.annonce ?? "aucun fichier")
        voir("Git lu", c.git?.branche == "main" && c.git?.fichiers.isEmpty == true, "\(String(describing: c.git))")
        voir("bac à sable gardé", !FileManager.default.isReadableFile(atPath: dossier + "/README.md"))
        await c.ouvrir(dossier: "/"); voir("tout le disque refusé", c.donnees.projets.count == 1)

        // Une clé, puis une demande.
        let panne = await c.brancher(.anthropic, "sk-ant-" + String(repeating: "a", count: 40)); voir("clé reliée", panne == nil && c.ias.count { $0.chez == .anthropic } == 2, panne ?? "")
        c.donnees.modele = "p-claude-opus-5-6"
        await c.montrer("src/prix.js")
        c.envoyer("Rends le taux de TVA réglable dans @src/prix.js"); await attendre(40) { c.enCours == nil }
        let m = c.fil?.messages.last
        voir("réponse avec outils", m?.texte == "Le taux de TVA peut maintenant être choisi." && m?.suite == .attente && m?.bilan?.first?.d.plus == 2, "\(String(describing: m))")
        voir("tokens et coût", (m?.compte?.u.i ?? 0) == 7200 && (m?.compte?.dollars ?? 0) > 0 && c.donnees.journal.depense > 0)
        let l = try? await c.lire("src/prix.js"); voir("rien d’écrit sans accord", l?.h?.contains("1.25") == true)
        await photo("proposition")
        if let f = c.fil { await c.accepter(f.id) }
        let e = try? await c.lire("src/prix.js"); voir("écrit après l’accord", e?.h?.contains("taux = 0.2") == true, c.annonce ?? "")
        voir("Git voit le changement", c.git?.fichiers.first?.p == "src/prix.js")

        // Commande, avec l'accord de la personne.
        let t = Task { try await c.lancer("echo $((40+2))vrai && pwd", dossier: dossier, deBob: true) }
        await attendre(5) { c.question != nil }; voir("accord demandé avant une commande", c.question != nil && c.commandes.isEmpty); c.repondre(true)
        let s = try? await t.value; voir("commande lancée dans le projet", s?.fin == 0 && s?.t.contains("42vrai") == true && s?.t.contains((dossier as NSString).lastPathComponent) == true, "\(String(describing: s))")
        // Terminal.
        c.terminal(); try? await Task.sleep(for: .seconds(3)); c.sessions.last?.taper(Data("echo $((40+3))vrai\n".utf8))
        await attendre(15) { c.sessions.last?.texte.contains("43vrai") == true }; voir("vrai terminal", c.sessions.last?.texte.contains("43vrai") == true, c.sessions.last?.texte.trimmingCharacters(in: .whitespacesAndNewlines) ?? "")
        await photo("terminal")
        // Version Git, navigateur, utilisation.
        c.volet = .modifications; await photo("modifications")
        let v = await c.version("Taux réglable"); voir("version enregistrée", v && c.git?.fichiers.isEmpty == true, c.annonce ?? "")
        c.volet = .navigateur; c.navigateur.aller("index.html"); await attendre(15) { c.navigateur.titre == "Boutique" }; voir("page du projet affichée", c.navigateur.titre == "Boutique", c.navigateur.panne ?? c.navigateur.titre)
        await photo("navigateur")
        c.page = .usage; await photo("utilisation"); c.page = .projets; await photo("projets")
        // L'application est Working Bob seul : aucun retour vers Thanks Bob, et la liste des IA s'ouvre depuis les réglages.
        c.page = .reglages; await photo("reglages")
        voir("nom de l’application", Bundle.main.object(forInfoDictionaryKey: "CFBundleDisplayName") as? String == "Working Bob")
        etat.listeIA = true; await photo("liste-ia"); etat.listeIA = false
        c.debrancher(.anthropic); voir("clé retirée", Trousseau.lire(.anthropic) == nil)
        dire("FIN")
    }
}
#endif
