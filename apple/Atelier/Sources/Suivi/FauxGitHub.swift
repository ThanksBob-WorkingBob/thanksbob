import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// Un faux GitHub, en mémoire. Il répond comme le vrai aux demandes du téléphone et retient ce qu'on lui fait : fusionner, fermer, commenter, confier.
/// Il sert aux essais, et à l'exemple que l'on peut voir sans compte : le même code tourne dans les deux cas.
public final class FauxGitHub: @unchecked Sendable {
    struct Avis { var id: Int, auteur: String, texte: String, quand: Date }
    struct Tirage { var n: Int, titre: String, texte: String, auteur: String, branche: String, tete: String, ouvert: Bool, brouillon: Bool, fusionne: Bool, conflit: Bool, maj: Date, fin: Date?, fichiers: [(nom: String, patch: String)], avis: [Avis] }
    struct Billet { var n: Int, titre: String, texte: String, auteur: String, ouvert: Bool, maj: Date, fin: Date?, avis: [Avis] }
    struct Passage { var id: Int, nom: String, flux: Int, tete: String, branche: String, etat: Essais, maj: Date, echeance: Date? }
    struct Depot { var nom: String, prive: Bool, branche: String, numero = 0, tirages: [Tirage] = [], billets: [Billet] = [], passages: [Passage] = [] }

    public static let cle = "exemple"
    public let compte: String
    /// Ce qui a été demandé, dans l'ordre : « GET /user ».
    public private(set) var journal: [String] = []
    /// Pour les essais : ce code est rendu à toutes les demandes.
    public var panne: Int?
    private let verrou = NSLock()
    private var depots: [Depot] = []
    private var suivant = 1000

    public init(compte: String = "vous") { self.compte = compte }
    public var porteur: Porteur { { [self] r in repondre(r) } }
    public var github: GitHub { GitHub(cle: Self.cle, porteur: porteur) }

    // MARK: Ce qu'on y met

    private func sur<T>(_ projet: String, _ f: (inout Depot) -> T) -> T {
        verrou.lock(); defer { verrou.unlock() }
        if let i = depots.firstIndex(where: { $0.nom == projet }) { return f(&depots[i]) }
        depots.append(Depot(nom: projet, prive: false, branche: "main"))
        return f(&depots[depots.count - 1])
    }
    private func numero() -> Int { suivant += 1; return suivant }
    private func passages(_ essais: [(String, Essais)], tete: String, branche: String, duree: TimeInterval?, ilYA: TimeInterval) -> [Passage] {
        essais.enumerated().map { i, e in Passage(id: numero(), nom: e.0, flux: i + 1, tete: tete, branche: branche, etat: e.1, maj: Date().addingTimeInterval(-ilYA), echeance: e.1 == .enCours ? duree.map { Date().addingTimeInterval($0) } : nil) }
    }

    public func projet(_ nom: String, prive: Bool = false, branche: String = "main") { sur(nom) { $0.prive = prive; $0.branche = branche } }

