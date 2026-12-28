#if os(macOS)
import AppKit
import SwiftUI
import Atelier

/// Photos du site : pose chaque écran, puis le script photographie l'écran entier. THANKSBOB_ESSAI=site.
@MainActor
enum PhotosSite {
    nonisolated static let choix = Notification.Name("photo.choixIA")
    private static func dire(_ t: String) { print("ESSAI " + t); fflush(stdout) }
    private static func attendre(_ s: Double, _ fini: () -> Bool) async { let d = Date(); while !fini(), Date().timeIntervalSince(d) < s { try? await Task.sleep(for: .milliseconds(100)) } }
    private static func photo(_ nom: String, place: Bool = true) async {
        if place { poser() }; try? await Task.sleep(for: .seconds(3)); dire("PHOTO " + nom); try? await Task.sleep(for: .seconds(2.5))
    }
    /// Une fenêtre active, entière, avec le fond d'écran autour.
    private static func poser() {
        NSApp.activate(ignoringOtherApps: true)
        guard let f = NSApp.windows.first(where: { $0.canBecomeMain && $0.isVisible }), let e = NSScreen.screens.first else { return }
        let v = e.visibleFrame, l = min(v.width - 120, 1240), h = min(v.height - 60, 780)
        f.setFrame(NSRect(x: v.midX - l / 2, y: v.midY - h / 2, width: l, height: h), display: true); f.makeKeyAndOrderFront(nil)
        dire("écran \(e.frame.size) × \(e.backingScaleFactor), fenêtre \(f.frame.size)")
    }
    private static let phrases: [String: (demande: String, reponse: String, commentaire: String)] = [
        "fr": ("Rends le taux de TVA réglable dans @src/prix.js", "Le taux de TVA peut maintenant être choisi. Sans rien préciser, il reste à 20 %.", "Prix de la boutique"),
        "en": ("Make the VAT rate adjustable in @src/price.js", "You can now choose the VAT rate. If you don’t set one, it stays at 20%.", "Shop prices"),
        "es": ("Haz que el IVA sea ajustable en @src/precio.js", "Ahora se puede elegir el tipo de IVA. Si no se indica, sigue siendo el 20 %.", "Precios de la tienda"),
        "de": ("Mach den Mehrwertsteuersatz in @src/preis.js einstellbar", "Der Mehrwertsteuersatz lässt sich jetzt wählen. Ohne Angabe bleibt er bei 20 %.", "Preise im Laden"),
        "ja": ("@src/price.js の税率を変更できるようにして", "税率を選べるようになりました。指定しない場合は 20% のままです。", "お店の価格"),
        "ko": ("@src/price.js 의 세율을 바꿀 수 있게 해 줘", "이제 세율을 선택할 수 있습니다. 지정하지 않으면 20%로 유지됩니다.", "가게 가격"),
    ]
    nonisolated private static func sse(_ l: [String]) -> AsyncThrowingStream<String, Error> { AsyncThrowingStream { c in for x in l { c.yield("data: " + x); c.yield("") }; c.finish() } }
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
        try? await Task.sleep(for: .seconds(1.5))
        // Thanks Bob
        var d = Sauvegarde(); d.bienvenueVue = true; d.theme = .clair; d.sansAnimations = true; d.modele = "e2b"
        d.discussions = [Outil.lecon, .recette, .ecrire, .question].compactMap { o in o.exemples.first.map { Discussion(outil: o, messages: [Message(deMoi: true, texte: $0.demande), Message(deMoi: false, texte: "…")]) } }
        etat.donnees = d; etat.installes = ["e2b", "m3"]; etat.ecran = .accueil
        await photo("accueil")
        etat.rayonIA = true; etat.ecran = .decouvrir
        await photo("modeles")

