import XCTest
@testable import Atelier

private func f(_ p: String, _ t: Int = 100) -> Fichier { Fichier(p: p, t: t) }

final class LogiqueTests: XCTestCase {
    // MARK: Projet (mêmes cas que tests/depot.test.mjs)
    func testFichiersUtiles() {
        XCTAssertEqual(Depot.lisibles([f("index.html"), f("node_modules/a/index.js"), f("logo.png"), f("package-lock.json"), f("gros.js", 9_000_000), f("README"), f("js/app.min.js"), f("src/app.ts"), f(".env"), f("cle.pem"), f(".env.example.txt")]).map(\.p), ["index.html", "README", "src/app.ts", ".env.example.txt"])
        for p in [".env", "a/.env.local", "id_rsa", "x/id_ed25519.pub", "credentials", "secrets.yml", "AuthKey.p8"] { XCTAssertTrue(Depot.secret(p), p) }
        for p in [".env.example", "src/key.js", "secret.js"] { XCTAssertFalse(Depot.secret(p), p) }
    }
    func testClasser() {
        let l = [f("src/panier.js"), f("index.html"), f("style.css"), f("contact.html")]
        XCTAssertEqual(Depot.classer(l, "Corrige le bug du panier")[0].p, "src/panier.js"); XCTAssertEqual(Depot.classer(l, "Regarde contact.html")[0].p, "contact.html")
        XCTAssertEqual(Depot.classer(l, "Quels sont les horaires ?", textes: ["contact.html": "Nos horaires : 9 h"])[0].p, "contact.html")
        XCTAssertLessThan(Depot.classer(l, "Change la couleur du fond").firstIndex { $0.p == "style.css" }!, 2)
    }
    func testTenir() {
        let l = [f("a.js"), f("b.js")], t = ["a.js": String(repeating: "x", count: 5000), "b.js": "court"]
        XCTAssertEqual(Depot.tenir(l, t, "aide-moi", place: 2000).map(\.p), ["b.js"])
        let a = Depot.tenir(l, t, "dans a.js", place: 2000)[0]; XCTAssertEqual(a.p, "a.js"); XCTAssertTrue(a.coupe && a.h.count < 2000)
    }
    func testChemin() {
        let c = ["src/app.js", "index.html"]
        for p in ["../secret", "a/../../b", ".git/config", "a//b", "x\0y", "a/.git/hooks/x", ""] { XCTAssertNil(Depot.chemin(p, c), p) }
        XCTAssertEqual(Depot.chemin("`app.js`", c), "src/app.js"); XCTAssertEqual(Depot.chemin("/index.html", c), "index.html"); XCTAssertEqual(Depot.chemin(".gitignore", c), ".gitignore"); XCTAssertEqual(Depot.chemin("nouveau/page.html", c), "nouveau/page.html")
    }
    func testDecouper() {
        let r = Depot.decouper("Voici.\n\n**FILE: index.html**\n```html\n<p>1</p>\n```\n\nFichier : README.md\n```markdown\n# T\n```js\na\n```\nfin\n```\nLe titre est changé.")
        XCTAssertEqual(r.fichiers, [.init(p: "index.html", h: "<p>1</p>"), .init(p: "README.md", h: "# T\n```js\na\n```\nfin")]); XCTAssertEqual(r.reste, "Voici.\n\nLe titre est changé."); XCTAssertTrue(r.entier)
        let c = Depot.decouper("FILE: a.js\n```\nconst a"); XCTAssertFalse(c.entier); XCTAssertTrue(c.fichiers[0].coupe)
        XCTAssertTrue(Depot.decouper("Un exemple :\n```js\na()\n```").fichiers.isEmpty); XCTAssertEqual(Depot.decouper(Depot.montrer([.init(p: "a", h: "x")])).fichiers[0].h, "x")
    }
    func testAppliquer() throws {
        let avant = "un\ndeux\ntrois\n", m = { (a: String, b: String) in "<<<<<<< AVANT\n\(a)\n=======\n\(b)\n>>>>>>> APRES" }
        XCTAssertEqual(try Depot.appliquer(avant, m("deux", "2")), "un\n2\ntrois\n"); XCTAssertEqual(try Depot.appliquer(avant, m("un", "1") + "\n" + m("trois", "3")), "1\ndeux\n3\n")
        XCTAssertThrowsError(try Depot.appliquer(avant, m("quatre", "4"))); XCTAssertThrowsError(try Depot.appliquer("a\na\n", m("a", "b"))); XCTAssertEqual(try Depot.appliquer(avant, m("deux", "$& $1")), "un\n$& $1\ntrois\n")
        let long = String(repeating: "const a = 1;\n", count: 200)
        XCTAssertThrowsError(try Depot.appliquer(long, "const a = 2;\n// ... reste du code")); XCTAssertThrowsError(try Depot.appliquer(long, "const a = 2;"))
        XCTAssertEqual(try Depot.appliquer("a\r\nb\r\n", "a\nc"), "a\r\nc\r\n"); XCTAssertEqual(try Depot.appliquer("a\r\nb\r\n", m("b", "c")), "a\r\nc\r\n"); XCTAssertEqual(try Depot.appliquer("a", "b\n"), "b"); XCTAssertEqual(try Depot.appliquer(nil, "neuf"), "neuf\n")
    }
    func testDifferences() {
        let d = Depot.differences("a\nb\nc\nd\ne\nf\ng\n", "a\nb\nX\nd\ne\nf\ng\nh\n")
        XCTAssertEqual([d.plus, d.moins], [2, 1]); XCTAssertEqual(d.l.filter { $0.g == "+" || $0.g == "-" }, [.init("-", "c"), .init("+", "X"), .init("+", "h")]); XCTAssertEqual(Depot.differences("", "a\nb\n").plus, 2)
    }