    /// Une pull request. `ilYA` : secondes depuis son dernier changement. `duree` : les essais en cours réussissent après ce temps.
    @discardableResult
    public func demande(_ projet: String, _ titre: String, texte: String = "", auteur: String = "bob", branche: String = "bob/travail", brouillon: Bool = false, conflit: Bool = false, fusionnee: Bool = false, fermee: Bool = false, ilYA: TimeInterval = 0, essais: [(String, Essais)] = [], duree: TimeInterval? = nil, fichiers: [(String, String)] = [], avis: [(String, String)] = []) -> Int {
        sur(projet) { d in
            d.numero += 1
            let tete = "tete\(d.numero)", quand = Date().addingTimeInterval(-ilYA)
            d.tirages.append(Tirage(n: d.numero, titre: titre, texte: texte, auteur: auteur, branche: branche, tete: tete, ouvert: !(fusionnee || fermee), brouillon: brouillon, fusionne: fusionnee, conflit: conflit, maj: quand, fin: fusionnee || fermee ? quand : nil, fichiers: fichiers.map { (nom: $0.0, patch: $0.1) }, avis: avis.map { Avis(id: numero(), auteur: $0.0, texte: $0.1, quand: quand) }))
            d.passages += passages(essais, tete: tete, branche: branche, duree: duree, ilYA: ilYA)
            return d.numero
        }
    }
    @discardableResult
    public func ticket(_ projet: String, _ titre: String, texte: String = "", auteur: String? = nil, ferme: Bool = false, ilYA: TimeInterval = 0, avis: [(String, String)] = []) -> Int {
        sur(projet) { d in
            d.numero += 1
            let quand = Date().addingTimeInterval(-ilYA)
            d.billets.append(Billet(n: d.numero, titre: titre, texte: texte, auteur: auteur ?? compte, ouvert: !ferme, maj: quand, fin: ferme ? quand : nil, avis: avis.map { Avis(id: numero(), auteur: $0.0, texte: $0.1, quand: quand) }))
            return d.numero
        }
    }
    /// Les essais de la branche principale.
    public func essais(_ projet: String, _ essais: [(String, Essais)], ilYA: TimeInterval = 0) {
        sur(projet) { d in d.passages.removeAll { $0.tete == "principale" }; d.passages += passages(essais, tete: "principale", branche: d.branche, duree: nil, ilYA: ilYA) }
    }
    /// Ce qui se passe ailleurs pendant que le téléphone ne regarde pas.
    public func finir(_ projet: String, _ n: Int, essais: Essais) { sur(projet) { d in for i in d.passages.indices where d.passages[i].tete == "tete\(n)" { d.passages[i].etat = essais; d.passages[i].echeance = nil } } }
    public func fusionner(_ projet: String, _ n: Int) { sur(projet) { d in for i in d.tirages.indices where d.tirages[i].n == n { d.tirages[i].ouvert = false; d.tirages[i].fusionne = true; d.tirages[i].fin = Date(); d.tirages[i].maj = Date() } } }
    public func terminer(_ projet: String, _ n: Int) { sur(projet) { d in for i in d.billets.indices where d.billets[i].n == n { d.billets[i].ouvert = false; d.billets[i].fin = Date(); d.billets[i].maj = Date() } } }

    // MARK: Ce qu'il répond

    private static let dates = ISO8601DateFormatter()
    private func date(_ d: Date?) -> Any { if let d { return Self.dates.string(from: d) }; return NSNull() }
    private func rend(_ o: Any, _ code: Int = 200) -> (Data, Int) { ((try? JSONSerialization.data(withJSONObject: o)) ?? Data(), code) }
    private func non(_ code: Int, _ dit: String = "Not Found") -> (Data, Int) { rend(["message": dit], code) }

    private func j(_ d: Depot) -> [String: Any] { ["full_name": d.nom, "private": d.prive, "default_branch": d.branche, "allow_squash_merge": true, "allow_merge_commit": true] }
    private func j(_ t: Tirage, _ d: Depot, entier: Bool = false) -> [String: Any] {
        var o: [String: Any] = ["number": t.n, "title": t.titre, "state": t.ouvert ? "open" : "closed", "draft": t.brouillon, "merged_at": date(t.fusionne ? t.fin : nil), "closed_at": date(t.fin), "updated_at": date(t.maj),
                                "html_url": "https://github.com/\(d.nom)/pull/\(t.n)", "user": ["login": t.auteur], "head": ["ref": t.branche, "sha": t.tete], "base": ["ref": d.branche, "sha": "base"], "body": t.texte]
        if entier {
            let l = t.fichiers.map { LigneDiff.lire($0.patch, max: .max).lignes }
            o["mergeable"] = !t.conflit; o["changed_files"] = t.fichiers.count
            o["additions"] = l.reduce(0) { $0 + $1.filter { $0.genre == .ajout }.count }; o["deletions"] = l.reduce(0) { $0 + $1.filter { $0.genre == .retrait }.count }
        }
        return o
    }
    private func j(_ k: Billet, _ d: Depot) -> [String: Any] {
        ["number": k.n, "title": k.titre, "state": k.ouvert ? "open" : "closed", "closed_at": date(k.fin), "updated_at": date(k.maj), "html_url": "https://github.com/\(d.nom)/issues/\(k.n)", "user": ["login": k.auteur], "body": k.texte, "comments": k.avis.count]
    }
    /// GitHub range aussi les pull requests parmi les tickets, avec une marque.
    private func enTicket(_ t: Tirage, _ d: Depot) -> [String: Any] {
        ["number": t.n, "title": t.titre, "state": t.ouvert ? "open" : "closed", "closed_at": date(t.fin), "updated_at": date(t.maj), "html_url": "https://github.com/\(d.nom)/pull/\(t.n)", "user": ["login": t.auteur], "body": t.texte, "pull_request": ["url": "https://api.github.com/repos/\(d.nom)/pulls/\(t.n)"]]
    }
    private func j(_ p: Passage, _ d: Depot) -> [String: Any] {
        let fin: Any = p.etat == .enCours ? NSNull() : p.etat == .rates ? "failure" : p.etat == .arretes ? "cancelled" : "success"
        return ["id": p.id, "name": p.nom, "workflow_id": p.flux, "status": p.etat == .enCours ? "in_progress" : "completed", "conclusion": fin, "head_sha": p.tete, "head_branch": p.branche, "html_url": "https://github.com/\(d.nom)/actions/runs/\(p.id)", "created_at": date(p.maj), "updated_at": date(p.maj)]
    }
    private func j(_ a: Avis) -> [String: Any] { ["id": a.id, "user": ["login": a.auteur], "body": a.texte, "created_at": date(a.quand)] }

