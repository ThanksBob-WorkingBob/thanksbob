import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// Ce qui porte une demande jusqu'à GitHub et rend la réponse avec son code. Les essais et l'exemple en donnent un faux.
public typealias Porteur = @Sendable (URLRequest) async throws -> (Data, Int)

public enum PanneGitHub: Error, Equatable, Sendable {
    /// La clé manque, est refusée ou a expiré.
    case cle
    /// La clé n'a pas ce droit sur ce projet.
    case droit
    case introuvable
    /// GitHub dit non et dit pourquoi : conflit, fusion interdite…
    case refus(String)
    case limite
    case reseau
}

/// Le téléphone parle directement à GitHub, sans serveur à nous. Seule la clé de la personne ouvre ses projets.
public struct GitHub: Sendable {
    public static let adresse = "https://api.github.com"
    /// La page de GitHub où la personne choisit ses projets et obtient sa clé, déjà remplie.
    public static let pageCle = "https://github.com/settings/personal-access-tokens/new?name=Working+Bob&expires_in=366&contents=write&pull_requests=write&issues=write&actions=write"

    public var cle: String
    public var porteur: Porteur
    public init(cle: String, porteur: @escaping Porteur = GitHub.internet) { self.cle = cle; self.porteur = porteur }

    private static let session: URLSession = {
        let c = URLSessionConfiguration.ephemeral
        c.timeoutIntervalForRequest = 20; c.requestCachePolicy = .reloadIgnoringLocalCacheData
        return URLSession(configuration: c)
    }()
    public static let internet: Porteur = { r in
        do {
            let (d, h) = try await GitHub.session.data(for: r)
            return (d, (h as? HTTPURLResponse)?.statusCode ?? 0)
        } catch {
            if error is CancellationError || (error as? URLError)?.code == .cancelled { throw CancellationError() }
            throw PanneGitHub.reseau
        }
    }
    static let lecteur: JSONDecoder = { let d = JSONDecoder(); d.keyDecodingStrategy = .convertFromSnakeCase; d.dateDecodingStrategy = .iso8601; return d }()

    // MARK: Demandes

    @discardableResult
    func brut(_ methode: String, _ chemin: String, _ q: [(String, String)] = [], corps: [String: String]? = nil) async throws -> Data {
        guard !cle.isEmpty else { throw PanneGitHub.cle }
        var c = URLComponents(string: Self.adresse + chemin)
        if !q.isEmpty { c?.queryItems = q.map { URLQueryItem(name: $0.0, value: $0.1) } }
        guard let u = c?.url else { throw PanneGitHub.introuvable }
        var r = URLRequest(url: u)
        r.httpMethod = methode
        r.setValue("application/vnd.github+json", forHTTPHeaderField: "Accept")
        r.setValue("Bearer " + cle, forHTTPHeaderField: "Authorization")
        r.setValue("2022-11-28", forHTTPHeaderField: "X-GitHub-Api-Version")
        if let corps { r.httpBody = try JSONEncoder().encode(corps); r.setValue("application/json", forHTTPHeaderField: "Content-Type") }
        let (d, code) = try await porteur(r)
        switch code {
        case 200..<300: return d
        case 401: throw PanneGitHub.cle
        case 404, 410: throw PanneGitHub.introuvable
        case 403, 429:
            let dit = Self.message(d).lowercased()
            throw code == 429 || dit.contains("rate limit") ? PanneGitHub.limite : PanneGitHub.droit
        case 405, 409, 422: throw PanneGitHub.refus(Self.message(d))
        default: throw PanneGitHub.reseau
        }
    }
    static func message(_ d: Data) -> String { (try? lecteur.decode(Dit.self, from: d))?.message ?? "" }
    func lire<T: Decodable>(_ chemin: String, _ q: [(String, String)] = []) async throws -> T {
        let d = try await brut("GET", chemin, q)
        do { return try Self.lecteur.decode(T.self, from: d) } catch { throw PanneGitHub.reseau }
    }

