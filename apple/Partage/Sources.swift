import EventKit
import Foundation

enum PanneSource: Error {
    case reseau, introuvable, autorisation, refus, motDePasse, compte, sujet

    var dire: String {
        switch self {
        case .reseau, .refus: String(localized: "Pas de réponse. Vérifiez votre connexion.")
        case .introuvable: String(localized: "Rien trouvé. Essayez un autre nom.")
        case .autorisation: String(localized: "Autorisez l’accès dans Réglages, Thanks Bob.")
        case .motDePasse: String(localized: "Adresse ou mot de passe refusé.")
        case .compte: String(localized: "Reliez votre boîte mail.")
        case .sujet: String(localized: "Précisez ce que vous voulez voir.")
        }
    }
}

/// Un JSON lu sans décrire chaque champ.
struct Brut {
    let v: Any?
    subscript(k: String) -> Brut { Brut(v: (v as? [String: Any])?[k]) }
    subscript(i: Int) -> Brut { let l = v as? [Any]; return Brut(v: l.flatMap { $0.indices.contains(i) ? $0[i] : nil }) }
    var l: [Brut] { (v as? [Any] ?? []).map { Brut(v: $0) } }
    var t: String { v as? String ?? (v as? NSNumber).map { $0.stringValue } ?? "" }
    var n: Double? { v as? Double ?? (v as? Int).map(Double.init) ?? Double(v as? String ?? "") }
}

/// Ce que le widget va chercher lui-même. Seul le sujet part (une équipe, une ville…), jamais les mails ni l'agenda.
enum Source {
    static let langue = Bundle.main.preferredLocalizations.first.map { String($0.prefix(2)) } ?? "en"
    private static let session: URLSession = { let c = URLSessionConfiguration.ephemeral; c.timeoutIntervalForRequest = 12; return URLSession(configuration: c) }()

    static func donnees(_ u: String, _ p: [String: String] = [:]) async throws -> Data {
        var c = URLComponents(string: u)!
        if !p.isEmpty { c.queryItems = p.sorted { $0.key < $1.key }.map { URLQueryItem(name: $0.key, value: $0.value) } }
        // « + » veut dire espace pour ces services.
        c.percentEncodedQuery = c.percentEncodedQuery?.replacingOccurrences(of: "+", with: "%2B")
        guard let url = c.url, let (d, r) = try? await session.data(from: url), (r as? HTTPURLResponse)?.statusCode == 200 else { throw PanneSource.reseau }
        return d
    }
    static func json(_ u: String, _ p: [String: String] = [:]) async throws -> Brut { Brut(v: try? JSONSerialization.jsonObject(with: await donnees(u, p))) }

    /// Reconnaît le sujet, une fois, à la création : l'équipe, la ville, l'action.
    static func preparer(_ w: WidgetCree) async throws -> WidgetCree {
        var w = w
        w.sujet = w.sujet.trimmingCharacters(in: .whitespacesAndNewlines)
        w.cle = ""
        switch w.sorte {
        case .scores, .meteo, .bourse: if w.sujet.isEmpty { throw PanneSource.sujet }
        default: break
        }
        switch w.sorte {
        case .scores:
            if let e = try await equipe(w.sujet) { w.cle = e.cle; w.sujet = e.nom } else { w.sorte = .actus; w.sujet = String(localized: "résultat \(w.sujet)") }
        case .meteo:
            let v = try await json("https://geocoding-api.open-meteo.com/v1/search", ["name": w.sujet, "count": "1", "language": langue])["results"][0]
            guard let a = v["latitude"].n, let o = v["longitude"].n else { throw PanneSource.introuvable }
            w.cle = "\(a),\(o)"; w.sujet = v["name"].t
        case .bourse:
            let q = try await json("https://query1.finance.yahoo.com/v1/finance/search", ["q": w.sujet, "quotesCount": "3", "newsCount": "0"])["quotes"][0]
            guard !q["symbol"].t.isEmpty else { throw PanneSource.introuvable }
            let euro = ["fr", "es", "de"].contains(langue) && q["quoteType"].t == "CRYPTOCURRENCY"
            w.cle = euro ? q["symbol"].t.replacingOccurrences(of: "-USD", with: "-EUR") : q["symbol"].t
        default: break
        }
        return w
    }

