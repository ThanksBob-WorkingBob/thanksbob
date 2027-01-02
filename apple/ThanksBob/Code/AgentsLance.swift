#if os(macOS)
import Atelier
import Foundation

// Les lancements d'agents : le départ, les étapes notées pendant que l'IA travaille, l'accord qui attend, la reprise après une fermeture, la fin. Même travail que docs/js/agents-lance.js.
// Le moteur est dans Atelier (Lancements.swift), sans écran. Le détail d'un lancement vit dans sa discussion (`lan`), l'agent n'en garde qu'une ligne (`lancements`).

/// Ce qui distingue un départ d'un autre : d'où il vient, ce qui y est joint, où il travaille.
struct DepartAgent {
    var par = Lancement.Depart.main, q: String? = nil, don: String? = nil, dj: String? = nil, v: Int? = nil, de: Lancement.Origine? = nil, tete: String? = nil, projet: UUID? = nil, ecran = false
}
/// Ce que la page des agents montre.
struct VueAgents: Equatable {
    enum Onglet: CaseIterable { case reglages, lancements, versions }
    var onglet = Onglet.reglages, lan: UUID? = nil, pas: Int? = nil
}
/// Ce qui ne sert que pendant que l'application est ouverte, et ne se montre pas.
@MainActor final class VieAgents {
    /// Un travail confié à une autre discussion, et qui l'attend.
    struct Attendue { let mere: UUID, titre: String, fini: (RenduFille) -> Void }
    var retours: [(fil: UUID, accord: Bool)] = [], attendues: [UUID: Attendue] = [:]
    /// Les commandes en cours de demande, et les discussions où la question se repose quoi qu'il arrive.
    var commandes: [UUID: (c: String, dossier: String)] = [:], force: Set<UUID> = []
    var prLe = Date.distantPast, prEn = false, mailLe = Date.distantPast, mailEn = false, attend = Date.distantPast, pris = false
    /// Les agents dont la boîte n'est plus reliée : c'est dit une fois.
    var sansBoite: Set<UUID> = []
    /// Le schéma ouvert à l'écran (PageFlux.swift).
    let flux = EcranFlux()
}

extension Chantier {
    nonisolated static let interdit = "The person set this agent to never do this. Do not try another way."
    private static var tropTard: String { L("Votre accord n’est pas arrivé à temps : ce lancement s’est arrêté. La commande qui attendait n’a pas été lancée.") }
    /// Une panne qui peut passer toute seule : réseau coupé, serveur surchargé.
    static func passagere(_ e: Error) -> Bool {
        if let r = e as? RefusIA { return [.trop, .surcharge, .muette].contains(r.sorte) || r.statut >= 500 }
        return (e as? URLError).map { $0.code != .cancelled } ?? false
    }

    // MARK: La page des agents

    func ouvrirAgents() { feuilleAgent = nil; vueAgents = VueAgents(); page = .agents }
    func ouvrirAgent(_ a: AgentNeuf) { vueAgents = VueAgents(); page = .agents }
    func ouvrirLancement(_ id: UUID) { vueAgents.lan = id; vueAgents.pas = nil; page = .agents }

    // MARK: Les questions

    /// Le lancement que cette discussion mène : le sien, ou celui de la discussion qui lui a confié un travail.
    private func mene(_ id: UUID?) -> UUID? {
        guard let f = filDe(id) else { return nil }; if f.lan?.vivant == true { return f.id }
        return filDe(f.mere)?.lan?.vivant == true ? f.mere : nil
    }
    func questionIci(_ q: Question) -> Bool {
        guard let f = q.fil else { return false }; if page == .fil(f) { return true }
        guard page == .agents, let l = vueAgents.lan else { return false }; return f == l || filDe(f)?.mere == l
    }
    func questionAilleurs(_ q: Question) -> Bool { page != .agents && mene(q.fil) != nil }
    /// Combien de questions la personne peut lire d'ici.
    var questionsVues: Int { questions.count { !questionAilleurs($0) || questionIci($0) } }
    /// Une carte s'ouvre pendant un lancement : il attend, et le dit, jusqu'à la réponse. Une commande se reposera telle quelle après une fermeture ; le reste, non.
    func attendreLan(_ fil: UUID?, _ quoi: String, _ f: @escaping (Bool) -> Void) -> (Bool) -> Void {
        guard let fil, let m = mene(fil) else { return f }
        let c = m == fil ? vieAgents.commandes[fil] : nil; var i: Int?
        noterLan(m) { i = $0.courante; $0.attendre(i, c?.c ?? quoi, p: c?.dossier, sans: c == nil) }; let pas = i
        return { [weak self] oui in
            guard let self else { return f(oui) }; self.noterLan(m) { $0.repondu(pas) }
            if let autre = self.questions.first(where: { self.mene($0.fil) == m }) { self.noterLan(m) { $0.attendre($0.courante, autre.dit, sans: true) } }
            f(oui)
        }
    }

