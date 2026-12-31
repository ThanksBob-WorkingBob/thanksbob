import XCTest
@testable import Atelier

final class SavoirTests: XCTestCase {
    func testSuite() {
        let t = "a\nlet x = \nb\n", p = 10, f = Proposer.fenetre(t, p); XCTAssertEqual(f.de, 0); XCTAssertEqual(f.a, 13)
        XCTAssertEqual(Proposer.ajout("```js\na\nlet x = 3;\nb\n```", t, p, Proposer.fenetre(t, p, haut: 10, bas: 1)), "3;")
        XCTAssertNil(Proposer.ajout("```\nz\nlet x = 3;\nb\n```", t, p, f)); XCTAssertNil(Proposer.ajout("```\n\(f.bloc)\n```", t, p, f)); XCTAssertNil(Proposer.ajout("Je ne sais pas.", t, p, f))
        let long = (1...50).map(String.init).joined(separator: "\n"), g = Proposer.fenetre(long, (long as NSString).range(of: "\n30\n").location + 1); XCTAssertTrue(g.bloc.hasPrefix("20\n"), g.bloc); XCTAssertTrue(g.bloc.hasSuffix("\n44"), g.bloc)
        XCTAssertEqual(Proposer.fenetre("", 0).bloc, ""); XCTAssertEqual(Proposer.code("Voici :\n```js\nun\ndeux\n```"), "un\ndeux")
    }
    func testErreurs() {
        let c: Set = ["src/a.ts", "app/b.py", "lib/c.js", "m.rs"]
        let e = { (t: String) in Proposer.erreurs(t, c).map { "\($0.p):\($0.l) \($0.t)" } }
        XCTAssertEqual(e("src/a.ts(3,5): error TS2322: Type 'x'."), ["src/a.ts:3 Type 'x'."]); XCTAssertEqual(e("\u{1B}[96msrc/a.ts\u{1B}[0m:4:1 - error TS1: Oups"), ["src/a.ts:4 Oups"])
        XCTAssertEqual(e("/x/src/a.ts\n  7:3  error  Pas utilisé  no-unused-vars"), ["src/a.ts:7 Pas utilisé"])
        XCTAssertEqual(e("Traceback:\n  File \"/x/app/b.py\", line 2, in <module>\n    f()\n  File \"/usr/lib/z.py\", line 9\n    g()\nValueError: non"), ["app/b.py:2 ValueError: non"])
        XCTAssertEqual(e("TypeError: x is not a function\n    at f (/x/lib/c.js:8:2)\n    at node:internal/m:1:1"), ["lib/c.js:8 TypeError: x is not a function"])
        XCTAssertEqual(e("error[E0308]: mismatched types\n --> m.rs:5:9"), ["m.rs:5 mismatched types"]); XCTAssertEqual(e("https://autre.fr:80:1: error: x\nTout va bien"), [])
    }
    func testIndex() {
        let x = Indexe(); x.poser("src/panier.js", "export function chargerPanier() {\n  return fetch('/cart');\n}", marque: "1"); x.poser("src/date.js", "export const jourSuivant = d => d + 1;", marque: "1"); x.poser("README.md", "Le panier est ici", marque: "1")
        XCTAssertEqual(x.chercher("load the basket").first?.p, "src/panier.js"); XCTAssertEqual(x.chercher("horaire calendrier").first?.p, "src/date.js"); XCTAssertEqual(x.chercher("zzz"), []); XCTAssertEqual(Indexe.termes("chargerPanierHTML"), Indexe.termes("charger panier html"))
        x.retirer("src/panier.js"); XCTAssertEqual(x.chercher("load the basket").first?.p, "README.md"); XCTAssertEqual(x.connus.count, 2)
    }
    func testSavoir() {
        XCTAssertEqual(Savoir.competences([".claude/skills/Mise en page/SKILL.md", ".github/prompts/revue.prompt.md", "src/skills/x/SKILL.md"]).map(\.nom), ["mise-en-page", "revue"])
        let e = Savoir.entete("---\nname: x\ndescription: \"Range la page\"\n---\n# Titre\nFais ceci."); XCTAssertEqual(e.dit, "Range la page"); XCTAssertEqual(e.reste, "# Titre\nFais ceci."); XCTAssertEqual(Savoir.entete("Fais ceci.").dit, "Fais ceci.")
        XCTAssertEqual(Savoir.docs("React https://react.dev\nhttps://vuejs.org/guide\nrien\nX http://non.fr"), [.init(nom: "React", url: "https://react.dev"), .init(nom: "vuejs.org", url: "https://vuejs.org/guide")])
        XCTAssertEqual(Savoir.page("<body><nav>menu</nav><main><h1>Un</h1><p>a &lt; b</p><script>x</script></main></body>"), "# Un\na < b")
    }
}