    // MARK: Lire

    /// Vérifie la clé. Rend le nom du compte.
    public func compte() async throws -> String { let c: RCompte = try await lire("/user"); return c.login }

    /// Les projets que la clé ouvre, le dernier modifié en premier.
    public func depots() async throws -> [ProjetSuivi] {
        var l: [ProjetSuivi] = []
        for page in 1...3 {
            let p: [RDepot] = try await lire("/user/repos", [("sort", "pushed"), ("per_page", "100"), ("page", String(page))])
            l += p.map { ProjetSuivi(nom: $0.fullName, branche: $0.defaultBranch, prive: $0.private) }
            if p.count < 100 { break }
        }
        return l
    }

    /// Les essais lancés pour un commit ou pour une branche : le dernier passage de chacun.
    public func essais(_ projet: String, tete: String? = nil, branche: String? = nil) async throws -> [Lancer] {
        var q = [("per_page", "40")]
        if let tete { q.append(("head_sha", tete)) }
        if let branche { q.append(("branch", branche)) }
        let r: RLancers
        // Sans le droit « Actions », ou sans essais dans le projet : la suite marche quand même.
        do { r = try await lire("/repos/\(projet)/actions/runs", q) } catch PanneGitHub.droit { return [] } catch PanneGitHub.introuvable { return [] }
        // Sur une branche, seuls comptent les essais de son dernier commit.
        let dernier = tete ?? r.workflowRuns.first?.headSha
        var vus = Set<Int>()
        return r.workflowRuns.filter { $0.headSha == dernier && vus.insert($0.workflowId).inserted }
            .map { Lancer(id: $0.id, nom: $0.name ?? "", etat: Essais.lu(etat: $0.status, fin: $0.conclusion), quand: $0.updatedAt) }
            .sorted { $0.nom < $1.nom }
    }

    /// Les travaux d'un projet : ses pull requests ouvertes, celles qui viennent de finir, et les tickets que la personne a confiés.
    public func travaux(_ p: ProjetSuivi, de compte: String, depuis: Date) async throws -> [Travail] {
        async let ouvertes: [RDemande] = lire("/repos/\(p.nom)/pulls", [("state", "open"), ("sort", "updated"), ("direction", "desc"), ("per_page", "30")])
        async let fermees: [RDemande] = lire("/repos/\(p.nom)/pulls", [("state", "closed"), ("sort", "updated"), ("direction", "desc"), ("per_page", "15")])
        var tickets: [RTicket] = []
        // Un projet peut ne pas avoir de tickets : GitHub répond alors « introuvable ».
        do { tickets = try await lire("/repos/\(p.nom)/issues", [("creator", compte), ("state", "all"), ("sort", "updated"), ("direction", "desc"), ("per_page", "30")]) } catch PanneGitHub.introuvable {}
        var l = try await ouvertes.map { $0.travail(p.nom) }
        l = try await completer(l)
        l += try await fermees.map { $0.travail(p.nom) }.filter { ($0.fin ?? $0.maj) >= depuis }
        l += tickets.filter { $0.pullRequest == nil }.map { $0.travail(p.nom) }.filter { $0.ouvert || ($0.fin ?? $0.maj) >= depuis }
        return l
    }
    /// Pour chaque pull request ouverte : ses essais, et si elle peut être fusionnée.
    func completer(_ l: [Travail]) async throws -> [Travail] {
        try await withThrowingTaskGroup(of: (Int, Travail).self) { g in
            for (i, t) in l.enumerated() {
                guard i < 15, t.sorte == .demande, t.ouvert else { continue }
                g.addTask {
                    var t = t
                    if let tete = t.tete { t.lancers = try await essais(t.projet, tete: tete) }
                    if !t.brouillon { let d: RDemande = try await lire("/repos/\(t.projet)/pulls/\(t.numero)"); t.conflit = d.mergeable == false }
                    return (i, t)
                }
            }
            var r = l
            for try await (i, t) in g { r[i] = t }
            return r
        }
    }

