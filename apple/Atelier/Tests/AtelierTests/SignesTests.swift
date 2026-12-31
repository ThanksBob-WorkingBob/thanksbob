import XCTest
@testable import Atelier

final class SignesTests: XCTestCase {
    func testDessins() { for s in Signe.allCases { XCTAssertTrue(s.trait.contains("/>") && s.svg.hasSuffix("</svg>"), s.rawValue) } }
    func testPr() {
        func e(_ t: String) -> Signe { Signe.pr(J.lire(t) ?? .nul) }
        XCTAssertEqual(e(#"{"state":"closed","merged":true}"#), .fusion); XCTAssertEqual(e(#"{"state":"closed"}"#), .fermee); XCTAssertEqual(e(#"{"state":"open","mergeable":false}"#), .conflit)
        XCTAssertEqual(e(#"{"state":"open","draft":true}"#), .brouillon); XCTAssertEqual(e(#"{"state":"open","mergeable_state":"unstable"}"#), .verif); XCTAssertEqual(e(#"{"state":"open","mergeable":true,"mergeable_state":"clean"}"#), .prete); XCTAssertEqual(e(#"{"state":"open","mergeable_state":"unknown"}"#), .ouverte)
        let c = Signe.citee(["voir https://github.com/Lea/boutique/pull/3 puis https://github.com/lea/boutique/pull/4", "https://github.com/autre/x/pull/9"], ["lea/boutique"]); XCTAssertEqual(c?.numero, 4); XCTAssertNil(Signe.citee(["https://github.com/a/b/pull/1"], []))
    }
    func testVues() {
        func s(_ n: Int, _ t: String, _ q: String, _ m: String, _ f: (inout SujetGH) -> Void = { _ in }) -> SujetGH { var x = SujetGH(depot: "lea/boutique", numero: n, titre: t, auteur: q, dit: "", url: "", demande: true, brouillon: false, ouvert: true); x.maj = m; x.cree = String(m.reversed()); f(&x); return x }
        let l = [s(1, "Éviter la panne", "lea", "2026-01-01") { $0.labels = ["Bug"]; $0.mots = 3 }, s(2, "Prix", "tom", "2026-02-01") { $0.brouillon = true; $0.pour = ["lea"] }, s(3, "Taxe", "tom", "2026-03-01")]
        func n(_ v: VueSujets) -> [Int] { v.trier(l, moi: "lea", conflits: ["lea/boutique#1": true, "lea/boutique#3": false], tailles: ["lea/boutique#2": 9]).map(\.numero) }
        XCTAssertEqual(n(.init()), [3, 2, 1]); XCTAssertEqual(n(.init(q: "eviter")), [1]); XCTAssertEqual(n(.init(q: "label:bug")), [1]); XCTAssertEqual(n(.init(q: "auteur:tom taxe")), [3]); XCTAssertEqual(n(.init(q: "#2")), [2])
        XCTAssertEqual(n(.init(genre: "conflit")), [1]); XCTAssertEqual(n(.init(genre: "brouillon")), [2]); XCTAssertEqual(n(.init(genre: "prete")), [3]); XCTAssertEqual(n(.init(genre: "moi")), [2]); XCTAssertEqual(n(.init(genre: "muet")), [3, 2]); XCTAssertEqual(n(.init(tri: "gros")).first, 2); XCTAssertEqual(n(.init(tri: "mots")).first, 1); XCTAssertEqual(n(.init(projet: "x/y")), [])
    }
    func testAdresses() {
        func a(_ u: String) -> String? { Machine.adresseGit(u).map { $0.lieu + " " + $0.nom } }
        XCTAssertEqual(a("https://github.com/equipe/projet.git"), "github.com/equipe projet"); XCTAssertEqual(a("git@gitlab.com:a/b/c.git"), "gitlab.com/a/b c"); XCTAssertEqual(a("ssh://git@exemple.fr:2222/a/b"), "exemple.fr/a b")
        for u in ["ext::sh -c x", "--upload-pack=x", "file:///etc", "http://a.b/c/d", "https://a.b/../c", "/tmp/x", "https://a.b/c/-x", ""] { XCTAssertNil(Machine.adresseGit(u), u) }
    }
    func testCopies() {
        let t = Date(), e = { (j: Double, s: Bool, f: Bool) in CopieEtat(sale: s, fusion: f, le: t.addingTimeInterval(-j * 86400)) }
        XCTAssertTrue(e(2, false, false).part(utile: false, vides: true, fusions: false, jours: 0, t)); XCTAssertFalse(e(2, false, false).part(utile: true, vides: true, fusions: false, jours: 0, t)); XCTAssertFalse(e(0.5, false, true).part(utile: false, vides: true, fusions: true, jours: 1, t))
        XCTAssertFalse(e(90, true, true).part(utile: false, vides: true, fusions: true, jours: 7, t)); XCTAssertTrue(e(2, false, true).part(utile: true, vides: false, fusions: true, jours: 0, t)); XCTAssertTrue(e(8, false, false).part(utile: true, vides: false, fusions: false, jours: 7, t)); XCTAssertFalse(e(8, false, false).part(utile: false, vides: false, fusions: false, jours: 0, t))
    }
}