    // MARK: Ce qui se note

    /// Change un lancement là où il est gardé, et sa ligne chez l'agent.
    func noterLan(_ id: UUID, _ f: (inout Lancement) -> Void) {
        guard var l = filDe(id)?.lan else { return }; f(&l); let x = l; changer(id) { $0.lan = x }
        if let a = l.ag { modifierTache(a) { $0.lancements = LigneLancement.ranger($0.lancements, x.ligne(id)) } }
    }
    func modifierTache(_ id: UUID, _ f: (inout Tache) -> Void) { if let i = donnees.taches?.firstIndex(where: { $0.id == id }) { f(&donnees.taches![i]) } }
    func agent(_ id: UUID?) -> Tache? { id.flatMap { i in donnees.taches?.first { $0.id == i } } }
    /// Éteint ou rallume un agent. Rallumé, il ne rattrape pas ce qui est arrivé entre-temps.
    func activer(_ id: UUID, _ v: Bool) { modifierTache(id) { $0.active = v; if v { $0.prochain = $0.suivant(apres: Date()); $0.surveiller(neuf: true) } }; vieAgents.prLe = .distantPast; vieAgents.mailLe = .distantPast }
    /// Un départ qui n'a pas pu commencer laisse quand même une trace dans la liste de l'agent.
    private func manque(_ t: Tache, _ x: DepartAgent, _ m: String) {
        let l = LigneLancement(c: nil, v: t.v ?? 1, par: x.par, q: x.q, de: Date(), a: Date(), e: .rate, m: m); modifierTache(t.id) { $0.lancements = LigneLancement.ranger($0.lancements, l) }; annonce = L("« \(t.titre) » : \(m)")
    }

    // MARK: Le départ