    /// Tous les projets d'un coup. Un projet supprimé ou sorti de la clé est rendu à part : les autres restent à jour.
    public func tout(_ projets: [ProjetSuivi], de compte: String, depuis: Date) async throws -> (travaux: [Travail], branches: [String: Essais], perdus: [String]) {
        try await withThrowingTaskGroup(of: (String, [Travail]?, Essais).self) { g in
            for p in projets {
                g.addTask {
                    do {
                        async let e = essais(p.nom, branche: p.branche)
                        let t: [Travail]? = try await self.travaux(p, de: compte, depuis: depuis)
                        let bilan = try await Essais.bilan(e)
                        return (p.nom, t, bilan)
                    } catch PanneGitHub.introuvable { return (p.nom, nil, Essais.aucun) }
                }
            }
            var trouves: [Travail] = [], branches: [String: Essais] = [:], perdus: [String] = []
            for try await (nom, t, e) in g { if let t { trouves += t; branches[nom] = e } else { perdus.append(nom) } }
            return (travaux: trouves, branches: branches, perdus: perdus.sorted())
        }
    }

    /// Tous les tickets ouverts d'un projet, pour sa page.
    public func tickets(_ projet: String) async throws -> [Travail] {
        do {
            let l: [RTicket] = try await lire("/repos/\(projet)/issues", [("state", "open"), ("sort", "updated"), ("direction", "desc"), ("per_page", "40")])
            return l.filter { $0.pullRequest == nil }.map { $0.travail(projet) }
        } catch PanneGitHub.introuvable { return [] }
    }

    public func detail(_ t: Travail) async throws -> Detail {
        async let avis: [RCommentaire] = lire("/repos/\(t.projet)/issues/\(t.numero)/comments", [("per_page", "100")])
        var d: Detail
        if t.sorte == .ticket {
            let k: RTicket = try await lire("/repos/\(t.projet)/issues/\(t.numero)")
            d = Detail(travail: k.travail(t.projet), texte: k.body ?? "")
        } else {
            async let fichiers: [RFichier] = lire("/repos/\(t.projet)/pulls/\(t.numero)/files", [("per_page", "60")])
            let r: RDemande = try await lire("/repos/\(t.projet)/pulls/\(t.numero)")
            var x = r.travail(t.projet)
            x.conflit = r.mergeable == false
            if x.ouvert, let tete = x.tete { x.lancers = try await essais(t.projet, tete: tete) } else { x.lancers = t.lancers }
            d = Detail(travail: x, texte: r.body ?? "", ajouts: r.additions ?? 0, retraits: r.deletions ?? 0, fichiersChanges: r.changedFiles ?? 0)
            d.fichiers = try await fichiers.map { f in
                let (lignes, coupe) = LigneDiff.lire(f.patch)
                let sorte: Fichier.Sorte = f.status == "added" ? .ajoute : f.status == "removed" ? .retire : f.status == "renamed" ? .renomme : .change
                return Fichier(nom: f.filename, sorte: sorte, ajouts: f.additions, retraits: f.deletions, lignes: lignes, coupe: coupe)
            }
        }
        d.commentaires = try await avis.suffix(30).map { Commentaire(id: $0.id, auteur: $0.user?.login ?? "", texte: $0.body ?? "", quand: $0.createdAt) }
        return d
    }

    // MARK: Décider, confier

