#if os(macOS)
import Atelier
import Foundation

/// Le coffre et les applications, dans l'application ouverte : vrai trousseau, vrai dépôt, vraies commandes ; seuls Internet et l'IA sont joués. Appelé par EssaiCode. Les clés sont fausses, et s'écrivent ici en morceaux.
@MainActor
enum EssaiCoffre {
    private static let cle = "sk_" + String(repeating: "a1b2c3d4e5f6", count: 4), base = "postgres" + "://bob:" + "motdepasse42" + "@db.exemple.fr/prix"
    private nonisolated static let muet: @Sendable (Etape) -> Void = { _ in }

    static func passer(_ c: Chantier, _ id: UUID) async {
        guard let f = c.filDe(id), let p = c.projet(f.projet), let d = p.dossier, let l = c.lieuCles(f, p) else { return EssaiCode.voir("coffre : dépôt", false) }
        let envoi = c.cles.envoi, page = c.page, rubrique = c.rubrique; c.aller(id); await c.cles.ouvrir()
        defer { c.cles.envoi = envoi; c.cles.ouverte = nil; c.cles.retirer(l.debut); c.cles.retirer("partout/ESSAI_PARTOUT"); c.serveurs.proposees = [:]; c.page = page; c.rubrique = rubrique }
        await carte(c, f, l); await partir(c, f); await programme(c, f, l); await env(c, p, d, l); await collee(c, l); await applications(c, f)
        c.rubrique = .cles; c.page = .reglages; await EssaiCode.photo("coffre-page")
        c.cles.ouverte = .ajouter(l); await EssaiCode.photo("coffre-ajouter"); c.cles.ouverte = nil; try? await Task.sleep(for: .milliseconds(500))
    }

