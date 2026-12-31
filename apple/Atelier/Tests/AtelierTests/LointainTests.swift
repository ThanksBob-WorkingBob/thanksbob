import XCTest
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif
@testable import Atelier

final class LointainTests: XCTestCase {
    private final class Vus: @unchecked Sendable { private let v = NSLock(); private var l0: [String] = [], c0: [String] = [], n0 = 0, sha0 = "s1"
        var l: [String] { v.withLock { l0 } }; var corps: [String] { v.withLock { c0 } }; var sha: String { get { v.withLock { sha0 } } set { v.withLock { sha0 = newValue } } }
        func noter(_ a: String, _ b: String) { v.withLock { l0.append(a); c0.append(b) } } }
    private let d = DepotLointain(d: "lea/boutique", b: "un/essai")!
    private func nuage(_ v: Vus, vide: Bool = false) -> Nuage {
        Nuage { GitHub(cle: "ghp_x") { q in
            let m = q.httpMethod ?? "", p = q.url!.absoluteString.replacingOccurrences(of: "https://api.github.com/repos/lea/boutique", with: ""); v.noter(m + " " + p, String(decoding: q.httpBody ?? Data(), as: UTF8.self))
            if vide { if p.hasPrefix("/git/ref") { return (409, Data(#"{"message":"Git Repository is empty."}"#.utf8)) }; return (200, Data((p.isEmpty ? #"{"size":0}"# : #"{"commit":{"html_url":"https://github.com/c"}}"#).utf8)) }
            let t: String = switch (m, p) {
            case ("GET", "/git/ref/heads/un/essai"): #"{"object":{"sha":"tete-\#(v.sha)"}}"#
            case ("GET", _) where p.hasPrefix("/git/commits/"): #"{"tree":{"sha":"arbre"}}"#
            case ("GET", "/git/trees/arbre?recursive=1"): #"{"tree":[{"path":"src","type":"tree","sha":"t"},{"path":"src/é.js","type":"blob","mode":"100755","sha":"\#(v.sha)","size":9},{"path":"image.png","type":"blob","mode":"100644","sha":"img","size":3},{"path":".env","type":"blob","mode":"100644","sha":"env","size":3}]}"#
            case ("GET", "/git/blobs/img"): #"{"content":"/wD+"}"#
            case ("GET", _) where p.hasPrefix("/git/blobs/"): "{\"content\":\"\(Data("été\nDEUX".utf8).base64EncodedString())\\n\"}"
            case ("POST", "/git/trees"): #"{"sha":"neuf"}"#
            case ("POST", "/git/commits"): #"{"sha":"abcdef","html_url":"https://github.com/v"}"#
            case ("POST", "/pulls"): #"{"html_url":"https://github.com/lea/boutique/pull/4"}"#
            default: "{}"
            }
            return (200, Data(t.utf8))
        } }
    }
    func testAdresse() {
        XCTAssertEqual(DepotLointain(d.chemin), d); XCTAssertEqual(d.chemin, "github:lea/boutique@un/essai"); XCTAssertEqual(d.court, "boutique")
        XCTAssertNil(DepotLointain("/Users/lea/boutique@main")); XCTAssertNil(DepotLointain("github:../x@main")); XCTAssertNil(DepotLointain("github:lea/boutique"))
    }
    func testLire() async throws {
        let v = Vus(), n = nuage(v), l = try await n.liste(d)
        XCTAssertEqual(l.l.map(\.p), [".env", "image.png", "src/é.js"])
        let r = try await n.lire(d, ["src/é.js", "image.png", "rien"]); XCTAssertEqual(r.map(\.h), ["été\nDEUX", nil, nil]); XCTAssertEqual(r[0].s, "s1"); XCTAssertEqual(r.map(\.e), [nil, "binaire", "absent"])
        let avant = v.l.count; _ = try await n.lire(d, ["src/é.js"]); XCTAssertEqual(v.l.count, avant, "déjà lu")
        let t = try await n.chercher(d, "deux"); XCTAssertEqual(t, [Trouve(p: "src/é.js", n: 2, t: "DEUX")]); XCTAssertFalse(v.l.contains("GET /git/blobs/env"), "un fichier secret ne se lit pas")
        do { _ = try await n.octets(d, page: ".env"); XCTFail() } catch { XCTAssertEqual((error as? Panne)?.code, "chemin") }
    }
    func testProposer() async throws {
        let v = Vus(), n = nuage(v), l = [Ecriture(p: "src/é.js", h: "un", s: "s1"), Ecriture(p: "image.png", h: nil, s: "img"), Ecriture(p: "neuf.txt", h: "x", s: "")]
        let r = try await n.enregistrer(d, "Prix", l, direct: false, quand: Date(timeIntervalSince1970: 0)); XCTAssertEqual(r, EnvoiGH(url: "https://github.com/lea/boutique/pull/4", direct: false))
        let a = v.corps[v.l.firstIndex(of: "POST /git/trees")!]; XCTAssertTrue(a.contains(#""mode":"100755""#)); XCTAssertTrue(a.contains(#""sha":null"#)); XCTAssertTrue(a.contains(#""base_tree":"arbre""#))
        XCTAssertTrue(v.corps[v.l.firstIndex(of: "POST /git/commits")!].contains(#""parents":["tete-s1"]"#)); XCTAssertTrue(v.corps[v.l.firstIndex(of: "POST /git/refs")!].contains("refs/heads/bob-197001010000-abcd")); XCTAssertTrue(v.corps.last!.contains(#""base":"un/essai""#)); XCTAssertFalse(v.l.contains { $0.hasPrefix("PATCH") })
    }
    func testDirect() async throws {
        let v = Vus(), n = nuage(v), r = try await n.enregistrer(d, "Prix", [Ecriture(p: "neuf.txt", h: "x", s: "")], direct: true); XCTAssertEqual(r.url, "https://github.com/v"); XCTAssertTrue(r.direct)
        XCTAssertEqual(v.l.last, "PATCH /git/refs/heads/un/essai"); XCTAssertTrue(v.corps.last!.contains(#""force":false"#))
    }
    /// Quelqu'un a changé le fichier depuis : rien ne part.
    func testChange() async throws {
        let v = Vus(), n = nuage(v); _ = try await n.liste(d); v.sha = "s2"
        do { _ = try await n.enregistrer(d, "Prix", [Ecriture(p: "src/é.js", h: "un", s: "s1")], direct: true); XCTFail() } catch { XCTAssertEqual(error as? Panne, Panne("change", "src/é.js")) }
        XCTAssertFalse(v.l.contains { !$0.hasPrefix("GET") })
    }
    func testVide() async throws {
        let v = Vus(), n = nuage(v, vide: true), l = try await n.liste(d); XCTAssertTrue(l.l.isEmpty)
        let r = try await n.enregistrer(d, "Début", [Ecriture(p: "a b.txt", h: "é", s: "")], direct: false); XCTAssertEqual(r, EnvoiGH(url: "https://github.com/c", direct: true)); XCTAssertEqual(v.l.last, "PUT /contents/a%20b.txt")
    }
    #if os(macOS)
    func testAiguillage() async throws {
        let n = nuage(Vus())
        XCTAssertEqual(Demande.lire(d.chemin, []).lointain, d); XCTAssertNil(Demande.lire("/a", []).lointain)
        do { _ = try await n.repondre(.pousser(d.chemin, nil), d); XCTFail() } catch { XCTAssertEqual((error as? Panne)?.code, "lointain") }
        let o = try await n.repondre(.origine(d.chemin), d) as? String?; XCTAssertEqual(o, "lea/boutique")
        let p = try await n.repondre(.point(d.chemin), d) as? String?; if case .some(.none) = p {} else { XCTFail() }
    }
    #endif
}
