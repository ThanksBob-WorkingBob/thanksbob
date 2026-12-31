#if os(macOS) || os(Linux)
import Foundation

// Points de retour, copies de travail (git worktree) et échanges avec GitHub. Même travail que bureau/atelier.js et bureau/copies.js.

public struct Copie: Codable, Hashable, Sendable, Identifiable { public var ou: String, branche: String, principale: Bool, ici: Bool; public var id: String { ou }; public var nom: String { (ou as NSString).lastPathComponent } }

extension Machine {
    private static func net(_ t: String) -> String { t.trimmingCharacters(in: .whitespacesAndNewlines) }

    // MARK: Points de retour

    /// L'état de tous les fichiers suivis ou nouveaux, sauf ceux que .gitignore écarte. La préparation de la personne (git add) ne bouge pas.
    static func arbre(_ r: String) throws -> String {
        let index = FileManager.default.temporaryDirectory.appendingPathComponent("point-" + UUID().uuidString).path; defer { try? FileManager.default.removeItem(atPath: index) }
        let env = ["GIT_INDEX_FILE": index]
        if (try? git(r, ["rev-parse", "--verify", "--quiet", "HEAD"])) != nil { try git(r, ["read-tree", "HEAD"], delai: 60, env: env) }
        try git(r, ["add", "-A", "--", "."], delai: 120, env: env)
        return net(try git(r, ["write-tree"], delai: 60, env: env))
    }
    /// Garde un point de retour et rend son numéro. nil : pas de Git ici.
    public static func point(_ c: String) throws -> String? {
        let r = try racine(c); guard git != nil, suivi(r) else { return nil }
        let qui = ["GIT_AUTHOR_NAME": "Working Bob", "GIT_AUTHOR_EMAIL": "bob@thanksbob.app", "GIT_COMMITTER_NAME": "Working Bob", "GIT_COMMITTER_EMAIL": "bob@thanksbob.app"]
        let n = net(try git(r, ["commit-tree", try arbre(r), "-m", "point"], env: qui))
        // Une référence cachée : sans elle, Git finirait par effacer le point. Les cinquante derniers restent.
        try git(r, ["update-ref", "refs/workingbob/points/" + n, n])
        let vieux = try git(r, ["for-each-ref", "--sort=-committerdate", "--format=%(refname)", "refs/workingbob/points"]).split(separator: "\n").dropFirst(50)
        for x in vieux { _ = try? git(r, ["update-ref", "-d", String(x)]) }
        return n
    }
    private static func connu(_ r: String, _ n: String) throws { guard R("^[0-9a-f]{40,64}$").trouve(n), (try? git(r, ["cat-file", "-e", n + "^{commit}"])) != nil else { throw Panne("point") } }
    /// Ce qui changerait en revenant à ce point : A revient, D disparaît, M redevient comme avant.
    public static func pointVoir(_ c: String, _ n: String) throws -> [EtatGit.F] {
        let r = try racine(c); try connu(r, n)
        let l = try git(r, ["diff", "--name-status", "--no-renames", "--relative", "-z", try arbre(r), n, "--", "."], delai: 60).split(separator: "\0").map(String.init)
        return stride(from: 0, to: l.count - 1, by: 2).map { .init(e: String(l[$0].prefix(1)), p: l[$0 + 1]) }
    }
    /// Le contenu de fichiers à ce point. nil : absent, ou pas du texte.
    public static func pointLire(_ c: String, _ n: String, _ l: [String]) throws -> [String?] {
        let r = try racine(c); try connu(r, n); return l.prefix(400).map { p in (try? place(r, p)).flatMap { _ in try? git(r, ["show", "--no-textconv", n + ":./" + p]) }.flatMap { $0.contains("\0") ? nil : $0 } }
    }
    /// Remet les fichiers comme à ce point. Rend un point fait juste avant, pour annuler.
    public static func pointVa(_ c: String, _ n: String) throws -> String {
        let r = try racine(c), l = try pointVoir(c, n); guard let avant = try point(c) else { throw Panne("sansgit") }
        for x in l where x.e == "D" { try? FileManager.default.removeItem(atPath: place(r, x.p)) }
        let remis = l.filter { $0.e != "D" }.map(\.p)
        // « literal » : un nom comme « [id].js » n'est pas un motif.
        for i in stride(from: 0, to: remis.count, by: 200) { try git(r, ["--literal-pathspecs", "restore", "--source=" + n, "--worktree", "--"] + remis[i..<min(remis.count, i + 200)], delai: 120) }
        return avant
    }

    // MARK: Copies de travail