    static func charger(_ w: WidgetCree) async throws -> Contenu {
        switch w.sorte {
        case .scores: try await scores(w)
        case .meteo: try await meteo(w)
        case .bourse: try await bourse(w)
        case .actus: try await actus(w.sujet)
        case .jours: try jours(w)
        case .agenda: try await agenda()
        case .rappels: try await rappels()
        case .mails:
            if let c = CompteMail.lire() { Contenu(texte: "", lignes: try await Imap.derniers(c)).ou(String(localized: "Aucun mail")) } else { throw PanneSource.compte }
        case .recherche, .texte: throw PanneSource.introuvable
        }
    }

    // MARK: Sport

    private static let surnoms = ["om": "Marseille", "olympique de marseille": "Marseille", "ol": "Lyon", "olympique lyonnais": "Lyon", "paris": "PSG", "paris sg": "PSG", "paris saint germain": "PSG", "losc": "Lille", "asse": "Saint-Etienne", "asm": "AS Monaco", "rc lens": "Lens", "fc nantes": "Nantes", "ogc nice": "Nice", "bleus": "France", "barca": "Barcelona", "fc barcelone": "Barcelona", "barcelone": "Barcelona", "bayern munchen": "Bayern Munich", "man city": "Manchester City", "man utd": "Manchester United", "juve": "Juventus", "espagne": "Spain", "espana": "Spain", "allemagne": "Germany", "deutschland": "Germany", "bresil": "Brazil", "angleterre": "England", "italie": "Italy", "maroc": "Morocco", "algerie": "Algeria", "レアル・マドリード": "Real Madrid", "토트넘": "Tottenham", "日本": "Japan", "日本代表": "Japan", "한국": "South Korea", "대한민국": "South Korea"]

    private static func equipe(_ nom: String) async throws -> (cle: String, nom: String)? {
        let p = Comprendre.plat(nom).replacingOccurrences(of: "-", with: " "), q = surnoms[p] ?? nom, mots = Set(Comprendre.plat(q).split { !$0.isLetter && !$0.isNumber })
        let l = try await json("https://site.web.api.espn.com/apis/common/v3/search", ["query": q, "limit": "6", "type": "team"])["items"].l
        let bon = l.first { i in Comprendre.plat(i["abbreviation"].t) == Comprendre.plat(q) || mots.isSubset(of: Comprendre.plat(i["displayName"].t).split { !$0.isLetter && !$0.isNumber }) }
        // Le rugby n'a pas de calendrier par équipe chez cette source : les titres de presse prennent le relais.
        guard let e = bon, e["sport"].t != "rugby", !e["id"].t.isEmpty, !e["sport"].t.isEmpty else { return nil }
        let ligue = e["sport"].t == "soccer" ? "all" : e["defaultLeagueSlug"].t
        return ("\(e["sport"].t)/\(ligue)/teams/\(e["id"].t)", e["displayName"].t)
    }

    private static func scores(_ w: WidgetCree) async throws -> Contenu {
        let u = "https://site.api.espn.com/apis/site/v2/sports/\(w.cle)/schedule"
        async let a = json(u)
        async let b = w.cle.hasPrefix("soccer") ? json(u, ["fixture": "true"]) : Brut(v: nil)
        let tout = try await a["events"].l + ((try? await b)?["events"].l ?? [])
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX"); f.timeZone = .gmt; f.dateFormat = "yyyy-MM-dd'T'HH:mm'Z'"
        var vus = Set<String>()
        let matchs = tout.compactMap { e -> (date: Date, etat: String, ligne: Ligne)? in
            let c = e["competitions"][0], l = c["competitors"].l
            guard vus.insert(e["id"].t).inserted, let d = f.date(from: e["date"].t), let x = l.first(where: { $0["homeAway"].t == "home" }), let y = l.first(where: { $0["homeAway"].t == "away" }) else { return nil }
            func nom(_ k: Brut) -> String { let t = k["team"]; return t["shortDisplayName"].t.isEmpty ? t["displayName"].t : t["shortDisplayName"].t }
            func pts(_ k: Brut) -> String { let s = k["score"]; return s["displayValue"].t.isEmpty ? s.t : s["displayValue"].t }
            let etat = c["status"]["type"]["state"].t, ligue = e["league"]["abbreviation"].t.isEmpty ? e["league"]["name"].t : e["league"]["abbreviation"].t
            if etat == "pre" {
                let heure = d.formatted(.dateTime.day().month(.abbreviated).hour().minute())
                return (d, etat, Ligne(titre: "\(nom(x)) – \(nom(y))", detail: String(localized: "Prochain match : \(heure)")))
            }
            guard !pts(x).isEmpty, !pts(y).isEmpty else { return nil }
            let quand = etat == "in" ? String(localized: "En direct") : d.formatted(.dateTime.day().month(.abbreviated))
            return (d, etat, Ligne(titre: "\(nom(x)) \(pts(x))\u{A0}–\u{A0}\(pts(y)) \(nom(y))", detail: [quand, ligue].filter { !$0.isEmpty }.joined(separator: " · "), fort: etat == "in"))
        }
        let finis = matchs.filter { $0.etat != "pre" }.sorted { $0.date > $1.date }, suite = matchs.filter { $0.etat == "pre" && $0.date > .now }.min { $0.date < $1.date }
        guard !finis.isEmpty || suite != nil else { throw PanneSource.introuvable }
        // Le prochain match arrive en troisième : visible aussi dans un widget moyen.
        var l = finis.prefix(suite == nil ? 7 : 6).map(\.ligne)
        if let suite { l.insert(suite.ligne, at: min(2, l.count)) }
        return Contenu(lignes: l)
    }

