import XCTest
@testable import Atelier

/// Les mêmes cas que tests/classeurs.test.mjs.
final class ClasseursTests: XCTestCase {
    private func neuf(_ n: String) -> Classeur { Classeur(nom: n, couleur: "bleu") }
    func testDepots() {
        var k = neuf("  Boulangerie "); let d = UUID(); XCTAssertEqual(k.nom, "Boulangerie")
        XCTAssertTrue(k.attacher(d, instructions: "Prix en euros")); XCTAssertFalse(k.attacher(d), "deux fois le même dépôt : une seule place")
        let l = Classeur.instructions(k, depot: "Prix en euros"); XCTAssertEqual(l.map(\.t), ["Prix en euros"], "la même instruction ne part pas deux fois")
        XCTAssertEqual(Classeur.instructions(k, depot: "En TypeScript").map(\.duClasseur), [true, false]); XCTAssertTrue(Classeur.instructions(neuf("Vide"), depot: nil).isEmpty)
        for _ in 0..<9 { k.attacher(UUID()) }; XCTAssertEqual(k.depots.count, 7)
        XCTAssertEqual(Classeur.couleurLibre([k]), "vert")
    }
    func testSouvenirs() {
        var a = neuf("A"); let b = neuf("B")
        XCTAssertTrue(Classeur.sert(souvenirDe: a.id, dans: a)); XCTAssertFalse(Classeur.sert(souvenirDe: a.id, dans: b)); XCTAssertFalse(Classeur.sert(souvenirDe: a.id, dans: nil))
        XCTAssertTrue(Classeur.sert(souvenirDe: nil, dans: a)); a.sansGeneraux = true; XCTAssertFalse(Classeur.sert(souvenirDe: nil, dans: a)); XCTAssertTrue(Classeur.sert(souvenirDe: nil, dans: nil))
    }
    func testOrdre() {
        let j = { (n: Double) in Date(timeIntervalSince1970: n) }, l: [Classeur.Bloc] = [.init(cle: "a", nom: "Zoo", le: j(1), epingle: false), .init(cle: "b", nom: "Bar", le: j(3), epingle: false), .init(cle: "c", nom: "Mer", le: j(2), epingle: true)]
        let o = { (x: String, m: [String]) in Classeur.ordonner(l, x, main: m).map(\.cle).joined() }
        XCTAssertEqual(o("", []), "cba"); XCTAssertEqual(o("nom", []), "cba"); XCTAssertEqual(o("main", ["a", "b", "c"]), "cab")
        XCTAssertEqual(Classeur.placer(["x", "y", "z"], "z", avant: "x"), ["z", "x", "y"]); XCTAssertEqual(Classeur.placer(["x", "y"], "x"), ["y", "x"])
    }
    func testPropositions() {
        var k = neuf("A"); k.instructions = ["Les prix sont en euros"]; k.refusees = ["Pas de bandeau"]
        XCTAssertEqual(k.lirePropositions(#"Voici : [{"t":"Les prix sont en euros.","n":3},{"t":"pas de bandeau"},{"t":"Pages en français","n":2},{"t":"pages en français !"}]"#), [.init(t: "Pages en français", n: 2)])
        XCTAssertTrue(k.lirePropositions("rien").isEmpty)
        k.propositions = [.init(t: "Un", n: 1), .init(t: "Deux", n: 1), .init(t: "Trois", n: 1)]; k.trancher(1, oui: false); k.trancher(0, oui: true, en: "Un, corrigé"); k.trancher(0, oui: true)
        XCTAssertEqual(k.instructions, ["Les prix sont en euros", "Un, corrigé", "Trois"]); XCTAssertEqual(k.refusees, ["Pas de bandeau", "Deux"]); XCTAssertNil(k.propositions)
        XCTAssertEqual(Classeur.matiere([["ma règle", ""], [""], ["autre"]]), "### 1\n> ma règle\n\n### 3\n> autre\n\n")
    }
    func testFichiersEtUsage() {
        XCTAssertEqual(Classeur.nomLibre([.init(n: "a.csv"), .init(n: "a (2).csv")], "a.csv"), "a (3).csv")
        var k = neuf("A"); let d = Calendar.current.date(from: DateComponents(year: 2026, month: 5, day: 3))!
        k.noter(Tokens(i: 10, o: 5), 0.2, d); k.noter(Tokens(i: 1), nil, d); XCTAssertEqual(k.depense(d), .init(tokens: 16, dollars: 0.2, flou: true))
        for i in 0..<20 { k.noter(Tokens(i: 1), 0, Calendar.current.date(byAdding: .month, value: i, to: d)!) }; XCTAssertEqual(k.usage?.count, 13)
    }
    func testRepartiteur() {
        let r = TravailReparti.lire("Trois morceaux.\n```travaux\n[{\"t\":\"Page\",\"d\":\"web\",\"m\":\"Faire la page\"},{\"t\":\"Api\",\"d\":\"inconnu\",\"m\":\"Faire l’API\"},{\"t\":\"Vide\"}]\n```", ["web", "api"])
        XCTAssertEqual(r.t, "Trois morceaux."); XCTAssertEqual(r.l.map { [$0.titre, $0.depot] }, [["Page", "web"], ["Api", "web"]])
        XCTAssertTrue(TravailReparti.lire("Rien à découper.", []).l.isEmpty); XCTAssertEqual(TravailReparti.lire("Début ```travaux\n[{", []).t, "Début"); XCTAssertTrue(TravailReparti.consigne(["web"]).contains("web"))
    }
    func testSeRelit() throws { var k = neuf("A"); k.partage = .init(id: "x", cle: "y", droit: "lire"); let e = JSONEncoder(), d = JSONDecoder(); XCTAssertEqual(try d.decode(Classeur.self, from: e.encode(k)), k) }
}

final class ClasseursVoyageTests: XCTestCase {
    func testDepotsEchanges() {
        let a = UUID(), b = UUID(), c = UUID(); var k = Classeur(nom: "X", couleur: "bleu"); k.depots = [a, b]
        // L'ordre et la branche donnés par les autres se gardent : sinon chacun réécrirait la liste de l'autre sans fin.
        k.recevoir([.init(d: "e/deux", b: "dev"), .init(d: "e/un")], ici: [a: "e/un", b: "e/deux"])
        XCTAssertEqual(k.depots, [a, b]); XCTAssertNil(k.lointains); XCTAssertEqual(k.aDire(["e/un", "e/deux"]), [.init(d: "e/deux", b: "dev"), .init(d: "e/un")])
        // Retiré ailleurs, ajouté ailleurs, et un dossier de ce Mac sans dépôt GitHub qui reste.
        k.depots.append(c); k.recevoir([.init(d: "e/deux", b: "dev"), .init(d: "e/trois")], ici: [a: "e/un", b: "e/deux"])
        XCTAssertEqual(k.depots, [b, c]); XCTAssertEqual(k.aDire(["x/y"], branches: ["x/y": "dev"]).first { $0.d == "x/y" }?.b, "dev"); XCTAssertEqual(k.lointains, [.init(d: "e/trois")]); XCTAssertEqual(k.aDire(["e/deux"]).map(\.d), ["e/deux", "e/trois"])
    }
}
