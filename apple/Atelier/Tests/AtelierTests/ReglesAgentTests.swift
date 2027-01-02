import XCTest
@testable import Atelier

// Les règles d'un agent resserrent l'accès, jamais l'inverse. Mêmes essais que tests/regles.test.mjs.
final class ReglesAgentTests: XCTestCase {
    private var dossier = ""
    override func setUpWithError() throws {
        let d = FileManager.default.temporaryDirectory.appending(path: "regles-" + UUID().uuidString).resolvingSymlinksInPath(); try FileManager.default.createDirectory(at: d, withIntermediateDirectories: true)
        try Data(#"{"scripts":{"test":"node --test"}}"#.utf8).write(to: d.appending(path: "package.json")); dossier = d.path
    }
    override func tearDown() { try? FileManager.default.removeItem(atPath: dossier) }
    private func dit(_ r: ReglesAgent?, _ c: String) -> String { switch ReglesAgent.trancher(r, c, Risque.juger(c, racines: [dossier])) { case .non: "non"; case .demander: "demander"; case .rien: "" } }

    func testSansRegle() { for r in [nil, ReglesAgent(), ReglesAgent([.lancer: .oui, .publier: .oui])] { for c in ["ls", "npm test", "git push", "rm -rf src"] { XCTAssertEqual(dit(r, c), "", c) } } }
    func testJamais() {
        for c in ["ls", "npm test", "git push"] { XCTAssertEqual(dit(ReglesAgent([.lancer: .jamais]), c), "non", c) }
        for c in ["git push", "git add -A && git push origin main", "npm publish", "curl https://exemple.fr", "git push; ls"] { XCTAssertEqual(dit(ReglesAgent([.publier: .jamais]), c), "non", c) }
        for c in ["gh pr create --fill", "git push && gh pr create --fill", "glab mr create", "X=$(gh pr create)"] { XCTAssertEqual(dit(ReglesAgent([.pr: .jamais]), c), "non", c) }
        XCTAssertEqual(dit(ReglesAgent([.publier: .jamais]), "npm test"), "")
    }
    func testDemander() {
        XCTAssertEqual(dit(ReglesAgent([.lancer: .demander]), "ls"), "demander"); XCTAssertEqual(dit(ReglesAgent([.publier: .demander]), "git push"), "demander"); XCTAssertEqual(dit(ReglesAgent([.pr: .demander]), "gh pr create --fill"), "demander")
        XCTAssertEqual(dit(ReglesAgent([.pr: .demander, .publier: .demander]), "npm test"), "")
        // Une commande qu'on ne sait pas lire se demande dès qu'il y a une règle.
        for c in ["bash deploie.sh", "eval \"$X\"", "$(echo git) push"] { XCTAssertEqual(dit(ReglesAgent([.publier: .jamais]), c), "demander", c) }
    }
    func testJamaisEcrire() {
        let r = ReglesAgent([.ecrire: .jamais]); for c in ["npm test", "ls", "git status", "node --test", "pytest"] { XCTAssertEqual(dit(r, c), "", c) }
        for c in ["touch a", "npm install", "echo a > b", "npm test > sortie.txt", "git commit -am x", "rm a"] { XCTAssertEqual(dit(r, c), "non", c) }
    }
    func testGardees() throws {
        let lu = { (t: String) in try JSONDecoder().decode(ReglesAgent.self, from: Data(t.utf8)) }
        XCTAssertEqual(try lu(#"{"lancer":"peut-être","autre":"jamais","pr":"oui"}"#), ReglesAgent([.lancer: .jamais])); XCTAssertNil(try lu(#"{"pr":"oui"}"#).propres)
        let r = ReglesAgent([.pr: .demander, .publier: .jamais]); XCTAssertEqual(try JSONDecoder().decode(ReglesAgent.self, from: JSONEncoder().encode(r)), r)
    }
    func testResserre() {
        let rang: [Acces] = [.demande, .auto, .complet]
        for n in rang { for e in Regle.allCases { for l in Regle.allCases { for p in Regle.allCases { let a = ReglesAgent.acces(n, ReglesAgent([.ecrire: e, .lancer: l, .publier: p])); XCTAssertLessThanOrEqual(rang.firstIndex(of: a)!, rang.firstIndex(of: n)!) } } } }
        XCTAssertEqual(ReglesAgent.acces(.complet, nil, inconnu: true), .auto); XCTAssertEqual(ReglesAgent.acces(.complet, nil), .complet); XCTAssertFalse(ReglesAgent.ecritSeul(false, ReglesAgent())); XCTAssertFalse(ReglesAgent.ecritSeul(true, ReglesAgent([.ecrire: .demander])))
        XCTAssertEqual(ReglesAgent.serrer(ReglesAgent([.ecrire: .demander, .pr: .jamais]), ReglesAgent([.ecrire: .jamais, .lancer: .demander])), ReglesAgent([.ecrire: .jamais, .lancer: .demander, .pr: .jamais])); XCTAssertNil(ReglesAgent.serrer(nil, ReglesAgent()))
        // Une clé qui sort, ou donnée à un programme, suit les mêmes règles.
        XCTAssertTrue(ReglesAgent.interdit(ReglesAgent([.publier: .jamais]), "cle_appeler")); XCTAssertTrue(ReglesAgent.interdit(ReglesAgent([.lancer: .jamais]), "lancer_avec_cles")); XCTAssertFalse(ReglesAgent.interdit(ReglesAgent([.publier: .jamais]), "cles_liste"))
        XCTAssertTrue(ReglesAgent.interdit(ReglesAgent([.ecrire: .jamais]), "modifier")); XCTAssertTrue(ReglesAgent.interdit(ReglesAgent([.lancer: .jamais]), "lancer")); XCTAssertFalse(ReglesAgent.interdit(ReglesAgent([.ecrire: .jamais]), "lire")); XCTAssertFalse(ReglesAgent.interdit(nil, "ecrire"))
    }
    func testClaudeCodeEtCodex() {
        let c = { (n: Acces, r: ReglesAgent?) in let x = ReglesAgent.pourCli(n, direct: true, r); return [x.acces.rawValue, String(x.direct), String(x.lecture), String(x.muet)] }
        XCTAssertEqual(c(.auto, nil), [Acces.auto.rawValue, "true", "false", "false"]); XCTAssertEqual(c(.complet, ReglesAgent([.publier: .jamais])), [Acces.auto.rawValue, "true", "false", "true"]); XCTAssertEqual(c(.auto, ReglesAgent([.lancer: .jamais])), [Acces.demande.rawValue, "true", "false", "true"])
        XCTAssertEqual(c(.complet, ReglesAgent([.ecrire: .jamais]))[2], "true"); XCTAssertEqual(c(.auto, ReglesAgent([.ecrire: .demander]))[1], "false")
    }
}