        // Working Bob
        guard let dossier = ProcessInfo.processInfo.environment["THANKSBOB_PROJET"], let p = phrases[Langue.ici] else { return dire("RATÉ pas de projet") }
        let chemin = String(p.demande.split(separator: " ").first { $0.hasPrefix("@") }!.dropFirst()), nom = String(chemin.dropFirst(4).dropLast(3))
        etat.donnees.workingBob = true
        await attendre(10) { Delegue.actuel?.chantier != nil }
        guard let c = Delegue.actuel?.chantier else { return dire("RATÉ Working Bob ne s’ouvre pas") }
        c.donnees = SauvegardeCode()
        nonisolated(unsafe) var tour = 0
        c.transport = { q in
            if q.httpMethod == "GET" { return (200, AsyncThrowingStream { k in k.yield(#"{"data":[{"id":"claude-opus-5-6","display_name":"Claude Opus 5.6","max_input_tokens":1000000},{"id":"claude-sonnet-5-6","display_name":"Claude Sonnet 5.6","max_input_tokens":1000000},{"id":"claude-haiku-5-5","display_name":"Claude Haiku 5.5","max_input_tokens":1000000},{"id":"gpt-6.2-sol"},{"id":"gpt-6-luna"}]}"#); k.finish() }) }
            tour += 1
            switch tour {
            case 1: return (200, sse(claude([#"{"type":"tool_use","id":"a","name":"chercher","input":{"texte":"\#(nom)"}}"#, #"{"type":"tool_use","id":"b","name":"lire","input":{"chemin":"\#(chemin)"}}"#], fin: "tool_use")))
            case 2: return (200, sse(claude([#"{"type":"tool_use","id":"c","name":"modifier","input":{"chemin":"\#(chemin)","avant":"export function \#(nom)(ht) {\n  return ht * 1.2;","apres":"export function \#(nom)(ht, taux = 0.2) {\n  return ht * (1 + taux);"}}"#], fin: "tool_use")))
            default: return (200, sse(claude([#"{"type":"text_delta","text":"\#(p.reponse)"}"#], fin: "end_turn")))
            }
        }
        await c.ouvrir(dossier: dossier); await attendre(20) { !c.fichiers.isEmpty && c.actif != nil }
        for f in Fournisseur.allCases { if let x = await c.brancher(f, f == .anthropic ? "sk-ant-" + String(repeating: "a", count: 40) : "sk-" + String(repeating: "a", count: 48)) { dire("RATÉ \(f) : \(x)") } }
        c.donnees.modele = "p-claude-opus-5-6"; c.annonce = nil
        await c.montrer(chemin)
        c.envoyer(p.demande); await attendre(40) { c.enCours == nil }
        if c.fil?.messages.last?.texte != p.reponse { dire("RATÉ réponse : \(String(describing: c.fil?.messages.last))") }
        c.terminal(); try? await Task.sleep(for: .seconds(4)); c.sessions.last?.taper(Data("export npm_config_update_notifier=false PS1=\"\\W $ \"; clear; npm test\n".utf8)); try? await Task.sleep(for: .seconds(4))
        await photo("atelier")
        c.donnees.bas = false; c.donnees.favoris = c.ias.map(\.id)
        try? await Task.sleep(for: .seconds(2)) // le champ est reconstruit quand le terminal se ferme
        NotificationCenter.default.post(name: choix, object: nil)
        await photo("choix", place: false)
        for f in Fournisseur.allCases { c.debrancher(f) }
        if Langue.ici == "fr" {
            NSApp.windows.forEach { w in w.childWindows?.forEach { $0.close() } }
            c.page = .reglages; await photo("regworking")
            etat.donnees.sansAnimations = nil; etat.passer(working: false, reglages: true); try? await Task.sleep(for: .milliseconds(420)); dire("PHOTO milieu"); await photo("regthanks")
            etat.donnees.theme = .sombre; await photo("regsombre")
            let w = NSWindow(contentRect: NSRect(x: 100, y: 60, width: 1050, height: 800), styleMask: [.titled], backing: .buffered, defer: false); w.isReleasedWhenClosed = false
            w.contentView = NSHostingView(rootView: Planche()); w.makeKeyAndOrderFront(nil); await photo("planche", place: false)
        }
        dire("FIN")
    }
}
#endif
