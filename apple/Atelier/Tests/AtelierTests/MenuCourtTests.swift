import XCTest
@testable import Atelier

/// Les mêmes règles que docs/js/classeurs.js, docs/js/onglets.js, docs/js/danger.js et docs/js/dehors.js.
final class MenuCourtTests: XCTestCase {
    func testLignesEtRelais() {
        let l = Array(1...8), a = MenuCourt.courte(l, 5); XCTAssertEqual(a.vues, [1, 2, 3, 4, 5]); XCTAssertEqual(a.reste, [6, 7, 8]); XCTAssertTrue(MenuCourt.courte([1, 2], 5).reste.isEmpty)
        // Ce qui presse se voit d'abord, à sa place dans la liste.
        XCTAssertEqual(MenuCourt.courte(l, 3) { $0 == 7 ? 9 : 0 }.vues, [1, 2, 7]); XCTAssertEqual(MenuCourt.courte(l, 0).reste, l)
        XCTAssertEqual(MenuCourt.releve(["a", "b", "c"], 1), "c"); XCTAssertEqual(MenuCourt.releve(["a", "b", "c"], 2), "b"); XCTAssertNil(MenuCourt.releve(["a"], 0)); XCTAssertNil(MenuCourt.releve([String](), 0))
    }
    func testAVous() {
        XCTAssertTrue(MenuCourt.aVoir(.cle, neuf: false, agent: false)); XCTAssertTrue(MenuCourt.aVoir(.cle, neuf: false, agent: true)); XCTAssertTrue(MenuCourt.aVoir(.quest, neuf: true, agent: true)); XCTAssertFalse(MenuCourt.aVoir(.quest, neuf: false, agent: false))
        XCTAssertTrue(MenuCourt.aVoir(.ok, neuf: true, agent: false)); XCTAssertFalse(MenuCourt.aVoir(.ok, neuf: true, agent: true)); XCTAssertFalse(MenuCourt.aVoir(.run, neuf: true, agent: false)); XCTAssertFalse(MenuCourt.aVoir(nil, neuf: true, agent: false))
        // Un point dit qu'il se passe quelque chose ; une discussion arrêtée par la personne n'en a pas.
        XCTAssertNil(Signe.stop.point); XCTAssertNil(Signe.branche.point); XCTAssertEqual(Signe.run.point, "violet"); XCTAssertEqual(Signe.cle.point, "orange"); XCTAssertTrue(Signe.sable.pale); XCTAssertTrue(Signe.attendent.allSatisfy { $0.attend && $0.presse > Signe.run.presse })
    }
    func testAnneaux() {
        let d = Date(timeIntervalSince1970: 1_800_000_000), l = Limites(plan: "max", l: [.init(minutes: 300, nom: "", pc: 12.4, fin: d.addingTimeInterval(60)), .init(minutes: 10080, nom: "", pc: 61.6, fin: d.addingTimeInterval(999)), .init(minutes: 300, nom: "", pc: 99, fin: d.addingTimeInterval(-1))])
        XCTAssertEqual(Anneau.pris(l, d), 62); XCTAssertNil(Anneau.pris(nil, d)); XCTAssertNil(Anneau.pris(Limites(plan: "", l: []), d)); XCTAssertEqual(Anneau.pris(Limites(plan: "", l: [.init(minutes: 300, nom: "", pc: 140, fin: nil)]), d), 100)
        XCTAssertEqual(Anneau.arc(0, bout: 0.05), 0); XCTAssertEqual(Anneau.arc(50, bout: 0.05), 0.45, accuracy: 0.0001); XCTAssertEqual(Anneau.arc(2, bout: 0.05), 0.005)
    }
    /// La part d'une discussion : la même période, et jamais un chiffre sans certitude.
    func testPart() {
        let d = Date(timeIntervalSince1970: 1_800_000_000), l = Limites.Une(minutes: 300, nom: "", pc: 40, fin: d.addingTimeInterval(3600))
        XCTAssertEqual(Usage.pese(Tokens(i: 10, c: 100, w: 4, o: 2)), 35, accuracy: 0.0001); XCTAssertEqual(Usage.part(l, moi: 25, tout: 100, d)!, 10, accuracy: 0.0001); XCTAssertEqual(Usage.part(l, moi: 25, tout: 0, d)!, 40, accuracy: 0.0001)
        XCTAssertNil(Usage.part(l, moi: 0, tout: 100, d)); XCTAssertNil(Usage.part(.init(minutes: 300, nom: "", pc: 40, fin: d.addingTimeInterval(-1)), moi: 1, tout: 1, d)); XCTAssertNil(Usage.part(.init(minutes: 0, nom: "", pc: 40, fin: l.fin), moi: 1, tout: 1, d)); XCTAssertNil(Usage.part(.init(minutes: 300, nom: "Opus", pc: 40, fin: l.fin), moi: 1, tout: 1, d))
        XCTAssertEqual(Usage.debut(l), d.addingTimeInterval(3600 - 18000))
    }
    func testDanger() {
        func rouge(_ c: String) -> [String] { let l = Danger.parties(c); XCTAssertEqual(l.map(\.t).joined(), c); return l.filter(\.efface).map(\.t) }
        XCTAssertEqual(rouge("rm -r photos && npm run build"), ["rm -r photos"]); XCTAssertEqual(rouge("npm test"), []); XCTAssertEqual(rouge(#"echo "rm -rf x; y" && ls"#), []); XCTAssertEqual(rouge(""), [])
        XCTAssertEqual(rouge("cd a; sudo rm -rf b | cat\ngit clean -fd"), ["sudo rm -rf b", "git clean -fd"]); XCTAssertEqual(rouge("git status && git reset --hard HEAD~1"), ["git reset --hard HEAD~1"]); XCTAssertEqual(rouge("git restore --staged a.js"), [])
        XCTAssertEqual(rouge(#"find . -name "*.log" -delete"#), [#"find . -name "*.log" -delete"#]); XCTAssertEqual(rouge("git push --force origin main"), ["git push --force origin main"]); XCTAssertEqual(rouge("format a.js && ls rm"), []); XCTAssertEqual(rouge("echo é; rm été.txt\\"), ["rm été.txt\\"])
    }
}
