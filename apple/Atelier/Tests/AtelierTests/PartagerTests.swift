import XCTest
@testable import Atelier

/// Les cas de tests/partage-classeur.test.mjs, sans le chiffrement.
final class PartagerTests: XCTestCase {
    private func cls(_ n: String, _ c: [String] = []) -> J { ["u": "k", "n": .texte(n), "i": "valise", "k": "bleu", "gh": [], "c": .liste(c.map { .texte($0) })] }
    private func fil(_ u: String, _ l: [String]) -> J { ["u": .texte(u), "a": "code", "t": "Page", "ms": .liste(l.map { ["t": .texte($0)] })] }
    private func instr(_ p: Paquet) -> [String] { (p.cls["c"]?.array ?? []).compactMap(\.string) }

    func testStable() {
        let a: J = ["b": 1, "a": ["x": "é", "u": "1"]], b: J = ["a": ["u": "1", "x": "é"], "b": 1]; XCTAssertEqual(a.stable, b.stable); XCTAssertEqual((["u": "1", "t": "x"] as J).marque, (["t": "x", "u": "2"] as J).marque)
    }
    func testFusion() {
        let a: J = ["u": "1", "t": "a"], b: J = ["u": "2", "t": "b"], base = ["1": a.marque, "2": b.marque]
        XCTAssertEqual(Synchro.reunir(base, [a, b], [a]).map(\.x), [a], "effacé là-bas, intact ici : effacé")
        let b2: J = ["u": "2", "t": "b, corrigé"]; XCTAssertEqual(Synchro.reunir(base, [a, b2], [a]).map(\.x), [a, b2], "effacé là-bas, changé ici : gardé"); XCTAssertEqual(Synchro.reunir(base, [a, b], [a, b2]).map(\.x), [a, b2])
        let double = Synchro.reunir([:], [["u": "9", "t": "a"]], [a]); XCTAssertEqual(double.map(\.x), [a]); XCTAssertEqual(double.first?.de, "9", "le même texte sous deux numéros : un seul")
    }
    func testChacunContinue() {
        let depart = Paquet(cls: cls("A"), chats: [fil("p", ["1", "2"])]), base = depart.marques
        var ici = depart, la = depart; ici.cls = cls("A", ["De A"]); la.cls = cls("A", ["De B"]); la.chats = [fil("p", ["1", "2", "3"])]
        let r = Paquet.reunir(base, ici, la, lit: false); XCTAssertEqual(instr(r).sorted(), ["De A", "De B"]); XCTAssertEqual(r.chats, la.chats); XCTAssertNil(r.cls["m"])
        XCTAssertEqual(Paquet.suite(ici: ici.chats[0], la: r.chats[0]), .ajouter([["t": "3"]])); XCTAssertEqual(Paquet.suite(ici: la.chats[0], la: r.chats[0]), .rien)
        ici.chats = [fil("p", ["1", "2", "suite A"])]; let q = Paquet.reunir(base, ici, la, lit: false); XCTAssertEqual(q.chats, la.chats); XCTAssertEqual(Paquet.suite(ici: ici.chats[0], la: q.chats[0]), .aPart)
    }
    func testPremierEchange() {
        let moi = Paquet(cls: cls("Classeur partagé")), eux = Paquet(cls: cls("Boulangerie", ["En euros"]), mem: [["u": "m", "t": "Fermé le lundi"]])
        let r = Paquet.reunir([:], moi, eux, lit: false); XCTAssertEqual(r.cls["n"]?.string, "Boulangerie"); XCTAssertEqual(instr(r), ["En euros"]); XCTAssertEqual(r.mem, eux.mem)
        let suite = Paquet.reunir(r.marques, Paquet(cls: cls("Pains", ["En euros"]), mem: eux.mem), eux, lit: false); XCTAssertEqual(suite.cls["n"]?.string, "Pains")
    }
    func testLecteur() {
        let eux = Paquet(cls: cls("A", ["Règle"]), chats: [fil("p", ["1"])]), moi = Paquet(cls: cls("A", ["Règle", "Pirate"]), chats: [fil("p", ["1", "pour moi"])])
        let r = Paquet.reunir(eux.marques, moi, eux, lit: true); XCTAssertEqual(instr(r), ["Règle"]); XCTAssertEqual(r.chats, moi.chats)
    }
    func testInvitation() {
        let id = "11111111-2222-3333-4444-555555555555", c = Synchro.nouveauCode(), i = Invitation.neuve(id, c), x = Invitation.lire("Voici : \(i.texte) \n")
        XCTAssertEqual(x?.id, id); XCTAssertEqual(x?.cle, c); XCTAssertEqual(x?.mot, i.mot); XCTAssertNil(Invitation.lire("bonjour"))
    }
    func testPaquet() { let p = Paquet(cls: cls("A"), mem: [["u": "1", "t": "x"]]); XCTAssertEqual(Paquet(J.lire(p.j.ecrit)!), p); XCTAssertNil(Paquet(["v": 2, "cls": [["u": "1"]]])); XCTAssertNil(Paquet([:])) }
}
