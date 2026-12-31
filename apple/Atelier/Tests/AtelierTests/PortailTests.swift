import XCTest
@testable import Atelier

final class PortailTests: XCTestCase {
    private func q(_ m: String, _ c: String, _ e: String = "", _ corps: String = "") throws -> Requete { try XCTUnwrap(Requete.lire(Data("\(m) \(c) HTTP/1.1\r\nHost: x\r\n\(e)Content-Length: \(corps.utf8.count)\r\n\r\n\(corps)".utf8))) }
    private func code(_ i: Portail.Issue) -> Int { switch i { case .dit(let r), .neuf(let r, _): r.code; default: 0 } }
    func testRequete() throws {
        XCTAssertNil(try Requete.lire(Data("GET / HTTP/1.1\r\nHo".utf8))); XCTAssertNil(try Requete.lire(Data("POST /a HTTP/1.1\r\nContent-Length: 5\r\n\r\nabc".utf8)))
        XCTAssertThrowsError(try Requete.lire(Data("POST /a HTTP/1.1\r\nContent-Length: 200000\r\n\r\n".utf8))); XCTAssertThrowsError(try Requete.lire(Data("POST /a HTTP/1.1\r\nContent-Length: -1\r\n\r\n".utf8)))
        XCTAssertEqual(try q("GET", "/a?b=1").chemin, "/a")
    }
    func testInvite() throws {
        var p = Portail(), d = Portail.Debits(); let l = try p.creer(.invite, fil: "f", nom: "Essai"); XCTAssertEqual(l.jeton.count, 32)
        XCTAssertEqual(code(p.repondre(try q("GET", "/i/" + String(repeating: "a", count: 32)), &d, mots: [:])), 404)
        guard case .neuf(let r, let c) = p.repondre(try q("GET", l.chemin, "User-Agent: iPhone\r\n"), &d, mots: ["fini": "<\"x>"]) else { return XCTFail() }
        XCTAssertFalse(c.ok); XCTAssertEqual(c.nom, "iPhone"); XCTAssertTrue(String(decoding: r.octets, as: UTF8.self).contains("&lt;&quot;x&gt;")); XCTAssertTrue(r.plus["Set-Cookie"]!.contains("HttpOnly"))
        let k = "Cookie: bob=\(c.id)\r\n"
        XCTAssertEqual(code(p.repondre(try q("GET", l.chemin + "/etat"), &d, mots: [:])), 403)
        guard case .dit(let a) = p.repondre(try q("GET", l.chemin + "/etat", k), &d, mots: [:]) else { return XCTFail() }; XCTAssertEqual(String(decoding: a.corps, as: UTF8.self), #"{"attente":1}"#)
        p.clients[0].ok = true; guard case .etat = p.repondre(try q("GET", l.chemin + "/etat", k), &d, mots: [:]) else { return XCTFail() }
        let m = k + "Content-Type: application/json\r\n"
        XCTAssertEqual(code(p.repondre(try q("POST", l.chemin + "/message", m, #"{"t":"salut"}"#), &d, mots: [:])), 403)
        p.liens[0].repondre = true; guard case .message(_, _, let t) = p.repondre(try q("POST", l.chemin + "/message", m, #"{"t":"salut"}"#), &d, mots: [:]) else { return XCTFail() }; XCTAssertEqual(t, "salut")
        for _ in 0..<9 { _ = p.repondre(try q("POST", l.chemin + "/message", m, #"{"t":"x"}"#), &d, mots: [:]) }; XCTAssertEqual(code(p.repondre(try q("POST", l.chemin + "/message", m, #"{"t":"x"}"#), &d, mots: [:])), 429)
        p.retirer(l.id); XCTAssertTrue(p.clients.isEmpty); XCTAssertEqual(code(p.repondre(try q("GET", l.chemin, k), &d, mots: [:])), 404)
    }
    func testMcpEtWeb() throws {
        var p = Portail(), d = Portail.Debits(); let l = try p.creer(.mcp), w = try p.creer(.web)
        guard case .dit(let r) = p.repondre(try q("POST", l.chemin, "", #"{"jsonrpc":"2.0","id":1,"method":"tools/list"}"#), &d, mots: [:]) else { return XCTFail() }; XCTAssertEqual(J.lire(String(decoding: r.corps, as: UTF8.self))?["result"]?["tools"]?.array?.count, 3)
        guard case .mcp(_, _, let o, let a) = p.repondre(try q("POST", l.chemin, "", #"{"id":2,"method":"tools/call","params":{"name":"read_conversation","arguments":{"id":"z"}}}"#), &d, mots: [:]) else { return XCTFail() }; XCTAssertEqual(o, "read_conversation"); XCTAssertEqual(a["id"]?.string, "z")
        guard case .web(_, let t) = p.repondre(try q("POST", w.chemin, "", "bonjour"), &d, mots: [:]) else { return XCTFail() }; XCTAssertEqual(t, "bonjour"); XCTAssertEqual(code(p.repondre(try q("GET", w.chemin), &d, mots: [:])), 405)
        // Le jeton d'un genre n'ouvre pas l'autre.
        XCTAssertEqual(code(p.repondre(try q("POST", "/mcp/" + w.jeton), &d, mots: [:])), 404)
    }
    func testAppareils() {
        let l = Appareils.lireAdb("List of devices attached\nR58M device usb:1 model:Pixel_8 x\nemulator-5554 offline\nabc unauthorized\n"); XCTAssertEqual(l.map(\.nom), ["Pixel 8", "emulator-5554", "abc"]); XCTAssertEqual(l.map(\.etat), [.pret, .absent, .accord]); XCTAssertTrue(l[1].simule)
        let i = Appareils.lireSimctl(#"{"devices":{"com.apple.CoreSimulator.SimRuntime.iOS-26-1":[{"udid":"12345678-1234-1234-1234-123456789ABC","name":"iPhone 17","state":"Booted","isAvailable":true}],"com.apple.CoreSimulator.SimRuntime.tvOS-26-1":[{"udid":"22345678-1234-1234-1234-123456789ABC","name":"Apple TV","state":"Shutdown","isAvailable":true}]}}"#); XCTAssertEqual(i.count, 1); XCTAssertEqual(i.first?.os, "iOS 26.1"); XCTAssertEqual(i.first?.etat, .pret)
        XCTAssertEqual(Appareils.lireEcran(#"<node text="A &amp; B" clickable="true" bounds="[0,0][100,40]"/><node text="secret" password="true" bounds="[0,0][2,2]"/><node text="" bounds="[0,0][2,2]"/>"#), "A & B [50,20] clickable\n(password) [1,1]")
        XCTAssertNil(Appareils.geste("ecrit", texte: "a; rm -rf")); XCTAssertEqual(Appareils.geste("ecrit", texte: "a b"), ["text", "a%sb"]); XCTAssertEqual(Appareils.geste("tape", x: 3, y: 4), ["tap", "3", "4"]); XCTAssertNil(Appareils.geste("tape", x: -1, y: 4))
        XCTAssertNil(Appareils.adresse("http://a/$(x)")); XCTAssertEqual(Appareils.adresse("localhost:3000")?.port, 3000); XCTAssertFalse(Appareils.android("-s"))
    }
    func testTunnelEtDistant() {
        XCTAssertEqual(Tunnel.adresse("voir https://admin.localhost.run puis https://abc-def.trycloudflare.com |"), "https://abc-def.trycloudflare.com"); XCTAssertNil(Tunnel.adresse("https://exemple.com"))
        XCTAssertEqual(Distant(hote: "bob@srv", port: "2222", dossier: "~/p").commande("claude"), "ssh -p 2222 -t bob@srv 'cd ~/p && PATH=$HOME/.local/bin:$PATH claude'")
        XCTAssertEqual(Distant(hote: "srv").commande("3000"), "ssh -N -L 3000:localhost:3000 srv"); XCTAssertNil(Distant(hote: "-oProxyCommand=x").commande()); XCTAssertNil(Distant(hote: "srv", dossier: "a'b").commande()); XCTAssertNil(Distant(hote: "srv", port: "99999").commande())
    }
    func testHebergeur() {
        let o = { (n: String, r: Double, h: Double) in OffreServeur(type: n, zone: "fr-par-1", image: "", disque: 0, genre: "", ram: Int(r * 1e9), coeurs: 2, heure: h) }
        XCTAssertEqual(Hebergeur.trois([o("a", 4.2, 0.02), o("b", 4.2, 0.01), o("c", 8.5, 0.03), o("d", 64, 1)]).map(\.type), ["b", "c"])
        let i = "11111111-2222-3333-4444-555555555555", t = J.lire(#"{"DEV1-M":{"arch":"x86_64","ram":4294967296,"ncpus":3,"hourly_price":0.02,"volumes_constraint":{"min_size":0,"max_size":40000000000}},"GPU":{"arch":"x86_64","gpu":1,"hourly_price":1}}"#)!
        let r = Hebergeur.offres(zone: "fr-par-1", types: t, dispo: J.lire(#"{"DEV1-M":{"availability":"available"}}"#)!, local: [J.lire("{\"id\":\"\(i)\",\"compatible_commercial_types\":[\"DEV1-M\"]}")!], bloc: [])
        XCTAssertEqual(r.first?.genre, "l_ssd"); XCTAssertEqual(r.first?.disque, 40_000_000_000); XCTAssertEqual(r.first?.go, 4)
        XCTAssertNil(Hebergeur.serveur(J.lire("{\"id\":\"\(i)\",\"tags\":[]}")!, zone: "z")); XCTAssertEqual(Hebergeur.serveur(J.lire("{\"id\":\"\(i)\",\"tags\":[\"working-bob\"],\"state\":\"running\",\"public_ip\":{\"address\":\"1.2.3.4\"},\"creation_date\":\"2026-01-02T03:04:05.123456+00:00\"}")!, zone: "z")?.ip, "1.2.3.4")
        XCTAssertTrue(Hebergeur.acces("SCWABCDEFGHIJ1")); XCTAssertFalse(Hebergeur.acces("scw"))
    }
}