    private func repondre(_ r: URLRequest) -> (Data, Int) {
        verrou.lock(); defer { verrou.unlock() }
        guard let u = r.url, let c = URLComponents(url: u, resolvingAgainstBaseURL: false) else { return non(404) }
        let m = r.httpMethod ?? "GET", p = c.path.split(separator: "/").map(String.init)
        var q: [String: String] = [:]
        for x in c.queryItems ?? [] { q[x.name] = x.value }
        journal.append(m + " " + c.path)
        guard r.value(forHTTPHeaderField: "Authorization") == "Bearer " + Self.cle else { return non(401, "Bad credentials") }
        if let panne { return non(panne, panne == 403 ? "Resource not accessible by personal access token" : "Server Error") }
        let corps = (r.httpBody.flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]) ?? [:]
        // Les essais lancés finissent tout seuls.
        let maintenant = Date()
        for i in depots.indices { for k in depots[i].passages.indices { if let e = depots[i].passages[k].echeance, e <= maintenant { depots[i].passages[k].etat = .reussis; depots[i].passages[k].echeance = nil; depots[i].passages[k].maj = e } } }
        if p == ["user"] { return rend(["login": compte]) }
        if p == ["user", "repos"] {
            let l: [[String: Any]] = (q["page"] ?? "1") == "1" ? depots.map { j($0) } : []
            return rend(l)
        }
        guard p.count >= 3, p[0] == "repos", let i = depots.firstIndex(where: { $0.nom == p[1] + "/" + p[2] }) else { return non(404) }
        let reste = Array(p.dropFirst(3)), d = depots[i], n = reste.count > 1 ? Int(reste[1]) : nil
        switch (m, reste.first ?? "", reste.count) {
        case ("GET", "", 0): return rend(j(d))
        case ("GET", "pulls", 1):
            let l = d.tirages.filter { q["state"] == "all" || $0.ouvert == (q["state"] != "closed") }.sorted { $0.maj > $1.maj }
            return rend(l.map { j($0, d) })
        case ("GET", "issues", 1):
            let auteur = q["creator"], etat = q["state"] ?? "open"
            let garde: (Bool, String) -> Bool = { ouvert, a in (auteur == nil || auteur == a) && (etat == "all" || ouvert == (etat == "open")) }
            var l: [(maj: Date, o: [String: Any])] = d.billets.filter { garde($0.ouvert, $0.auteur) }.map { (maj: $0.maj, o: j($0, d)) }
            l += d.tirages.filter { garde($0.ouvert, $0.auteur) }.map { (maj: $0.maj, o: enTicket($0, d)) }
            let tries: [[String: Any]] = l.sorted { $0.maj > $1.maj }.map { $0.o }
            return rend(tries)
        case ("POST", "issues", 1):
            guard let titre = corps["title"] as? String, !titre.isEmpty else { return non(422, "Validation Failed") }
            depots[i].numero += 1
            let k = Billet(n: depots[i].numero, titre: titre, texte: corps["body"] as? String ?? "", auteur: compte, ouvert: true, maj: maintenant, fin: nil, avis: [])
            depots[i].billets.append(k)
            return rend(j(k, d), 201)
        case ("GET", "actions", 2) where reste[1] == "runs":
            let l = d.passages.filter { (q["head_sha"] == nil || q["head_sha"] == $0.tete) && (q["branch"] == nil || q["branch"] == $0.branche) }.sorted { $0.maj > $1.maj }
            return rend(["total_count": l.count, "workflow_runs": l.map { j($0, d) }])
        case ("POST", "actions", 4) where reste[1] == "runs":
            guard let k = d.passages.firstIndex(where: { String($0.id) == reste[2] }) else { return non(404) }
            if reste[3] == "cancel" {
                guard d.passages[k].etat == .enCours else { return non(409, "Cannot cancel a workflow run that is completed.") }
                depots[i].passages[k].etat = .arretes; depots[i].passages[k].echeance = nil; depots[i].passages[k].maj = maintenant
                return rend([String: Any](), 202)
            }
            guard reste[3] == "rerun-failed-jobs" else { return non(404) }
            depots[i].passages[k].etat = .enCours; depots[i].passages[k].echeance = maintenant.addingTimeInterval(20); depots[i].passages[k].maj = maintenant
            return rend([String: Any](), 201)
        default: break
        }
        guard let n else { return non(404) }
        // Les commentaires d'une pull request sont ceux d'un ticket.
        if reste.first == "issues", reste.count == 3, reste[2] == "comments" {
            let t = d.tirages.firstIndex { $0.n == n }, k = d.billets.firstIndex { $0.n == n }
            guard t != nil || k != nil else { return non(404) }
            if m == "GET" {
                let avis: [Avis] = t.map { d.tirages[$0].avis } ?? d.billets[k!].avis
                return rend(avis.map { j($0) })
            }
            guard m == "POST", let texte = corps["body"] as? String, !texte.isEmpty else { return non(422, "Validation Failed") }
            let a = Avis(id: numero(), auteur: compte, texte: texte, quand: maintenant)
            if let t { depots[i].tirages[t].avis.append(a); depots[i].tirages[t].maj = maintenant } else if let k { depots[i].billets[k].avis.append(a); depots[i].billets[k].maj = maintenant }
            return rend(j(a), 201)
        }
        if reste.first == "issues", reste.count == 2, let k = d.billets.firstIndex(where: { $0.n == n }) {
            if m == "PATCH", let etat = corps["state"] as? String {
                depots[i].billets[k].ouvert = etat == "open"; depots[i].billets[k].fin = etat == "open" ? nil : maintenant; depots[i].billets[k].maj = maintenant
            } else if m != "GET" { return non(404) }
            return rend(j(depots[i].billets[k], d))
        }
        guard reste.first == "pulls", let t = d.tirages.firstIndex(where: { $0.n == n }) else { return non(404) }
        let x = d.tirages[t]
        switch (m, reste.count > 2 ? reste[2] : "") {
        case ("GET", ""): return rend(j(x, d, entier: true))
        case ("PATCH", ""):
            guard let etat = corps["state"] as? String, !x.fusionne else { return non(422, "Validation Failed") }
            depots[i].tirages[t].ouvert = etat == "open"; depots[i].tirages[t].fin = etat == "open" ? nil : maintenant; depots[i].tirages[t].maj = maintenant
            return rend(j(depots[i].tirages[t], d, entier: true))
        case ("GET", "files"):
            return rend(x.fichiers.map { f -> [String: Any] in
                let l = LigneDiff.lire(f.patch, max: .max).lignes, plus = l.filter { $0.genre == .ajout }.count, moins = l.filter { $0.genre == .retrait }.count
                return ["filename": f.nom, "status": moins == 0 && plus > 0 && l.first?.texte.hasPrefix("@@ -0,0") == true ? "added" : "modified", "additions": plus, "deletions": moins, "changes": plus + moins, "patch": f.patch]
            })
        case ("PUT", "merge"):
            guard x.ouvert, !x.brouillon, !x.conflit else { return non(405, "Pull Request is not mergeable") }
            if let sha = corps["sha"] as? String, sha != x.tete { return non(409, "Head branch was modified. Review and try the merge again.") }
            depots[i].tirages[t].ouvert = false; depots[i].tirages[t].fusionne = true; depots[i].tirages[t].fin = maintenant; depots[i].tirages[t].maj = maintenant
            return rend(["merged": true, "message": "Pull Request successfully merged"])
        default: return non(404)
        }
    }
}
