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
