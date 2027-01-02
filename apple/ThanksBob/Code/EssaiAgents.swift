#if os(macOS)
import AppKit
import Atelier

/// L'essai des agents, des discussions ouvertes par une autre et des flux, appelé par EssaiCode.swift. Seule l'IA est jouée.
@MainActor
enum EssaiAgents {
    private static func voir(_ nom: String, _ ok: Bool, _ detail: String = "") { EssaiCode.voir(nom, ok, detail) }
    private static func attendre(_ s: Double, _ fini: () -> Bool) async { await EssaiCode.attendre(s, fini) }
    private static func photo(_ nom: String) async { await EssaiCode.photo(nom) }
    private nonisolated static func texte(_ t: String) -> AsyncThrowingStream<String, Error> { EssaiCode.sse(EssaiCode.claude([#"{"type":"text_delta","text":\#(J.texte(t).ecrit)}"#], fin: "end_turn")) }
    private nonisolated static func outil(_ n: String, _ a: String) -> AsyncThrowingStream<String, Error> { EssaiCode.sse(EssaiCode.claude([#"{"type":"tool_use","id":"t1","name":"\#(n)","input":\#(a)}"#], fin: "tool_use")) }

    static func tout(_ c: Chantier) async {
        guard let p = c.donnees.projets.first(where: { $0.copieDe == nil && $0.sans != true }) else { return voir("agents : un dépôt", false) }
        let agents = c.donnees.taches, fils = Set(c.donnees.fils.map(\.id)), page = c.page, droite = c.donnees.droite, volet = c.volet
        await reglages(c, p); await filles(c, p); await flux(c)
        // Rien ne reste de l'essai.
        for f in c.donnees.fils where !fils.contains(f.id) { c.supprimer(f.id) }; c.donnees.taches = agents; c.feuilleAgent = nil; c.vueAgents = VueAgents(); c.page = page; c.donnees.droite = droite; c.volet = volet
    }

    /// Un agent : ses versions, ses règles, un lancement et son détail, un essai avant d'enregistrer.
    private static func reglages(_ c: Chantier, _ p: Projet) async {
        nonisolated(unsafe) var demande = ""
        c.transport = { q in
            let s = String(decoding: q.httpBody ?? Data(), as: UTF8.self); demande += s
            return (200, s.contains("tool_result") ? texte("J’ai lu index.html : rien à corriger.") : outil("lire", #"{"chemin":"index.html"}"#))
        }
        var a = AgentNeuf(); a.nom = "Relecture"; a.message = "Relis index.html."; a.rythme = .main; a.projet = p.id; c.feuilleAgent = a; await photo("agents-nouveau")
        guard let t1 = await c.poser(a) else { return voir("agent : créé", false) }; voir("agent : créé, version 1", t1.v == 1 && t1.versions?.count == 1 && t1.prochain == nil)
        var b = AgentNeuf(t1); b.message = "Relis index.html et dis ce qui manque."; b.regles[.lancer] = .jamais; guard let t2 = await c.poser(b) else { return voir("agent : modifié", false) }
        voir("agent : modifié, version 2", t2.id == t1.id && t2.v == 2 && t2.version(1)?.demande == "Relis index.html." && t2.reglages.regles?[.lancer] == .jamais, "\(String(describing: t2.versions?.map(\.v)))")
        let meme = await c.poser(AgentNeuf(t2)); voir("rien de changé : pas de version de plus", meme?.v == 2)
        c.feuilleAgent = AgentNeuf(t2); await photo("agents-reglages"); c.vueAgents.onglet = .versions; await photo("agents-versions")
        // Il part, travaille, et son détail montre ce qu'il a fait.
        c.lancerTache(t2); let id = c.fil?.id; voir("agent : sa discussion s’ouvre", c.fil?.tache == t2.id && c.fil?.lan?.vivant == true)
        await attendre(30) { c.cours.isEmpty && c.filDe(id)?.lan?.vivant == false }; let l = c.filDe(id)?.lan
        voir("lancement réussi, étapes notées", l?.e == .ok && l?.et.map(\.k) == ["lu", "reponse"] && l?.et.allSatisfy { $0.e == .ok } == true, "\(String(describing: l?.et.map { "\($0.k) \($0.e)" })) \(c.filDe(id)?.messages.last?.texte ?? "")")
        voir("l’agent garde la trace de son lancement", c.agent(t2.id)?.lancements?.last?.c == id && c.agent(t2.id)?.lancements?.last?.e == .ok && c.agent(t2.id)?.lancements?.last?.v == 2)
        if let id { c.ouvrirLancement(id); await photo("agents-detail") }; c.feuilleAgent = AgentNeuf(t2); c.vueAgents.onglet = .lancements; await photo("agents-lancements")
        // Une commande interdite ne part pas, et rien ne se demande.
        if let id { let s = try? await c.lancer("echo non", dossier: p.chemin, deBob: true, fil: id); voir("règle « Jamais » : la commande ne part pas", (s ?? nil) == nil && c.question == nil) }
        // Reprendre à partir d'une étape : une autre discussion, qui sait ce qui est fait.
        if let id, let e = l?.et.last {
            c.reprendreLan(id, e.i); let n = c.fil?.id; await attendre(30) { c.cours.isEmpty && c.filDe(n)?.lan?.vivant == false }
            voir("repris d’une étape", n != id && c.filDe(n)?.lan?.par == .suite && c.filDe(n)?.lan?.suite?.c == id && demande.contains("index.html") && c.filDe(n)?.messages.first?.dj?.isEmpty == false, "\(String(describing: c.filDe(n)?.lan?.suite))")
        }
        // Essayer ne garde rien.
        let avant = c.donnees.fils.count; var fini = false; let e = c.essayerAgent(t2.reglages, dem: "", num: "") { fini = true }; await attendre(30) { fini }
        voir("essai : une réponse, aucune discussion gardée", e.etat == .ok && e.t.contains("rien à corriger") && c.donnees.fils.count == avant, "\(e.etat) \(e.t)")
        c.ouvrirAgents(); await photo("agents-page")
        c.supprimerAgent(t2.id); let parti = c.agent(t2.id) == nil; c.defaire?(); voir("supprimé, puis revenu", parti && c.agent(t2.id)?.versions?.count == 2)
    }

    /// Une discussion en ouvre deux autres, attend leurs résultats, puis continue.
    private static func filles(_ c: Chantier, _ p: Projet) async {
        nonisolated(unsafe) var rendu = ""
        c.transport = { q in
            let s = String(decoding: q.httpBody ?? Data(), as: UTF8.self); guard s.contains("Partage ce travail") else { try await Task.sleep(for: .seconds(2)); return (200, texte(s.contains("Compte les fichiers") ? "Il y en a quatre." : "Le titre est juste.")) }
            if s.contains("tool_result") { rendu = s; return (200, texte("Quatre fichiers, et le titre est juste.")) }
            return (200, outil("confier", #"{"travaux":[{"titre":"Les fichiers","demande":"Compte les fichiers."},{"titre":"Le titre","demande":"Vérifie le titre."}]}"#))
        }
        c.nouveau(p.id); c.envoyer("Partage ce travail"); guard let id = c.fil?.id else { return voir("discussions ouvertes", false) }
        await attendre(20) { c.question != nil || c.donnees.fils.count { $0.mere == id } == 2 }; if c.question != nil { await photo("filles-accord"); c.repondre(true) }
        await attendre(20) { c.donnees.fils.count { $0.mere == id } == 2 }; voir("deux discussions ouvertes par une autre", c.donnees.fils.count { $0.mere == id } == 2); await photo("filles-en-cours")
        await attendre(40) { c.cours.isEmpty && c.filDe(id)?.messages.count == 2 }; let m = c.filDe(id)?.messages.last
        voir("leurs résultats reviennent", rendu.contains("Il y en a quatre.") && rendu.contains("Le titre est juste.") && m?.texte == "Quatre fichiers, et le titre est juste.", m?.texte ?? "rien")
        voir("la réponse montre les deux, finies", m?.filles?.count == 2 && m?.filles?.allSatisfy { $0.e == .ok && $0.a != nil } == true, "\(String(describing: m?.filles))"); await photo("filles-finies")
        if let f = m?.filles?.first, let x = c.filDe(f.id) { voir("une fille n’en ouvre pas d’autre", !c.peutConfier(x)); c.aller(f.id); await photo("fille") }
    }

    /// Un flux : son schéma, ce qui manque, Annuler, puis une marche avec un accord.
    private static func flux(_ c: Chantier) async {
        let x = Chantier.exemplesFlux; voir("quatre exemples de flux", x.count == 4)
        if let t = await c.creerFlux(x[0]) {
            voir("flux neuf : en pause, Gmail à relier", !t.active && c.manquesFlux(t.reglages).contains { $0.q == .relier && $0.app == "gmail" }, "\(c.manquesFlux(t.reglages))"); await photo("flux-schema")
            c.marcheAgent(t, true); voir("flux incomplet : il ne se met pas en marche", c.agent(t.id)?.active == false)
            let e = c.vieAgents.flux, d = t.flux ?? FluxAgent(); voir("tout le schéma se voit", e.z > 0.15 && e.z <= 1.05 && d.b.allSatisfy { b in let p = (Double(b.x) * FluxTrace.carreau * e.z + e.px, Double(b.y) * FluxTrace.carreau * e.z + e.py); return p.0 > 0 && p.0 < e.large && p.1 > 0 && p.1 < e.haut }, "zoom \(e.z), vue \(e.taille)")
            // Un élément ajouté au milieu d'une flèche, puis « Annuler ».
            e.menu = .init(x: 10, y: 10, fleche: "1>2", ou: PointFlux(300, 300)); await photo("flux-ajouter"); var b = FluxAgent.Bloc(id: 0, k: .att, n: "Attendre"); b.mn = 15; c.ajouterAuFlux(t.id, b); let n = c.agent(t.id)?.flux
            voir("ajouté sur la flèche", n?.b.count == d.b.count + 1 && n?.l.contains { $0.id == "1>2" } == false && n?.l.contains { $0.a == 1 && $0.b == 8 } == true && n?.l.contains { $0.a == 8 && $0.b == 2 } == true, "\(String(describing: n?.l.map(\.id)))"); await photo("flux-reglages")
            c.annulerFlux(t.id); voir("annulé", c.agent(t.id)?.flux == d)
            e.choisir(fleche: "4>3"); await photo("flux-fleche"); e.choisir()
        } else { voir("flux créé", false) }
        // L'IA redessine, et « Annuler » revient.
        guard let t = await c.creerFlux(x[3]) else { return voir("flux créé", false) }
        let neuf = #"{"nom":"Essai du flux","depart":{"q":"main"},"b":[{"id":1,"k":"dep"},{"id":2,"k":"ag","n":"Rédacteur","s":"Écris une phrase."},{"id":3,"k":"acc","n":"Votre accord"},{"id":4,"k":"ag","n":"Relecteur","s":"Relis la phrase."}],"l":[{"a":1,"b":2},{"a":2,"b":3},{"a":3,"b":4},{"a":4,"b":1}]}"#
        c.transport = { _ in (200, texte("Voici.\n\n```json\n" + neuf + "\n```")) }; c.direFlux(t.id, "Ajoute mon accord, puis une relecture"); await attendre(30) { c.vieAgents.flux.pense == nil }
        let r = c.agent(t.id); voir("modifié en le disant", r?.titre == "Essai du flux" && r?.flux?.b.map(\.k) == [.dep, .ag, .acc, .ag] && r.map { c.manquesFlux($0.reglages).isEmpty } == true, c.annonce ?? ""); await photo("flux-dit")
        // Il marche : un agent, l'accord, l'autre agent.
        c.transport = { q in (200, texte(String(decoding: q.httpBody ?? Data(), as: UTF8.self).contains("Relis la phrase.") ? "La phrase est bonne." : "Le ciel est bleu.")) }
        guard let r else { return }; c.lancerTache(r); guard let id = c.vueAgents.lan else { return voir("flux lancé", false, c.annonce ?? "") }
        await attendre(30) { c.question != nil }; voir("le flux attend l’accord, avec le texte préparé", c.question?.carte == true && c.question?.dit.contains("Le ciel est bleu.") == true && c.filDe(id)?.lan?.e == .attend, c.question?.dit ?? "rien"); await photo("flux-accord")
        c.repondre(true); await attendre(30) { c.cours.isEmpty && c.filDe(id)?.lan?.vivant == false }; let l = c.filDe(id)?.lan
        voir("flux fini", l?.e == .ok && l?.et.map(\.k) == ["agent", "accord", "agent"] && c.filDe(id)?.messages.last?.texte == "La phrase est bonne.", "\(String(describing: l?.e)) \(c.filDe(id)?.messages.last?.texte ?? "")"); await photo("flux-detail")
        // Un refus arrête tout.
        c.lancerTache(r); let id2 = c.vueAgents.lan; await attendre(30) { c.question != nil }; c.repondre(false); await attendre(30) { c.cours.isEmpty && c.filDe(id2)?.lan?.vivant == false }
        voir("accord refusé : le flux s’arrête", id2 != id && c.filDe(id2)?.lan?.e == .stop && c.filDe(id2)?.lan?.et.count == 2, "\(String(describing: c.filDe(id2)?.lan?.e))")
    }
}
#endif