    /// Un agent lancé par la personne, sans changer son prochain départ : sa discussion s'ouvre.
    func lancerTache(_ t: Tache) { guard !ias.isEmpty else { relier = .anthropic; return }; lancerAgent(t, DepartAgent(ecran: true)) }
    /// Les agents dont l'heure est venue. Un départ manqué part une seule fois.
    func partir(_ d: Date = Date()) {
        guard !ias.isEmpty else { return }
        for t in donnees.taches ?? [] where t.due(d) { modifierTache(t.id) { $0.partie(d) }; lancerAgent(t, DepartAgent(par: .heure)) }
    }
    /// Parti seul, un agent ne prend jamais l'écran de la personne.
    func lancerAgent(_ t: Tache, _ x: DepartAgent) {
        let r = x.v.flatMap { t.version($0) } ?? t.reglages
        if r.flux != nil {
            guard manquesFlux(r).isEmpty else {
                if x.ecran { feuilleAgent = AgentNeuf(t); annonce = L("Il reste un point à compléter avant de lancer ce flux.") } else { manque(t, x, L("Ce flux n’est pas complet.")) }; return
            }
            // Lancé à la main, il prend le dernier mail reçu, ou la pull request ouverte la plus récente.
            if x.ecran, x.don == nil, r.rythme == .mail || r.rythme == .pr {
                Task { do { var y = try await dernier(r); y.ecran = true; y.par = x.par; partirAgent(t, r, y) } catch { annonce = (error as? Atelier.Panne).flatMap { $0.dit.isEmpty ? nil : $0.dit } ?? L("Ce qui fait partir ce flux n’a pas pu être lu. Réessayez dans un instant.") } }; return
            }
        }
        partirAgent(t, r, x)
    }
    private func partirAgent(_ t: Tache, _ r: ReglagesAgent, _ x: DepartAgent) {
        modifierTache(t.id) { $0.dernier = Date() }
        guard let p = projet(x.projet ?? r.projet) else { return manque(t, x, L("Son dépôt n’est plus dans Working Bob.")) }
        if x.projet == nil, r.copie == true, p.sans != true, p.loin == nil, p.copieDe == nil {
            Task { let l = await copies(t.titre, [p], base: nil); if let q = l.l[p.id].flatMap({ adopter($0) }) { commencerLan(t, r, x, q) } else { manque(t, x, L("Son worktree n’a pas pu être créé.")) } }; return
        }
        commencerLan(t, r, x, p.id)
    }
    private func commencerLan(_ t: Tache, _ r: ReglagesAgent, _ x: DepartAgent, _ p: UUID) {
        let nom = t.titre; var f = Fil(projet: p)
        f.tache = t.id; f.classeur = classeur(r.classeur)?.id; f.nom = x.q.map { nom + " · " + $0 } ?? nom; f.cree = Date(); f.modele = r.ia ?? classeur(r.classeur)?.ia; f.rg = r.regles?.propres; if x.don != nil { f.inc = true }
        var l = Lancement(ag: t.id, v: x.v ?? t.v ?? 1, par: x.par, q: x.q); l.id = f.id; l.rg = f.rg; l.suite = x.de
        if let d = r.flux {
            l.fx = FluxParti(n: nom, d: d, don: x.don, tete: x.tete); f.lan = l; f.dernierAppel = Date()
            var m = MessageCode(deMoi: true, texte: x.tete ?? L("Lance le flux « \(nom) ».")); m.don = x.don; m.quand = Date(); f.messages = [m]; donnees.fils.append(f); noterLan(f.id) { _ in }
            menerFlux(f.id); let id = f.id; if x.ecran { ouvrirLancement(id) }; annonce = L("Flux lancé : \(nom)"); return
        }
        f.lan = l; donnees.fils.append(f); noterLan(f.id) { _ in }; envoyer(r.demande, dans: f.id, skill: r.skills?.first, joint: (x.don, x.dj))
        guard occupe(f.id) else { donnees.fils.removeAll { $0.id == f.id }; modifierTache(t.id) { $0.lancements?.removeAll { $0.id == f.id } }; return manque(t, x, L("Aucune IA n’était prête.")) }
        annonce = L("Agent lancé : \(nom)"); if x.ecran { aller(f.id) }
    }

    // MARK: Pendant

