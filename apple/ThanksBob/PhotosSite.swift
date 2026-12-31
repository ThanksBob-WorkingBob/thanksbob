#if os(macOS)
import AppKit
import Atelier

/// Visuels du site : pose chaque écran de Working Bob, puis le script photographie ou filme l'écran entier. THANKSBOB_ESSAI=site, THANKSBOB_SCENE=photos ou film.
/// Un vrai projet, un vrai terminal ; seule l'IA est jouée. Les textes viennent de photos-site/scene.mjs.
@MainActor
enum PhotosSite {
    private struct Scene: Decodable { let x: [[String]], m: [[String]], k: [String] }
    private static func dire(_ t: String) { print("ESSAI " + t); fflush(stdout) }
    private static func dodo(_ s: Double) async { try? await Task.sleep(for: .seconds(s)) }
    private static func attendre(_ s: Double, _ fini: () -> Bool) async { let d = Date(); while !fini(), Date().timeIntervalSince(d) < s { await dodo(0.05) } }
    private static var fenetre: NSWindow? { NSApp.windows.first { $0.canBecomeMain && $0.isVisible } }
    private static func photo(_ nom: String, place: Bool = true) async { if place { poser() }; await dodo(2.5); if let c = Delegue.actuel?.chantier, c.annonce != nil { c.annonce = nil; await dodo(1) }; dire("PHOTO " + nom); await dodo(2.5) }
    /// Une fenêtre active, entière, avec le fond d'écran autour.
    private static func poser() {
        NSApp.activate(ignoringOtherApps: true)
        guard let f = fenetre, let e = NSScreen.screens.first else { return }
        let v = e.visibleFrame, l = min(v.width - 100, 1320), h = min(v.height - 50, 800)
        f.setFrame(NSRect(x: v.midX - l / 2, y: v.midY - h / 2, width: l, height: h), display: true); f.makeKeyAndOrderFront(nil)
    }

    // MARK: L'IA jouée

