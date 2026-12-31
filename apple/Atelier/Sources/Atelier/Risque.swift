import Foundation

// Ce qu'une commande demandée par l'IA peut faire, pour ne demander l'accord que quand il compte (réglage « Accès de Bob »). Même juge que bureau/risque.js, mêmes essais : les deux applications doivent décider pareil.
// Rien n'est lancé ici. La règle est à sens unique : ce qui n'est pas compris se demande. Une variable, une commande dans une commande ou un programme inconnu ne sont donc jamais « courants ».
// Limite connue : un programme du dépôt (node x.js, npm test) fait ce qu'il veut une fois lancé. Le point de retour rend les fichiers du dépôt, pas ceux d'ailleurs.

/// 0 : lecture seule ; 1 : courante, dans le dépôt ; 2 : à demander, et `r` dit pourquoi.
public struct Risque: Codable, Equatable, Sendable {
    public enum Raison: String, Codable, Sendable { case efface, publie, internet, hors, inconnue }
    public var n: Int, r: Raison? = nil
    static let lit = Risque(n: 0), courant = Risque(n: 1), inconnue = Risque(n: 2, r: .inconnue), efface = Risque(n: 2, r: .efface), publie = Risque(n: 2, r: .publie), internet = Risque(n: 2, r: .internet), hors = Risque(n: 2, r: .hors)

    /// Un mot de la commande : son texte, un « * » hors guillemets, un « ~ » en tête, des guillemets. `i` : son numéro.
    struct Mot: Equatable { var t = "", g = false, h = false, c = false, i = 0; static func == (a: Mot, b: Mot) -> Bool { a.i == b.i } }
    struct Morceau { var mots: [Mot], redir: [(w: Mot, e: Bool)] }

    /// `racines` : les dossiers ouverts, le premier est celui où la commande part.
    public static func juger(_ cmd: String, racines: [String]) -> Risque { racines.isEmpty ? inconnue : juger(cmd, racines, 0) }
    fileprivate static func juger(_ cmd: String, _ racines: [String], _ prof: Int) -> Risque {
        guard prof <= 2, let l = morceaux(cmd) else { return inconnue }; let j = Juge(racines, prof); var pire = lit
        for x in l { let r = j.un(x); if r.n == 2 { return r }; if r.n > pire.n { pire = r } }
        return pire
    }