    /// Fusionne ce qui a été relu : si la branche a bougé depuis, GitHub refuse.
    public func fusionner(_ t: Travail) async throws {
        let d: RDepot = try await lire("/repos/\(t.projet)")
        var corps = ["merge_method": d.allowSquashMerge != false ? "squash" : d.allowMergeCommit != false ? "merge" : "rebase"]
        if let tete = t.tete { corps["sha"] = tete }
        try await brut("PUT", "/repos/\(t.projet)/pulls/\(t.numero)/merge", corps: corps)
    }
    /// Ferme une pull request sans la fusionner, ou termine un ticket. `ouvert` : le rouvre.
    public func fermer(_ t: Travail, ouvert: Bool = false) async throws {
        try await brut("PATCH", "/repos/\(t.projet)/\(t.sorte == .demande ? "pulls" : "issues")/\(t.numero)", corps: ["state": ouvert ? "open" : "closed"])
    }
    public func commenter(_ t: Travail, _ texte: String) async throws {
        try await brut("POST", "/repos/\(t.projet)/issues/\(t.numero)/comments", corps: ["body": texte])
    }
    /// Arrête les essais qui tournent.
    public func arreter(_ t: Travail) async throws {
        for l in t.lancers where l.etat == .enCours {
            // Déjà fini entre-temps : rien à arrêter.
            do { try await brut("POST", "/repos/\(t.projet)/actions/runs/\(l.id)/cancel") } catch PanneGitHub.refus(_) {}
        }
    }
    /// Relance ce qui a raté ou a été arrêté.
    public func relancer(_ t: Travail) async throws {
        for l in t.lancers where l.etat == .rates || l.etat == .arretes { try await brut("POST", "/repos/\(t.projet)/actions/runs/\(l.id)/rerun-failed-jobs") }
    }
    /// Écrit la demande dans le projet, sous la forme d'un ticket.
    public func confier(_ texte: String, a projet: String) async throws -> Travail {
        let (titre, suite) = Demande.couper(texte)
        let d = try await brut("POST", "/repos/\(projet)/issues", corps: suite.isEmpty ? ["title": titre] : ["title": titre, "body": suite])
        guard let k = try? Self.lecteur.decode(RTicket.self, from: d) else { throw PanneGitHub.reseau }
        return k.travail(projet)
    }
}

// MARK: Ce que GitHub répond

struct Dit: Decodable { let message: String? }
struct RCompte: Decodable { let login: String }
struct RDepot: Decodable { let fullName: String, `private`: Bool, defaultBranch: String, allowSquashMerge: Bool?, allowMergeCommit: Bool? }
struct RAuteur: Decodable { let login: String }
struct RBranche: Decodable { let ref: String, sha: String? }
struct RDemande: Decodable {
    let number: Int, title: String, state: String, draft: Bool?, mergedAt: Date?, closedAt: Date?, updatedAt: Date, htmlUrl: String, user: RAuteur?, head: RBranche, base: RBranche, body: String?
    // Sur la page d'une seule pull request.
    let mergeable: Bool?, additions: Int?, deletions: Int?, changedFiles: Int?
    func travail(_ projet: String) -> Travail {
        Travail(projet: projet, numero: number, sorte: .demande, titre: title, auteur: user?.login ?? "", ouvert: state == "open", brouillon: draft == true, fusionne: mergedAt != nil, maj: updatedAt, fin: mergedAt ?? closedAt, adresse: htmlUrl, branche: head.ref, base: base.ref, tete: head.sha)
    }
}
struct RLien: Decodable { let url: String? }
struct RTicket: Decodable {
    let number: Int, title: String, state: String, closedAt: Date?, updatedAt: Date, htmlUrl: String, user: RAuteur?, body: String?, pullRequest: RLien?
    func travail(_ projet: String) -> Travail {
        Travail(projet: projet, numero: number, sorte: .ticket, titre: title, auteur: user?.login ?? "", ouvert: state == "open", maj: updatedAt, fin: closedAt, adresse: htmlUrl)
    }
}
struct RLancers: Decodable { let workflowRuns: [RLancer] }
struct RLancer: Decodable { let id: Int, name: String?, workflowId: Int, status: String?, conclusion: String?, headSha: String, updatedAt: Date }
struct RFichier: Decodable { let filename: String, status: String, additions: Int, deletions: Int, patch: String? }
struct RCommentaire: Decodable { let id: Int, user: RAuteur?, body: String?, createdAt: Date }
