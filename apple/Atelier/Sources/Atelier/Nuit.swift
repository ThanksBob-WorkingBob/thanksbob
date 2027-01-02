import Foundation

// Travail de nuit : confier un projet à un serveur de la personne, qui continue quand le Mac est fermé. Même travail que bureau/serveur.js.
// Tout passe par le programme ssh du Mac, avec les clés de la personne : Working Bob n'en lit et n'en garde aucune.

public struct Travail: Codable, Hashable, Sendable, Identifiable {
    public enum Etape: String, Codable, Sendable { case marche, fini, rate, coupe, absent }
    public var id: String, demande: String, outil: Abonnement, projet: UUID, hote: String, port: String?, le: Date, etape = Etape.marche, reponse = "", geste = "", erreur = "", change = false
    public init(demande: String, outil: Abonnement, projet: UUID, hote: String, port: String?) { id = String(UUID().uuidString.lowercased().filter { $0 != "-" }.prefix(12)); self.demande = demande; self.outil = outil; self.projet = projet; self.hote = hote; self.port = port; le = Date() }
}
public struct ServeurNuit: Codable, Hashable, Sendable { public var nom = "", git = false, prets: [Abonnement: Bool] = [:], memoire = 0; public init() {} }
public struct RetourNuit: Codable, Sendable { public var fichiers: [String], branche: String?; public init(fichiers: [String] = [], branche: String? = nil) { self.fichiers = fichiers; self.branche = branche } }