    // MARK: Météo, bourse, actualités

    private static func ciel(_ c: Int) -> String {
        switch c {
        case 0: String(localized: "Ciel dégagé")
        case 1, 2: String(localized: "Quelques nuages")
        case 3: String(localized: "Couvert")
        case 45, 48: String(localized: "Brouillard")
        case 51...67, 80...82: String(localized: "Pluie")
        case 71...77, 85, 86: String(localized: "Neige")
        default: String(localized: "Orage")
        }
    }

    private static func meteo(_ w: WidgetCree) async throws -> Contenu {
        let p = w.cle.split(separator: ",").map(String.init)
        guard p.count == 2 else { throw PanneSource.introuvable }
        let us = Locale.current.measurementSystem == .us
        let r = try await json("https://api.open-meteo.com/v1/forecast", ["latitude": p[0], "longitude": p[1], "current": "temperature_2m,weather_code", "daily": "weather_code,temperature_2m_max,temperature_2m_min", "timezone": "auto", "forecast_days": "7", "temperature_unit": us ? "fahrenheit" : "celsius"])
        guard let t = r["current"]["temperature_2m"].n else { throw PanneSource.reseau }
        let f = DateFormatter(), j = r["daily"]
        f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd"
        let lignes = j["time"].l.indices.dropFirst().compactMap { i -> Ligne? in
            guard let d = f.date(from: j["time"][i].t), let c = j["weather_code"][i].n, let x = j["temperature_2m_max"][i].n, let n = j["temperature_2m_min"][i].n else { return nil }
            return Ligne(titre: d.formatted(.dateTime.weekday(.wide)).localizedCapitalized, detail: ciel(Int(c)), fin: "\(Int(n.rounded()))° / \(Int(x.rounded()))°")
        }
        return Contenu(grand: "\(Int(t.rounded()))°", texte: ciel(Int(r["current"]["weather_code"].n ?? 0)), lignes: lignes)
    }

    private static func bourse(_ w: WidgetCree) async throws -> Contenu {
        guard let s = w.cle.addingPercentEncoding(withAllowedCharacters: .alphanumerics) else { throw PanneSource.introuvable }
        let m = try await json("https://query1.finance.yahoo.com/v8/finance/chart/\(s)", ["range": "1d", "interval": "1d"])["chart"]["result"][0]["meta"]
        guard let prix = m["regularMarketPrice"].n else { throw PanneSource.introuvable }
        let indice = m["instrumentType"].t == "INDEX", grand = indice || m["currency"].t.count != 3 ? prix.formatted(.number.precision(.fractionLength(0...2))) : prix.formatted(.currency(code: m["currency"].t))
        guard let hier = m["chartPreviousClose"].n, hier > 0 else { return Contenu(grand: grand, texte: m["shortName"].t) }
        let v = (prix - hier) / hier
        return Contenu(grand: grand, texte: String(localized: "\((v < 0 ? "▼ " : "▲ ") + abs(v).formatted(.percent.precision(.fractionLength(2)))) depuis hier"))
    }