final class ReprisesTests: XCTestCase {
    func testTaches() {
        var c = Calendar(identifier: .gregorian); c.timeZone = TimeZone(identifier: "Europe/Paris")!
        let d = c.date(from: DateComponents(year: 2026, month: 12, day: 31, hour: 10))!; var t = Tache(projet: UUID(), demande: "x", rythme: .jour, heure: 9, minute: 30)   // un jeudi
        XCTAssertEqual(c.dateComponents([.month, .day, .hour, .minute], from: t.suivant(apres: d, c)!), DateComponents(month: 1, day: 1, hour: 9, minute: 30))
        t.rythme = .semaine; XCTAssertEqual(c.component(.day, from: t.suivant(apres: c.date(from: DateComponents(year: 2027, month: 1, day: 1, hour: 10))!, c)!), 4)
        t.rythme = .heures; t.toutes = 2; XCTAssertEqual(t.suivant(apres: d, c), d.addingTimeInterval(7200))
        t.rythme = .une; t.prochain = d; XCTAssertTrue(t.due(d)); t.partie(d); XCTAssertFalse(t.due(d))
    }
    func testReprises() throws {
        let m = FileManager.default.temporaryDirectory.appendingPathComponent("maison-\(UUID().uuidString)"), p = m.appendingPathComponent(".claude/projects/a"), k = m.appendingPathComponent(".codex"); defer { try? FileManager.default.removeItem(at: m) }
        for d in [p, k, m.appendingPathComponent("site"), m.appendingPathComponent("Library/Application Support/Code/User/workspaceStorage/x")] { try FileManager.default.createDirectory(at: d, withIntermediateDirectories: true) }
        let w = { (u: URL, t: String) in try t.write(to: u, atomically: true, encoding: .utf8) }, site = m.appendingPathComponent("site").path
        try w(m.appendingPathComponent(".claude.json"), #"{"mcpServers":{"a":{"command":"npx","args":["x"]}},"projects":{"/z":{"mcpServers":{"b":{"url":"https://b.fr/mcp"}}}}}"#)
        try w(k.appendingPathComponent("config.toml"), "model = \"x\"\n[mcp_servers.c]\ncommand = \"node\"\nargs = [\"c.js\", 'd']\n[mcp_servers.c.env]\nK = \"v\"\n[autre]\ncommand = \"non\"\n")
        try w(p.appendingPathComponent("s.jsonl"), "{\"type\":\"user\",\"cwd\":\"\(site)\",\"message\":{\"content\":\"<command-name>x\"}}\n{\"type\":\"user\",\"cwd\":\"\(site)\",\"message\":{\"content\":\"Ajoute un bouton\"}}\n{\"type\":\"assistant\",\"message\":{\"content\":[{\"type\":\"text\",\"text\":\"Fait.\"},{\"type\":\"tool_use\"}]}}\n")
        try w(m.appendingPathComponent("Library/Application Support/Code/User/workspaceStorage/x/workspace.json"), "{\"folder\":\"file://\(site)\"}")
        let r = Reprises.chercher(m); XCTAssertEqual(r.serveurs.map(\.s.nom), ["a", "b", "c"]); XCTAssertEqual(r.serveurs.last?.s.commande, "node c.js d"); XCTAssertEqual(r.serveurs.last?.s.env, ["K": "v"])
        XCTAssertEqual(r.dossiers.map(\.chemin), [site]); XCTAssertEqual(r.discussions.map(\.titre), ["Ajoute un bouton"]); XCTAssertEqual(try Reprises.discussion(p.appendingPathComponent("s.jsonl").path, m), [.init(deMoi: true, texte: "Ajoute un bouton"), .init(deMoi: false, texte: "Fait.")])
        XCTAssertThrowsError(try Reprises.discussion("/etc/passwd", m))
    }
}
