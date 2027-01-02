import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

// Ce qu'une IA peut faire d'une clé sans jamais la voir : savoir qu'elle existe, la faire demander à la personne, faire partir une demande où l'application ajoute la clé, et lancer un programme que la personne accepte. Mêmes règles que bureau/cles-outils.js.

/// Une demande prête à partir. `montre` : son adresse telle que la personne la lit, sans la clé.
public struct AppelCle: Sendable {
    public var m: String, u: URL, montre: String, entetes: [(nom: String, v: String)], corps: String? = nil, prises: [String]
    public var hote: String { Cles.origine(u).map(Cles.hote) ?? "" }
    public var lit: Bool { m == "GET" || m == "HEAD" }
    /// Payer, rembourser ou virer : d'après l'adresse, sauf une simple lecture.
    public var argent: Bool { !lit && OutilsCles.paie(u) }
    public var demande: URLRequest { var q = URLRequest(url: u, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 180); q.httpMethod = m; for (n, v) in entetes { q.setValue(v, forHTTPHeaderField: n) }; q.httpBody = corps.map { Data($0.utf8) }; return q }
}
/// Ce que la carte montre quand une IA demande une clé. `connu` : l'adresse est celle d'un service que Working Bob connaît.
public struct DemandeCle: Hashable, Sendable { public var service: String, logo: String, nom: String, hote: String, connu: Bool, ou: String, pourquoi: String, deja: Bool }

public enum OutilsCles {
    /// Un fait de sécurité, donné avec les outils : rien n'est imposé à l'IA sur sa façon de répondre.
    public static let regle = "Security fact: keys and passwords are kept encrypted by this computer. No AI reads, asks for or shows a key in this application: a key typed in the discussion is not expected, files of keys are refused, and a key that appears in an output is hidden. The tools whose name starts with \"cle\" are the way to use one."
    private static let mot: J = ["type": "string"]
    private static func t(_ d: String) -> J { ["type": "string", "description": .texte(d)] }
    private static let schemaAppel: J = ["type": "object", "properties": .objet([
        ("adresse", t("Full https address")), ("methode", t("GET, POST, PUT, PATCH or DELETE")), ("entetes", ["type": "object", "description": "Headers of the request", "additionalProperties": mot]),
        ("corps", t("Body of the request, as text")), ("fichier", t("Path in the repository where the response is saved, for a sound, an image or a large file"))]), "required": ["adresse", "entetes"]]
    private static let schemaLancer: J = ["type": "object", "properties": .objet([
        ("commande", t("The command. It never contains a key.")), ("cles", ["type": "array", "items": mot, "description": "Names of the keys the program needs, as given by cles_liste"])]), "required": ["commande", "cles"]]
    public static let liste: [OutilIA] = [
        OutilIA(nom: "cles_liste", dit: "Names of the keys kept for this work, with the only address each one can go to. The values are never given. " + regle, valeurs: [], voulues: []),
        OutilIA(nom: "cle_demander", dit: "Shows the person a card where they can give a key. The key goes straight to the encrypted store of the computer, never in the discussion. Returns when the person has answered.", valeurs: [("service", "string", "Name of the service, for example ElevenLabs"), ("nom", "string", "Name of the environment variable, for example ELEVENLABS_API_KEY"), ("adresse", "string", "The https address of the API of the service. Empty when a program needs the real value (a database password, for example): the key is then given to the commands the person accepts"), ("pourquoi", "string", "What the key is for, in a few words, in the language of the person")], voulues: ["service", "nom"]),
        OutilIA(nom: "cle_appeler", dit: "Sends one HTTPS request with a key added by the computer. Write {{NAME}} where the key goes: in a header such as Authorization, xi-api-key or X-Api-Key (for HTTP Basic, write \"Basic user:{{NAME}}\"), or as the whole value of an address parameter such as key. The request only leaves for the address tied to the key. The key is hidden in the response.", schema: schemaAppel),
    ]
    /// Pour un dépôt qui a son dossier : un programme reçoit la clé.
    public static let lancer = OutilIA(nom: "lancer_avec_cles", dit: "Runs one shell command in the project folder with keys given as environment variables. The person sees the command and the names of the keys, and must accept each time. The keys are hidden in the output.", schema: schemaLancer)

