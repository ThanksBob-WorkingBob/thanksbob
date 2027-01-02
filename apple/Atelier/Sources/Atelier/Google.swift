import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// Gmail, Google Agenda et Google Drive, avec le compte Google de la personne. Mêmes demandes que docs/js/connexions.js.
/// Le Mac parle directement à Google, sans serveur intermédiaire. L'accès dure une heure, puis Google redemande l'accord.
public enum Google: String, CaseIterable, Sendable {
    case gmail, gagenda, gdrive
    /// Le nom public de l'application chez Google : ce n'est pas un secret.
    static let client = "565861730093-lv00sj1klovp7cn93blu6lgjanhjk5rc.apps.googleusercontent.com"
    /// Google n'accepte qu'une page web : elle rend tout de suite la réponse à l'application.
    static let retour = "https://app.thanksbob.app/"
    public var adresse: String { "google:" + rawValue }
    public init?(_ s: ServeurMCP) { guard let u = s.url, u.hasPrefix("google:") else { return nil }; self.init(rawValue: String(u.dropFirst(7))) }
    var portees: [String] {
        let g = "https://www.googleapis.com/auth/"
        return switch self { case .gmail: [g + "gmail.readonly", g + "gmail.compose"]; case .gagenda: [g + "calendar.events"]; case .gdrive: [g + "drive.readonly"] }
    }

    // MARK: Connexion

    /// La page où la personne choisit son compte et donne son accord.
    public static func partir(_ l: [Google], mail: String? = nil) -> (page: URL, etat: String) {
        let etat = "apple." + Connexion.alea(); var c = URLComponents(string: "https://accounts.google.com/o/oauth2/v2/auth")!
        c.queryItems = [.init(name: "client_id", value: client), .init(name: "response_type", value: "token"), .init(name: "scope", value: l.flatMap(\.portees).joined(separator: " ")), .init(name: "state", value: etat), .init(name: "redirect_uri", value: retour), mail.map { .init(name: "login_hint", value: $0) } ?? .init(name: "prompt", value: "select_account")]
        return (c.url!, etat)
    }
    /// La personne revient : l'accès, et les seules applications qu'elle a autorisées.
    public static func finir(_ r: URL, etat: String, voulues: [Google]) throws -> (acces: Connexion, ok: [Google]) {
        var c = URLComponents(); c.percentEncodedQuery = URLComponents(url: r, resolvingAgainstBaseURL: false)?.percentEncodedFragment?.replacingOccurrences(of: "+", with: "%20")
        let v = { (n: String) in c.queryItems?.first { $0.name == n }?.value }
        guard v("state") == etat, let t = v("access_token"), !t.isEmpty else { throw Panne("mcpcle") }
        let recus = v("scope").map { Set($0.split(separator: " ").map(String.init)) }, ok = voulues.filter { x in recus.map { x.portees.allSatisfy($0.contains) } ?? true }
        guard !ok.isEmpty else { throw Panne("googlerien") }
        return (Connexion(jeton: t, neuf: nil, fin: Date().addingTimeInterval((v("expires_in").flatMap(Double.init) ?? 3600) - 60), client: client, adresse: "", secret: nil), ok)
    }

    // MARK: Outils

    public var outils: [OutilMCP] {
        func o(_ n: String, _ d: String, _ c: [(String, String)], _ voulus: [String], lit: Bool) -> OutilMCP {
            var x = OutilMCP(nom: n, dit: d, schema: J.objet([("type", "object"), ("properties", .objet(c.map { ($0, ["type": "string", "description": .texte($1)]) })), ("required", .liste(voulus.map(J.texte)))]).ecrit)
            x.lecture = lit; return x
        }
        return switch self {
        case .gmail: [
            o("chercher_mails", "List the most recent emails: id, date, sender, subject and first words. Without a search, the latest received.", [("recherche", "Words or name to look for, optional.")], [], lit: true),
            o("lire_mail", "Read the full text of an email found by chercher_mails.", [("id", "Id of the email.")], ["id"], lit: true),
            o("envoyer_mail", "Send an email. The person reads it and approves before it leaves.", [("destinataire", "Email address."), ("objet", "Subject."), ("texte", "Full text of the email.")], ["destinataire", "objet", "texte"], lit: false)]
        case .gagenda: [
            o("voir_agenda", "List the events between two dates.", [("du", "First day, format 2026-12-31."), ("au", "Last day included, same format.")], ["du", "au"], lit: true),
            o("ajouter_rendez_vous", "Add an event. The person approves first.", [("titre", "Title."), ("debut", "Local date and time, format 2026-12-31T14:00."), ("fin", "End, same format, optional."), ("lieu", "Place, optional.")], ["titre", "debut"], lit: false)]
        case .gdrive: [
            o("chercher_fichiers", "List the most recent files of Google Drive. Without a search, the last changed.", [("recherche", "Words of the name or the content, optional.")], [], lit: true),
            o("lire_fichier", "Read the text of a file found by chercher_fichiers.", [("id", "Id of the file.")], ["id"], lit: true)]
        }
    }

