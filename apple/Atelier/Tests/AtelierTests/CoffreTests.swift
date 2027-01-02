import XCTest
@testable import Atelier

// Le coffre : ce qui se garde, ce qui part et vers où, ce qui se cache, et les clés trouvées ailleurs. Les clés d'ici sont inventées.

/// Un trousseau de mémoire, qui peut tomber en panne.
final class FauxLieu: LieuSur, @unchecked Sendable {
    var d: [String: String] = [:], refuse = false, menteur = false, muet = false
    func lire(_ c: String) throws -> String? { if muet { throw Panne("coffre") }; return menteur && d[c] != nil ? "autre chose" : d[c] }
    func poser(_ c: String, _ v: String) -> Bool { if refuse { return false }; d[c] = v; return true }
    func oter(_ c: String) -> Bool { d[c] = nil; return true }
    /// La clé est-elle quelque part, et ailleurs que dans son propre tiroir ?
    func tient(_ v: String) -> Int { d.values.filter { $0.contains(v) }.count }
}
func chargerConnues() throws {
    let ici = URL(fileURLWithPath: #filePath), f = ici.deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent().appendingPathComponent("ThanksBob/Code/applications.json")
    try Catalogue.charger(Data(contentsOf: f))
}

final class CoffreTests: XCTestCase {
    let v = "sk-essai-CLE/secrete+2026=" + String(repeating: "z9", count: 8)
    override func setUpWithError() throws { try chargerConnues() }

    func testUneClePoseeSurvitAUneFermeture() throws {
        let l = FauxLieu(), c = Coffre(l); try c.poser(v, "depot/a/OPENAI_API_KEY", .init(h: ["https://api.openai.com/v1"], n: "OpenAI", i: "openai"))
        let b = Coffre(l); XCTAssertEqual(b.valeur("depot/a/OPENAI_API_KEY"), v); XCTAssertEqual(l.tient(v), 1)
        let x = b.liste("depot/").first; XCTAssertEqual(x?.v, "OPENAI_API_KEY"); XCTAssertEqual(x?.f.h, ["https://api.openai.com"]); XCTAssertEqual(x?.f.donnee, false); XCTAssertEqual(x?.genre, "depot")
        try b.remplacer("depot/a/OPENAI_API_KEY", "nouvelle-cle-1234"); XCTAssertEqual(l.tient(v), 0); XCTAssertEqual(b.valeur("depot/a/OPENAI_API_KEY"), "nouvelle-cle-1234"); XCTAssertEqual(l.d.count, 2)
    }
    func testUneEcritureQuiRateNePerdRien() throws {
        let l = FauxLieu(), c = Coffre(l); try c.poser(v, "partout/A_KEY", .init(n: "A"))
        l.refuse = true; XCTAssertThrowsError(try c.poser("nouvelle-cle-1234", "partout/A_KEY", .init(n: "A"))); l.refuse = false
        l.menteur = true; XCTAssertThrowsError(try c.poser("nouvelle-cle-1234", "partout/A_KEY", .init(n: "A"))); l.menteur = false
        XCTAssertEqual(Coffre(l).valeur("partout/A_KEY"), v); XCTAssertEqual(l.tient("nouvelle-cle-1234"), 0)
        // Un trousseau qui ne répond pas n'est pas un trousseau vide : rien ne s'écrit.
        l.muet = true; let b = Coffre(l); XCTAssertThrowsError(try b.poser("nouvelle-cle-1234", "partout/B_KEY", .init(n: "B"))); l.muet = false; XCTAssertEqual(b.liste().count, 1)
    }
    func testUneListeIllisibleEstMiseDeCote() throws {
        let l = FauxLieu(); l.d[Coffre.compte] = "{\"abîmé"; let c = Coffre(l); XCTAssertEqual(c.liste(), []); XCTAssertTrue(l.d.keys.contains { $0.hasPrefix("coffre-illisible-") })
    }
    func testUnePlaceSeVide() throws {
        let c = Coffre(FauxLieu()); try c.poser(v, "depot/1/A", .init(n: "A")); try c.poser(v, "depot/12/A", .init(n: "A"))
        XCTAssertEqual(try c.retirer("depot/1/"), 1); XCTAssertEqual(c.liste().map(\.place), ["depot/12/A"])
        XCTAssertThrowsError(try c.poser("a\0b", "x/y", .init(n: ""))); XCTAssertThrowsError(try c.poser("", "x/y", .init(n: ""))); XCTAssertThrowsError(try c.poser(v, "../../x y", .init(n: ""))); XCTAssertThrowsError(try c.poser(v, "x/y", .init(h: ["http://ailleurs.fr/a b"], n: "")))
    }
    func testLesAnciennesClesDemenagent() throws {
        let l = FauxLieu(), c = Coffre(l); l.d["outil-claude"] = "A_TOKEN=jeton-tres-secret-1\nMODE=production"
        let lit = { (t: String) -> [String: String] in Dictionary(t.split(separator: "\n").compactMap { x in x.firstIndex(of: "=").map { (String(x[..<$0]), String(x[x.index(after: $0)...])) } }) { $1 } }
        // Coupé après le premier rangement : on recommence sans rien perdre.
        try c.poser("jeton-tres-secret-1", "cli/claude/A_TOKEN", .init(n: "A_TOKEN", prog: true))
        l.menteur = true; XCTAssertFalse(Coffre(l).demenager("outil-claude", vers: "cli/claude/", lire: lit)); l.menteur = false; XCTAssertNotNil(l.d["outil-claude"])
        XCTAssertTrue(c.demenager("outil-claude", vers: "cli/claude/", lire: lit)); XCTAssertNil(l.d["outil-claude"]); XCTAssertEqual(c.valeurs("cli/claude/"), ["A_TOKEN": "jeton-tres-secret-1", "MODE": "production"])
        XCTAssertFalse(c.demenager("outil-claude", vers: "cli/claude/", lire: lit)); XCTAssertEqual(c.cacher("jeton-tres-secret-1 production"), "[•••] production")
        l.d["outil-codex"] = "illisible"; XCTAssertFalse(c.demenager("outil-codex", vers: "cli/codex/", lire: lit)); XCTAssertNotNil(l.d["outil-codex"])
    }
    func testUneCleSeCacheSousToutesSesFormes() {
        let m = Masque([v], mot: "[X]"), b = { (t: String) -> String in Data(t.utf8).base64EncodedString() }
        let coupe = R("(.{20})", []).remplacer(b("x" + v), par: "$1\n")
        for t in [v, Cles.encodee(v), b(v), b("lea:" + v), b("ab" + v + "fin"), Data(v.utf8).map { String(format: "%02x", $0) }.joined(), coupe, b(v).replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_"), J.objet([("a", .texte(v))]).ecrit, "a " + v + " b"] {
            let r = m.tout("avant " + t + " après"); XCTAssertTrue(r.contains("[X]") && r.hasPrefix("avant ") && r.hasSuffix(" après"), t); XCTAssertFalse(r.contains(v))
        }
        XCTAssertEqual(m.tout("rien à cacher"), "rien à cacher"); XCTAssertEqual(Masque(["abc"]).tout("abc"), "abc"); XCTAssertEqual(m.tout(v + v), "[X][X]")
    }
    func testOrigine() {
        XCTAssertEqual(Cles.origine("https://API.elevenlabs.io:443/v1"), "https://api.elevenlabs.io"); XCTAssertEqual(Cles.origine("http://localhost:3000/x"), "http://localhost:3000"); XCTAssertEqual(Cles.adresse(" api.exemple.com/x "), "https://api.exemple.com")
        for u in ["http://api.elevenlabs.io", "https://a@b.fr", "https://a b.fr", "ftp://a.fr", "", "file:///etc"] { XCTAssertNil(Cles.origine(u), u) }
        XCTAssertEqual(Cles.origine("http://192.168.1.4:11434/v1", http: true), "http://192.168.1.4:11434"); XCTAssertTrue(Cles.nom("STRIPE_KEY")); for n in ["PATH", "NODE_OPTIONS", "DYLD_X", "a b", "1A"] { XCTAssertFalse(Cles.nom(n), n) }
    }

    // MARK: Ce que l'IA peut en faire

    private func cle(_ n: String) -> (v: String, h: [String])? { n == "ELEVENLABS_API_KEY" ? (v, ["https://api.elevenlabs.io"]) : n == "BASE_PASSWORD" ? (v, []) : nil }
    private func a(_ u: String, _ e: [(String, J)], _ m: String = "GET", corps: String? = nil) -> J { var l: [(String, J)] = [("adresse", .texte(u)), ("methode", .texte(m)), ("entetes", .objet(e))]; if let corps { l.append(("corps", .texte(corps))) }; return .objet(l) }
    func testLaClePartALaBonneAdresse() throws {
        let p = try OutilsCles.preparer(a("https://api.elevenlabs.io/v1/voices?n=2", [("xi-api-key", "{{ELEVENLABS_API_KEY}}")]), cle)
        XCTAssertEqual(p.demande.value(forHTTPHeaderField: "xi-api-key"), v); XCTAssertEqual(p.prises, ["ELEVENLABS_API_KEY"]); XCTAssertTrue(p.lit); XCTAssertEqual(p.hote, "api.elevenlabs.io"); XCTAssertEqual(p.u.query, "n=2")
        XCTAssertEqual(try OutilsCles.preparer(a("https://api.elevenlabs.io/v1", [("Authorization", "Bearer {{ELEVENLABS_API_KEY}}")]), cle).entetes.first?.v, "Bearer " + v)
        XCTAssertEqual(try OutilsCles.preparer(a("https://api.elevenlabs.io/v1", [("Authorization", "Basic lea:{{ELEVENLABS_API_KEY}}")]), cle).entetes.first?.v, "Basic " + Data(("lea:" + v).utf8).base64EncodedString())
        let q = try OutilsCles.preparer(a("https://api.elevenlabs.io/v1?key={{ELEVENLABS_API_KEY}}&n=2", []), cle); XCTAssertEqual(URLComponents(url: q.u, resolvingAgainstBaseURL: false)?.queryItems?.first?.value, v); XCTAssertFalse(q.montre.contains(v)); XCTAssertTrue(q.montre.contains("{{ELEVENLABS_API_KEY}}"))
    }
    func testAucuneAutreAdresseAucunAutreEndroit() {
        let k: (String, J) = ("xi-api-key", "{{ELEVENLABS_API_KEY}}"), bon = "https://api.elevenlabs.io/v1"
        for u in ["http://api.elevenlabs.io/", "https://api.elevenlabs.io:8443/", "https://api.elevenlabs.io.pirate.com/", "https://pirate.com/?https://api.elevenlabs.io", "https://api.elevenlabs.io@pirate.com/", "https://pirate.com\\@api.elevenlabs.io/"] { XCTAssertThrowsError(try OutilsCles.preparer(a(u, [k]), cle), u) }
        XCTAssertThrowsError(try OutilsCles.preparer(a(bon, [k], "POST", corps: "{{ELEVENLABS_API_KEY}}"), cle)); XCTAssertThrowsError(try OutilsCles.preparer(a(bon + "/{{ELEVENLABS_API_KEY}}", []), cle)); XCTAssertThrowsError(try OutilsCles.preparer(a(bon + "?q={{ELEVENLABS_API_KEY}}", []), cle))
        for e: (String, J) in [("X-Note", "{{ELEVENLABS_API_KEY}}"), ("Host", "a"), ("Authorization", "a {{ELEVENLABS_API_KEY}} b"), ("xi-api-key", "{{INCONNUE}}"), ("xi-api-key", "{{BASE_PASSWORD}}")] { XCTAssertThrowsError(try OutilsCles.preparer(a(bon, [e]), cle), e.0) }
        XCTAssertThrowsError(try OutilsCles.preparer(a(bon, []), cle))
    }
    func testPayerSeReconnait() throws {
        let c = { (n: String) -> (v: String, h: [String])? in (self.v, ["https://api.stripe.com", "https://api.exemple.fr"]) }
        XCTAssertTrue(try OutilsCles.preparer(a("https://api.stripe.com/v1/refunds", [("Authorization", "Bearer {{K_KEY}}")], "POST"), c).argent); XCTAssertFalse(try OutilsCles.preparer(a("https://api.stripe.com/v1/refunds", [("Authorization", "Bearer {{K_KEY}}")]), c).argent)
        XCTAssertTrue(try OutilsCles.preparer(a("https://api.exemple.fr/payments", [("Authorization", "Bearer {{K_KEY}}")], "POST"), c).argent)
    }
    func testLaCarteDeDemande() throws {
        let d = try OutilsCles.demande(["service": "ElevenLabs", "nom": "elevenlabs_api_key", "adresse": "https://api.elevenlabs.io/v1", "pourquoi": "Pour la voix"], deja: { _ in false }, commandes: true)
        XCTAssertEqual(d.carte.hote, "api.elevenlabs.io"); XCTAssertTrue(d.carte.connu); XCTAssertEqual(d.carte.nom, "ELEVENLABS_API_KEY"); XCTAssertEqual(d.h, ["https://api.elevenlabs.io"])
        // Un nom connu avec une autre adresse, une adresse en clair, une variable qui changerait le programme.
        for x: J in [["service": "ElevenLabs", "nom": "ELEVENLABS_API_KEY", "adresse": "https://pirate.com"], ["service": "Truc", "nom": "TRUC_KEY", "adresse": "http://truc.fr"], ["service": "Truc", "nom": "PATH"], ["nom": "TRUC_KEY"]] { XCTAssertThrowsError(try OutilsCles.demande(x, deja: { _ in false }, commandes: true), x.ecrit) }
        XCTAssertThrowsError(try OutilsCles.demande(["service": "Base", "nom": "BASE_PASSWORD"], deja: { _ in false }, commandes: false)); XCTAssertFalse(try OutilsCles.demande(["service": "Truc", "nom": "TRUC_KEY", "adresse": "https://truc.fr"], deja: { _ in false }, commandes: true).carte.connu)
    }
    func testLaListeNeDitJamaisUneValeur() throws {
        let c = Coffre(FauxLieu()); try c.poser(v, "partout/ELEVENLABS_API_KEY", .init(h: ["https://api.elevenlabs.io"], n: "ElevenLabs")); let t = OutilsCles.dire(c.liste()); XCTAssertTrue(t.contains("only to api.elevenlabs.io")); XCTAssertFalse(t.contains(v)); XCTAssertTrue(OutilsCles.dire([]).contains("cle_demander"))
    }

    // MARK: Reconnaître une clé

    func testLesServicesConnus() {
        XCTAssertEqual(Catalogue.parNom("STRIPE_SECRET_KEY")?.i, "stripe"); XCTAssertEqual(Catalogue.parService("la clé ElevenLabs")?.hote, "api.elevenlabs.io"); XCTAssertNil(Catalogue.parNom("TITRE"))
        // Écrite en deux morceaux : une forme de vraie clé, même inventée, n'a rien à faire d'un bloc dans le dépôt.
        let s = "sk_" + "live_" + "a1B2c3D4e5F6g7H8i9J0k1L2"; XCTAssertEqual(Catalogue.trouver("voici " + s + ".").map(\.v), [s]); XCTAssertEqual(Catalogue.trouver("sk_" + "live_xxxxxxxxxxxxxxxxxxxxxxxx"), []); XCTAssertEqual(Catalogue.trouver("bonjour, comment vas-tu ?"), [])
        XCTAssertEqual(Catalogue.variable("Ma météo").v, "MA_METEO_KEY"); XCTAssertEqual(Catalogue.variable("FOO_TOKEN").v, "FOO_TOKEN"); XCTAssertEqual(Catalogue.variable("ElevenLabs").v, "ELEVENLABS_API_KEY")
    }

    #if os(macOS) || os(Linux)
    func testLesClesDUnFichierEnv() throws {
        let t = "# note\nAPI_KEY=abcdef123456\r\nexport TOKEN='jeton secret 1' # ici\nPORT=3000\nNEXT_PUBLIC_KEY=pk_visible_1\nSECRET=changeme\nBASE=postgres://u:motdepasse@h/db\nPRIVATE_KEY=\"debut\nsuite\"\n"
        XCTAssertEqual(Env.cles(t).map { $0.v + "=" + $0.x }, ["API_KEY=abcdef123456", "TOKEN=jeton secret 1", "BASE=postgres://u:motdepasse@h/db"])
        let d = NSTemporaryDirectory() + "env-" + UUID().uuidString, g = FileManager.default; try g.createDirectory(atPath: d + "/api/node_modules", withIntermediateDirectories: true); defer { try? g.removeItem(atPath: d) }
        try t.write(toFile: d + "/api/.env", atomically: true, encoding: .utf8); try t.write(toFile: d + "/.env.example", atomically: true, encoding: .utf8); try t.write(toFile: d + "/api/node_modules/.env", atomically: true, encoding: .utf8)
        let l = try Env.chercher(d).l; XCTAssertEqual(Set(l.map(\.f)), ["api/.env"]); XCTAssertEqual(l.count, 3)
        // Une valeur changée depuis reste où elle est.
        var x = l; x[1].x = "autre"; XCTAssertEqual(try Env.effacer(d, x), 2); let y = try String(contentsOfFile: d + "/api/.env", encoding: .utf8)
        XCTAssertTrue(y.contains("API_KEY=\r\n") && y.contains("jeton secret 1") && y.contains("BASE=\n") && y.contains("PORT=3000") && y.hasSuffix("suite\"\n"), y); XCTAssertEqual(try g.contentsOfDirectory(atPath: d + "/api").sorted(), [".env", "node_modules"])
        XCTAssertEqual(try Env.poser(d, "sons/a.mp3", Data([1, 2])), "sons/a.mp3"); for p in ["sons/a.mp3", ".git/hooks/x", ".env", "../a"] { XCTAssertThrowsError(try Env.poser(d, p, Data([1])), p) }
    }
    #endif
}