    // MARK: Mode Auto (mêmes cas que tests/auto.test.mjs)
    private func p(_ api: String, _ k: Fournisseur = .anthropic, _ c: Int = 1_000_000) -> Candidate { Candidate(id: "p-" + api, nom: api, api: api, chez: k, fenetre: c) }
    func testAuto() {
        let attendu = [
            ["Bonjour", "Quelle est la capitale du Pérou ?", "Traduis « bonjour » en anglais", "What is the capital of Peru?", "Hola, ¿qué tal?", "Wie spät ist es?", "こんにちは", "안녕하세요"],
            ["Corrige cette erreur dans le panier", "Explique ce que fait cette fonction", "Add a dark mode button", "Arregla el formulario", "Behebe den Fehler im Formular", "このエラーを修正して", "이 오류를 수정해줘"],
            ["Crée une architecture pour gérer les paiements et la sécurisation", "Refactor the entire codebase and fix the race condition", "Optimiza y crea todo el proyecto desde cero", "Erstelle die Architektur und optimiere den Code", "全体を設計して実装して", "전체 구조를 설계하고 구현해줘"],
        ]
        for (n, l) in attendu.enumerated() { for t in l { XCTAssertEqual(Auto.classer(t).n, n, t) } }
        XCTAssertEqual(Auto.classer("Oui", avant: 2).n, 2); XCTAssertEqual(Auto.classer("vas-y", avant: 1).n, 1); XCTAssertEqual(Auto.classer("Continue.", avant: 2).n, 2)
        XCTAssertEqual(Auto.classer("ça ne marche toujours pas", avant: 1).n, 2); XCTAssertEqual(Auto.classer("Merci, et la capitale du Chili ?", avant: 2).n, 0)

        let H = p("claude-haiku-5-5"), S = p("claude-sonnet-5-6"), O = p("claude-opus-5-6"), F = p("claude-fable-5-2"), T = p("gpt-6.1-terra", .openai), L4 = Candidate(id: "q4", nom: "", mo: 2741), L0 = Candidate(id: "q08", nom: "", mo: 533)
        XCTAssertEqual((0...2).map { Auto.choisir($0, [F, O, S, H, T])?.id }, [H.id, T.id, O.id])
        XCTAssertEqual(Auto.choisir(0, [O, H, L4])?.id, "q4"); XCTAssertEqual(Auto.choisir(0, [O, H, L0]), H); XCTAssertEqual(Auto.choisir(2, [H, S]), S); XCTAssertNil(Auto.choisir(1, []))
        XCTAssertEqual(Auto.choisir(0, [O, H, L4], .init(projet: true)), H); XCTAssertEqual(Auto.choisir(0, [L4], .init(projet: true)), L4)
        XCTAssertEqual(Auto.choisir(1, [O, S], .init(contexte: 1000, avec: O.id, chaud: true)), S); XCTAssertEqual(Auto.choisir(1, [O, S], .init(contexte: 200_000, avec: O.id, chaud: true)), O); XCTAssertEqual(Auto.choisir(1, [O, S], .init(contexte: 200_000, avec: O.id)), S)
        XCTAssertEqual(Auto.choisir(0, [H, L4], .init(sans: ["q4"])), H); XCTAssertEqual(Auto.choisir(2, [O, L4], .init(depense: false)), L4); XCTAssertEqual(Auto.choisir(0, [H, p("claude-haiku-4-5", .anthropic, 200_000)], .init(contexte: 300_000)), H)
        XCTAssertEqual((0...2).map { Auto.effort($0, O) }, [.low, .medium, .high]); XCTAssertNil(Auto.effort(1, p("claude-haiku-4-5")))
        Auto.chauffer(); let t = String(repeating: "Ajoute une page de contact et corrige le menu. ", count: 40)
        // Un Mac Intel de GitHub en met 23 ms, dans cette version d'essai non accélérée ; les autres sont sous 20.
        #if os(macOS) && arch(x86_64)
        let max = 0.04
        #else
        let max = 0.02
        #endif
        // Le meilleur de vingt essais : un Mac occupé par autre chose ralentit une mesure, jamais toutes.
        XCTAssertLessThan((0..<20).map { _ in let d = Date(); _ = Auto.classer(t); return Date().timeIntervalSince(d) }.min()!, max)
    }

