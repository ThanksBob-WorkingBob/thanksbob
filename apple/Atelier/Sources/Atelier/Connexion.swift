import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif
#if canImport(CryptoKit)
import CryptoKit
#endif

/// Relier un service sans clé à copier : la personne se connecte sur son site (OAuth 2.1 avec PKCE).
public struct Connexion: Codable, Equatable, Sendable {
    public var jeton: String, neuf: String?, fin: Date?, client: String, adresse: String, secret: String?
    public init(jeton: String, neuf: String?, fin: Date?, client: String, adresse: String, secret: String?) { self.jeton = jeton; self.neuf = neuf; self.fin = fin; self.client = client; self.adresse = adresse; self.secret = secret }
    public static let retour = "thanksbob://connexion"
    static func net(_ t: String?) -> URL? { t.flatMap { URL(string: $0) }.flatMap { $0.scheme == "https" && $0.host != nil ? $0 : nil } }
    static func alea(_ n: Int = 32) -> String { b64(Data((0..<n).map { _ in UInt8.random(in: 0...255) })) }
    static func b64(_ d: Data) -> String { d.base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "") }
    static func forme(_ l: [(String, String)]) -> Data { var s = CharacterSet.alphanumerics; s.insert(charactersIn: "-._~"); return Data(l.map { "\($0)=\($1.addingPercentEncoding(withAllowedCharacters: s) ?? "")" }.joined(separator: "&").utf8) }

    /// Ce qu'il faut garder entre l'ouverture de la page et le retour.
    public struct Depart: Sendable { public let page: URL, etat: String; let verif: String, client: String, secret: String?, jetons: URL, ressource: String }

    #if canImport(CryptoKit)
    public static func partir(_ u: URL, portee: String? = nil, envoyer: GitHub.Envoi = GitHub.internet) async throws -> Depart {
        func lire(_ x: URL) async throws -> J? { let (s, d) = try await envoyer(URLRequest(url: x, timeoutInterval: 20)); return s == 200 ? J.lire(String(decoding: d, as: UTF8.self)) : nil }
        func connue(_ x: URL, _ n: String) -> [URL] { let p = x.path == "/" ? "" : x.path; var c = URLComponents(); c.scheme = x.scheme; c.host = x.host; c.port = x.port; return [p, ""].reduce(into: []) { l, q in c.path = "/.well-known/\(n)\(q)"; if let v = c.url, !l.contains(v) { l.append(v) } } }
        var emetteur = u, scopes: String?
        for x in connue(u, "oauth-protected-resource") { if let j = try await lire(x) { if let e = net(j["authorization_servers"]?.array?.first?.string) { emetteur = e }; scopes = j["scopes_supported"]?.array?.compactMap(\.string).joined(separator: " "); break } }
        var m: J?; for x in connue(emetteur, "oauth-authorization-server") + connue(emetteur, "openid-configuration") { m = try await lire(x); if m != nil { break } }
        guard let page = net(m?["authorization_endpoint"]?.string), let jetons = net(m?["token_endpoint"]?.string), let inscrire = net(m?["registration_endpoint"]?.string) else { throw Panne("mcpconnexion") }
        var q = URLRequest(url: inscrire, timeoutInterval: 20); q.httpMethod = "POST"; q.setValue("application/json", forHTTPHeaderField: "Content-Type")
        q.httpBody = Data((["client_name": "Working Bob", "redirect_uris": .liste([.texte(retour)]), "grant_types": ["authorization_code", "refresh_token"], "response_types": ["code"], "token_endpoint_auth_method": "none"] as J).ecrit.utf8)
        let (s, d) = try await envoyer(q); guard 200..<300 ~= s, let j = J.lire(String(decoding: d, as: UTF8.self)), let client = j["client_id"]?.string else { throw Panne("mcpconnexion") }
        let verif = alea(48), etat = alea(), defi = b64(Data(SHA256.hash(data: Data(verif.utf8)))); var c = URLComponents(url: page, resolvingAgainstBaseURL: false)!
        let portees = portee ?? scopes
        c.queryItems = (c.queryItems ?? []) + [("response_type", "code"), ("client_id", client), ("redirect_uri", retour), ("code_challenge", defi), ("code_challenge_method", "S256"), ("state", etat), ("resource", u.absoluteString)].map { URLQueryItem(name: $0, value: $1) } + (portees.map { $0.isEmpty ? [] : [URLQueryItem(name: "scope", value: $0)] } ?? [])
        return Depart(page: c.url!, etat: etat, verif: verif, client: client, secret: j["client_secret"]?.string, jetons: jetons, ressource: u.absoluteString)
    }
    #endif
    private static func demander(_ u: URL, _ l: [(String, String)], _ envoyer: GitHub.Envoi) async throws -> J {
        var q = URLRequest(url: u, timeoutInterval: 20); q.httpMethod = "POST"; q.httpBody = forme(l); q.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type"); q.setValue("application/json", forHTTPHeaderField: "Accept")
        let (s, d) = try await envoyer(q); guard s == 200, let j = J.lire(String(decoding: d, as: UTF8.self)), j["access_token"]?.string != nil else { throw Panne("mcpcle") }; return j
    }
    /// La personne revient de la page : son code devient un accès.
    public static func finir(_ d: Depart, _ r: URL, envoyer: GitHub.Envoi = GitHub.internet) async throws -> Connexion {
        let l = URLComponents(url: r, resolvingAgainstBaseURL: false)?.queryItems ?? [], v = { (n: String) in l.first { $0.name == n }?.value }
        guard v("state") == d.etat, let code = v("code") else { throw Panne("mcpcle") }
        let j = try await demander(d.jetons, [("grant_type", "authorization_code"), ("code", code), ("redirect_uri", retour), ("client_id", d.client), ("code_verifier", d.verif), ("resource", d.ressource)] + (d.secret.map { [("client_secret", $0)] } ?? []), envoyer)
        return Connexion(jeton: j["access_token"]!.string!, neuf: j["refresh_token"]?.string, fin: j["expires_in"]?.int.map { Date().addingTimeInterval(Double($0) - 60) }, client: d.client, adresse: d.jetons.absoluteString, secret: d.secret)
    }
    /// Un accès encore bon, renouvelé s'il le faut.
    public func fraiche(envoyer: GitHub.Envoi = GitHub.internet) async throws -> Connexion {
        guard let fin, fin < Date() else { return self }; guard let neuf, let u = Self.net(adresse) else { throw Panne("mcpcle") }
        let j = try await Self.demander(u, [("grant_type", "refresh_token"), ("refresh_token", neuf), ("client_id", client)] + (secret.map { [("client_secret", $0)] } ?? []), envoyer)
        var c = self; c.jeton = j["access_token"]!.string!; c.neuf = j["refresh_token"]?.string ?? neuf; c.fin = j["expires_in"]?.int.map { Date().addingTimeInterval(Double($0) - 60) }; return c
    }
}