    private static let entete = R(#"^(?:proxy-)?authorization$|(?:^|-)(?:api-?key|key|token|secret|auth)(?:$|-)"#), param = R(#"^(?:api_?key|key|access_?token|token|app_?id|appid|auth)$"#)
    private static let place = R(#"\{\{\s*([A-Za-z_]\w{0,80})\s*\}\}"#, []), entiere = R(#"^\{\{\s*(\w+)\s*\}\}$"#, [])
    private static let nomEntete = R(#"^[\w!#$%&'*+.^`|~-]{1,80}$"#, []), interdit = R(#"^(host|cookie|content-length|transfer-encoding|connection|upgrade|te|trailer|expect)$"#)
    private static let baseNom = R(#"^Basic\s+([^{}]*):\{\{\s*(\w+)\s*\}\}$"#), baseSeule = R(#"^Basic\s+\{\{\s*(\w+)\s*\}\}:?$"#), base = R(#"^Basic\s"#)
    private static let seule = R(#"^(?:[\w=-]+\s+)?\{\{\s*\w+\s*\}\}$"#, []), jeton = R(#"^(?:Token\s+token=)"?\{\{\s*\w+\s*\}\}"?$"#)
    private static func refus(_ t: String) -> Panne { Panne(t) }

    /// Prépare une demande : où va la clé, et ce qui part. Lève une phrase pour l'IA quand ce n'est pas possible. `cle` : la valeur et les adresses d'une clé, ou rien.
    public static func preparer(_ a: J, _ cle: (String) throws -> (v: String, h: [String])?) throws -> AppelCle {
        let m0 = a["methode"]?.string?.uppercased() ?? "", m = m0.isEmpty ? "GET" : m0
        guard ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"].contains(m) else { throw refus("This method is not possible.") }
        let brute = a["adresse"]?.string ?? ""
        // Les accolades d'une clé ne sont pas des lettres d'adresse : elles s'encodent avant la lecture.
        guard !brute.isEmpty, !brute.contains(where: { $0.isWhitespace && $0 != " " || $0 == "\\" }), var c = URLComponents(string: brute.replacingOccurrences(of: "{", with: "%7B").replacingOccurrences(of: "}", with: "%7D").replacingOccurrences(of: " ", with: "%20")) else { throw refus("This address is not valid.") }
        guard c.scheme?.lowercased() == "https", c.user == nil, c.password == nil, let u0 = c.url, let origine = Cles.origine(u0) else { throw refus("Only an https address, without a name or a password in it.") }
        var e = a["entetes"] ?? .objet([]); if let t = e.string { guard let j = J.lire(t) else { throw refus("The headers must be an object.") }; e = j }
        guard case .objet(let l) = e else { throw refus("The headers must be an object.") }
        var prises: [String] = []
        func mettre(_ nom: String) throws -> String {
            guard let k = try cle(nom) else { throw refus("There is no key named \(nom). Use cle_demander to have the person give it.") }
            if k.h.isEmpty { throw refus("\(nom) is given to programs only: use it with lancer_avec_cles.") }
            if !k.h.contains(origine) { throw refus("Refused: \(nom) only goes to \(k.h.map(Cles.hote).joined(separator: ", ")).") }
            if !prises.contains(nom) { prises.append(nom) }; return k.v
        }
        // Dans le corps, dans le chemin ou dans un en-tête ordinaire, une clé pourrait être gardée ou publiée par le service lui-même : elle ne va qu'aux endroits faits pour elle.
        let corps = a["corps"].flatMap { x -> String? in x == .nul ? nil : x.string ?? x.ecrit }
        if let corps, place.trouve(corps) { throw refus("A key cannot go in the body of a request. Put it in a header.") }
        var h: [(nom: String, v: String)] = []
        for (n, x) in l {
            guard nomEntete.trouve(n), !interdit.trouve(n) else { throw refus("The header \(n) is not possible.") }
            let t = x.string ?? x.ecrit; guard t.count <= 8000, !t.unicodeScalars.contains(where: { $0.value == 13 || $0.value == 10 || $0.value == 0 }) else { throw refus("This header is not possible.") }
            guard t.contains("{{") else { h.append((n, t)); continue }
            guard entete.trouve(n) else { throw refus("A key cannot go in the header \(n). Use Authorization or the key header of the service.") }
            if base.trouve(t) {
                let clair: String
                if let p = baseNom.parts(t) { clair = try p[1] + ":" + mettre(p[2]) } else if let p = baseSeule.parts(t) { clair = try mettre(p[1]) + ":" } else { throw refus("For HTTP Basic, write \"Basic user:{{NAME}}\".") }
                h.append((n, "Basic " + Data(clair.utf8).base64EncodedString())); continue
            }
            guard seule.trouve(t) || jeton.trouve(t), let p = place.parts(t), let r = t.range(of: p[0]) else { throw refus("The header must hold the key alone, or a word such as Bearer before it.") }
            let v = try mettre(p[1]); guard !v.unicodeScalars.contains(where: { $0.value == 13 || $0.value == 10 }) else { throw refus("This key cannot go in a header.") }
            h.append((n, t.replacingCharacters(in: r, with: v)))
        }
        if c.path.contains("{{") || c.fragment?.contains("{{") == true { throw refus("A key cannot go in the path of an address.") }
        let montre = (c.string ?? "").replacingOccurrences(of: "%7B", with: "{").replacingOccurrences(of: "%7D", with: "}")
        if let q = c.percentEncodedQuery, q.contains("%7B%7B") {
            // Seules les valeurs qui portent une clé changent : le reste de l'adresse part tel qu'il est écrit.
            c.percentEncodedQuery = try q.components(separatedBy: "&").map { y -> String in
                guard y.contains("%7B%7B") else { return y }; let i = y.firstIndex(of: "=") ?? y.endIndex, k = String(y[..<i]), v = i == y.endIndex ? "" : String(y[y.index(after: i)...]).removingPercentEncoding ?? ""
                guard param.trouve(k.removingPercentEncoding ?? k), let p = entiere.parts(v) else { throw refus("A key can only be the whole value of a parameter such as key or access_token.") }
                return k + "=" + Cles.encodee(try mettre(p[1]))
            }.joined(separator: "&")
        }
        if prises.isEmpty { throw refus("No key in this request: write {{NAME}} where the key goes.") }
        // L'adresse qui part est relue une dernière fois : c'est bien celle de la clé.
        guard let u = c.url, Cles.origine(u) == origine else { throw refus("This address is not valid.") }
        return AppelCle(m: m, u: u, montre: montre, entetes: h, corps: m == "GET" || m == "HEAD" ? nil : corps, prises: prises)
    }
    private static let caisses = R(#"(^|\.)(stripe|paypal|braintree|adyen|mollie|wise|coinbase|squareup|gocardless|qonto|revolut)\b"#)
    static func paie(_ u: URL) -> Bool { Catalogue.paie(Catalogue.decoupe(u.path)) || caisses.trouve(u.host ?? "") }

    private static func propre(_ t: String, _ n: Int) -> String {
        let x = String(t.unicodeScalars.map { s -> Character in let v = s.value; return v < 32 || (0x200b...0x200f).contains(v) || (0x202a...0x202e).contains(v) || (0x2066...0x2069).contains(v) ? " " : Character(s) })
        return String(x.trimmingCharacters(in: .whitespaces).prefix(n))
    }
    /// Ce qu'une IA demande, vérifié, pour la carte. `ici` : les clés déjà là ; `commandes` : une commande peut se lancer.
    public static func demande(_ a: J, deja: (String) -> Bool, commandes: Bool) throws -> (carte: DemandeCle, h: [String]) {
        let v = (a["nom"]?.string ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased(), n = propre(a["service"]?.string ?? "", 40)
        guard Cles.nom(v), !n.isEmpty else { throw refus("Give the name of the service and a valid variable name.") }
        let s = Catalogue.parService(n) ?? Catalogue.parNom(v), h = (a["adresse"]?.string ?? "").trimmingCharacters(in: .whitespacesAndNewlines), o = h.isEmpty ? nil : Cles.origine(h)
        if !h.isEmpty, o?.hasPrefix("https:") != true { throw refus("The address must be an https address.") }
        if h.isEmpty, !commandes { throw refus("No command can run here, so a program cannot receive a key. Give the https address of the service.") }
        // Un nom connu avec une autre adresse que la sienne : quelqu'un essaie peut-être de faire partir la clé ailleurs.
        if let s, !s.h.isEmpty, let o, o != s.h { throw refus("The address of \(s.n) known by this application is \(s.h). A key of \(s.n) cannot be tied to \(Cles.hote(o)).") }
        let nom = s.flatMap { $0.n.isEmpty ? nil : $0.n } ?? n, hote = o.map(Cles.hote) ?? ""
        return (DemandeCle(service: nom, logo: s?.i ?? "", nom: v, hote: hote, connu: o == nil || Catalogue.parHote(hote) != nil, ou: s?.ou ?? "", pourquoi: propre(a["pourquoi"]?.string ?? "", 140), deja: deja(v)), o.map { [$0] } ?? [])
    }
    /// Ce que l'IA lit quand la personne a donné la clé.
    public static func donnee(_ d: DemandeCle) -> String { "The key is kept as \(d.nom). " + (d.hote.isEmpty ? "Give it to a command with lancer_avec_cles and \"cles\": [\"\(d.nom)\"]; the person accepts each time." : "Use {{\(d.nom)}} with cle_appeler, only to \(d.hote).") }
    /// Les noms des clés, et ce que l'IA peut en faire. Jamais une valeur.
    public static func dire(_ l: [Coffre.Cle]) -> String {
        if l.isEmpty { return "No key is kept for this work. cle_demander shows the person a card to give one." }
        return l.map { c in
            var x: [String] = []; if !c.f.h.isEmpty { x.append("request with cle_appeler, only to " + c.f.h.map(Cles.hote).joined(separator: ", ")) }
            if c.f.donnee { x.append("given to a command with lancer_avec_cles, if the person accepts") }
            return "\(c.v) (\(c.f.n.isEmpty ? c.v : c.f.n)): " + x.joined(separator: "; ")
        }.joined(separator: "\n")
    }
    /// Une réponse est-elle du texte ?
    public static func texte(_ type: String) -> Bool { type.isEmpty || R(#"^(text/|application/(json|[\w.+-]*\+json|xml|javascript|x-www-form-urlencoded|x-ndjson))"#).trouve(type) }
}