    /// Une IA prend la demande.
    func debutLan(_ id: UUID, _ x: IA) { guard let l = filDe(id)?.lan, l.vivant, l.fx == nil else { return }; noterLan(id) { $0.e = .cours; $0.ia = x.nom; $0.cli = x.abo?.rawValue } }
    /// Une étape vue passer (Claude Code, Codex) : on sait quand elle commence, pas si elle a réussi.
    func vuLan(_ id: UUID, _ z: String) {
        guard let l = filDe(id)?.lan, l.vivant else { return }; let m = z.split(separator: " ", maxSplits: 1).map(String.init), a = m.first ?? "", b = m.count > 1 ? m[1] : ""
        let genres = ["Read": "lu", "Grep": "cherche", "Glob": "cherche", "WebSearch": "cherche", "Edit": "ecrit", "Write": "ecrit", "MultiEdit": "ecrit", "add": "ecrit", "update": "ecrit", "delete": "retire", "Bash": "lance", "WebFetch": "page", "Task": "confie", "Skill": "lu"]
        let k = genres[a], codex = l.cli == Abonnement.codex.rawValue
        noterLan(id) { if let i = $0.courante { $0.fermer(i, su: false) }; if let k { $0.ouvrir(k, b) } else { $0.ouvrir(codex ? "lance" : "app", z) } }
    }
    /// Ce qu'un outil fait, et sur quoi. `lit` : il ne change rien, il peut repartir tout seul. Rien : ce n'est pas une étape.
    private func genreEtape(_ n: String, _ a: J) -> (k: String, n: String, lit: Bool)? {
        let t = { (c: String) in a[c]?.string ?? "" }
        switch n {
        case "lister": return ("liste", t("texte"), true); case "lire": return ("lu", t("chemin"), true); case "chercher": return ("cherche", t("texte"), true); case "chercher_sens": return ("cherche", t("question"), true)
        case "documentation", "classeur_fichier": return ("lu", t("nom"), true); case "modifier", "ecrire": return ("ecrit", t("chemin"), false); case "retirer": return ("retire", t("chemin"), false); case "lancer": return ("lance", t("commande"), false)
        case "confier": return ("confie", (a["travaux"]?.array ?? []).compactMap { $0["titre"]?.string }.joined(separator: ", "), false); case "competence": return nil
        case "cles_liste", "cle_demander", "applications", "application_proposer": return nil
        case "lancer_avec_cles": return ("lance", t("commande"), false); case "cle_appeler": return ("app", URL(string: t("adresse"))?.host() ?? "", ["GET", "HEAD", ""].contains(t("methode").uppercased()))
        case "application_utiliser": return ("app", t("application") + " : " + t("outil"), false)
        case "regarder_page", "page_ouvrir", "page_lire", "page_cliquer", "page_ecrire", "page_photo": return ("page", t("adresse"), false); case "appareil_lire", "appareil_geste": return ("page", L("Téléphone"), false)
        default:
            if n.hasPrefix("discussion") { return ("fil", "", false) }
            guard let y = serveurs.prets.first(where: { $0.nom == n }) else { return ("app", n, false) }; return ("app", "\(y.s.nom) : \(y.o.nom)", y.o.lecture == true)
        }
    }
    /// Une étape faite par Working Bob pour l'IA. Une panne de passage repart deux fois au plus ; une étape qui a raté trois fois de suite ne repart plus, et l'IA doit le dire.
    func etapeLan(_ id: UUID, _ n: String, _ a: J, _ faire: @escaping () async throws -> String) async throws -> String {
        guard let l = filDe(id)?.lan, l.vivant, let g = genreEtape(n, a) else { return try await faire() }
        if l.epuisee(g.k, g.n) { return "This step already failed three times in this run: the app does not start it again. Tell the person what failed and stop there." }
        let lit = g.lit
        return try await Lancement.mener(g.k, g.n, modifier: { f in self.noterLan(id, f) }, rate: { r in r.hasPrefix("The person refused") || r.range(of: #"^(Warning.*\n)?Exit code (?!0\n)"#, options: .regularExpression) != nil },
                                         repart: { e in lit && Self.passagere(e) }, pause: { i in try await Task.sleep(for: .seconds(i * 2)) }, faire: faire)
    }

    // MARK: La fin

    /// Une réponse vient de finir, pour de bon.
    func finiLan(_ id: UUID, _ k: Cours, coupe: Bool) {
        guard let f = filDe(id), let l = f.lan, l.vivant, l.fx == nil else { return }
        let r = f.messages.last.flatMap { $0.deMoi ? nil : $0 }, ouverte = l.courante, debut = ouverte.flatMap { l.pas($0)?.de } ?? l.et.last?.a ?? l.de
        if let i = ouverte { noterLan(id) { if $0.cli != nil, !coupe { $0.fermer(i, su: false) } else { $0.fermer(i, coupee: true) } } }
        if l.tard == true {
            let dit = Self.tropTard; noterLan(id) { $0.tard = nil; $0.finir(.tard, dit) }
            changer(id) { f in if let i = f.messages.indices.last, !f.messages[i].deMoi { f.messages[i].texte = dit; f.messages[i].panne = true; f.messages[i].coupee = nil } }; return
        }
        let panne = r?.coupee.flatMap { $0.isEmpty ? nil : $0 }, rate = r == nil || r?.panne == true || panne != nil, texte = panne ?? r?.texte ?? ""
        noterLan(id) { let i = $0.ouvrir("reponse", "", debut); $0.fermer(i, r: texte, rate: rate && !coupe, coupee: coupe) }
        if coupe { return noterLan(id) { $0.finir(.stop) } }
        guard rate else {
            let x = filDe(id)?.lan.flatMap { l in l.et.first { $0.e == .rate && $0.k != "reponse" && l.epuisee($0.k, $0.n) } }
            return noterLan(id) { if let x { $0.finir(.rate, L("« \(x.n) » a raté trois fois de suite.")) } else { $0.finir(.ok) } }
        }
        let n = (l.rr ?? 0) + 1
        if k.passe, n <= Lancement.reparts, let m = r {
            noterLan(id) { $0.rr = n }; changer(id) { f in if let i = f.messages.indices.last { f.messages[i].texte += " " + L("Bob réessaie dans un instant.") } }
            Task {
                try? await Task.sleep(for: .seconds(n * 5)); guard let f = filDe(id), f.lan?.vivant == true, f.lan?.rr == n, !occupe(id) else { return }
                if f.messages.last?.id == m.id { changer(id) { $0.messages.removeLast() } }; relancerLan(id)
            }
            return
        }
        noterLan(id) { $0.finir(.rate, texte) }
    }
    /// Le lancement continue dans la même discussion : l'IA apprend ce qui a déjà été fait.
    private func relancerLan(_ id: UUID) {
        guard let f = filDe(id), let l = f.lan, l.vivant, !occupe(id) else { return }; if l.fx != nil { return menerFlux(id) }
        let dj = Lancement.dejaFait(l.et), deja = dj.isEmpty ? nil : dj
        guard let m = f.messages.last, m.deMoi else { return envoyer(L("Reprise de ce lancement."), dans: id, joint: (f.messages.first { $0.deMoi }?.don, deja)) }
        changer(id) { $0.messages.removeLast() }; envoyer(m.texte, piece: m.piece, nomPiece: m.nomPiece, images: (m.images ?? []).compactMap(Images.lire), dans: id, skill: m.skill, joint: (m.don, deja ?? m.dj)); Images.jeter(m.images ?? [])
    }
    func clore(_ id: UUID, _ e: Lancement.Etat, _ dit: String) {
        noterLan(id) { $0.finir(e, dit) }; var m = MessageCode(deMoi: false, texte: dit); m.panne = true; m.quand = Date(); changer(id) { $0.messages.append(m); $0.travaille = nil; $0.neuf = true }
    }

    // MARK: La reprise, à l'ouverture

    /// L'application s'est fermée pendant des lancements : chacun reprend, repose sa question, ou dit pourquoi il s'arrête.
    func auRetour() {
        for f in donnees.fils where f.lan?.vivant == true && !occupe(f.id) {
            var k = Lancement.Retour.rien; noterLan(f.id) { k = $0.rouvrir(); $0.fx?.vif = nil }
            switch k {
            case .rien: break
            case .tard: clore(f.id, .tard, Self.tropTard)
            case .vieux: clore(f.id, .rate, L("L’application s’est fermée plusieurs fois pendant ce lancement : il s’est arrêté. Relancez-le quand vous voulez."))
            case .suite: vieAgents.retours.append((f.id, false)); case .accord: vieAgents.retours.append((f.id, true))
            }
        }
    }
    /// La question est reposée par l'ordinateur, toujours, même si l'accès de la personne a changé. Rien ne part avant sa réponse.
    private func reposer(_ id: UUID) {
        guard let a = filDe(id)?.lan?.acc, let p = a.p else { return relancerLan(id) }
        let k = Cours(); cours[id] = k; vieAgents.force.insert(id)
        k.tache = Task {
            var arret = false
            do { _ = try await etapeLan(id, "lancer", ["commande": .texte(a.q)]) { try await self.relancee(a.q, p, id) } } catch { arret = Task.isCancelled }
            vieAgents.force.remove(id); cours[id] = nil; guard let l = filDe(id)?.lan, l.vivant else { return }
            if l.tard == true { noterLan(id) { $0.tard = nil }; return clore(id, .tard, Self.tropTard) }; if arret || Task.isCancelled { return clore(id, .stop, L("Lancement arrêté.")) }
            noterLan(id) { $0.repondu(nil) }; relancerLan(id)
        }
    }
    private func relancee(_ c: String, _ p: String, _ id: UUID) async throws -> String {
        guard let s = try await lancer(c, dossier: p, deBob: true, fil: id) else { return "The person refused this command. Do not ask again." }
        return "Exit code " + (s.fin.map { String($0) } ?? "unknown, still running") + "\n" + String(s.t.suffix(20000))
    }
    /// Repart d'une étape, dans une discussion neuve : l'IA apprend ce qui a été fait avant, les fichiers restent comme ils sont.
    func reprendreLan(_ id: UUID, _ i: Int) {
        guard let f = filDe(id), let l = f.lan, let t = agent(l.ag) else { return }; let dj = Lancement.dejaFait(l.avant(i)), p = l.pas(i)
        lancerAgent(t, DepartAgent(par: .suite, q: l.q, don: f.messages.first { $0.deMoi }?.don, dj: dj.isEmpty ? nil : dj, v: l.v, de: .init(c: id, n: p?.n ?? "", k: p?.k), projet: f.projet, ecran: true))
    }
    /// Le même départ, avec les réglages d'aujourd'hui.
    func relanceLan(_ id: UUID) {
        guard let f = filDe(id), let l = f.lan, let t = agent(l.ag) else { return }; let sans = projet(t.projet)?.sans == true
        lancerAgent(t, DepartAgent(q: l.q, don: f.messages.first { $0.deMoi }?.don, tete: l.fx?.tete, projet: sans ? f.projet : nil, ecran: true))
    }

    // MARK: Quand une pull request s'ouvre, quand un mail arrive

    private func duMail(_ m: MailArrive) -> DepartAgent { DepartAgent(par: .mail, q: m.ob.isEmpty ? m.de : m.ob, don: FluxAgent.donneeMail(m), tete: L("Mail de \(m.de)") + "\n" + L("Objet : \(m.ob)")) }
    func duPr(_ r: ReglagesAgent, _ n: Int) async throws -> (x: DepartAgent, ouverte: Bool) {
        let d = r.depot ?? "", x = try await github.client().demande(d, n); var y = DepartAgent(par: .pr, q: L("Pull request \(String(n))"), don: Tache.donneePr(d, x))
        if projet(r.projet)?.sans == true { y.projet = await github.loin(d, x.vers, muet: true)?.id }; return (y, x.sujet.ouvert)
    }
    private func dernier(_ r: ReglagesAgent) async throws -> DepartAgent {
        if r.rythme == .mail {
            guard let j = await serveurs.jeton(.gmail) else { throw Atelier.Panne("relier", L("Reliez de nouveau Gmail, puis relancez ce flux.")) }
            guard let m = try await Google.dernierMail(mots: r.mots ?? "", jeton: j, envoyer: serveurs.envoi) else { throw Atelier.Panne("rien", L("Aucun mail ne correspond pour l’instant.")) }; return duMail(m)
        }
        guard let n = try await github.client().ouvertes(r.depot ?? "").map({ $0.n }).max() else { throw Atelier.Panne("rien", L("Aucune pull request n’est ouverte dans ce dépôt.")) }; return try await duPr(r, n).x
    }
    private func voirPr() {
        let l = (donnees.taches ?? []).filter { $0.active && $0.rythme == .pr && $0.depot?.isEmpty == false }, v = vieAgents
        guard !l.isEmpty, !v.prEn, github.relie, Date().timeIntervalSince(v.prLe) >= 120 else { return }; v.prEn = true; v.prLe = Date()
        Task {
            defer { v.prEn = false }
            for d in Set(l.compactMap(\.depot)) {
                guard let pr = try? await github.client().ouvertes(d) else { continue }
                // Retenu avant le départ : jamais deux fois la même.
                for t in l where t.depot == d { modifierTache(t.id) { guard $0.active, $0.depot == d else { return }; let r = $0.nouvelles(pr), file = Array((($0.prFile ?? []) + r.l).suffix(30)); $0.prVue = max(r.vue, r.l.max() ?? 0); $0.prFile = file.isEmpty ? nil : file } }
            }
        }
    }
    private func voirMails() {
        let l = (donnees.taches ?? []).filter { $0.active && $0.rythme == .mail && $0.flux != nil }, v = vieAgents
        guard !l.isEmpty, !v.mailEn, Date().timeIntervalSince(v.mailLe) >= 120 else { return }
        v.mailEn = true; let envoi = serveurs.envoi
        Task {
            defer { v.mailEn = false }
            guard let j = await serveurs.jeton(.gmail) else {
                for t in l where v.sansBoite.insert(t.id).inserted { annonce = L("« \(t.titre) » ne reçoit plus les mails : reliez de nouveau l’application."); Alerte.commune.dire(L("Bob a besoin de vous"), annonce ?? "", nil) }; return
            }
            v.mailLe = Date(); v.sansBoite = []
            for t in l {
                let depuis = t.suiviDepuis ?? Date(); if t.suiviDepuis == nil { modifierTache(t.id) { $0.suiviDepuis = depuis } }
                guard let m = try? await Google.arrives(depuis, mots: t.mots ?? "", vus: Set(t.mailsVus ?? []), jeton: j, envoyer: envoi) else { continue }
                // Retenus avant le départ : jamais deux fois le même.
                modifierTache(t.id) { guard $0.active, $0.rythme == .mail else { return }; let n = $0.mailsNeufs(m); guard !n.isEmpty else { return }; $0.mailsFile = Array((($0.mailsFile ?? []) + n).suffix(30)); $0.mailsVus = Array((($0.mailsVus ?? []) + n.map(\.id)).suffix(200)) }
            }
        }
    }
    private func partirPr(_ t: Tache, _ n: Int) async {
        do {
            let r = try await duPr(t.reglages, n); modifierTache(t.id) { let l = ($0.prFile ?? []).filter { $0 != n }; $0.prFile = l.isEmpty ? nil : l }
            if r.ouverte, let t = agent(t.id), t.active { lancerAgent(t, r.x) }
        } catch {
            if (error as? Atelier.Panne)?.code == "absent" { modifierTache(t.id) { let l = ($0.prFile ?? []).filter { $0 != n }; $0.prFile = l.isEmpty ? nil : l } }; vieAgents.attend = Date().addingTimeInterval(120)
        }
    }

    // MARK: Toutes les quelques secondes

    /// Bob est-il libre pour un départ qui n'a pas été demandé à l'instant ? Un lancement qui attend la personne, ou son heure, n'occupe personne.
    private var libre: Bool { cours.keys.allSatisfy { id in let l = mene(id).flatMap { filDe($0)?.lan }; return l?.e == .attend || l?.dodo != nil } }
    func tourAgents(_ d: Date = Date()) {
        for f in donnees.fils where f.lan?.tropTard(d) == true && occupe(f.id) && f.lan?.tard != true { noterLan(f.id) { $0.tard = true }; arreter(f.id) }
        let v = vieAgents; guard !ias.isEmpty, !v.pris else { return }
        for x in v.retours where x.accord { reposer(x.fil) }; v.retours.removeAll { $0.accord }
        if !v.retours.isEmpty, libre { let x = v.retours.removeFirst(); return relancerLan(x.fil) }
        partir(d); voirPr(); voirMails(); guard d > v.attend, libre else { return }; let l = (donnees.taches ?? []).filter(\.active)
        if let t = l.first(where: { $0.rythme == .pr && $0.prFile?.isEmpty == false }), let n = t.prFile?.first { v.pris = true; Task { await partirPr(t, n); v.pris = false }; return }
        if let t = l.first(where: { $0.rythme == .mail && $0.mailsFile?.isEmpty == false }), let m = t.mailsFile?.first {
            modifierTache(t.id) { let l = ($0.mailsFile ?? []).filter { $0.id != m.id }; $0.mailsFile = l.isEmpty ? nil : l }; lancerAgent(t, duMail(m))
        }
    }

    // MARK: Ce que la personne vient de relire

    /// Cette action n'envoie-t-elle que le texte accepté à l'instant ? Alors elle part une fois sans redemander. Jamais pour effacer, ni pour de l'argent.
    func accepte(_ id: UUID, _ outil: String, _ a: J) -> Bool {
        guard let ok = filDe(id)?.okLu, !FluxAgent.seRedemande(outil), FluxAgent.couvert(a, ok) else { return false }; changer(id) { $0.okLu = nil }; return true
    }
}
#endif
