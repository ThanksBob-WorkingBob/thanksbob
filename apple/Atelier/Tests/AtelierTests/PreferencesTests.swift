import XCTest
@testable import Atelier

final class PreferencesTests: XCTestCase {
    func testMoments() {
        var c = Calendar(identifier: .gregorian); c.timeZone = TimeZone(identifier: "UTC")!
        let t = c.date(from: DateComponents(year: 2026, month: 12, day: 30, hour: 10))!   // un mercredi
        let m = { (q: String) in Preferences.moment(q, de: t, matin: 9, calendrier: c).map { c.dateComponents([.day, .hour, .minute], from: $0) } }
        XCTAssertEqual(m("45 min")?.minute, 45); XCTAssertEqual(m("2h")?.hour, 12); XCTAssertEqual(m("3 j")?.day, 2)
        XCTAssertEqual(m("18:30").map { [$0.day, $0.hour, $0.minute] }, [30, 18, 30]); XCTAssertEqual(m("8:00").map { [$0.day, $0.hour] }, [31, 8])
        XCTAssertEqual(m("8h").map { [$0.day, $0.hour] }, [30, 18])   // une durée, comme sur PC
        XCTAssertEqual(m("vendredi").map { [$0.day, $0.hour] }, [1, 9]); XCTAssertEqual(m("friday 14:00").map { [$0.day, $0.hour] }, [1, 14]); XCTAssertEqual(m("mercredi").map { [$0.day, $0.hour] }, [6, 9])
        for q in ["", "bientôt", "25:00", "0 min", "18:30 vendredi", "9:75"] { XCTAssertNil(m(q), q) }
        XCTAssertEqual(Preferences.moments("30 min, 30 min, truc, 2 h").map(\.nom), ["30 min", "2 h"])
    }
    func testTextes() {
        XCTAssertEqual(Preferences.sansCredit("Corrige le prix\n\nCo-Authored-By: Claude <a@b.c>\nCo-authored-by: Maëly <m@x.fr>\nClaude-Session: x\n🤖 Generated with [Claude Code](x)"), "Corrige le prix\n\nCo-authored-by: Maëly <m@x.fr>")
        let g = Preferences.guides("rien\n# Sécurité\nCherche les fautes.\n## détail\nsuite\n# Vide\n\n# Essais\nLance-les."); XCTAssertEqual(g.map(\.nom), ["Sécurité", "Essais"]); XCTAssertTrue(g[0].texte.contains("## détail"))
        XCTAssertEqual(Preferences.mot("Notes de Sécurité !"), "notes-de-securite")
        XCTAssertEqual(Preferences.options(#"--add-dir '../mon dossier' -c "a b" c\ d """#), ["--add-dir", "../mon dossier", "-c", "a b", "c d", ""])
        XCTAssertEqual(Preferences.variables("A=1\n# non\nB_2 = x=y\n9C=z"), ["A": "1", "B_2": "x=y"])
        XCTAssertTrue(Preferences.question("On continue ?**")); XCTAssertFalse(Preferences.question("Fait ? Oui."))
    }
    func testDifferences() {
        let d = Depot.differences("a\nb  = 1\nc\n", "a\nb = 1\nC\nd\n")
        let k = Depot.cote(d.l).filter { $0.a?.g == "-" || $0.b?.g == "+" }; XCTAssertEqual(k.map { [$0.a?.t, $0.b?.t] }, [["b  = 1", "b = 1"], ["c", "C"], [nil, "d"]])
        XCTAssertEqual(Depot.sansEspaces(d.l).map { $0.g + $0.t }, [" a", " b = 1", "-c", "+C", "+d"])
    }
    func testOutil() throws {
        let r = ReglagesOutil(modele: "sonnet", options: "--add-dir '../a b'")
        let v = try Abonnement.claude.valeurs(ecrit: true, reglages: r); XCTAssertEqual(v[v.firstIndex(of: "--model")! + 1], "sonnet"); XCTAssertEqual(v[v.firstIndex(of: "--add-dir")! + 1], "../a b")
        // Les règles de Working Bob gardent le dernier mot sur les options de la personne.
        XCTAssertEqual(v.suffix(4).prefix(3), ["--permission-mode", "default", "--settings"])
        XCTAssertEqual(try Abonnement.codex.valeurs(ecrit: false, reglages: .init(options: "--search")).suffix(2), ["--search", "-"])
        XCTAssertThrowsError(try Abonnement.claude.valeurs(modele: "a b", ecrit: true))
        let e = Abonnement.codex.environnement("/x/codex", .init(dossier: "~/autre", env: ["CLE": "1"])); XCTAssertEqual(e["CODEX_HOME"], NSHomeDirectory() + "/autre"); XCTAssertEqual(e["CLE"], "1")
    }
}