    /// L'outil de capture du Mac : une zone, ou une fenêtre avec Espace.
    static func capture(_ fenetre: Int? = nil) throws -> Data? {
        let f = FileManager.default.temporaryDirectory.appendingPathComponent("bob-\(UUID().uuidString).png"), p = Process(); defer { try? FileManager.default.removeItem(at: f) }
        p.executableURL = URL(fileURLWithPath: "/usr/sbin/screencapture"); p.arguments = (fenetre.map { ["-l", String($0)] } ?? ["-i"]) + ["-x", "-o", f.path]; try p.run(); p.waitUntilExit(); return try? Data(contentsOf: f)
    }
    public static func copies(_ c: String) throws -> [Copie] {
        let r = try racine(c); guard suivi(r) else { throw Panne("sansgit") }
        let haut = net(try git(r, ["rev-parse", "--show-toplevel"]))
        return try git(r, ["worktree", "list", "--porcelain"]).components(separatedBy: "\n\n").compactMap { b -> (String, String)? in
            var ou = "", br = ""
            for l in b.split(separator: "\n") { if l.hasPrefix("worktree ") { ou = String(l.dropFirst(9)) } else if l.hasPrefix("branch refs/heads/") { br = String(l.dropFirst(18)) } }
            return ou.isEmpty ? nil : (ou, br)
        }.enumerated().map { Copie(ou: $1.0, branche: $1.1, principale: $0 == 0, ici: $1.0 == haut) }
    }
    /// Une copie du dépôt sur une nouvelle branche, dans un dossier voisin. Le dossier ouvert ne bouge pas.
    public static func copieNeuve(_ c: String, _ b: String, _ o: CopieDit = .init()) throws -> String {
        let r = try racine(c); guard suivi(r) else { throw Panne("sansgit") }
        guard R(#"^[^\s~^:?*\[\\\x00-\x1f-][^\s~^:?*\[\\\x00-\x1f]{0,99}$"#).trouve(b), !b.contains("..") else { throw Panne("nom") }
        let haut = net(try git(r, ["rev-parse", "--show-toplevel"])) as NSString, suffixe = R("[^\\p{L}\\p{N}._-]+").remplacer(b, par: "-")
        var place = haut.deletingLastPathComponent
        if let q = o.ou?.trimmingCharacters(in: .whitespaces), !q.isEmpty {
            place = ((q as NSString).expandingTildeInPath as NSString).standardizingPath; guard place.hasPrefix("/"), place != "/" else { throw Panne("chemin") }
            try FileManager.default.createDirectory(atPath: place, withIntermediateDirectories: true)
        }
        let d = place + "/" + haut.lastPathComponent + "-" + suffixe.prefix(60)
        guard genre(d, suivre: false) == nil else { throw Panne("existe") }
        // La dernière version de la branche principale chez l'hébergeur, si la personne le veut et si le dépôt en a une.
        var base = ""
        if o.distant == true {
            let ici = net(try git(r, ["branch", "--show-current"])), u = ici.isEmpty ? "" : net((try? git(r, ["rev-parse", "--abbrev-ref", ici + "@{u}"])) ?? "")
            base = u.isEmpty ? net((try? git(r, ["rev-parse", "--abbrev-ref", "origin/HEAD"])) ?? "") : u; if base.hasPrefix("-") || !base.contains("/") { base = "" }
            if !base.isEmpty { _ = try? git(r, ["fetch", "--quiet", String(base.split(separator: "/")[0])], delai: 300, env: avecCle(o.cle)) }
        }
        // La branche de départ choisie : celle de l'ordinateur, sinon celle de l'hébergeur.
        if let v = o.base?.trimmingCharacters(in: .whitespaces), !v.isEmpty {
            guard R(#"^[^\s~^:?*\[\\\x00-\x1f-][^\s~^:?*\[\\\x00-\x1f]{0,99}$"#).trouve(v), !v.contains(".."), let x = ["refs/heads/" + v, "refs/remotes/origin/" + v, "refs/remotes/" + v].first(where: { (try? git(r, ["rev-parse", "--verify", "--quiet", $0 + "^{commit}"])).map { !net($0).isEmpty } == true }) else { throw Panne("base") }
            base = x
        }
        try git(r, ["worktree", "add", "-b", b] + (base.isEmpty ? [] : ["--no-track"]) + ["--", d] + (base.isEmpty ? [] : [base]), delai: 300)
        // Ce que Git ne copie pas et qu'il faut pour travailler. Sur Mac, le disque partage les fichiers : la copie est immédiate.
        if o.vite == true { for n in ["node_modules", ".venv", ".env", ".env.local"] where genre(haut as String + "/" + n) != nil && genre(d + "/" + n) == nil { try? FileManager.default.copyItem(atPath: haut as String + "/" + n, toPath: d + "/" + n) } }
        return vrai(d) ?? d
    }
    /// Où en est une copie : un travail non enregistré, un travail déjà fusionné, sa dernière visite.
    public static func copieEtat(_ de: String, _ d: String) throws -> CopieEtat {
        let l = try copies(de); guard let x = l.first(where: { $0.ou == d }), !x.principale else { throw Panne("absent") }
        let sale = !net(try git(d, ["status", "--porcelain=v1"])).isEmpty, b = net(try git(d, ["branch", "--show-current"])); var f = false
        if !b.isEmpty { let base = try net((try? git(d, ["rev-parse", "--verify", "--quiet", "origin/HEAD"])) ?? git(de, ["rev-parse", "HEAD"])); f = !base.isEmpty && (try? git(d, ["merge-base", "--is-ancestor", "HEAD", base])) != nil }
        return CopieEtat(sale: sale, fusion: f, le: (try? FileManager.default.attributesOfItem(atPath: d)[.modificationDate]) as? Date ?? Date())
    }
    /// Git refuse s'il y reste des modifications : rien ne se perd sans le dire.
    public static func copieRetire(_ c: String, _ d: String) throws {
        let l = try copies(c); guard let x = l.first(where: { $0.ou == d }), !x.principale else { throw Panne("absent") }
        try git(l[0].ou, ["worktree", "remove", "--", d], delai: 120)
    }

    // MARK: GitHub

    /// « compte/depot », d'après l'adresse d'origine. nil : pas sur GitHub.
    public static func origine(_ c: String) throws -> String? { let r = try racine(c); return (try? git(r, ["remote", "get-url", "origin"])).flatMap { depotDe(net($0)) } }
    public static func depotDe(_ u: String) -> String? { R(#"^(?:https://(?:[^@/]+@)?github\.com/|(?:ssh://)?git@github\.com[:/])([\w.-]+/[\w.-]+?)(?:\.git)?/?$"#).groupes(u)?[1] }
    /// La clé passe par l'environnement : ni dans l'adresse, ni dans les réglages de Git, ni dans la liste des programmes.
    private static func avecCle(_ cle: String?) -> [String: String] {
        guard let cle, !cle.isEmpty else { return [:] }
        return ["GIT_CONFIG_COUNT": "1", "GIT_CONFIG_KEY_0": "http.https://github.com/.extraheader", "GIT_CONFIG_VALUE_0": "Authorization: Basic " + Data("x-access-token:\(cle)".utf8).base64EncodedString()]
    }
    /// Copie un dépôt de GitHub dans un dossier choisi, et rend sa place. `parSite` : dans github.com/equipe/.
    public static func cloner(_ d: String, _ ou: String, cle: String?, parSite: Bool = false) throws -> String {
        guard R(#"^[\w.-]+/[\w.-]+$"#).trouve(d), !d.contains(".."), var p = vrai(ou), genre(p) == S_IFDIR else { throw Panne("chemin") }
        if parSite {
            let q = p + "/github.com/" + d.split(separator: "/")[0]; try FileManager.default.createDirectory(atPath: q, withIntermediateDirectories: true)
            guard vrai(q) == q else { throw Panne("chemin") }; p = q
        }
        let v = p + "/" + d.split(separator: "/")[1]; guard genre(v, suivre: false) == nil else { throw Panne("existe") }
        try git(p, ["clone", "--quiet", "--", "https://github.com/\(d).git", v], delai: 1800, env: avecCle(cle)); return vrai(v) ?? v
    }
    /// Clone n'importe quelle adresse Git, avec les accès déjà réglés sur ce Mac. Seulement https et ssh : une adresse ne lance jamais un programme.
    public static func clonerAdresse(_ u: String, _ ou: String, parSite: Bool) throws -> String {
        guard let x = adresseGit(u), var p = vrai(ou), genre(p) == S_IFDIR else { throw Panne("adresse") }
        if parSite { let q = p + "/" + x.lieu; try FileManager.default.createDirectory(atPath: q, withIntermediateDirectories: true); guard vrai(q) == q else { throw Panne("chemin") }; p = q }
        let v = p + "/" + x.nom; guard genre(v, suivre: false) == nil else { throw Panne("existe") }
        try git(p, ["clone", "--quiet", "--", u, v], delai: 1800, env: ["GIT_ALLOW_PROTOCOL": "https:ssh", "GIT_SSH_COMMAND": "ssh -oBatchMode=yes"]); return vrai(v) ?? v
    }
    /// « site/equipe » et le nom du dossier. nil : pas une adresse Git sûre.
    static func adresseGit(_ u: String) -> (lieu: String, nom: String)? {
        guard u.count < 500, let g = R(#"^(?:https://(?:[\w.%-]+@)?|ssh://(?:[\w.-]+@)?|[\w.-]+@(?=[\w.-]+:))([\w][\w.-]*)(?::\d+)?[/:]((?:[\w.~%+-]+/)*)([\w.~%+-]+?)(?:\.git)?/?$"#).groupes(u), let hote = g[1], let nom = g[3] else { return nil }
        let l = [hote] + (g[2] ?? "").split(separator: "/").map(String.init); guard !(l + [nom]).contains(where: { $0.hasPrefix(".") || $0.hasPrefix("-") }) else { return nil }
        return (l.joined(separator: "/"), nom)
    }
    /// Envoie la branche ouverte, et rend son nom.
    public static func pousser(_ c: String, cle: String?) throws -> String {
        let r = try racine(c), b = net(try git(r, ["branch", "--show-current"])); guard !b.isEmpty else { throw Panne("nom") }
        try git(r, ["push", "--quiet", "--set-upstream", "origin", "HEAD:refs/heads/" + b], delai: 600, env: avecCle(cle)); return b
    }
    public static func tirer(_ c: String, cle: String?) throws { try git(racine(c), ["pull", "--quiet", "--ff-only"], delai: 600, env: avecCle(cle)) }
    /// Va chercher ce qui est nouveau chez GitHub, sans toucher aux fichiers.
    public static func courante(_ c: String, cle: String?) throws { try git(racine(c), ["fetch", "--quiet", "origin"], delai: 600, env: avecCle(cle)) }
    /// La connexion à GitHub que Git ou l'outil « gh » connaissent déjà. L'application demande l'accord avant d'appeler.
    public static func cleGit() -> String? {
        func dire(_ prog: String, _ a: [String], _ entree: String = "") -> String? {
            let p = Process(), s = Pipe(), e = Pipe(); p.executableURL = URL(fileURLWithPath: prog); p.arguments = a
            p.environment = environnement().merging(["GIT_TERMINAL_PROMPT": "0", "GCM_INTERACTIVE": "never"]) { $1 }; p.standardOutput = s; p.standardError = FileHandle.nullDevice; p.standardInput = e
            guard (try? p.run()) != nil else { return nil }
            try? e.fileHandleForWriting.write(contentsOf: Data(entree.utf8)); try? e.fileHandleForWriting.close()
            DispatchQueue.global().asyncAfter(deadline: .now() + 20) { if p.isRunning { p.terminate() } }
            let o = s.fileHandleForReading.readDataToEndOfFile(); p.waitUntilExit(); return p.terminationStatus == 0 ? String(decoding: o, as: UTF8.self) : nil
        }
        for g in ["/opt/homebrew/bin/gh", "/usr/local/bin/gh", "/usr/bin/gh"] where FileManager.default.isExecutableFile(atPath: g) { if let k = dire(g, ["auth", "token", "--hostname", "github.com"]).map(net), !k.isEmpty { return k } }
        guard let git else { return nil }
        return dire(git, ["credential", "fill"], "protocol=https\nhost=github.com\n\n")?.split(separator: "\n").first { $0.hasPrefix("password=") }.map { String($0.dropFirst(9)) }
    }
}
#endif

/// Comment faire une copie de travail : dans quel dossier, depuis la version en ligne, avec les dépendances.
/// `base` : la branche de départ choisie. Vide : la branche ouverte dans le dossier.
public struct CopieDit: Codable, Sendable { public var ou: String?, distant: Bool?, vite: Bool?, cle: String?, base: String?; public init(ou: String? = nil, distant: Bool? = nil, vite: Bool? = nil, cle: String? = nil, base: String? = nil) { self.ou = ou; self.distant = distant; self.vite = vite; self.cle = cle; self.base = base } }
public struct CopieEtat: Codable, Sendable {
    public var sale: Bool, fusion: Bool, le: Date
    public init(sale: Bool, fusion: Bool, le: Date) { self.sale = sale; self.fusion = fusion; self.le = le }
    /// Une copie avec des modifications, ou touchée depuis moins d'un jour, reste toujours.
    public func part(utile: Bool, vides: Bool, fusions: Bool, jours: Int, _ t: Date = Date()) -> Bool {
        let a = t.timeIntervalSince(le); return !sale && a > 86400 && (vides && !utile || fusions && fusion || jours > 0 && a > Double(jours) * 86400)
    }
}
