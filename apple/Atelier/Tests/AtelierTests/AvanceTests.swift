import XCTest
@testable import Atelier

final class AvanceTests: XCTestCase {
    private func l(_ x: (String, EtapePlan.Etat)...) -> [EtapePlan] { x.map { EtapePlan($0.0, $0.1) } }
    func testListe() {
        XCTAssertEqual(Avance.liste(J.lire(#"[{"content":" Lire  le fichier ","status":"completed"},{"content":"Changer","status":"in_progress"},{"content":"Essayer","status":"pending"}]"#)), l(("Lire le fichier", .faite), ("Changer", .cours), ("Essayer", .venir)))
        XCTAssertEqual(Avance.liste(J.lire(#"[{"texte":"Un","etat":"done"},{"texte":"Deux","etat":"doing"},{"texte":"Trois","etat":"todo"},{"texte":"Quatre","etat":"failed"},{"content":""},null,{"content":"Inconnu","status":"bizarre"}]"#)), l(("Un", .faite), ("Deux", .cours), ("Trois", .venir), ("Quatre", .ratee), ("Inconnu", .venir)))
        XCTAssertEqual(Avance.liste("non"), []); XCTAssertEqual(Avance.liste(nil), []); XCTAssertEqual(Avance.liste(.liste((0..<80).map { ["content": .texte("e\($0)")] })).count, Avance.max); XCTAssertEqual(Avance.liste([["content": .texte(String(repeating: "x", count: 900))]])[0].t.count, 200)
    }
    func testAvancer() {
        var x = Avance.avancer(l(("Vieux", .faite)), .tout(l(("A", .cours), ("B", .venir)))); XCTAssertEqual(x, l(("A", .cours), ("B", .venir))); x = Avance.avancer(x, .plus("C"))
        x = Avance.avancer(x, .etat(1, "completed", "")); x = Avance.avancer(x, .etat(2, "in_progress", "B, autrement")); XCTAssertEqual(x, l(("A", .faite), ("B, autrement", .cours), ("C", .venir)))
        for c in [Avance.Changement.etat(9, "completed", ""), .etat(0, "completed", ""), .plus("  ")] { XCTAssertEqual(Avance.avancer(x, c), x) }
        x = Avance.avancer(x, .etat(3, "deleted", "")); XCTAssertEqual(Avance.vues(x).count, 2); XCTAssertEqual(Avance.avancer(x, .etat(3, "in_progress", ""))[2], EtapePlan("C", .cours), "une étape retirée garde son rang")
    }
    func testMontrer() {
        XCTAssertFalse(Avance.aMontrer(l(("A", .cours)), occupe: true)); XCTAssertFalse(Avance.aMontrer([], occupe: true)); XCTAssertFalse(Avance.aMontrer(l(("A", .faite), ("B", .retiree)), occupe: true))
        XCTAssertTrue(Avance.aMontrer(l(("A", .faite), ("B", .faite)), occupe: true)); XCTAssertFalse(Avance.aMontrer(l(("A", .faite), ("B", .faite)), occupe: false)); XCTAssertTrue(Avance.aMontrer(l(("A", .faite), ("B", .venir)), occupe: false))
        let x = l(("A", .faite), ("B", .cours), ("C", .venir)); XCTAssertEqual(Avance.finir(x, panne: false)[1].e, .venir); XCTAssertEqual(Avance.finir(x, panne: true).map(\.e), [.faite, .ratee, .venir])
        XCTAssertFalse(R(#"\b(must|should|always|never|please)\b"#).trouve(Avance.outil.dit))
    }
    /// Claude Code et Codex tiennent leur liste : elle ne se mêle pas à ce qu'ils ont fait.
    func testAbonnements() {
        let c = Abonnement.claude, dit = { (b: String, p: String) in #"{"type":"assistant","message":{"content":[\#(b)]},"parent_tool_use_id":\#(p)}"# }
        let todo = #"{"type":"tool_use","id":"t1","name":"TodoWrite","input":{"todos":[{"content":"Lire","status":"completed"},{"content":"Changer","status":"in_progress"}]}}"#, r = c.lire(dit(todo + #",{"type":"tool_use","id":"t2","name":"Read","input":{"file_path":"/d/a.js"}}"#, "null"))
        XCTAssertEqual(r?.plan, [.tout(l(("Lire", .faite), ("Changer", .cours)))]); XCTAssertEqual(r?.gestes, ["Read /d/a.js"]); XCTAssertEqual(r?.lances.count, 2)
        XCTAssertEqual(c.lire(dit(#"{"type":"tool_use","name":"TaskCreate","input":{"subject":"Essayer"}}"#, "null"))?.plan, [.plus("Essayer")]); XCTAssertEqual(c.lire(dit(#"{"type":"tool_use","name":"TaskUpdate","input":{"taskId":"2","status":"completed"}}"#, "null"))?.plan, [.etat(2, "completed", "")])
        let s = c.lire(dit(todo, #""toolu_parent""#)); XCTAssertEqual(s?.plan, [], "la liste d'une IA lancée à côté n'est pas celle de la discussion"); XCTAssertEqual(s?.gestes, [])
        XCTAssertEqual(Abonnement.codex.lire(#"{"type":"item.updated","item":{"type":"todo_list","items":[{"text":"Un","completed":true},{"text":"Deux","completed":false},{"text":"Trois","completed":false}]}}"#)?.plan, [.tout(l(("Un", .faite), ("Deux", .cours), ("Trois", .venir)))])
    }
}