    /// Une IA demande une clé : la carte, puis la clé au coffre, sans que l'IA la voie.
    private static func carte(_ c: Chantier, _ f: Fil, _ l: LieuCles) async {
        let a: J = ["service": "ElevenLabs", "nom": "ELEVENLABS_API_KEY", "adresse": "https://api.elevenlabs.io", "pourquoi": "Pour créer la voix du message d’accueil."]
        let non = Task { try await c.outilPlus(f, "cle_demander", a, note: muet) }; await EssaiCode.attendre(5) { !c.cles.demandes.isEmpty }
        guard let x = c.cles.demandes.first else { return EssaiCode.voir("la carte demande une clé", false) }
        EssaiCode.voir("la carte demande une clé", x.d.service == "ElevenLabs" && x.d.hote == "api.elevenlabs.io" && x.d.connu); await EssaiCode.photo("coffre-carte")
        c.cles.repondre(x, nil); let r = (try? await non.value) ?? nil; EssaiCode.voir("pas maintenant : rien n’est gardé", r?.contains("did not give") == true && c.cles.cles(l).isEmpty, r ?? "rien")
        let oui = Task { try await c.outilPlus(f, "cle_demander", a, note: muet) }; await EssaiCode.attendre(5) { !c.cles.demandes.isEmpty }; try? await Task.sleep(for: .milliseconds(600))
        if let y = c.cles.demandes.first { c.cles.repondre(y, cle) }; let t = (try? await oui.value) ?? nil
        EssaiCode.voir("clé donnée : l’IA n’en lit que le nom", t?.contains("ELEVENLABS_API_KEY") == true && t?.contains(cle) == false, t ?? "rien")
        EssaiCode.voir("la clé se relit dans le trousseau", c.cles.cles(l).first.flatMap { CoffreMac.commun.valeur($0.place) } == cle)
        let noms = (try? await c.outilPlus(f, "cles_liste", [:], note: muet)) ?? nil; EssaiCode.voir("la liste ne donne que des noms", noms?.contains("only to api.elevenlabs.io") == true && noms?.contains(cle) == false, noms ?? "rien")
    }
    /// Une demande part avec la vraie clé, seulement vers son adresse, et la réponse la cache.
    private static func partir(_ c: Chantier, _ f: Fil) async {
        nonisolated(unsafe) var vue = "", fois = 0
        c.cles.envoi = { q in vue = q.value(forHTTPHeaderField: "xi-api-key") ?? ""; fois += 1; return (HTTPURLResponse(url: q.url!, statusCode: 200, httpVersion: nil, headerFields: ["Content-Type": "application/json"])!, Data(("{\"recu\":\"" + vue + "\"}").utf8)) }
        let a: J = ["adresse": "https://api.elevenlabs.io/v1/text-to-speech/lea", "methode": "POST", "entetes": ["xi-api-key": "{{ELEVENLABS_API_KEY}}"], "corps": "{\"text\":\"Bonjour\"}"]
        let t = Task { try await c.outilPlus(f, "cle_appeler", a, note: muet) }; await EssaiCode.attendre(5) { c.question != nil }
        EssaiCode.voir("envoyer avec une clé se demande", c.question?.carte == true && c.question?.dit.contains("Bonjour") == true && c.question?.dit.contains(cle) == false && fois == 0, c.question?.dit ?? "rien"); await EssaiCode.photo("coffre-demande")
        c.repondre(true); let r = (try? await t.value) ?? nil
        EssaiCode.voir("la vraie clé part vers son adresse", vue == cle && fois == 1); EssaiCode.voir("la clé se cache dans la réponse", r?.contains("HTTP 200") == true && r?.contains(cle) == false && r?.contains("[•••]") == true, r?.replacingOccurrences(of: cle, with: "LA CLÉ") ?? "rien")
        do { _ = try await c.outilPlus(f, "cle_appeler", ["adresse": "https://exemple.fr/", "entetes": ["Authorization": "Bearer {{ELEVENLABS_API_KEY}}"]], note: muet); EssaiCode.voir("jamais vers une autre adresse", false) } catch { EssaiCode.voir("jamais vers une autre adresse", Chantier.ditOutil(error).contains("only goes to") && fois == 1, "\(error)") }
    }
    /// Un programme reçoit une clé : toujours demandé, et ce qu'il dit est caché.
    private static func programme(_ c: Chantier, _ f: Fil, _ l: LieuCles) async {
        do { try c.cles.ajouter(l, nom: "DATABASE_URL", service: "Base de données", logo: "postgresql", cle: base, adresse: "") } catch { return EssaiCode.voir("clé donnée à un programme", false, "\(error)") }
        let t = Task { try await c.outilPlus(f, "lancer_avec_cles", ["commande": "echo \"recu $DATABASE_URL\" && printf %s \"$DATABASE_URL\" | base64", "cles": ["DATABASE_URL"]], note: muet) }; await EssaiCode.attendre(8) { c.question != nil }
        EssaiCode.voir("lancer avec une clé se demande à chaque fois", c.question?.carte == true && c.question?.toujours == nil && c.question?.pourquoi?.contains("DATABASE_URL") == true, c.question?.pourquoi ?? "rien"); await EssaiCode.photo("coffre-programme")
        c.repondre(true); let r = (try? await t.value) ?? nil, b = Data(base.utf8).base64EncodedString()
        EssaiCode.voir("le programme a la clé, l’IA ne la voit pas", r?.contains("Exit code 0") == true && r?.contains("recu [•••]") == true && r?.contains("motdepasse42") == false && r?.contains(b.prefix(24)) == false, r?.replacingOccurrences(of: base, with: "LA CLÉ") ?? "rien")
        EssaiCode.voir("ni dans le terminal", c.commandes.last?.texte.contains("motdepasse42") == false)
        c.cles.ici(l, false); let non = (try? await c.outilPlus(f, "cles_liste", [:], note: muet)) ?? nil; EssaiCode.voir("éteint sur ce Mac : aucune clé ne sert", non?.contains("turned the keys") == true, non ?? "rien"); c.cles.ici(l, true)
    }
    /// Une clé écrite dans un fichier .env : trouvée, rangée, puis effacée du fichier.
    private static func env(_ c: Chantier, _ p: Projet, _ d: String, _ l: LieuCles) async {
        let v = "essai-" + String(repeating: "9f8e7d", count: 4); _ = try? await c.lancer("printf 'RESEND_API_KEY=\(v)\\nPORT=3000\\n' > .env.essai", dossier: d); await c.cles.chercher(p)
        EssaiCode.voir("clé trouvée dans un fichier .env", c.cles.trouvees[p.id].map { c.cles.noms($0).contains("RESEND_API_KEY") && !c.cles.noms($0).contains("PORT") } == true, "\(c.cles.trouvees[p.id].map { c.cles.noms($0) } ?? [])"); await EssaiCode.photo("coffre-trouvees")
        c.cles.ranger(p); guard case .effacer(var r) = c.cles.ouverte else { _ = try? await c.lancer("rm -f .env.essai", dossier: d); return EssaiCode.voir("clé rangée", false) }
        EssaiCode.voir("clé rangée, le fichier n’a pas bougé", CoffreMac.commun.valeur(l.debut + "RESEND_API_KEY") == v); await EssaiCode.photo("coffre-effacer"); c.cles.ouverte = nil
        r.faits = ["RESEND_API_KEY"]; await c.cles.effacer(r); let s = try? await c.lancer("cat .env.essai; rm -f .env.essai", dossier: d)
        EssaiCode.voir("effacée du fichier, son nom reste", (s ?? nil)?.t.contains("RESEND_API_KEY=") == true && (s ?? nil)?.t.contains("PORT=3000") == true && (s ?? nil)?.t.contains(v) == false)
    }
    private static func collee(_ c: Chantier, _ l: LieuCles) async {
        let t = "Voici ma clé : " + cle + ", sers-t’en.", x = c.cles.collees(t); EssaiCode.voir("clé collée reconnue", x.count == 1 && x.first?.s.n == "ElevenLabs" && c.cles.collees("Bonjour, ça va ?").isEmpty)
        let y = try? c.cles.rangerCollees(x, t, l); EssaiCode.voir("le message ne garde que son nom", y == "Voici ma clé : ELEVENLABS_API_KEY, sers-t’en.", (y ?? "rien").replacingOccurrences(of: cle, with: "LA CLÉ"))
    }
    /// La page Applications, et ce que Bob fait d'une application reliée.
    private static func applications(_ c: Chantier, _ f: Fil) async {
        EssaiCode.voir("catalogue des applications", Catalogue.d.apps.count > 60 && Catalogue.d.cles.count > 20 && ["gmail", "notion", "stripe", "github"].allSatisfy { CataloguesMac.logo($0) != nil }, "\(Catalogue.d.apps.count)")
        c.page = .applications; await EssaiCode.photo("coffre-applications"); c.aller(f.id)
        guard let n = Catalogue.d.apps.first(where: { $0.id == "notion" }) else { return }
        let m = c.serveurs, avant = c.donnees.mcp, envoi = m.envoi; nonisolated(unsafe) var appels = 0
        m.envoi = { q in
            let j = J.lire(String(decoding: q.httpBody ?? Data(), as: UTF8.self)) ?? .nul; guard let i = j["id"] else { return (202, Data()) }; var r: J = [:]
            switch j["method"]?.string ?? "" {
            case "initialize": r = J.lire(#"{"protocolVersion":"2025-06-18","capabilities":{},"serverInfo":{"name":"notion","version":"1"}}"#) ?? .nul
            case "tools/list": r = J.lire(#"{"tools":[{"name":"search_pages","description":"Search the pages","inputSchema":{"type":"object"},"annotations":{"readOnlyHint":true}},{"name":"create_page","description":"Create a page","inputSchema":{"type":"object"}},{"name":"delete_page","description":"Delete a page","inputSchema":{"type":"object"}}]}"#) ?? .nul
            default: appels += 1; r = J.lire(#"{"content":[{"type":"text","text":"fait"}]}"#) ?? .nul
            }
            let rep: J = ["jsonrpc": "2.0", "id": i, "result": r]; return (200, Data(rep.ecrit.utf8))
        }
        var s = ServeurMCP(nom: n.n, url: n.u); c.donnees.mcp = (avant ?? []) + [s]; await m.ouvrir(s); s = m.serveur(n) ?? s
        EssaiCode.voir("application reliée", m.reliee(n) && m.outils[s.id]?.count == 3, "\(m.etats)")
        let lu = (try? await c.outilPlus(f, "mcp_notion_search_pages", [:], note: muet)) ?? nil; EssaiCode.voir("chercher part sans demander", lu == "fait" && c.question == nil && appels == 1, lu ?? "rien")
        let t = Task { try await c.outilPlus(f, "application_utiliser", ["application": "Notion", "outil": "create_page", "arguments": ["title": "Budget"]], note: muet) }; await EssaiCode.attendre(5) { c.question != nil }
        EssaiCode.voir("créer se demande, avec tout ce qui part", c.question?.carte == true && c.question?.dit.contains("Budget") == true && c.question?.toujours == nil, c.question?.dit ?? "rien"); c.repondre(false); _ = try? await t.value; EssaiCode.voir("refusé : rien ne part", appels == 1)
        m.changer(s) { $0.poser(.suppr, .jamais) }; EssaiCode.voir("jamais : l’IA ne voit plus cet outil", m.prets.contains { $0.o.nom == "create_page" } && !m.prets.contains { $0.o.nom == "delete_page" })
        m.retirer(s); c.donnees.mcp = avant; m.envoi = envoi
        let q = (try? await c.outilPlus(f, "application_proposer", ["application": "Airtable"], note: muet)) ?? nil; EssaiCode.voir("relier une application se propose", m.proposees[f.id] == ["airtable"], q ?? "rien"); await EssaiCode.photo("coffre-applications-relier")
    }
}
#endif