    /// Fait ce que l'IA demande. `lire` : le texte d'un fichier de Drive, lu par l'application.
    public func faire(_ nom: String, _ a: J, jeton: String, zone: TimeZone = .current, envoyer: @escaping GitHub.Envoi = GitHub.internet, lire: @Sendable (Data, String) async throws -> String) async throws -> String {
        let y = Appel(jeton: jeton, envoyer: envoyer), t = { (n: String) in a[n]?.string ?? "" }
        guard let o = outils.first(where: { $0.nom == nom }), let s = J.lire(o.schema) else { throw Panne("mcp", "Unknown tool.") }
        let manque = (s["required"]?.array ?? []).compactMap(\.string).filter { t($0).isEmpty }
        guard manque.isEmpty else { throw Panne("mcp", "Missing: \(manque.joined(separator: ", ")). Ask the person.") }
        let id = t("id").addingPercentEncoding(withAllowedCharacters: .alphanumerics.union(.init(charactersIn: "-_"))) ?? ""
        let gm = "https://gmail.googleapis.com/gmail/v1/users/me/", ga = "https://www.googleapis.com/calendar/v3/calendars/primary/events", gd = "https://www.googleapis.com/drive/v3/files"
        switch nom {
        case "chercher_mails":
            let q = t("recherche"), l = try await y.json(gm + "messages", [("maxResults", "8"), ("q", q.isEmpty ? "in:inbox" : q)])["messages"]?.array ?? []
            let d = try await withThrowingTaskGroup(of: (Int, J).self) { g in
                for (i, x) in l.enumerated() { if let n = x["id"]?.string { g.addTask { (i, try await y.json(gm + "messages/" + n, [("format", "metadata"), ("metadataHeaders", "From"), ("metadataHeaders", "Subject")])) } } }
                var r: [(Int, J)] = []; for try await x in g { r.append(x) }; return r.sorted { $0.0 < $1.0 }.map(\.1)
            }
            return Self.rendre(d.map { m in
                let h = { (n: String) in m["payload"]?["headers"]?.array?.first { $0["name"]?.string?.lowercased() == n }?["value"]?.string ?? "" }
                let quand = Date(timeIntervalSince1970: (Double(m["internalDate"]?.string ?? "") ?? 0) / 1000)
                return "id \(m["id"]?.string ?? "") | \(Self.dite(quand, zone)) | \(h("from")) | \(h("subject")) | \(Savoir.page(m["snippet"]?.string ?? ""))"
            }, "No email found.")
        case "lire_mail": let c = Self.corps(try await y.json(gm + "messages/" + id, [("format", "full")])["payload"] ?? .nul); return c.isEmpty ? "This email has no text." : c
        case "envoyer_mail":
            _ = try await y.json(gm + "messages/send", corps: ["raw": .texte(Connexion.b64(Data(try Self.mail(t("destinataire"), t("objet"), t("texte")).utf8)))]); return "Email sent."
        case "voir_agenda":
            let f = String(t("au").prefix(10)), l = try await y.json(ga, [("singleEvents", "true"), ("orderBy", "startTime"), ("maxResults", "40"), ("timeMin", Self.iso(try Self.date(t("du").prefix(10) + "T00:00", zone))), ("timeMax", Self.iso(try Self.date(f + "T23:59", zone).addingTimeInterval(59)))])["items"]?.array ?? []
            return Self.rendre(l.map { e in
                let d = e["start"]?["date"]?.string.map { $0 + " all day" } ?? e["start"]?["dateTime"]?.string.map { x in ISO8601DateFormatter().date(from: x).map { Self.dite($0, zone) } ?? x } ?? ""
                return ([d, e["summary"]?.string ?? "Untitled"] + (e["location"]?.string.map { [$0] } ?? [])).joined(separator: " | ")
            }, "No event.")
        case "ajouter_rendez_vous":
            let d = try Self.date(t("debut"), zone), f = t("fin").isEmpty ? d.addingTimeInterval(3600) : try Self.date(t("fin"), zone)
            var c: [(String, J)] = [("summary", .texte(t("titre"))), ("start", ["dateTime": .texte(Self.iso(d))]), ("end", ["dateTime": .texte(Self.iso(f))])]; if !t("lieu").isEmpty { c.append(("location", .texte(t("lieu")))) }
            _ = try await y.json(ga, corps: .objet(c)); return "Event added."
        case "chercher_fichiers":
            let m = R(#"[\\']"#).remplacer(t("recherche"), par: " ").trimmingCharacters(in: .whitespaces), q = "trashed = false and mimeType != 'application/vnd.google-apps.folder'" + (m.isEmpty ? "" : " and (name contains '\(m)' or fullText contains '\(m)')")
            let l = try await y.json(gd, [("pageSize", "10"), ("fields", "files(id,name,mimeType,modifiedTime)"), ("q", q)] + (m.isEmpty ? [("orderBy", "modifiedTime desc")] : []))["files"]?.array ?? []
            return Self.rendre(l.map { "id \($0["id"]?.string ?? "") | \($0["name"]?.string ?? "") | changed \($0["modifiedTime"]?.string?.prefix(16) ?? "")" }, "No file found.")
        case "lire_fichier":
            let f = try await y.json(gd + "/" + id, [("fields", "name,mimeType,size")]), sorte = f["mimeType"]?.string ?? "", google = sorte.hasPrefix("application/vnd.google-apps.")
            guard google || (Double(f["size"]?.string ?? "") ?? 0) <= 2e7 else { throw Panne("mcp", "This file is too big.") }
            let b = try await y.octets(gd + "/" + id + (google ? "/export" : ""), [google ? ("mimeType", sorte.contains("spreadsheet") ? "text/csv" : "text/plain") : ("alt", "media")])
            let x = google ? String(decoding: b, as: UTF8.self) : try await lire(b, f["name"]?.string ?? "")
            return x.isEmpty ? "This file is empty." : x.count > 60000 ? x.prefix(60000) + "\n[cut]" : x
        default: throw Panne("mcp", "Unknown tool.")
        }
    }
    /// Les mails arrivés depuis une date, pour un flux qui part sur un mail (demande du propriétaire). `mots` : ce qu'ils doivent contenir ; `vus` : ceux qu'on a déjà lus.
    public static func arrives(_ depuis: Date, mots: String = "", vus: Set<String> = [], jeton: String, envoyer: @escaping GitHub.Envoi = GitHub.internet) async throws -> [MailArrive] {
        let y = Appel(jeton: jeton, envoyer: envoyer), gm = "https://gmail.googleapis.com/gmail/v1/users/me/messages", m = Self.cherches(mots)
        let l = try await y.json(gm, [("maxResults", "25"), ("q", "in:inbox -from:me after:\(Int(depuis.timeIntervalSince1970))" + (m.isEmpty ? "" : " " + m))])["messages"]?.array ?? []
        var r: [MailArrive] = []
        for x in l { guard let n = x["id"]?.string, !vus.contains(n) else { continue }; r.append(Self.mailLu(try await y.json(gm + "/" + n, [("format", "full")]), n)) }
        return r.filter { $0.le >= depuis }.sorted { $0.le < $1.le }
    }
    private static func cherches(_ t: String) -> String { R(#"["\\]"#, []).remplacer(t, par: " ").trimmingCharacters(in: .whitespacesAndNewlines) }
    private static func mailLu(_ m: J, _ id: String) -> MailArrive {
        let h = { (n: String) in m["payload"]?["headers"]?.array?.first { $0["name"]?.string?.lowercased() == n }?["value"]?.string ?? "" }
        return MailArrive(id: id, de: h("from"), ob: h("subject"), le: Date(timeIntervalSince1970: (Double(m["internalDate"]?.string ?? "") ?? 0) / 1000), t: Self.corps(m["payload"] ?? .nul))
    }
    /// Le dernier mail qui correspond : pour essayer un flux.
    public static func dernierMail(mots: String, jeton: String, envoyer: @escaping GitHub.Envoi = GitHub.internet) async throws -> MailArrive? {
        let y = Appel(jeton: jeton, envoyer: envoyer), gm = "https://gmail.googleapis.com/gmail/v1/users/me/messages", m = Self.cherches(mots)
        guard let n = try await y.json(gm, [("maxResults", "1"), ("q", "in:inbox -from:me" + (m.isEmpty ? "" : " " + m))])["messages"]?.array?.first?["id"]?.string else { return nil }
        return Self.mailLu(try await y.json(gm + "/" + n, [("format", "full")]), n)
    }
    /// L'adresse du compte relié : Google sait alors lequel proposer la fois suivante.
    public static func mail(_ jeton: String, _ l: [Google], envoyer: @escaping GitHub.Envoi = GitHub.internet) async -> String? {
        let y = Appel(jeton: jeton, envoyer: envoyer)
        if l.contains(.gmail) { return try? await y.json("https://gmail.googleapis.com/gmail/v1/users/me/profile")["emailAddress"]?.string }
        return l.contains(.gdrive) ? try? await y.json("https://www.googleapis.com/drive/v3/about", [("fields", "user(emailAddress)")])["user"]?["emailAddress"]?.string : nil
    }

    private struct Appel: Sendable {
        let jeton: String, envoyer: GitHub.Envoi
        func octets(_ u: String, _ l: [(String, String)] = [], corps: J? = nil) async throws -> Data {
            // Le « + » d'une recherche veut dire une espace dans une adresse : il s'écrit autrement.
            var c = URLComponents(string: u)!; if !l.isEmpty { c.queryItems = l.map { .init(name: $0, value: $1) }; c.percentEncodedQuery = c.percentEncodedQuery?.replacingOccurrences(of: "+", with: "%2B") }
            var q = URLRequest(url: c.url!, timeoutInterval: 60); q.setValue("Bearer " + jeton, forHTTPHeaderField: "Authorization")
            if let corps { q.httpMethod = "POST"; q.httpBody = Data(corps.ecrit.utf8); q.setValue("application/json", forHTTPHeaderField: "Content-Type") }
            let (s, d) = try await envoyer(q); if s == 401 { throw Panne("mcpcle") }; guard 200..<300 ~= s else { throw Panne("mcp", "HTTP \(s)") }; return d
        }
        func json(_ u: String, _ l: [(String, String)] = [], corps: J? = nil) async throws -> J { J.lire(String(decoding: try await octets(u, l, corps: corps), as: UTF8.self)) ?? .nul }
    }

    static func rendre(_ l: [String], _ vide: String) -> String { l.isEmpty ? vide : l.joined(separator: "\n") }
    static func iso(_ d: Date) -> String { ISO8601DateFormatter().string(from: d) }
    static func dite(_ d: Date, _ z: TimeZone) -> String { let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.timeZone = z; f.dateFormat = "EEE yyyy-MM-dd HH:mm"; return f.string(from: d) }
    static func date(_ t: String, _ z: TimeZone) throws -> Date {
        if let d = ISO8601DateFormatter().date(from: t) { return d }
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.timeZone = z
        for m in ["yyyy-MM-dd'T'HH:mm", "yyyy-MM-dd'T'HH:mm:ss", "yyyy-MM-dd HH:mm", "yyyy-MM-dd"] { f.dateFormat = m; if let d = f.date(from: t) { return d } }
        throw Panne("mcp", "Unreadable date: \(t)")
    }
    /// Le mail, tel que Gmail l'attend. L'adresse n'a ni espace ni retour à la ligne : rien ne peut s'ajouter à l'en-tête.
    static func mail(_ a: String, _ objet: String, _ texte: String) throws -> String {
        guard let m = R(#"[^\s<>,;"']+@[^\s<>,;"']+\.[^\s<>,;"']+"#).parts(a)?[0] else { throw Panne("mcp", "The email address is missing or incomplete.") }
        return "To: \(m)\r\nSubject: =?UTF-8?B?\(Data(objet.utf8).base64EncodedString())?=\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" + Data(texte.utf8).base64EncodedString(options: [.lineLength76Characters, .endLineWithCarriageReturn, .endLineWithLineFeed])
    }
    /// Le texte d'un mail : le texte simple d'abord, sinon celui de la page.
    static func corps(_ p: J) -> String {
        func net(_ j: J) -> String? {
            guard let t = j["body"]?["data"]?.string?.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/") else { return nil }
            return Data(base64Encoded: t + String(repeating: "=", count: (4 - t.count % 4) % 4)).map { String(decoding: $0, as: UTF8.self) }
        }
        let sorte = p["mimeType"]?.string ?? ""
        if sorte == "text/plain", let t = net(p), !t.isEmpty { return t }
        let l = (p["parts"]?.array ?? []).map { ($0["mimeType"]?.string, corps($0)) }.filter { !$0.1.isEmpty }
        if let c = l.first(where: { $0.0 == "text/plain" }) ?? l.first { return c.1 }
        return sorte == "text/html" ? net(p).map(Savoir.page) ?? "" : ""
    }
}