    private static let texteDonne = M(#"<<-?[ \t]*(['"])(\w+)\1([^\n]*)\n(?:[\s\S]*?\n)?\t*\2(?=\n|$)"#), catDonne = M(#""\$\(cat[ \t]*\n?[ \t]*\)""#)
    /// Coupe une commande en morceaux. Rien : une forme qu'on ne sait pas lire à coup sûr.
    static func morceaux(_ cmd: String) -> [Morceau]? {
        var s = cmd.replacingOccurrences(of: "\r\n", with: "\n", options: .literal)
        // Une espace insécable sépare des mots pour nous, pas pour le terminal.
        if s.unicodeScalars.contains(where: { $0 != " " && $0 != "\t" && $0 != "\n" && ($0.properties.isWhitespace || $0 == "\u{feff}") }) { return nil }
        // Un texte donné tel quel (<<'FIN') n'est lu par personne : il s'en va, avec sa forme la plus courante, $(cat <<'FIN' … ), qui sert aux messages de version.
        s = catDonne.r.remplacer(texteDonne.r.remplacer(s, par: " $3"), par: "TEXTE")
        let c = Array(s.unicodeScalars), fin = c.count; func a(_ i: Int) -> Unicode.Scalar? { i < fin ? c[i] : nil }
        var l: [Morceau] = [], mots: [Mot] = [], redir: [(w: Mot, e: Bool)] = [], m: Mot?, vers: Bool?, num = 0
        func ajoute(_ x: Unicode.Scalar) { if m == nil { num += 1; m = Mot(i: num) }; m!.t.unicodeScalars.append(x) }
        func ouvre() { if m == nil { num += 1; m = Mot(i: num) } }
        func fini() { guard let w = m else { return }; if let e = vers { redir.append((w, e)); vers = nil } else { mots.append(w) }; m = nil }
        func coupe() -> Bool { fini(); if vers != nil { return false }; if !mots.isEmpty || !redir.isEmpty { l.append(Morceau(mots: mots, redir: redir)) }; mots = []; redir = []; return true }
        func etend(_ x: Unicode.Scalar?) -> Bool { guard let x else { return false }; return x.properties.isAlphabetic || ("0"..."9").contains(x) || "_{(@*#?!$-".unicodeScalars.contains(x) }
        var i = 0
        while i < fin {
            let x = c[i], y = a(i + 1)
            switch x {
            case "\"":
                ouvre(); m!.c = true; var ferme = false; i += 1
                while i < fin {
                    let z = c[i]; if z == "\"" { ferme = true; break }
                    if z == "`" || z == "$" && etend(a(i + 1)) { return nil }
                    if z == "\\", let n = a(i + 1), "$`\"\\\n".unicodeScalars.contains(n) { i += 2; if n != "\n" { ajoute(n) }; continue }
                    ajoute(z); i += 1
                }
                if !ferme { return nil }
            case "'": guard let j = c[(i + 1)...].firstIndex(of: "'") else { return nil }; ouvre(); m!.c = true; for z in c[(i + 1)..<j] { ajoute(z) }; i = j
            case "\\": guard let y else { return nil }; i += 1; if y != "\n" { ajoute(y); m!.c = true }
            case "\n", ";": if !coupe() { return nil }
            case " ", "\t": fini()
            case "`", "(", ")", "{", "}": return nil
            case "$" where etend(y) || y == "'" || y == "\"": return nil
            case "#" where m == nil: while i + 1 < fin, c[i + 1] != "\n" { i += 1 }
            case "|": if !coupe() { return nil }; if y == "|" || y == "&" { i += 1 }
            case "&" where y != ">": if !coupe() { return nil }; if y == "&" { i += 1 }
            case ">", "<", "&":
                if x == "&" { i += 1 }
                // Le numéro d'une sortie : 2>
                if let w = m, !w.c, x != "&", w.t.unicodeScalars.count == 1, let u = w.t.unicodeScalars.first, u == "*" || ("0"..."9").contains(u) { m = nil } else { fini() }
                if vers != nil { return nil }
                if x == "<" { if let y, "<>(&".unicodeScalars.contains(y) { return nil }; vers = false; break }
                if a(i + 1) == ">" || a(i + 1) == "|" { i += 1 }
                // zsh : « >! fichier » écrit dans fichier, bash dans « ! »
                if let u = a(a(i + 1) == "&" ? i + 2 : i + 1), u == "|" || u == "!" { return nil }
                if a(i + 1) == "&" {
                    guard let d = a(i + 2), "012".unicodeScalars.contains(d) else { return nil }
                    if let f = a(i + 3), !" \t\n;|&)".unicodeScalars.contains(f) { return nil }; i += 2; break
                }
                vers = true
            default:
                if x == "*" || x == "?" || x == "[" { ouvre(); m!.g = true }
                if x == "~", m.map({ $0.t.unicodeScalars.last == "=" || $0.t.unicodeScalars.last == ":" }) ?? true { ouvre(); m!.h = true }
                ajoute(x)
            }
            i += 1
        }
        return coupe() ? l : nil
    }
}

/// Un motif dont « $ » veut dire la vraie fin du texte : sans cela, un saut de ligne à la fin passerait inaperçu.
private struct M: Sendable {
    let r: R
    init(_ s: String, i: Bool = false) {
        var o = "", dans = false, saute = false
        for x in s { if saute { saute = false } else if x == "\\" { saute = true } else if x == "[" { dans = true } else if x == "]" { dans = false } else if x == "$", !dans { o += "\\z"; continue }; o.append(x) }
        r = R(o, i ? [.caseInsensitive] : [])
    }
    func va(_ t: String) -> Bool { r.trouve(t) }
}

/// Ce qu'un outil refait tout seul : l'effacer ne perd rien.
private let REFAIT = #"node_modules|dist|build|out|target|coverage|__pycache__|\.next|\.nuxt|\.cache|\.turbo|\.pytest_cache|\.parcel-cache|tmp"#, REFAITS = M("^(\(REFAIT))$")
private let DANGER = M(#"\b(sudo|doas|curl|wget|ssh|scp|sftp|rsync|shutdown|reboot|mkfs\S*|dd|chown|killall|pkill|crontab|gh|aws|gcloud|kubectl|terraform|deploy|publish)\b|\brm\s+(-\w+\s+)*-\w*[rR]\w*\s+(?!["']?(\./)?("# + REFAIT + #")["']?/?(\s|$|[;&|]))|\brm\b[^;&|\n]*(\.\.|~|\$|\s/)|\bgit\s+(push|clean|reset\s+--hard)|\$HOME|\beval\b"#)
/// Du code écrit dans la commande elle-même (node -e, python -c) : seul un calcul ou une lecture du dépôt passe.
private let CODE = M(#"\bfs\b|readFile|createRead|readdir|pathlib|read_text|\bio\b|require\s*\((?!\s*['"]\./)|child_process|spawn|exec|fork|system|popen|subprocess|shutil|unlink|\brm\b|rmdir|rmtree|remove|rename|truncate|write|append|copyFile|chmod|symlink|open\s*\(|https?|fetch|socket|\bnet\b|dgram|\bdns\b|urllib|requests|process\s*[.\[]\s*['"]?(env|kill|binding|mainModule|dlopen)|environ|getenv|eval|Function|constructor|globalThis|fromCharCode|atob|base64|ctypes|__|importlib|getattr|homedir|\\[xu0-7]|['"`](/|~|\.\.|[a-z]:)"#, i: true)
/// Un programme du dépôt qui nomme un fichier de clés se demande : lancé, il pourrait l'écrire à l'écran, donc à l'IA.
private let CLES = M(#"['"`/\\]\.env\b(?!\.(example|sample|template))|id_(rsa|dsa|ecdsa|ed25519)|\.(pem|p12|pfx|keystore)\b|\.ssh\b|\.(npmrc|netrc|pypirc|git-credentials)\b"#, i: true)
private let LOCAL = M(#"^https?://(localhost|127\.0\.0\.1|\[::1\])(:\d+)?([/?#]|$)"#, i: true)
private let ADRESSE = M(#"^[a-z][a-z\d+.\-]+://"#, i: true), COLLE = M(#"^-+\w+?[:=]?((?:/|\.\.|~|[a-z]:[\\/]).*)$"#, i: true), POINTGIT = M(#"(^|[\\/])\.git([\\/]|$)"#, i: true)
private let OUTILS = M(#"^(tsc|eslint|prettier|stylelint|biome|jest|vitest|mocha|ava|c8|nyc|playwright|cypress|webpack|vite|rollup|esbuild|parcel|next|nuxt|astro|svelte-check|turbo|nx|pytest|mypy|ruff|black|flake8|isort|pylint|tox|coverage|cargo|go|gofmt|rustc|rustfmt|gcc|g\+\+|cc|c\+\+|clang|clang\+\+|make|cmake|ninja|dotnet|mvn|gradle|rspec|rubocop|rake|phpunit|phpstan|javac|java|swift|swiftc|flutter|dart|shellcheck|markdownlint)$"#)
private let VERSION = M(#"^(-v|-V|--version)$"#)
/// Les motifs écrits près de leur usage, gardés une fois lus.
private final class Motifs: @unchecked Sendable {
    static let commun = Motifs(); private var l: [String: M] = [:]; private let v = NSLock()
    func lire(_ s: String, _ i: Bool) -> M { v.withLock { let k = (i ? "i" : "-") + s; if let m = l[k] { return m }; let m = M(s, i: i); l[k] = m; return m } }
}
private func va(_ s: String, _ t: String, i: Bool = false) -> Bool { Motifs.commun.lire(s, i).va(t) }

/// Ce qui fait suivre les raccourcis à une commande : elle peut alors sortir du dépôt sans qu'aucun mot ne le dise. « grep -S » : celui du Mac.
private let SUIT: [String: String] = { let g = #"^(-\w*[RS]|--deref)"#, l = #"^(-\w*L|--follow)"#, d = #"^(-\w*L|--deref)"#
    return ["grep": g, "egrep": g, "fgrep": g, "rg": l, "fd": l, "find": "^(-[HPEXdsx]*L|-follow$)", "ls": d, "dir": d, "du": #"^(-\w*[LD]|--deref)"#, "tree": #"^-\w*l"#, "cp": #"^(-\w*[LH]|--deref)"#, "diff": #"^(-\w*r|--rec)"#] }()

private final class Juge {
    typealias Mot = Risque.Mot
    let racines: [String], vraies: [String], prof: Int; var ici: String
    /// Ce que la commande vient d'écrire elle-même : le lancer ensuite se demande, car le contenu relu serait l'ancien.
    var ecrits: Set<String> = []
    init(_ r: [String], _ p: Int) { racines = r; ici = r[0]; prof = p; vraies = r.compactMap(Self.vraiDe) }

    // MARK: Les chemins

    static func normal(_ p: String) -> String { var l: [Substring] = []; for x in p.split(separator: "/") { if x == ".." { _ = l.popLast() } else if x != "." { l.append(x) } }; return "/" + l.joined(separator: "/") }
    static func parent(_ f: String) -> String { let u = f.split(separator: "/").dropLast(); return "/" + u.joined(separator: "/") }
    static func nom(_ f: String) -> String { f.split(separator: "/").last.map(String.init) ?? "" }
    static func existe(_ f: String) -> Bool { Machine.genre(f, suivre: false) != nil }
    /// Le vrai endroit, raccourcis suivis, même quand la fin n'existe pas encore. Rien : un raccourci qui ne mène nulle part.
    static func vraiDe(_ f: String) -> String? {
        var d = f, reste = ""
        while true { if let v = Machine.vrai(d) { return normal(v + reste) }; if existe(d) { return nil }; if d == "/" { return f }; reste = "/" + nom(d) + reste; d = parent(d) }
    }
    static func lire(_ f: String) -> String? { var s = stat(); guard stat(f, &s) == 0, s.st_mode & S_IFMT == S_IFREG, s.st_size < 400_000, let d = FileManager.default.contents(atPath: f) else { return nil }; return String(decoding: d, as: UTF8.self) }
    func dans(_ d: String, _ f: String) -> Bool { f == d || f.hasPrefix(d == "/" ? d : d + "/") }
    func ou(_ t: String) -> String { Self.normal(t.hasPrefix("/") ? t : ici + "/" + t) }
    /// Hors des dossiers ouverts, une fois les raccourcis suivis.
    func dehors(_ f: String) -> Bool { guard let v = Self.vraiDe(f) else { return true }; return !vraies.contains { dans($0, v) } }
    static func lien(_ f: String) -> Bool { Machine.genre(f, suivre: false) == S_IFLNK }
    static func contenu(_ d: String) -> [String] { (try? FileManager.default.contentsOfDirectory(atPath: d)) ?? [] }
    static let assez = 20000
    /// Un raccourci qui sort du dépôt, quelque part là-dessous : pour les commandes qui les suivent. Trop de fichiers pour le savoir : oui.
    func fuit(_ l: [String]) -> Bool {
        var vus: Set<String> = [], pile = l, reste = Self.assez
        while let x = pile.popLast() {
            guard let d = Self.vraiDe(x), vraies.contains(where: { dans($0, d) }) else { return true }; if !vus.insert(d).inserted { continue }
            for e in Self.contenu(d) { reste -= 1; if reste <= 0 { return true }; let g = Self.normal(d + "/" + e), k = Machine.genre(g, suivre: false); if k == S_IFDIR || k == S_IFLNK { pile.append(g) } }
        }
        return false
    }
    /// Une étoile, en règle. Large exprès : au moindre doute, tout correspond.
    static func motif(_ x: String) -> M {
        if x.contains("[") || x.filter({ $0 == "*" }).count > 5 { return Motifs.commun.lire("^", true) }
        var r = "^"; for c in x { r += c == "*" ? #"[\s\S]*"# : c == "?" ? #"[\s\S]{1,8}"# : NSRegularExpression.escapedPattern(for: String(c)) }; return Motifs.commun.lire(r + "$", true)
    }
    /// Un mot qui désigne un endroit hors des dossiers ouverts.
    func sort(_ w: Mot) -> Bool {
        if w.h { return true }; let t = w.t; if t.isEmpty || ADRESSE.va(t) || t == "/dev/null" { return false }
        let f = ou(t); if !racines.contains(where: { dans($0, f) }) { return true }
        // Morceau par morceau, comme le système : « lien/../x » part de l'endroit où mène le raccourci, pas du dépôt, et une étoile peut tomber sur un raccourci.
        var ids = [t.hasPrefix("/") ? "/" : ici], reste = Self.assez
        for y in t.split(separator: "/") where y != "." {
            let x = String(y); if x == ".." { if ids.contains(where: Self.lien) { return true }; ids = ids.map(Self.parent); continue }
            guard w.g, x.contains(where: { "*?[".contains($0) }) else { ids = ids.map { Self.normal($0 + "/" + x) }; continue }
            // zsh : « ***/ » descend aussi dans les raccourcis.
            if x.contains("***") { return true }
            let m = Self.motif(x); var suite: Set<String> = [], pile = ids
            while let d = pile.popLast() {
                if dehors(d) { return true }; if x == "**" { suite.insert(d) }
                for e in Self.contenu(d) {
                    reste -= 1; if reste <= 0 { return true }; let g = Self.normal(d + "/" + e), k = Machine.genre(g, suivre: false)
                    if x == "**", k == S_IFDIR { pile.append(g) }
                    if m.va(e) { if k == S_IFLNK, dehors(g) { return true }; suite.insert(g) }
                }
            }
            ids = Array(suite)
        }
        return ids.contains(where: dehors)
    }
    func note(_ a: [Mot]) { for w in a where !opt(w) { ecrits.insert(ou(w.t).lowercased()) } }
    /// Un dossier compte pour ce qu'il contient (cp x/a.sh .), et les majuscules pour rien : le Mac les confond.
    func vientDe(_ f: String) -> Bool { let x = f.lowercased(); return ecrits.contains { dans($0, x) } }
    func opt(_ w: Mot) -> Bool { w.t.unicodeScalars.first == "-" && (w.c || w.t != "-") }
    /// Ce qu'un mot peut cacher comme chemin : lui-même, ce qui suit « = », ce qui est collé à une option.
    func chemins(_ w: Mot) -> [Mot] {
        var r: [Mot] = []; let o = opt(w); if !o { r.append(w) }
        if let e = w.t.unicodeScalars.firstIndex(of: "="), e > w.t.unicodeScalars.startIndex { var x = w; x.t = String(w.t.unicodeScalars[w.t.unicodeScalars.index(after: e)...]); r.append(x) }
        if o, let c = COLLE.r.groupes(w.t)?[1] { var x = w; x.t = c; x.h = c.unicodeScalars.first == "~"; r.append(x) }
        return r
    }
    func horsDe(_ a: [Mot]) -> Bool { a.contains { chemins($0).contains(where: sort) } }
    func git(_ w: Mot) -> Bool { POINTGIT.va(w.t) }

    // MARK: Git

    func git(_ a: [Mot]) -> Risque {
        var i = 0, d = ici; let retour = ici
        while i < a.count, opt(a[i]) {
            let t = a[i].t; if t == "--no-pager" || t == "-P" { i += 1; continue }; if t == "--version" { return .lit }
            if t == "-C", i + 1 < a.count { i += 1; if sort(a[i]) { return .hors }; d = ou(a[i].t); i += 1; continue }
            return .inconnue
        }
        guard i < a.count else { return .lit }; let s = a[i].t, r = Array(a[(i + 1)...]), o = r.filter(opt).map(\.t), n = r.filter { !opt($0) }, a1 = n.first?.t
        ici = d; defer { ici = retour }
        func apres(_ k: Int, _ m: String) -> Bool { k > 0 && va(m, r[k - 1].t) }
        let sansTexte: [Mot] = va("^(commit|tag|merge|stash|notes)$", s) ? r.indices.filter { !apres($0, #"^(-\w*m|--message)$"#) && !r[$0].t.hasPrefix("--message=") }.map { r[$0] }
            : va("^(log|shortlog|rev-list)$", s) ? r.indices.filter { !va("^--(grep|author|format|pretty|since|until|date)", r[$0].t) && !apres($0, "^(--(grep|author|format|since|until|date)|-S|-G)$") && !va("^-[SGL]", r[$0].t) }.map { r[$0] }
            : s == "grep" ? r.filter { $0 != n.first } : r
        if horsDe(sansTexte) { return .hors }; if r.contains(where: { $0.t.contains("::") }) { return .inconnue }
        func o1(_ m: String) -> Bool { o.contains { va(m, $0) } }; func tous(_ m: String) -> Bool { o.allSatisfy { va(m, $0) } }
        if va("^(status|log|diff|show|rev-parse|ls-files|ls-tree|blame|describe|shortlog|cat-file|merge-base|rev-list|name-rev|grep|count-objects|for-each-ref|show-ref|check-ignore|diff-tree|diff-index)$", s) { return o1("^--ou") || s == "grep" && o1("^(--op|-[a-z]*O)") ? .inconnue : .lit }
        switch s {
        case "reflog": return a1 == nil || a1 == "show" ? .lit : .efface
        case "branch": return !o1(#"^(?!(-[arv]+|--(all|remotes|list|show-current|verbose|merged|no-merged|contains)(=.*)?)$)"#) && (n.isEmpty || o1("^--(list|merged|no-merged|contains)")) ? .lit : tous("^(-d|-m|--delete|--move|--track|-t|--no-track|-q)$") ? .courant : .efface
        case "tag": return n.isEmpty && tous(#"^(-l|--list|-n\d*)$"#) || o1("^(-l|--list)$") ? .lit : tous("^(-a|-m|-am|--annotate|--message(=.*)?)$") ? .courant : .efface
        case "remote": return a1 == nil && tous("^(-v|--verbose)$") || a1 == "get-url" ? .courant : .inconnue
        case "config": return o == ["--get"] && n.count == 1 && va(#"^user\.(name|email)$"#, a1 ?? "") ? .lit : .inconnue
        case "worktree": return a1 == "list" ? .lit : a1 == "add" && !o1(#"^(-\w*[fB]|--f)"#) ? .courant : .efface
        case "stash": return a1 == "list" || a1 == "show" ? .lit : a1 == nil || va("^(push|save|pop|apply)$", a1!) ? .courant : .efface
        case "add", "commit", "mv", "init": return s == "init" && o1("^--(te|se)") || s == "mv" && o1(#"^(-\w*f|--f)"#) ? .inconnue : .courant
        case "merge", "cherry-pick", "revert": return o1("^(-s|--str|-X)") ? .inconnue : .courant
        case "switch": return o1(#"^(--f|--di|-\w*[fC])"#) ? .efface : .courant
        case "checkout":
            let b = o.contains("-b"); return r.contains { $0.t == "--" } || o1("^(?!(-b|-q|--quiet|--track|-t|--detach)$)") || n.isEmpty || n.count > (b ? 2 : 1) || !b && n.contains { $0.g || $0.t == "." || Self.existe(ou($0.t)) } ? .efface : .courant
        case "restore": return o1("^(--staged|-S)$") && tous("^(--staged|-S|-q|--quiet)$") ? .courant : .efface
        case "reset": return tous("^(--soft|--mixed|-q|--quiet|--)$") ? .courant : .efface
        case "rm": return o.contains("--cached") || tous("^(-q|--quiet|--)$") && n.count <= 5 && !n.contains(where: \.g) && n.allSatisfy { Self.lire(ou($0.t)) != nil } ? .courant : .efface
        case "fetch", "pull": return tous(#"^(--all|--tags|--no-tags|--prune|-p|--ff-only|--rebase|--no-rebase|--no-edit|-q|--quiet|-v|--verbose|--depth=\d+|--autostash)$"#) && n.allSatisfy { va(#"^[\w./\-]+$"#, $0.t) } ? .courant : .inconnue
        case "push", "send-email", "request-pull": return .publie
        case "clone", "submodule", "lfs": return .internet
        case "clean", "rebase", "gc", "prune", "filter-branch", "filter-repo", "update-ref": return .efface
        default: return .inconnue
        }
    }

    // MARK: Les langages et leurs paquets

    func node(_ a: [Mot]) -> Risque {
        if a.count == 1, va("^(-v|--version)$", a[0].t) { return .lit }
        for i in a.indices {
            let t = a[i].t; if !opt(a[i]) { return horsDe(Array(a[i...])) ? .hors : lance(ou(t)) }
            if va("^(-e|-p|-pe|--eval|--print)$", t) { return i + 1 < a.count && !CODE.va(a[i + 1].t) && !horsDe(Array(a[(i + 2)...])) ? .courant : .inconnue }
            if t == "--test", !a[i...].contains(where: { opt($0) && !va(#"^--(test|experimental-[\w\-]+|no-warnings)"#, $0.t) }) { return horsDe(Array(a[(i + 1)...])) ? .hors : .courant }
            if !va(#"^(-c|--check|--watch|--no-warnings|--enable-source-maps|--trace-[\w\-]+|--experimental-[\w\-]+|--max-old-space-size=\d+|--input-type=module)$"#, t) { return .inconnue }
        }
        return .inconnue
    }
    func npm(_ l: [Mot], _ nom: String) -> Risque {
        var a = l; if a.count == 1, va("^(-v|--version)$", a[0].t) { return .lit }
        if let x = a.first, opt(x) { if !va("^(-s|--silent)$", x.t) { return .inconnue }; a.removeFirst() }
        guard let s = a.first?.t, !s.isEmpty else { return nom == "npm" ? .lit : .internet }; var r = Array(a.dropFirst())   // « yarn » et « pnpm » seuls installent
        if va("^(exec|x|dlx)$", s) { return npx(r) }
        if va("^(publish|deploy|login|logout|adduser|token|owner|access|dist-tag|unpublish|deprecate|version|release)$", s) { return .publie }
        if va("^(ls|list|ll|outdated|why|explain|fund)$", s) { return r.contains { va("^(-g|--global|--prefix|--location)", $0.t) } ? .hors : .courant }
        if va("^(set|config|get|cache|store)$", s) { return .inconnue }
        if va("^(i|install|in|ci|clean-install|add|update|up|upgrade|link|rebuild|audit|create|init|import|patch|dedupe|global|uninstall|remove|rm|un|prune)$", s) { return .internet }
        let lanceur = va("^(run|run-script|rum)$", s), k: String
        if lanceur { guard let x = r.first?.t else { return .lit }; k = x } else if va("^(test|t|tst|start)$", s) { k = s == "start" ? s : "test" } else if nom == "npm" { return .inconnue } else { k = s }
        if k == r.first?.t { r.removeFirst() }; let av = r.prefix { $0.t != "--" }
        if av.contains(where: { opt($0) && !va("^(-s|--silent|-w|--workspace(=.*)?|--workspaces|--if-present|--watch|--run|--coverage|--ci|--fix)$", $0.t) }) { return .inconnue }
        let pj = ou("package.json"); if vientDe(pj) { return .inconnue }
        var sc: J?; if let t = Self.lire(pj), !t.isEmpty { guard let j = J.lire(t) else { return .inconnue }; sc = j["scripts"] }
        if !lanceur, !va("^(test|t|tst|start)$", s), (sc?[k]?.string ?? "").isEmpty { return .inconnue }
        if va("(^|[_:\\-])(publish|deploy|release|push|upload)([_:\\-]|$)", k, i: true) { return .publie }
        return ["pre" + k, k, "post" + k].contains { sc?[$0]?.string.map(DANGER.va) == true } ? .inconnue : horsDe(r) ? .hors : .courant
    }
    func npx(_ l: [Mot]) -> Risque {
        let a = Array(l.drop { va("^(-y|--yes|--no-install|--no)$", $0.t) }); guard let w = a.first, !opt(w), va(#"^[\w.\-]+$"#, w.t) else { return .internet }
        return Self.existe(racines[0] + "/node_modules/.bin/" + w.t) ? outil(Array(a.dropFirst()), w.t) : .internet
    }
    func python(_ l: [Mot]) -> Risque {
        var a = l; guard let t = a.first?.t else { return .inconnue }; if a.count == 1, va("^(-V|--version)$", t) { return .lit }
        if t == "-c" { return a.count > 1 && !CODE.va(a[1].t) && !horsDe(Array(a[2...])) ? .courant : .inconnue }
        if t == "-m" {
            let k = a.count > 1 ? a[1].t : "", r = Array(a.dropFirst(2)); if k == "pip" { return pip(r) }
            return va(#"^(pytest|unittest|json\.tool|venv|compileall|py_compile|mypy|black|ruff|flake8|isort|pylint|coverage|doctest)$"#, k) ? horsDe(r) ? .hors : .courant : .inconnue
        }
        if t == "-u" { a.removeFirst() }; return script(a, version: false)
    }
    func pip(_ a: [Mot]) -> Risque { va("^(list|show|freeze|check)$", a.first?.t ?? "") ? .courant : .internet }
    func script(_ a: [Mot], version: Bool = true) -> Risque {
        guard let w = a.first, !opt(w) else { return version && va("^(-v|--version)$", a.first?.t ?? "") ? .lit : .inconnue }
        return horsDe(a) ? .hors : lance(ou(w.t))
    }
    func sh(_ l: [Mot]) -> Risque {
        if l.count == 2, va("^-l?c$", l[0].t) { return Risque.juger(l[1].t, [ici] + racines, prof + 1) }
        let a = l.first?.t == "-n" ? Array(l.dropFirst()) : l; guard let w = a.first, !opt(w) else { return .inconnue }; return horsDe(a) ? .hors : lance(ou(w.t), sh: true)
    }

    // MARK: Les fichiers

    func rm(_ a: [Mot]) -> Risque {
        let o = a.filter(opt), n = a.filter { !opt($0) }; if n.isEmpty || o.contains(where: { !va("^-[fivdrR]+$|^--$", $0.t) }) { return .efface }
        if n.contains(where: \.g) { return .efface }; if n.contains(where: sort) { return .hors }; let rec = o.contains { va("[rR]", $0.t) }
        return n.count > 5 || n.contains { w in let f = ou(w.t); return racines.contains(f) || (rec || Self.lire(f) == nil && Self.existe(f)) && !REFAITS.va(Self.nom(f)) } ? .efface : .courant
    }
    func chmod(_ a: [Mot]) -> Risque { a.count > 1 && va(#"^([ugoa]*\+x|[67][0-7][0-7])$"#, a[0].t) && !a.dropFirst().contains { opt($0) || $0.g } ? horsDe(Array(a.dropFirst())) ? .hors : .courant : .inconnue }
    func ecrit(_ a: [Mot]) -> Risque { if a.contains(where: { va("^--(ta|su|ba)", $0.t) }) { return .inconnue }; if horsDe(a) { return .hors }; note(a); return .courant }
    /// Copier vers un dossier écrit à travers les raccourcis qui y sont déjà ; et « cp -r » du Mac peut suivre ceux qu'il copie.
    func copieDehors(_ a: [Mot]) -> Bool {
        let n = a.filter { !opt($0) }; guard n.count > 1, let v = n.last, !sort(v) else { return false }
        let rec = a.contains { opt($0) && va(#"^(-\w*[aRr]|--(rec|arc))"#, $0.t) }
        if !rec, !a.contains(where: \.g) { return n.dropLast().contains { dehors(ou(v.t) + "/" + Self.nom(ou($0.t))) } }
        return fuit((rec ? n : [v]).map { $0.g ? Self.parent(ou(String($0.t.prefix { !"*?[".contains($0) }) + "x")) : ou($0.t) }.filter(Self.existe))
    }
    func sed(_ a: [Mot]) -> Risque {
        var s: [String] = [], n: [Mot] = [], i = false, e = false, k = 0
        while k < a.count {
            let t = a[k].t
            if !opt(a[k]) { n.append(a[k]) } else if t == "-n" {} else if va(#"^-i(\.\w+)?$"#, t) { i = true; if k + 1 < a.count, a[k + 1].t.isEmpty { k += 1 } }
            else if t == "-e", k + 1 < a.count { e = true; k += 1; s.append(a[k].t) } else if !va("^-[Er]$", t) { return .inconnue }
            k += 1
        }
        if !e, !n.isEmpty { s.append(n.removeFirst().t) }; if i { note(n) }; if s.isEmpty { return .inconnue }; if horsDe(n) { return .hors }
        return s.allSatisfy { va(#"^(\d+|\$)(,(\d+|\$))?[pd]$"#, $0) || va(#"^(\d+(,(\d+|\$))?)?s([/|#,@:!])(?:\\.|(?!\4)[^\\\n])*\4(?:\\.|(?!\4)[^\\\n])*\4[gIip\d]*$"#, $0) } ? i ? .courant : .lit : .inconnue
    }
    func awk(_ l: [Mot]) -> Risque {
        var a = l; while let w = a.first, opt(w) { if va("^-F.+$", w.t) { a.removeFirst() } else if va("^-[Fv]$", w.t) { a = Array(a.dropFirst(2)) } else { return .inconnue } }
        return a.isEmpty || va(#"system|getline|[|>@]|ENVIRON|/inet"#, a[0].t) ? .inconnue : horsDe(Array(a.dropFirst())) ? .hors : .lit
    }
    func jq(_ a: [Mot]) -> Risque {
        let n = a.filter { !opt($0) }; if a.contains(where: { opt($0) && !va("^-[a-zA-Z]*$|^--(raw-output|compact-output|slurp|arg|exit-status|null-input|sort-keys)$", $0.t) }) || a.contains(where: { va(#"^-\w*[fL]"#, $0.t) }) || n.isEmpty || va(#"\benv\b|\$ENV|input_filename|\binclude\b|\bimport\b"#, n[0].t, i: true) { return .inconnue }
        return horsDe(Array(n.dropFirst())) ? .hors : .lit
    }
    func find(_ a: [Mot]) -> Risque {
        if a.contains(where: { $0.t == "-delete" }) { return .efface }; if a.contains(where: { va("^-(exec|ok|fprint|fls)", $0.t) }) { return .inconnue }
        return horsDe(a.indices.filter { !($0 > 0 && va("^-(i?name|i?path|i?regex|i?wholename)$", a[$0 - 1].t)) }.map { a[$0] }) ? .hors : .lit
    }
    func grep(_ a: [Mot]) -> Risque {
        if a.contains(where: { va("^--(pre|hostname-bin)($|=)", $0.t) }) { return .inconnue }
        let e = a.contains { va(#"^(-\w*[ef]$|--(regexp|file))"#, $0.t) }, un = a.first { !opt($0) }; return horsDe(e ? a : a.filter { $0 != un }) ? .hors : .lit
    }
    func curl(_ a: [Mot]) -> Risque { let n = a.filter { !opt($0) }; return !n.isEmpty && n.allSatisfy { LOCAL.va($0.t) } && a.allSatisfy { !opt($0) || va("^(-[sSiIfv]+|--(silent|show-error|fail|head|include))$", $0.t) } ? .courant : .internet }
    /// Un outil de fabrication ou de vérification : il travaille dans le dépôt, avec les réglages du dépôt.
    func outil(_ a: [Mot], _ nom: String) -> Risque {
        let s = a.first { !opt($0) }?.t ?? ""
        if va(#"^(publish|deploy|release|release:\w+|upload|push|login|logout|sync|site-deploy)$"#, s, i: true) { return .publie }
        if va("^(install|add|get|update|upgrade|fetch|download|global|pub|package|restore|tool|new|migrate|db)$", s) { return .internet }
        if nom == "go" && a.contains(where: { $0.t.contains("@") || va("^-(exec|toolexec|overlay|modfile)", $0.t) }) || nom == "cargo" && a.contains(where: { va("^--(config|git)", $0.t) }) { return .internet }
        return horsDe(a) ? .hors : .courant
    }
    /// Un script du dépôt : ce qu'il contient est relu, car il en dit plus que son nom.
    func lance(_ f: String, sh: Bool = false) -> Risque {
        guard !vientDe(f), let t = Self.lire(f), !CLES.va(t) else { return .inconnue }
        return (sh || va(#"\.(sh|bash|zsh|bat|cmd|ps1)$"#, f, i: true) || va(#"^#!.*\b(ba|z|da|k)?sh\b"#, t)) && !va(#"^(gradlew|mvnw)(\.\w+)?$"#, Self.nom(f)) && DANGER.va(t) ? .inconnue : .courant
    }
    func lit(_ a: [Mot], _ mauvais: String? = nil) -> Risque { if let mauvais, a.contains(where: { va(mauvais, $0.t) }) { return .inconnue }; return horsDe(a) ? .hors : .lit }

    // MARK: Un morceau

    func un(_ x: Risque.Morceau) -> Risque {
        for (w, e) in x.redir { if sort(w) { return .hors }; if e, git(w) || w.g { return .inconnue } }
        note(x.redir.filter(\.e).map(\.w)); let ecrit = x.redir.contains { $0.e && $0.w.t != "/dev/null" }
        var a = x.mots; while let w = a.first, !w.c, w.t == "!" { a.removeFirst() }
        while let w = a.first, va(#"^[A-Za-z_]\w*="#, w.t) { if !va(#"^(NODE_ENV|CI|FORCE_COLOR|NO_COLOR|PORT|TZ|LANG|LC_ALL|HOST|PYTHONDONTWRITEBYTECODE|RUST_BACKTRACE)=[\w.:\-]*$"#, w.t) { return .inconnue }; a.removeFirst() }
        while let w = a.first { if w.t == "time" { a.removeFirst() } else if w.t == "timeout", a.count > 1, va(#"^\d+[smh]?$"#, a[1].t) { a.removeFirst(2) } else { break } }
        guard let w = a.first else { return ecrit ? .courant : .lit }; if w.g || w.h || opt(w) { return .inconnue }
        let r = programme(w, Array(a.dropFirst())); return r.n == 0 && ecrit ? .courant : r
    }
    func programme(_ w: Mot, _ a: [Mot]) -> Risque {
        let k = w.t; if let m = SUIT[k], a.contains(where: { va(m, $0.t) }), fuit([ici] + a.filter { !opt($0) }.map { ou($0.t) }.filter(Self.existe)) { return .hors }
        if k.contains("/") || k.contains("\\") { return sort(w) || horsDe(a) ? .hors : lance(ou(k)) }
        switch k {
        case "cd", "chdir": guard a.count == 1, !opt(a[0]), a[0].t != "-", !sort(a[0]) else { return .hors }; if a[0].g { return .inconnue }; ici = ou(a[0].t); return .lit
        case "echo", "printf", "true", "false", "sleep", ":": return a.contains(where: \.h) ? .hors : k == "printf" && a.first?.t == "-v" ? .inconnue : .lit
        case "set": return !a.isEmpty && a.allSatisfy { va("^[-+][euxo]+$|^pipefail$", $0.t) } ? .lit : .inconnue
        case "ls", "dir", "cat", "head", "tail", "wc", "stat", "du", "df", "pwd", "which", "where", "whoami", "uname", "basename", "dirname", "realpath", "readlink", "diff", "cmp", "comm", "cut", "nl", "test", "[", "column", "md5sum", "sha1sum", "sha256sum", "shasum", "type": return lit(a)
        case "tr": return .lit
        case "date": return lit(a, #"^(-\w*s|--s)"#)
        case "sort": return lit(a, #"^(-\w*[oT]|--(o|com|te|files0))"#)
        case "uniq": return a.filter { !opt($0) }.count > 1 ? .inconnue : lit(a)
        case "tree": return lit(a, #"^-\w*o"#)
        case "file": return lit(a, #"^(-\w*C|--com)"#)
        case "fd": return lit(a, #"^(-\w*[xX]|--exec)"#)
        case "grep", "egrep", "fgrep", "rg": return grep(a)
        case "awk", "gawk", "mawk": return awk(a)
        case "npm", "pnpm", "yarn": return npm(a, k)
        case "bun": return va(#"\.\w+$"#, a.first?.t ?? "") ? script(a) : npm(a, k)
        case "npx", "bunx": return npx(a)
        case "bash", "sh", "zsh", "dash": return sh(a)
        case "tsx", "ts-node", "ruby", "php", "perl": return script(a)
        case "git": return git(a)
        case "node": return node(a)
        case "sed": return sed(a)
        case "jq": return jq(a)
        case "find": return find(a)
        case "curl": return curl(a)
        case "rm": return rm(a)
        case "chmod": return chmod(a)
        case "cp", "mv": if a.contains(where: { va(#"^(-\w*t|--(ta|pa))"#, $0.t) }) { return .inconnue }; if k == "cp", copieDehors(a) { return .hors }; return a.contains(where: git) ? .inconnue : ecrit(a)
        case "mkdir", "touch", "tee": return a.contains(where: git) ? .inconnue : ecrit(a)
        case "rmdir", "unlink", "shred", "truncate": return .efface
        case "gh", "glab", "vercel", "netlify", "firebase", "wrangler", "fly", "flyctl", "heroku", "twine", "docker", "aws", "gcloud", "az", "kubectl", "terraform", "ssh", "scp", "rsync": return .publie
        case "wget", "brew", "apt", "apt-get", "dnf", "yum", "pacman", "snap", "gem", "bundle", "composer", "poetry", "uv", "uvx", "pipx", "conda", "rustup", "nvm", "corepack": return .internet
        case "sudo", "su", "doas", "chown", "mount", "systemctl", "launchctl", "crontab": return .hors
        default:
            if va(#"^(python[\d.]*|py)$"#, k) { return python(a) }; if va(#"^pip[\d.]*$"#, k) { return pip(a) }
            return OUTILS.va(k) ? a.count == 1 && VERSION.va(a[0].t) ? .lit : outil(a, k) : .inconnue
        }
    }
}