public enum Nuit {
    static let limite = 500_000_000
    static func numero(_ id: String) throws -> String { guard R("^[a-f0-9]{12}$", []).trouve(id) else { throw Panne("commande") }; return id }
    /// « nom@adresse » ou un nom de ~/.ssh/config. Rien qui puisse passer pour une option de ssh.
    public static func adresse(_ h: String, _ p: String?) throws -> [String] {
        guard h.count <= 200, R(#"^([a-z_][\w.-]*@)?([a-z\d][\w.-]*|\[[a-f\d:]+\])$"#).trouve(h) else { throw Panne("adresse") }
        if let p, !p.isEmpty { guard let n = Int(p), (1...65535).contains(n) else { throw Panne("adresse") }; return ["-p", String(n), h.filter { $0 != "[" && $0 != "]" }] }
        return [h.filter { $0 != "[" && $0 != "]" }]
    }
    static func panne(_ t: String) -> String {
        R("host key verification|identification has changed").trouve(t) ? "empreinte" : R("permission denied|too many authentication").trouve(t) ? "cle" : R("resolve hostname|timed out|refused|no route|unreachable|closed by|reset by").trouve(t) ? "injoignable" : "serveur"
    }
    static let debut = #"umask 077; export NO_COLOR=1 PATH="$HOME/.local/bin:$HOME/.npm-global/bin:/usr/local/bin:/opt/homebrew/bin:$PATH"; for d in "$HOME"/.nvm/versions/node/*/bin; do [ -d "$d" ] && PATH="$PATH:$d"; done; T="$HOME/.workingbob/travaux""# + "\n"
    static let voir = #"""
    echo nom=$(uname -n); command -v git >/dev/null && echo git=1
    command -v claude >/dev/null && echo claude=1 && claude auth status </dev/null >/dev/null 2>&1 && echo claudeok=1
    command -v codex >/dev/null && echo codex=1 && codex login status </dev/null >/dev/null 2>&1 && echo codexok=1
    [ -r /proc/meminfo ] && echo mem=$(awk '/MemTotal/ { print $2 }' /proc/meminfo)
    exit 0
    """#
    static func q(_ t: String) -> String { "'" + t.replacingOccurrences(of: "'", with: "'\\''") + "'" }
    /// Le programme qui travaille sur le serveur, sans le Mac.
    static func programme(_ id: String, _ o: Abonnement, _ base: String) throws -> String {
        #"""
        #!/bin/sh
        cd "$(dirname "$0")" || exit 1
        \#(debut)M="$PWD"; finir() { echo "$1" > "$M/fin.neuf"; mv "$M/fin.neuf" "$M/fin"; exit; }
        trap 'finir 143' TERM INT
        G="git -c user.name=Bob -c user.email=bob@localhost -c commit.gpgsign=false -c core.hooksPath=/dev/null"
        { git init -q projet && cd projet && git fetch -q "$M/depot.bundle" refs/bob/\#(id):refs/heads/bob && git checkout -q bob; } 2>> "$M/erreurs" || finir 90
        printf '%s\n' node_modules .venv venv __pycache__ .env '.env.*' >> .git/info/exclude
        command -v timeout >/dev/null && D="timeout 12h" || D=
        $D \#(o.rawValue) \#(try o.valeurs(ecrit: true).map(q).joined(separator: " ")) < "$M/message" > "$M/sortie" 2>> "$M/erreurs" &
        P=$!; trap 'kill $P 2>/dev/null; finir 143' TERM INT; wait $P; C=$?
        { $G add -A; $G diff --cached --quiet || $G commit -q --no-verify -m "Bob"; } 2>> "$M/erreurs"
        [ "$(git rev-parse HEAD)" = \#(base) ] || { git update-ref refs/bob/\#(id) HEAD && git bundle create -q "$M/retour.neuf" refs/bob/\#(id) ^\#(base) 2>> "$M/erreurs" && mv "$M/retour.neuf" "$M/retour.bundle"; } || C=91
        finir $C

        """#
    }
    static func etat(_ ids: [String]) -> String {
        #"""
        for i in \#(ids.joined(separator: " ")); do d="$T/$i"
        if [ ! -d "$d" ]; then e=absent; elif [ -f "$d/fin" ]; then e=fini; elif [ -f "$d/pid" ] && kill -0 "$(cat "$d/pid")" 2>/dev/null; then e=marche; elif [ -f "$d/fin" ]; then e=fini; else e=coupe; fi
        echo "$i $e $(cat "$d/fin" 2>/dev/null || echo -) $([ -f "$d/retour.bundle" ] && echo 1 || echo 0) $(tail -c 60000 "$d/sortie" 2>/dev/null | base64 | tr -d '\n') . $(tail -c 1500 "$d/erreurs" 2>/dev/null | base64 | tr -d '\n')"
        done
        """#
    }
    /// Une ligne d'état remise dans son travail.
    static func lire(_ l: String, _ t: Travail) -> Travail? {
        let x = l.components(separatedBy: " "); guard x.count > 4, x[0] == t.id, let e = Travail.Etape(rawValue: x[1]) else { return nil }
        let p = x.firstIndex(of: ".") ?? x.count, clair = { (i: Int) in i < x.count ? String(decoding: Data(base64Encoded: x[i]) ?? Data(), as: UTF8.self) : "" }
        var r = "", m = "", o = ""
        for l in (p > 4 ? clair(4) : "").split(separator: "\n") { guard let d = t.outil.lire(String(l)) else { continue }; r = d.reponse ?? d.dernier ?? r; m = d.erreur ?? m; o = d.gestes.last ?? o }
        var n = t; n.etape = e == .fini && (x[2] != "0" || !m.isEmpty) ? .rate : e; n.change = x[3] == "1"; n.reponse = String(r.prefix(6000)); n.geste = e == .marche ? o : ""
        n.erreur = n.etape == .rate || e == .coupe ? String((m.isEmpty ? clair(p + 1).trimmingCharacters(in: .whitespacesAndNewlines).components(separatedBy: "\n").suffix(3).joined(separator: " ") : m).prefix(400)) : ""; return n
    }
}

#if os(macOS) || os(Linux)
extension Nuit {
    /// `entree` et `sortie` : des fichiers, pour ne pas tenir un projet entier en mémoire.
    static func ssh(_ h: String, _ p: String?, _ script: String, entree: String? = nil, sortie: String? = nil, delai: Double = 40) throws -> String {
        // Le script voyage en base 64 : aucun interpréteur, des deux côtés, n'y change une lettre.
        let c = "sh -c 'eval \"$(echo \(Data((debut + script).utf8).base64EncodedString()) | base64 -d)\"'", x = Process(), o = Pipe(), e = Pipe()
        x.executableURL = URL(fileURLWithPath: "/usr/bin/ssh"); x.environment = Machine.environnement()
        x.arguments = (Loue.conf(h).map { ["-F", $0] } ?? []) + ["-T"] + ["BatchMode=yes", "ConnectTimeout=15", "ServerAliveInterval=15", "StrictHostKeyChecking=accept-new", "ForwardAgent=no", "ClearAllForwardings=yes"].flatMap { ["-o", $0] } + (try adresse(h, p)) + [c]
        x.standardInput = try entree.map { try FileHandle(forReadingFrom: URL(fileURLWithPath: $0)) } ?? FileHandle.nullDevice; x.standardError = e
        var f: FileHandle?; if let sortie { guard FileManager.default.createFile(atPath: sortie, contents: nil), let y = FileHandle(forWritingAtPath: sortie) else { throw Panne("ecriture") }; f = y }; defer { try? f?.close() }
        x.standardOutput = o; let parti: () -> Void; do { parti = try x.partir() } catch { throw Panne("sansssh") }
        nonisolated(unsafe) var tard = false; let garde = DispatchWorkItem { tard = true; x.terminate() }; DispatchQueue.global().asyncAfter(deadline: .now() + delai, execute: garde)
        nonisolated(unsafe) var err = Data(); let g = DispatchGroup(); DispatchQueue.global().async(group: g) { while true { let d = e.fileHandleForReading.availableData; if d.isEmpty { break }; err = Data((err + d).suffix(3000)) } }
        var t = Data(), n = 0; while true { let d = o.fileHandleForReading.availableData; if d.isEmpty { break }; n += d.count; if n > (sortie == nil ? 20_000_000 : limite) { x.terminate(); garde.cancel(); throw Panne("gros") }; if let f { try f.write(contentsOf: d) } else { t.append(d) } }
        parti(); garde.cancel(); _ = g.wait(timeout: .now() + 2); if tard { throw Panne("injoignable") }
        let m = String(decoding: err, as: UTF8.self); guard x.terminationStatus == 0 else { throw Panne(x.terminationStatus == 255 ? panne(m) : "serveur", String(m.trimmingCharacters(in: .whitespacesAndNewlines).components(separatedBy: "\n").suffix(3).joined(separator: "\n").prefix(400))) }
        return String(decoding: t, as: UTF8.self)
    }
    public static func regarder(_ h: String, _ p: String?) throws -> ServeurNuit {
        var r = ServeurNuit(), v: [String: String] = [:]; for l in try ssh(h, p, voir).split(separator: "\n") { let x = l.split(separator: "=", maxSplits: 1); if x.count == 2 { v[String(x[0])] = String(x[1].prefix(80)) } }
        guard let n = v["nom"] else { throw Panne("serveur") }; r.nom = n; r.git = v["git"] != nil; r.memoire = Int(v["mem"] ?? "") ?? 0; for o in Abonnement.allCases where v[o.rawValue] != nil { r.prets[o] = v[o.rawValue + "ok"] != nil }; return r
    }
    /// L'état du projet, fichiers pas encore enregistrés compris, dans un commit à part. La branche et les fichiers de la personne ne bougent pas.
    static func photo(_ r: String, _ id: String, _ d: String) throws -> String {
        let net = { (t: String) in t.trimmingCharacters(in: .whitespacesAndNewlines) }
        guard Machine.vrai(net(try Machine.git(r, ["rev-parse", "--show-toplevel"]))) == r else { throw Panne("sousdossier") }
        let env = ["GIT_INDEX_FILE": d + "/index"], moi = ["-c", "user.name=Bob", "-c", "user.email=bob@localhost", "-c", "commit.gpgsign=false"], tete = (try? Machine.git(r, ["rev-parse", "--verify", "-q", "HEAD"])).map(net)
        if tete != nil { try Machine.git(r, ["read-tree", "HEAD"], delai: 120, env: env) }
        // Les fichiers nouveaux partent aussi, sauf ceux qui ressemblent à une clé ou à des mots de passe.
        try Machine.git(r, ["add", "-A", "--", "."] + [".env", ".env.*", "*.pem", "*.key", "*.p12", "*.pfx", "*.jks", "*.keystore", "id_rsa*", "id_dsa*", "id_ecdsa*", "id_ed25519*", ".npmrc", ".netrc", ".pypirc", ".git-credentials", "credentials", "credentials.json", "secret.*", "secrets.*"].map { ":(exclude,glob,icase)**/" + $0 }, delai: 180, env: env)
        let arbre = net(try Machine.git(r, ["write-tree"], delai: 60, env: env))
        let c: String; if let tete, net(try Machine.git(r, ["rev-parse", "HEAD^{tree}"])) == arbre { c = tete } else { c = net(try Machine.git(r, moi + ["commit-tree", arbre] + (tete.map { ["-p", $0] } ?? []) + ["-m", "Travail en cours"])) }
        try Machine.git(r, ["update-ref", "refs/bob/" + id, c]); return c
    }
    private static func oublier(_ r: String, _ id: String) { for x in [id, id + "-fait"] { _ = try? Machine.git(r, ["update-ref", "-d", "refs/bob/" + x]) } }
    private static func temporaire<T>(_ f: (String) throws -> T) throws -> T { let d = FileManager.default.temporaryDirectory.appendingPathComponent("bob-nuit-" + UUID().uuidString).path; try FileManager.default.createDirectory(atPath: d, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700]); defer { try? FileManager.default.removeItem(atPath: d) }; return try f(d) }
    /// Envoie la copie du projet et le message, puis lance l'IA. Rend dès qu'elle travaille.
    public static func confier(_ t: Travail, _ dossier: String) throws {
        let id = try numero(t.id), r = try Machine.racine(dossier); _ = try adresse(t.hote, t.port); guard !t.demande.isEmpty, t.demande.count < 100_000 else { throw Panne("commande") }
        do {
            try temporaire { d in
                let base = try photo(r, id, d), f = d + "/depot.bundle"; try Machine.git(r, ["bundle", "create", f, "refs/bob/" + id], delai: 600)
                guard ((try? FileManager.default.attributesOfItem(atPath: f)[.size] as? Int) ?? 0) ?? 0 <= limite else { throw Panne("gros") }
                try Data(t.demande.utf8).write(to: URL(fileURLWithPath: d + "/message")); let l = Data(try programme(id, t.outil, base).utf8).base64EncodedString()
                _ = try ssh(t.hote, t.port, "mkdir -p \"$T\" && mkdir \"$T/\(id)\" && cat > \"$T/\(id)/depot.bundle\"", entree: f, delai: 1800)
                _ = try ssh(t.hote, t.port, "cd \"$T/\(id)\" && cat > message && echo \(l) | base64 -d > lance.sh && { command -v setsid >/dev/null && S=setsid || S=; $S nohup sh ./lance.sh </dev/null >/dev/null 2>&1 & echo $! > pid; }", entree: d + "/message")
            }
        } catch { oublier(r, id); _ = try? ssh(t.hote, t.port, "rm -rf \"$T/\(id)\""); throw error }
    }
    /// Où en sont ces travaux. Tous sont sur le même serveur.
    public static func suivre(_ l: [Travail]) throws -> [Travail] {
        guard let a = l.first, l.count <= 50 else { return [] }; let s = try ssh(a.hote, a.port, etat(try l.map { try numero($0.id) }))
        return s.split(separator: "\n").compactMap { x in l.first { x.hasPrefix($0.id) }.flatMap { lire(String(x), $0) } }
    }
    /// Rapporte les changements dans le dossier, sans rien enregistrer dans Git. S'ils ne vont plus avec les fichiers d'ici, ils restent dans une branche.
    public static func rapporter(_ t: Travail, _ dossier: String) throws -> RetourNuit {
        let id = try numero(t.id), r = try Machine.racine(dossier)
        return try temporaire { d in
            let f = d + "/retour.bundle", g = d + "/changements", fait = "refs/bob/\(id)-fait"; _ = try ssh(t.hote, t.port, "cat \"$T/\(id)/retour.bundle\"", sortie: f, delai: 1800)
            try Machine.git(r, ["fetch", "-q", "--no-tags", "--no-recurse-submodules", f, "+refs/bob/\(id):\(fait)"], delai: 600)
            let l = try Machine.git(r, ["diff", "--name-only", "-z", "--no-renames", "refs/bob/" + id, fait]).split(separator: "\0").map(String.init)
            try Machine.git(r, ["diff", "--binary", "--full-index", "--no-ext-diff", "--no-textconv", "--no-color", "--no-renames", "--output=" + g, "refs/bob/" + id, fait], delai: 300)
            var b: String?; if !l.isEmpty { do { try Machine.git(r, ["apply", "--whitespace=nowarn", g], delai: 300) } catch { b = "bob/" + id; try Machine.git(r, ["branch", "-f", b!, fait]) } }
            oublier(r, id); _ = try? ssh(t.hote, t.port, "rm -rf \"$T/\(id)\""); return RetourNuit(fichiers: Array(l.prefix(500)), branche: b)
        }
    }
    /// Arrête un travail et efface sa copie sur le serveur.
    public static func effacer(_ t: Travail, _ dossier: String?) throws {
        let id = try numero(t.id); if let d = dossier, let r = try? Machine.racine(d) { oublier(r, id) }
        _ = try ssh(t.hote, t.port, "d=\"$T/\(id)\"; if [ -f \"$d/pid\" ] && [ ! -f \"$d/fin\" ]; then x=$(cat \"$d/pid\"); kill -TERM -- \"-$x\" 2>/dev/null || kill \"$x\" 2>/dev/null; sleep 1; kill -KILL -- \"-$x\" 2>/dev/null; fi; rm -rf \"$d\"")
    }
}
#endif