    static func actus(_ sujet: String) async throws -> Contenu {
        let r = ["fr": ("fr", "FR"), "es": ("es", "ES"), "de": ("de", "DE"), "ja": ("ja", "JP"), "ko": ("ko", "KR")][langue] ?? ("en-US", "US")
        var p = ["hl": r.0, "gl": r.1, "ceid": "\(r.1):\(langue)"]
        let site = sujet.range(of: #"^\S+\.[a-z]{2,4}$"#, options: [.regularExpression, .caseInsensitive]) != nil
        guard !sujet.isEmpty else { return try Flux.lire(await donnees("https://news.google.com/rss", p)) }
        p["q"] = (site ? "site:" : "") + sujet + " when:7d"
        if let c = try? Flux.lire(await donnees("https://news.google.com/rss/search", p)) { return c }
        p["q"] = (site ? "site:" : "") + sujet
        return try Flux.lire(await donnees("https://news.google.com/rss/search", p))
    }

    // MARK: Sur l'appareil

    private static func jours(_ w: WidgetCree) throws -> Contenu {
        guard let j = w.jour else { throw PanneSource.sujet }
        let c = Calendar.current, n = c.dateComponents([.day], from: c.startOfDay(for: .now), to: c.startOfDay(for: j)).day ?? 0
        return Contenu(grand: n == 0 ? String(localized: "C’est aujourd’hui !") : abs(n).formatted(), texte: n == 0 ? "" : n > 0 ? String(localized: "jours restants") : String(localized: "jours passés"), lignes: [Ligne(titre: j.formatted(.dateTime.weekday(.wide).day().month(.wide).year()))])
    }

    private static func agenda() async throws -> Contenu {
        guard EKEventStore.authorizationStatus(for: .event) == .fullAccess else { throw PanneSource.autorisation }
        let s = EKEventStore(), l = s.events(matching: s.predicateForEvents(withStart: .now, end: .now.addingTimeInterval(30 * 86400), calendars: nil)).sorted { $0.startDate < $1.startDate }
        return Contenu(lignes: l.prefix(7).map { e in
            let jour = Calendar.current.isDateInToday(e.startDate) ? String(localized: "Aujourd’hui") : e.startDate.formatted(.dateTime.weekday(.abbreviated).day().month(.abbreviated))
            return Ligne(titre: e.title ?? "", detail: [jour, e.location ?? ""].filter { !$0.isEmpty }.joined(separator: " · "), fin: e.isAllDay ? "" : e.startDate.formatted(.dateTime.hour().minute()))
        }).ou(String(localized: "Aucun rendez-vous à venir"))
    }

    private static func rappels() async throws -> Contenu {
        guard EKEventStore.authorizationStatus(for: .reminder) == .fullAccess else { throw PanneSource.autorisation }
        let s = EKEventStore()
        let l: [(Date, Ligne)] = await withCheckedContinuation { k in
            s.fetchReminders(matching: s.predicateForIncompleteReminders(withDueDateStarting: nil, ending: nil, calendars: nil)) { r in
                k.resume(returning: (r ?? []).map { x in let d = x.dueDateComponents?.date; return (d ?? .distantFuture, Ligne(titre: x.title ?? "", detail: x.calendar?.title ?? "", fin: d.map(Entete.quand) ?? "")) })
            }
        }
        return Contenu(lignes: l.sorted { $0.0 < $1.0 }.prefix(7).map(\.1)).ou(String(localized: "Rien à faire"))
    }
}

extension Contenu {
    /// Une liste vide se dit.
    func ou(_ t: String) -> Contenu { lignes.isEmpty ? Contenu(texte: t) : self }
}

/// Un flux RSS : titres, journaux, adresses.
private final class Flux: NSObject, XMLParserDelegate {
    private var lignes: [Ligne] = [], champ = "", recu = "", x: [String: String]?

    static func lire(_ d: Data) throws -> Contenu {
        let f = Flux(), p = XMLParser(data: d)
        p.delegate = f
        p.parse()
        guard !f.lignes.isEmpty else { throw PanneSource.introuvable }
        return Contenu(lignes: Array(f.lignes.prefix(7)))
    }

    func parser(_ p: XMLParser, didStartElement e: String, namespaceURI: String?, qualifiedName: String?, attributes: [String: String]) { if e == "item" { x = [:] }; recu = "" }
    func parser(_ p: XMLParser, foundCharacters s: String) { recu += s }
    func parser(_ p: XMLParser, didEndElement e: String, namespaceURI: String?, qualifiedName: String?) {
        guard x != nil else { return }
        if e != "item" { x?[e] = recu.trimmingCharacters(in: .whitespacesAndNewlines); return }
        var titre = x?["title"] ?? ""
        let journal = x?["source"] ?? ""
        if !journal.isEmpty, titre.hasSuffix(" - " + journal) { titre.removeLast(journal.count + 3) }
        let lien = x?["link"].flatMap(URL.init(string:)).flatMap { $0.scheme == "https" ? $0 : nil }
        if !titre.isEmpty { lignes.append(Ligne(titre: titre, detail: journal, lien: lien)) }
        x = nil
    }
}
