import Foundation

// Le partage en direct : une discussion suivie par un invité, une adresse MCP pour une autre application, des webhooks. Mêmes règles que bureau/portail.js.
// Chaque lien porte un jeton de 192 bits ; retirer le lien le ferme aussitôt. Ce fichier ne sait rien des discussions : il dit ce que l'on demande, l'application répond.

/// Une demande reçue par le petit serveur du Mac.
public struct Requete: Sendable {
    public static let maxi = 100_000
    public var methode = "", chemin = "", entetes: [String: String] = [:], corps = Data()
    /// Rien tant qu'il en manque un morceau. Trop grosse ou mal écrite : une erreur.
    public static func lire(_ d: Data) throws -> Requete? {
        guard let f = d.range(of: Data("\r\n\r\n".utf8)) else { if d.count > 16_000 { throw Panne("gros") }; return nil }
        let l = String(decoding: d[d.startIndex..<f.lowerBound], as: UTF8.self).components(separatedBy: "\r\n"), p = l[0].split(separator: " ")
        guard p.count == 3, p[2].hasPrefix("HTTP/1") else { throw Panne("commande") }
        var r = Requete(); r.methode = String(p[0]); r.chemin = String(p[1].prefix { $0 != "?" })
        for x in l.dropFirst() { guard let i = x.firstIndex(of: ":") else { continue }; r.entetes[x[..<i].lowercased()] = x[x.index(after: i)...].trimmingCharacters(in: .whitespaces) }
        if r.entetes["transfer-encoding"] != nil { throw Panne("commande") }
        let n = Int(r.entetes["content-length"] ?? "0") ?? -1; guard n >= 0 else { throw Panne("commande") }; guard n <= maxi else { throw Panne("gros") }
        let reste = d[f.upperBound...]; if reste.count < n { return nil }; r.corps = Data(reste.prefix(n)); return r
    }
    var cookie: String? { R(#"(?:^|;\s*)bob=([\w-]{24})"#, []).parts(entetes["cookie"] ?? "")?[1] }
}
public struct ReponseWeb: Sendable {
    public var code = 200, type = "text/plain; charset=utf-8", corps = Data(), plus: [String: String] = [:]
    public init(_ c: Int = 200, _ t: String = "", _ g: String = "text/plain; charset=utf-8", _ p: [String: String] = [:]) { code = c; corps = Data(t.utf8); type = g; plus = p }
    public init(json: J, code: Int = 200) { self.init(code, json.ecrit, "application/json") }
    public var octets: Data {
        let noms = [200: "OK", 202: "Accepted", 400: "Bad Request", 403: "Forbidden", 404: "Not Found", 405: "Method Not Allowed", 413: "Payload Too Large", 429: "Too Many Requests", 503: "Service Unavailable"]
        var e = ["Content-Type": type, "Content-Length": String(corps.count), "Connection": "close", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY", "X-Robots-Tag": "noindex",
                 "Content-Security-Policy": "default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'"]
        for (k, v) in plus { e[k] = v }
        let tete = "HTTP/1.1 \(code) \(noms[code] ?? "OK")\r\n" + e.sorted { $0.key < $1.key }.map { "\($0.key): \($0.value)\r\n" }.joined() + "\r\n"
        return Data(tete.utf8) + corps
    }
}

public struct Portail: Codable, Equatable, Sendable {
    public enum Genre: String, Codable, Sendable, CaseIterable { case invite, mcp, web; public var lettre: String { switch self { case .invite: "i"; case .mcp: "mcp"; case .web: "w" } } }
    public struct Lien: Codable, Equatable, Sendable, Identifiable { public var id: String, genre: Genre, fil: String, nom: String, repondre: Bool, jeton: String, le: Date, vu: Date?; public var chemin: String { "/\(genre.lettre)/\(jeton)" } }
    public struct Client: Codable, Equatable, Sendable, Identifiable { public var id: String, lien: String, nom: String, ok: Bool, vu: Date }
    public var reseau = false, approuver = true, port = 0, liens: [Lien] = [], clients: [Client] = []
    public init() {}

    public static func tirage(_ n: Int) -> String {
        var g = SystemRandomNumberGenerator(); let o = (0..<n).map { _ in UInt8.random(in: 0...255, using: &g) }
        return Data(o).base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
    }
    static func pareil(_ a: String, _ b: String) -> Bool { let x = Array(a.utf8), y = Array(b.utf8); guard x.count == y.count else { return false }; return zip(x, y).reduce(UInt8(0)) { $0 | ($1.0 ^ $1.1) } == 0 }
    @discardableResult public mutating func creer(_ g: Genre, fil: String = "", nom: String = "", repondre: Bool = false) throws -> Lien {
        guard liens.count < 30 else { throw Panne("trop") }
        let l = Lien(id: "p" + Self.tirage(8), genre: g, fil: fil, nom: String(nom.prefix(100)), repondre: repondre, jeton: Self.tirage(24), le: Date(), vu: nil); liens.append(l); return l
    }
    public mutating func retirer(_ id: String) { liens.removeAll { $0.id == id }; clients.removeAll { $0.lien == id } }

    /// Ce que l'application doit faire d'une demande.
    public enum Issue: Sendable {
        case dit(ReponseWeb)
        /// Un appareil inconnu vient d'ouvrir un lien.
        case neuf(ReponseWeb, Client)
        /// La discussion de ce lien, à écrire pour l'invité.
        case etat(Lien)
        case message(Lien, Client, String), web(Lien, String)
        /// Un outil demandé par une autre application : numéro de la question, nom, valeurs.
        case mcp(Lien, J, String, J)
    }
    /// Combien de demandes en une minute, par lien et par appareil.
    public struct Debits: Sendable { private var l: [String: [Date]] = [:]; public init() {}
        mutating func trop(_ k: String, _ n: Int, _ d: Date) -> Bool { let r = (l[k] ?? []).filter { d.timeIntervalSince($0) < 60 } + [d]; l[k] = r; return r.count > n } }

    /// `mots` : fini, attente, ecrit, direct, absent, envoye, votre, envoyer.
    public mutating func repondre(_ r: Requete, _ debits: inout Debits, mots: [String: String], _ d: Date = Date()) -> Issue {
        if r.methode == "GET", r.chemin == "/bob.css" { return .dit(ReponseWeb(200, Self.style, "text/css")) }
        if r.methode == "GET", r.chemin == "/bob.js" { return .dit(ReponseWeb(200, Self.script, "text/javascript")) }
        guard let g = R(#"^/(i|mcp|w)/([\w-]{32})(?:/(etat|message))?$"#, []).parts(r.chemin) else { return .dit(ReponseWeb(404)) }
        if debits.trop("vide", 6000, d) { return .dit(ReponseWeb(429)) }
        guard let n = liens.firstIndex(where: { $0.genre.lettre == g[1] && Self.pareil($0.jeton, g[2]) }) else { return .dit(ReponseWeb(404)) }
        let x = liens[n], suite = g.count > 3 ? g[3] : ""
        if x.genre != .invite {
            guard r.methode == "POST" else { return .dit(ReponseWeb(405)) }; guard suite.isEmpty else { return .dit(ReponseWeb(404)) }
            if debits.trop(x.id, 60, d) { return .dit(ReponseWeb(429)) }; liens[n].vu = d; let t = String(decoding: r.corps, as: UTF8.self)
            if x.genre == .web { return .web(x, t) }
            guard let j = J.lire(t), j.estObjet else { return .dit(ReponseWeb(json: ["jsonrpc": "2.0", "id": .nul, "error": ["code": -32700, "message": "Parse error"]], code: 400)) }
            guard let id = j["id"] else { return .dit(ReponseWeb(202)) }
            func rend(_ y: J) -> Issue { .dit(ReponseWeb(json: ["jsonrpc": "2.0", "id": id, "result": y])) }
            switch j["method"]?.string {
            case "initialize": return rend(["protocolVersion": .texte(j["params"]?["protocolVersion"]?.string ?? "2025-06-18"), "capabilities": ["tools": [:]], "serverInfo": ["name": "Working Bob", "version": "1.0"]])
            case "ping": return rend([:])
            case "tools/list": return rend(["tools": Self.outils])
            case "tools/call":
                let o = j["params"]?["name"]?.string ?? ""; if ["list_conversations", "read_conversation", "send_message"].contains(o) { return .mcp(x, id, o, j["params"]?["arguments"] ?? [:]) }
            default: break
            }
            return .dit(ReponseWeb(json: ["jsonrpc": "2.0", "id": id, "error": ["code": -32601, "message": "Unknown method"]]))
        }
        // Un invité : son navigateur reçoit un numéro, gardé avec le lien, pour l'accepter et le reconnaître.
        let c = r.cookie, connu = clients.firstIndex { $0.id == c && $0.lien == x.id }
        if suite.isEmpty {
            guard r.methode == "GET" else { return .dit(ReponseWeb(405)) }
            var neuf: Client?
            if connu == nil {
                guard clients.count < 200 else { return .dit(ReponseWeb(429)) }
                let nom = (R("iPhone|iPad|Android|Windows|Macintosh|Linux", []).parts(r.entetes["user-agent"] ?? "")?[0] ?? "").replacingOccurrences(of: "Macintosh", with: "Mac")
                neuf = Client(id: Self.tirage(18), lien: x.id, nom: nom, ok: !approuver, vu: d); clients.append(neuf!)
            }
            let p = ReponseWeb(200, Self.page(mots), "text/html; charset=utf-8", ["Set-Cookie": "bob=\(neuf?.id ?? c ?? ""); Path=\(x.chemin); HttpOnly; SameSite=Strict; Max-Age=2592000"])
            return neuf.map { .neuf(p, $0) } ?? .dit(p)
        }
        guard let k = connu else { return .dit(ReponseWeb(403)) }; clients[k].vu = d
        if suite == "etat", r.methode == "GET" { return clients[k].ok ? .etat(x) : .dit(ReponseWeb(json: ["attente": 1])) }
        guard suite == "message", r.methode == "POST", r.entetes["content-type"]?.hasPrefix("application/json") == true else { return .dit(ReponseWeb(405)) }
        guard clients[k].ok, x.repondre else { return .dit(ReponseWeb(403)) }; if debits.trop(clients[k].id, 10, d) { return .dit(ReponseWeb(429)) }
        guard let t = J.lire(String(decoding: r.corps, as: UTF8.self))?["t"]?.string, !t.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return .dit(ReponseWeb(400)) }
        return .message(x, clients[k], String(t.prefix(10000)))
    }
    public static func resultat(_ id: J, _ t: String, rate: Bool = false) -> ReponseWeb {
        var r: J = ["content": [["type": "text", "text": .texte(t)]]]; if rate { r["isError"] = true }; return ReponseWeb(json: ["jsonrpc": "2.0", "id": id, "result": r])
    }

    static let outils: J = [
        ["name": "list_conversations", "description": "List the coding conversations open in Working Bob: id, title, project, whether the AI is working.", "inputSchema": ["type": "object", "properties": [:]], "annotations": ["readOnlyHint": true]],
        ["name": "read_conversation", "description": "Read the latest messages of a conversation.", "inputSchema": ["type": "object", "properties": ["id": ["type": "string"]], "required": ["id"]], "annotations": ["readOnlyHint": true]],
        ["name": "send_message", "description": "Propose a message for a conversation. The owner of the computer approves it before the AI receives it.", "inputSchema": ["type": "object", "properties": ["id": ["type": "string"], "text": ["type": "string"]], "required": ["id", "text"]]],
    ]
    static func net(_ t: String) -> String { t.replacingOccurrences(of: "&", with: "&amp;").replacingOccurrences(of: "<", with: "&lt;").replacingOccurrences(of: ">", with: "&gt;").replacingOccurrences(of: "\"", with: "&quot;").replacingOccurrences(of: "'", with: "&#39;") }
    static func page(_ m: [String: String]) -> String {
        let d = ["fini", "attente", "ecrit", "direct", "absent", "envoye"].map { "data-\($0)=\"\(net(m[$0] ?? ""))\"" }.joined(separator: " "), v = net(m["votre"] ?? "")
        return "<!doctype html><meta charset=utf-8><meta name=viewport content=\"width=device-width\"><title>Working Bob</title><link rel=stylesheet href=/bob.css><body \(d)><header><b>Working Bob</b><small></small></header><main></main><form hidden><textarea maxlength=10000 aria-label=\"\(v)\" placeholder=\"\(v)\"></textarea><button>\(net(m["envoyer"] ?? ""))</button></form><script src=/bob.js defer></script>"
    }
    static let style = #"*{box-sizing:border-box}body{margin:0;font:16px/1.55 system-ui,sans-serif;background:#212121;color:#fff}header{position:sticky;top:0;background:#171717;padding:14px 20px;font-weight:600}header small{display:block;font-weight:400;color:#d0d0d0}main{max-width:760px;margin:auto;padding:20px 20px 150px}article{margin:0 0 18px;white-space:pre-wrap;overflow-wrap:anywhere}article.user{background:#303030;border-radius:14px;padding:12px 16px;margin-left:15%}form{position:fixed;bottom:0;left:0;right:0;background:#171717;padding:14px;display:flex;gap:10px;justify-content:center}textarea{flex:1;max-width:640px;height:54px;resize:none;border:0;border-radius:12px;background:#303030;color:#fff;font:inherit;padding:12px}button{border:0;border-radius:12px;background:#fff;color:#111;font:inherit;font-weight:600;padding:0 20px}@media(prefers-color-scheme:light){body{background:#fff;color:#111}header,form{background:#f2f2f2}header small{color:#444}article.user,textarea{background:#e6e6e6;color:#111}button{background:#111;color:#fff}}"#
    // La page de l'invité : tout est écrit comme du texte, jamais comme du HTML.
    static let script = #"""
    const m=document.querySelector('main'),s=document.querySelector('header small'),f=document.querySelector('form'),t=document.querySelector('textarea'),d=document.body.dataset;let vu='';
    async function voir(){try{const r=await fetch(location.pathname+'/etat',{cache:'no-store'});if(r.status===404){s.textContent=d.fini;f.remove();return}if(r.ok){const x=await r.json();if(x.attente){s.textContent=d.attente}else{document.querySelector('header b').textContent=x.titre;document.title=x.titre;s.textContent=x.ecrit?d.ecrit:d.direct;f.hidden=!x.repondre;const k=JSON.stringify(x.l);if(k!==vu){vu=k;const bas=innerHeight+scrollY>document.body.scrollHeight-80;m.replaceChildren(...x.l.map(y=>{const a=document.createElement('article');a.className=y.r==='user'?'user':'';a.textContent=y.t;return a}));if(bas)scrollTo(0,document.body.scrollHeight)}}}else s.textContent=d.absent}catch{s.textContent=d.absent}setTimeout(voir,document.hidden?10000:2000)}
    f.onsubmit=async e=>{e.preventDefault();const x=t.value.trim();if(!x)return;const r=await fetch(location.pathname+'/message',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({t:x})}).catch(()=>null);if(r&&r.ok){t.value='';t.placeholder=d.envoye}else t.placeholder=d.absent};voir();
    """#
}
