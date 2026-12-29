#if os(macOS)
import AppKit
import Atelier
import SwiftUI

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

    static func lancer(_ etat: Etat) async {
        guard let dossier = ProcessInfo.processInfo.environment["THANKSBOB_PROJET"] else { return dire("RATÉ pas de projet") }
        etat.donnees.bienvenueVue = true; etat.donnees.workingBob = true
        await attendre(10) { Delegue.actuel?.chantier != nil }
        guard let c = Delegue.actuel?.chantier else { return dire("RATÉ Working Bob ne s’ouvre pas") }
        c.donnees = SauvegardeCode(); c.donnees.efforts = [:]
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
        await c.ouvrir(dossier: dossier); await attendre(15) { !c.fichiers.isEmpty && c.actif != nil }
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
        // La bascule des réglages, dans les deux sens : on reste dans les réglages, et le logo suit.
        etat.passer(working: false, reglages: true); try? await Task.sleep(for: .seconds(1.5)); voir("bascule vers Thanks Bob", etat.ecran == .reglages && !Duo.mode.working && !Duo.logo.working); await photo("reglages-thanks")
        etat.passer(working: true, reglages: true); try? await Task.sleep(for: .seconds(1.5)); voir("bascule vers Working Bob", c.page == .reglages && Duo.mode.working && Duo.logo.working); await photo("reglages-working")
        // Les thèmes : la fenêtre, l'éditeur et le terminal déjà ouverts changent aussi.
        voir("thème de départ : Graphite, sombre", !Habit.commun.clair && Habit.commun.couleurs == ThemeCode.couleurs("", clair: false))
        c.donnees.theme = "sable"; await photo("theme-reglages"); c.donnees.bas = true; c.session = c.sessions.last?.id; c.volet = .fichiers; await c.montrer("src/prix.js"); if let f = c.donnees.fils.last { c.page = .fil(f.id) }
        await photo("theme-sable"); c.donnees.jeu = "clair"; await photo("theme-sable-clair")
        let teintes = ThemeCode.couleurs("sable", clair: true), terminal = c.sessions.last.flatMap { Palette.hexa(Color(nsColor: $0.vue.nativeBackgroundColor)) }
        voir("thème Sable, clair", Habit.commun.clair && Habit.commun.couleurs == teintes)
        voir("la fenêtre passe en clair", NSApp.windows.contains { $0.isVisible && $0.effectiveAppearance.bestMatch(from: [.aqua, .darkAqua]) == .aqua })
        voir("le terminal suit le thème", terminal == "#f3f0e8", terminal ?? "aucun terminal")
        func editeur(_ v: NSView?) -> Editeur.Zone? { if let z = v as? Editeur.Zone { return z }; for x in v?.subviews ?? [] { if let z = editeur(x) { return z } }; return nil }
        let zone = NSApp.windows.lazy.compactMap { editeur($0.contentView) }.first; voir("l’éditeur suit le thème", zone.flatMap { Palette.hexa(Color(nsColor: $0.backgroundColor)) } == "#fdfcf9", zone == nil ? "pas d’éditeur" : "")
        c.donnees.theme = "perso"; c.donnees.couleur = "#c2410c"; c.donnees.jeu = nil; c.page = .reglages; await photo("theme-perso"); voir("couleur de la personne", Habit.commun.couleurs == ThemeCode.couleurs("perso", clair: false, couleur: "#c2410c"))
        c.enregistrer(); let garde = Chantier(etat).donnees; voir("thème retenu", garde.theme == "perso" && garde.couleur == "#c2410c")
        c.donnees.theme = nil; c.donnees.couleur = nil
        c.debrancher(.anthropic); voir("clé retirée", Trousseau.lire(.anthropic) == nil)
        dire("FIN")
    }
}
#endif