    /// Les 940 demandes de tests/demandes.json, comme sur PC : 97 % au bon niveau, et jamais une grosse prise pour une petite.
    func testAutoDemandes() throws {
        let brut = try Data(contentsOf: URL(filePath: #filePath).appending(path: "../../../../../tests/demandes.json").standardized), j = try XCTUnwrap(J.lire(String(decoding: brut, as: UTF8.self)))
        guard case .objet(let l) = j else { return XCTFail("demandes") }; XCTAssertEqual(l.count, 3)
        var tout = 0, rates: [String] = []
        for (n, x) in l.enumerated() { for t in (x.1.array ?? []).compactMap(\.string) { tout += 1; let z = Auto.classer(t).n; if z != n { rates.append("\(n) \(z) \(t)"); XCTAssertLessThan(abs(z - n), 2, t) } } }
        XCTAssertGreaterThan(tout, 900); XCTAssertLessThanOrEqual(Double(rates.count) / Double(tout), 0.03, rates.joined(separator: "\n"))
        for t in ["can you rewrite the entire codebase in Rust?", "tu peux réécrire tout le backend en Go ?", "¿puedes migrar todo el proyecto a TypeScript?", "全体を設計して実装してくれますか", "전체 구조를 설계하고 뜻대로 구현해줘", "conçois un système de cache distribué"] { XCTAssertEqual(Auto.classer(t).n, 2, t) }
        for t in ["tu peux fermer la fenêtre ?", "c’est quoi un compilateur ?", "이 단어 무슨 뜻이야?", "merci", "is 97 prime?"] { XCTAssertEqual(Auto.classer(t).n, 0, t) }
        XCTAssertEqual(Auto.classer("et aussi sur mobile", projet: true, avant: 2).n, 2); XCTAssertEqual(Auto.classer("non merci", avant: 2).n, 0); XCTAssertEqual(Auto.classer("regarde", photo: true).n, 1); XCTAssertEqual(Auto.classer("", avant: 9).n, 0)
    }
    /// L'IA prise par la personne pour un niveau, les abonnements et son serveur.
    func testAutoChoix() {
        let H = p("claude-haiku-5-5"), S = p("claude-sonnet-5-6"), O = p("claude-opus-5-6"), F = p("claude-fable-5-2"), L4 = Candidate(id: "q4", nom: "", mo: 2741), l = [F, O, S, H, L4], choix = [0: S.id, 2: F.id]
        XCTAssertEqual((0...2).map { Auto.choisir($0, l, .init(choix: choix))?.id }, [S.id, S.id, F.id]); XCTAssertEqual(Auto.choisir(1, l, .init(choix: [1: H.id])), H)
        XCTAssertEqual(Auto.choisir(2, l, .init(pannes: [F.id], choix: choix)), O); XCTAssertEqual(Auto.choisir(2, l, .init(choix: [2: "partie"])), O); XCTAssertEqual(Auto.choisir(2, l, .init(depense: false, choix: choix)), L4)
        let voit = Candidate(id: "v", nom: "", api: "claude-haiku-5-5", chez: .anthropic, voit: true), x = Candidate(id: "x", nom: "", mo: 3000); XCTAssertEqual(Auto.choisir(0, [voit, x], .init(photo: true, choix: [0: "x"])), voit)
        func c(_ m: String?) -> Candidate { Candidate(id: "cli~" + (m ?? ""), nom: "", api: m, fenetre: 200_000, abo: true) }
        let a = [c(nil), c("claude-fable-5-2"), c("claude-opus-5-6"), c("claude-sonnet-5-6"), c("claude-haiku-5-5")]
        XCTAssertEqual((0...2).map { Auto.choisir($0, a)?.api }, ["claude-haiku-5-5", "claude-sonnet-5-6", "claude-opus-5-6"]); XCTAssertEqual(Auto.choisir(2, [O] + a)?.abo, true); XCTAssertEqual(Auto.choisir(2, [O] + a, .init(pannes: Set(a.map(\.id)))), O); XCTAssertEqual(Auto.choisir(0, [c(nil)])?.id, "cli~")
        XCTAssertEqual(Auto.choisir(0, [a[4], L4], .init(contexte: 6000)), a[4]); XCTAssertEqual(Auto.choisir(0, [a[4], L4], .init(contexte: 3000)), L4)
        let s = Candidate(id: "s", nom: "qwen3-coder:30b", serveur: true); XCTAssertEqual(Auto.choisir(1, [S, s]), s); XCTAssertEqual(Auto.choisir(1, [S, s], .init(contexte: 30000)), S); XCTAssertEqual(Auto.choisir(2, [O, s]), O)
        let r = Candidate(id: "r", nom: "", api: "openrouter~x/y", chez: .openrouter); XCTAssertEqual(Auto.choisir(0, [r, H]), H); XCTAssertEqual(Auto.choisir(0, [r]), r)
        func f(_ id: String) -> Double { Auto.force(Candidate(id: id, nom: "", api: id, chez: .openai)) }
        XCTAssertEqual(["minimax/minimax-m3", "llama-3.3-70b-versatile", "gpt-5.5-2026-04-23", "gpt-5.5-mini-2026-04-23", "meta/llama-3.1-8b"].map(f), [2, 2, 3, 1, 1])
    }

    // MARK: Prix et journal
    func testMemesPrixQueLeWeb() throws {
        let js = try String(contentsOf: URL(filePath: #filePath).appending(path: "../../../../../docs/js/pro.js").standardized, encoding: .utf8)
        let l = R(#"'((?:claude-|gpt-|google~|xai~|deepseek~)[\w.-]+)': \[([^\]]+)\]"#).tous(js); XCTAssertEqual(l.count, Prix.liste.count)
        for m in l { let v = m[2].split(separator: ",").map { Double($0.trimmingCharacters(in: .whitespaces))! }; let x = try XCTUnwrap(Prix.de(m[1])); XCTAssertEqual([x.envoyes, x.relus, x.caches, x.recus], v, m[1]) }
        XCTAssertTrue(js.contains("RELEVE = '\(Prix.releve)'"))
    }
    func testCoutEtJournal() {
        XCTAssertEqual(Prix.cout("claude-opus-5-6", Tokens(i: 1000, c: 1000, w: 1000, o: 1000))!, 0.0292, accuracy: 1e-9); XCTAssertNil(Prix.cout("inconnue", Tokens())); XCTAssertNotNil(Prix.de("claude-haiku-4-5-20251001"))
        XCTAssertEqual(Prix.cout("claude-haiku-5-5", Tokens(i: 200_000, o: 0))!, 0.1, accuracy: 1e-9)
        var j = Journal(); j.noter("claude-opus-5-6", Tokens(i: 1_000_000)); j.noter("q4", Tokens(i: 10), gratuit: true); j.jours["2020-01-01"] = [:]; j.noter("inconnue", Tokens(o: 5))
        let t = j.total(.jour); XCTAssertEqual(t.tout.fois, 3); XCTAssertEqual(j.depense, 4, accuracy: 1e-9); XCTAssertFalse(t.tout.connu); XCTAssertEqual(t.ia[0].id, "claude-opus-5-6"); XCTAssertNil(j.jours["2020-01-01"])
        XCTAssertTrue(Fournisseur.anthropic.forme("sk-ant-" + String(repeating: "a", count: 30))); XCTAssertFalse(Fournisseur.openai.forme("sk-ant-" + String(repeating: "a", count: 30)))
    }
    func testJSON() {
        let t = #"{"b":1.50,"a":[true,null,"é\"\\\né\ud83d\ude00"],"c":{}}"#, j = J.lire(t)
        XCTAssertEqual(j?.ecrit, "{\"b\":1.50,\"a\":[true,null,\"é\\\"\\\\\\né😀\"],\"c\":{}}"); XCTAssertNil(J.lire("{\"a\":}")); XCTAssertNil(J.lire("[1,]")); XCTAssertNil(J.lire("{} x")); XCTAssertEqual(j?["a"]?.array?.count, 3)
        XCTAssertEqual(J.lire("\"a\u{2028}b\"")?.string, "a\u{2028}b")
    }
}

final class ColorationTests: XCTestCase {
    private func vu(_ t: String, _ n: String) -> [String] { Coloration.genres(t, nom: n).map { (t as NSString).substring(with: $0.0) + ":\($0.1)" } }
    func testCouleurs() {
        XCTAssertEqual(vu("// é\nlet a = f(\"x\\\"y\") + 1.5", "a.js"), ["// é:note", "let:mot", "f:action", "\"x\\\"y\":texte", "1.5:nombre"])
        XCTAssertEqual(vu("{\"a\": \"b\"}", "a.json"), ["\"a\":action", "\"b\":texte"]); XCTAssertEqual(vu("# note\nx = 'a'", "a.py"), ["# note:note", "'a':texte"]); XCTAssertEqual(vu("<!-- x --><p>l'eau</p>", "a.html"), ["<!-- x -->:note", "p:mot", "p:mot"])
        for t in ["\"", "'''", "/*", "`a", "<", "\"\\", "# "] { for n in ["a.js", "a.py", "a.html", "a.md", "a.css"] { for (r, _) in Coloration.genres(t, nom: n) { XCTAssertLessThanOrEqual(r.upperBound, t.utf16.count, t + n) } } }
        let long = String(repeating: "const prix = (ht, taux) => ht * (1 + taux); // TVA\n", count: 2000), d = Date(); _ = Coloration.genres(long, nom: "a.js"); XCTAssertLessThan(Date().timeIntervalSince(d), 2)
    }
    func testPassages() {
        let a = "1\n2\n3\n4\n5\n", b = "1\ndeux\n3\n4\n5\nsix\n", l = Depot.morceaux(a, b)
        XCTAssertEqual(l, [.init(a: 1, moins: ["2"], plus: ["deux"]), .init(a: 5, moins: [], plus: ["six"])]); XCTAssertEqual(Depot.assembler(a, l, gardes: [0, 1]), b); XCTAssertEqual(Depot.assembler(a, l, gardes: []), a); XCTAssertEqual(Depot.assembler(a, l, gardes: [1]), "1\n2\n3\n4\n5\nsix\n"); XCTAssertEqual(Depot.morceaux(a, a), [])
        XCTAssertEqual(Depot.assembler("", Depot.morceaux("", "x\ny"), gardes: [0]), "x\ny")
    }
}