    private nonisolated static func json(_ x: Any) -> String { String(decoding: (try? JSONSerialization.data(withJSONObject: x, options: [.sortedKeys, .fragmentsAllowed])) ?? Data(), as: UTF8.self) }
    private nonisolated static func outil(_ id: String, _ nom: String, _ e: [String: String]) -> [String: Any] { ["type": "tool_use", "id": id, "name": nom, "input": e] }
    /// Comme le vrai service : un texte s'annonce vide, puis arrive mot à mot.
    private nonisolated static func reponse(_ modele: String, _ blocs: [String], texte: String? = nil, attente: Double, pas: Double) -> AsyncThrowingStream<String, Error> {
        AsyncThrowingStream { c in
            Task {
                func ligne(_ x: String) { c.yield("data: " + x); c.yield("") }
                ligne(#"{"type":"message_start","message":{"model":\#(json(modele)),"usage":{"input_tokens":9200,"cache_read_input_tokens":21000,"cache_creation_input_tokens":2500,"output_tokens":1}}}"#)
                try? await Task.sleep(for: .seconds(attente))
                for (i, b) in blocs.enumerated() { ligne(#"{"type":"content_block_start","index":\#(i),"content_block":\#(b)}"#); ligne(#"{"type":"content_block_stop","index":\#(i)}"#) }
                if let texte {
                    ligne(#"{"type":"content_block_start","index":0,"content_block":{"type":"text","text":""}}"#)
                    var l = Array(texte); while !l.isEmpty { let n = min(5, l.count); ligne(#"{"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":\#(json(String(l.prefix(n))))}}"#); l.removeFirst(n); if pas > 0 { try? await Task.sleep(for: .seconds(pas)) } }
                    ligne(#"{"type":"content_block_stop","index":0}"#)
                }
                ligne(#"{"type":"message_delta","delta":{"stop_reason":"\#(texte == nil ? "tool_use" : "end_turn")"},"usage":{"output_tokens":640}}"#); ligne(#"{"type":"message_stop"}"#); c.finish()
            }
        }
    }
    private static func jouer(_ s: Scene, attente: Double, pas: Double) -> Transport {
        let x = s.x, m = s.m
        return { q in
            if q.httpMethod == "GET" {
                let h = q.url?.host() ?? ""
                let t = h.contains("anthropic") ? #"{"data":[{"id":"claude-opus-5-6","display_name":"Claude Opus 5.6","max_input_tokens":1000000},{"id":"claude-sonnet-5-6","display_name":"Claude Sonnet 5.6","max_input_tokens":1000000},{"id":"claude-haiku-5-5","display_name":"Claude Haiku 5.5","max_input_tokens":1000000}]}"#
                    : h.contains("openai") ? #"{"data":[{"id":"gpt-6.2-sol"},{"id":"gpt-6-luna"}]}"# : #"{"data":[{"id":"mistral-large-latest"}]}"#
                return (200, AsyncThrowingStream { k in k.yield(t); k.finish() })
            }
            let c = String(decoding: q.httpBody ?? Data(), as: UTF8.self), modele = ((try? JSONSerialization.jsonObject(with: q.httpBody ?? Data())) as? [String: Any])?["model"] as? String ?? "claude-opus-5-6"
            let k = x.firstIndex { c.contains($0[0].prefix(18)) } ?? 0, n = c.components(separatedBy: "\"tool_result\"").count - 1, f = m[k]
            if n == 0 { return (200, reponse(modele, [json(outil("a\(k)", "chercher", ["texte": f[3]])), json(outil("b\(k)", "lire", ["chemin": f[0]]))], attente: attente, pas: 0)) }
            if n < 3 { return (200, reponse(modele, [json(outil("c\(k)", "modifier", ["chemin": f[0], "avant": f[1], "apres": f[2]]))], attente: attente, pas: 0)) }
            return (200, reponse(modele, [], texte: x[k][2], attente: attente, pas: pas))
        }
    }

    // MARK: La souris du film

    private static var souris = CGPoint(x: 720, y: 520)
    private static func aller(_ p: CGPoint, _ s: Double) async {
        let a = souris, debut = Date()
        while true {
            let t = min(1, Date().timeIntervalSince(debut) / s), e = t < 0.5 ? 4 * t * t * t : 1 - pow(-2 * t + 2, 3) / 2
            CGWarpMouseCursorPosition(CGPoint(x: a.x + (p.x - a.x) * e, y: a.y + (p.y - a.y) * e)); if t >= 1 { break }; await dodo(0.012)
        }
        souris = p
    }
    /// Un endroit de la fenêtre, en points de l'écran, le haut à 0.
    private static func ecran(_ x: Double, _ y: Double) -> CGPoint { guard let f = fenetre, let e = NSScreen.screens.first else { return .zero }; return CGPoint(x: f.frame.minX + x, y: e.frame.maxY - f.frame.maxY + y) }
    private static func milieu(_ r: Repere) -> CGPoint? { Reperes.cadre(r).map { ecran($0.midX, $0.midY) } }

    static func lancer(_ etat: Etat) async {
        await attendre(10) { Delegue.actuel?.chantier != nil }; let env = ProcessInfo.processInfo.environment
        guard let c = Delegue.actuel?.chantier else { return dire("RATÉ Working Bob ne s’ouvre pas") }
        guard let dossier = env["THANKSBOB_PROJET"], let s = env["THANKSBOB_TEXTES"].flatMap({ try? JSONDecoder().decode(Scene.self, from: Data($0.utf8)) }) else { return dire("RATÉ pas de projet") }
        let film = env["THANKSBOB_SCENE"] == "film", fichier = s.m[0][0]
        c.donnees = SauvegardeCode(); c.donnees.visiteVue = true; c.donnees.voix = ReglagesVoix(barre: false); c.aise.acces = "demande"
        c.aise.tailles = .init(menu: 262, droite: 576, fichiers: 176, bas: 214)
        poser(); c.transport = jouer(s, attente: film ? 0.75 : 0.1, pas: film ? 0.035 : 0)
        for (f, k) in [(Fournisseur.anthropic, "sk-ant-"), (.openai, "sk-"), (.mistral, "")] { if let x = await c.brancher(f, k + String(repeating: "a", count: 40)) { dire("RATÉ \(f) : \(x)") } }
        c.donnees.modele = "p-claude-opus-5-6"; c.annonce = nil
        await c.ouvrir(dossier: dossier); await attendre(20) { !c.fichiers.isEmpty }; if c.fil == nil, let p = c.projet { c.nouveau(p.id) }
        // Trois classeurs, et la discussion rangée dans le premier.
        let ks = zip(s.k, [("code", "bleu"), ("globe", "violet"), ("tel", "orange")]).map { c.nouveauClasseur($0, icone: $1.0, couleur: $1.1, depot: $0 == s.k[0] ? c.projet : nil) }
        if let f = c.fil { c.changer(f.id) { $0.classeur = ks[0].id; $0.groupe = s.k[3] } }
        await dodo(1); await c.montrer(fichier); c.onglets = [fichier]; c.deplies = ["src", "src/payments"]
        // Le terminal : l'essai qui échoue, comme chez le développeur.
        for x in c.sessions { c.fermer(x, sur: true) }; c.terminal(); await dodo(3); func taper(_ t: String) { c.sessions.last?.taper(Data(t.utf8)) }
        taper(" PS1=$'\\e[94mcheckout-api\\e[0m $ '; clear\n"); await dodo(1.2); taper("npm test --silent\n"); await attendre(15) { c.sessions.last?.texte.contains("received 2") == true }
        if c.sessions.last?.texte.contains("received 2") != true { dire("RATÉ terminal : \(c.sessions.last?.texte.suffix(300) ?? "")") }
        NotificationCenter.default.post(name: .geste, object: "ecrire")
        if film { await filmer(c, s, taper) } else { await photographier(c, s) }
        for f in Fournisseur.allCases { c.debrancher(f) }
        dire("FIN")
    }

    private static func photographier(_ c: Chantier, _ s: Scene) async {
        func demander(_ k: Int) async { c.envoyer(s.x[k][0]); await dodo(0.5); await attendre(40) { c.cours.isEmpty }; if c.fil?.messages.last?.texte != s.x[k][2] { dire("RATÉ réponse \(k) : \(c.fil?.messages.last?.texte ?? "rien")") }; c.annonce = nil; c.proposees = [:] }
        await demander(0); await photo("atelier")
        c.donnees.bas = false; c.donnees.favoris = ["p-claude-opus-5-6", "p-claude-sonnet-5-6", "p-gpt-6.2-sol", "p-mistral~mistral-large-latest"]; await dodo(1)
        NotificationCenter.default.post(name: .ecrit, object: "ia"); await photo("choix", place: false)
        // Trois discussions côte à côte.
        fenetre?.makeKeyAndOrderFront(nil); c.donnees.droite = false; guard let p = c.projet, let un = c.fil?.id else { return dire("RATÉ projet") }
        var l = [un]; for k in [1, 2] { c.nouveau(p.id); await dodo(0.6); if k == 2 { c.donnees.modele = "p-claude-sonnet-5-6" }; if let i = c.fil?.id { c.changer(i) { $0.classeur = c.classeurs[k == 1 ? 0 : 1].id } }; await demander(k); if let i = c.fil?.id { let ia = c.donnees.modele; c.changer(i) { $0.modele = ia }; l.append(i) } }
        c.aller(l[0]); await dodo(0.5); c.acote(l[1]); c.acote(l[2]); await dodo(1); await photo("cote")
        // Un classeur : ses discussions, au-dessus de ses dépôts, instructions, souvenirs et fichiers.
        c.cotes = []; if let k = c.classeurs.first { c.ouvrirClasseur(k.id); await photo("classeur") }
        // Un mois de travail, pour la page des coûts.
        func hasard(_ n: Double) -> Double { let x = sin(n * 12.9) * 43758.5; return x - x.rounded(.down) }
        c.cotes = []; c.periode = .mois; c.donnees.journal = Journal(); let ici = Calendar.current
        for i in 0..<30 {
            let d = Date().addingTimeInterval(-Double(i) * 86400), repos = ici.isDateInWeekend(d) ? 0.12 : 1.0
            for (n, (id, m)) in [("claude-opus-5-6", 0.34), ("gpt-6.2-sol", 0.17), ("claude-haiku-5-5", 0.02)].enumerated() {
                let t = m * repos * (0.45 + 1.1 * hasard(Double(i * 3 + n))) * 9e4 / (n == 0 ? 1 : n == 1 ? 0.5 : 0.05)
                let u = Tokens(i: Int(t * 0.7), c: Int(t * 2.4), w: Int(t * 0.3), o: Int(t * 0.06)); var j = Journal.Ligne(); j.fois = 6; j.u = u; j.dollars = Prix.cout(id, u) ?? 0
                c.donnees.journal.jours[Journal.jour(moins: i), default: [:]][id] = j
            }
        }
        c.donnees.limite = 25; c.page = .usage; await photo("couts")
    }

    /// Quinze secondes de travail : la demande, la correction, l'accord, l'essai qui passe.
    private static func filmer(_ c: Chantier, _ s: Scene, _ taper: (String) -> Void) async {
        CGWarpMouseCursorPosition(souris); c.annonce = nil; await dodo(2)
        dire("FILM"); await dodo(4)
        let t0 = Date(); func note(_ n: String) { dire("TEMPS \(n) \(String(format: "%.2f", Date().timeIntervalSince(t0)))") }
        guard let q = Reperes.cadre(.saisie) else { return dire("RATÉ zone de texte") }
        note("debut"); await aller(ecran(q.minX + 90, q.minY + 26), 0.6)
        let t = Array(s.x[0][0]), pas = min(0.045, 3.0 / Double(t.count)); for n in 1...t.count { NotificationCenter.default.post(name: .dicte, object: Voix.Dit(texte: String(t.prefix(n)), fini: n == t.count)); await dodo(pas) }
        await dodo(0.25); if let q = Reperes.cadre(.saisie) { await aller(ecran(q.maxX - 32, q.maxY - 32), 0.45) }
        note("envoi"); NotificationCenter.default.post(name: .ecrit, object: "envoie"); await dodo(0.3); await aller(ecran(q.midX, q.minY - 160), 0.7)
        await attendre(40) { c.cours.isEmpty }; c.annonce = nil; note("reponse"); await dodo(1.7)
        guard let b = milieu(.ecrire) else { return dire("RATÉ bouton : \(c.fil?.messages.last?.texte ?? "rien")") }
        await aller(b, 0.7); await dodo(0.25); note("accord"); if let f = c.fil { await c.accepter(f.id) }; c.annonce = nil; await dodo(0.7)
        if let f = fenetre { await aller(ecran(q.midX, f.frame.height - 60), 0.5) }
        for x in "npm test --silent" { taper(String(x)); await dodo(0.045) }; taper("\n"); note("essai")
        await attendre(12) { (c.sessions.last?.texte.components(separatedBy: "charges once").count ?? 0) >= 3 }; await dodo(2.5); note("fin"); dire("COUPE"); await dodo(3)
        if (c.sessions.last?.texte.components(separatedBy: "charges once").count ?? 0) < 3 { dire("RATÉ essai : \(c.sessions.last?.texte.suffix(400) ?? "")") }
    }
}
#endif
