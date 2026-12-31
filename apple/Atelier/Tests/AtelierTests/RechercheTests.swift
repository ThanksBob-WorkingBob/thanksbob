import XCTest
@testable import Atelier

final class RechercheTests: XCTestCase {
    typealias P = Recherche.Page
    func testMoteurs() {
        let exa = "Title: Prix du gaz en 2027\nURL: https://www.exemple.fr/gaz\nPublished: 2026-12-20T00:00:00.000Z\nAuthor: N/A\nHighlights:\nLe prix repère baisse de 2 % en janvier.\n\n---\n\nTitle: Tarifs réglementés\nURL: https://service.exemple.org/tarifs\nPublished: N/A\nText:\nLes tarifs changent chaque mois."
        let l = Recherche.lire(Recherche.lireExa, exa); XCTAssertEqual(l.count, 2); guard l.count == 2 else { return }
        XCTAssertEqual(l[0].t, "Prix du gaz en 2027"); XCTAssertEqual(l[0].u, "https://www.exemple.fr/gaz"); XCTAssertEqual(l[0].d, "2026-12-20"); XCTAssertEqual(l[0].x.trimmingCharacters(in: .whitespacesAndNewlines), "Le prix repère baisse de 2 % en janvier."); XCTAssertNil(l[1].d)
        XCTAssertEqual(Recherche.lire(Recherche.lireParallel, #"{"results":[{"title":"A","url":"https://a.exemple.fr/x","publish_date":"2026-11-02","excerpts":["un","deux"]}]}"#), [P(t: "A", u: "https://a.exemple.fr/x", h: "", d: "2026-11-02", x: "un\ndeux")])
    }
    func testLectureLarge() {
        let l = Recherche.lire(Recherche.lireExa, "## Prix du gaz en 2027\nLink: https://www.exemple.fr/gaz\nDate: 2026-12-20\nLe prix repère baisse de 2 % en janvier.\n\n## Tarifs réglementés\nLink: https://service.exemple.org/tarifs\nLes tarifs changent chaque mois.")
        XCTAssertEqual(l.first, P(t: "Prix du gaz en 2027", u: "https://www.exemple.fr/gaz", h: "", d: "2026-12-20", x: "Le prix repère baisse de 2 % en janvier.")); XCTAssertEqual(l.last?.u, "https://service.exemple.org/tarifs"); XCTAssertEqual(l.count, 2)
        XCTAssertEqual(Recherche.lire(Recherche.lireExa, #"{"results":[{"title":"A","url":"https://a.exemple.fr/","text":"Du texte.","publishedDate":"2026-10-01T00:00:00Z"}]}"#), [P(t: "A", u: "https://a.exemple.fr/", h: "", d: "2026-10-01", x: "Du texte.")])
        XCTAssertEqual(Recherche.lire(Recherche.lireParallel, #"Voici :"# + "\n" + #"{"data":{"items":[{"name":"B","link":"https://b.exemple.fr/","snippet":"Un extrait."}]}}"#), [P(t: "B", u: "https://b.exemple.fr/", h: "", d: nil, x: "Un extrait.")])
        let c = Recherche.lire(Recherche.lireExa, "1. [Guide du compost](https://jardin.exemple.fr/compost)\nMélangez le vert et le brun.\n2. [Erreurs à éviter](https://jardin.exemple.fr/erreurs)\nTrop d’eau fait pourrir le tas.")
        XCTAssertEqual(c.map(\.t), ["Guide du compost", "Erreurs à éviter"]); XCTAssertEqual(c.map(\.u), ["https://jardin.exemple.fr/compost", "https://jardin.exemple.fr/erreurs"]); XCTAssertEqual(c.map(\.x), ["Mélangez le vert et le brun.", "Trop d’eau fait pourrir le tas."])
        XCTAssertEqual(Recherche.lire(Recherche.lireParallel, "Service indisponible"), []); XCTAssertEqual(Recherche.lire(Recherche.lireExa, ""), [])
    }
    func testMots() {
        XCTAssertTrue(Recherche.utile("Quel temps fait-il à Lyon ?", langue: "fr")); XCTAssertTrue(Recherche.utile("Un vélo à 300 € ou moins de 300 €", langue: "fr")); XCTAssertFalse(Recherche.utile("Renomme cette fonction", langue: "fr"))
        XCTAssertTrue(Recherche.utile("오늘의 날씨", langue: "ko")); XCTAssertTrue(Recherche.utile("最新のニュース", langue: "ja")); XCTAssertTrue(Recherche.achete("meilleur clavier", langue: "fr"))
        let q = Recherche.mots("météo « demain » pour jean@exemple.fr au 06 12 34 56 78 https://prive.exemple/x FR76 3000 6000 0112 3456 7890 189", avant: nil, langue: "fr")
        for x in ["jean", "06 12", "prive", "3000", "«"] { XCTAssertFalse(q.contains(x), q) }; XCTAssertTrue(q.hasPrefix("météo demain pour"), q)
        XCTAssertEqual(Recherche.mots("et à Nice ?", avant: "Quel temps fait-il à Lyon ?", langue: "fr"), "Quel temps fait-il à Lyon ?, et à Nice ?"); XCTAssertEqual(Recherche.mots(String(repeating: "a ", count: 400), avant: nil, langue: "fr").count, 220)
    }
    func testRenvois() {
        XCTAssertEqual(Recherche.renvois("Oui [1], non [4]. [2](https://x.fr)", ["https://a.fr/b_(c)"]), "Oui [\\[1\\]](https://a.fr/b_%28c%29), non . [2](https://x.fr)")
        XCTAssertEqual(Recherche.renvois("```\nl[1]\n```", ["https://a.fr"]), "```\nl[1]\n```")
        let t = Recherche.extraits([P(t: "A", u: "", h: "a.fr", d: nil, x: String(repeating: "x", count: 500)), P(t: "B", u: "", h: "b.fr", d: "2026-01-02", x: "court")], place: 200); XCTAssertTrue(t.contains("[2] b.fr, 2026-01-02 : B\ncourt"), t); XCTAssertLessThan(t.count, 210)
    }
    /// Exa est à sa limite : Parallel répond, et la fois suivante passe d'abord. Ni clé ni discussion dans ce qui part.
    func testChercher() async throws {
        final class Vu: @unchecked Sendable { var l: [String] = [] }; let vu = Vu()
        let faux: GitHub.Envoi = { q in
            let c = String(decoding: q.httpBody ?? Data(), as: UTF8.self), h = q.url!.host!; XCTAssertNil(q.value(forHTTPHeaderField: "Authorization"))
            guard c.contains("tools/call") else { return (200, Data(#"{"jsonrpc":"2.0","id":1,"result":{}}"#.utf8)) }; vu.l.append(h)
            let id = J.lire(c)?["id"]?.ecrit ?? "2"
            if h.contains("exa") { return (200, Data(#"{"jsonrpc":"2.0","id":\#(id),"result":{"isError":true,"content":[{"type":"text","text":"Rate limit reached"}]}}"#.utf8)) }
            return (200, Data(#"{"jsonrpc":"2.0","id":\#(id),"result":{"content":[{"type":"text","text":"{\"results\":[{\"title\":\"A\",\"url\":\"https://www.a.fr/x\",\"excerpts\":[\"un\"]},{\"title\":\"A2\",\"url\":\"https://a.fr/y\",\"excerpts\":[\"deux\"]}]}"}]}}"#.utf8))
        }
        let r = try await Recherche.chercher("essai un", but: "b", envoyer: faux); XCTAssertEqual(r.n, "Parallel"); XCTAssertEqual(r.s.map(\.h), ["a.fr"])
        _ = try await Recherche.chercher("essai deux", but: "b", envoyer: faux); _ = try await Recherche.chercher("essai un", but: "b", envoyer: faux)
        XCTAssertEqual(vu.l, ["mcp.exa.ai", "search.parallel.ai", "search.parallel.ai"])
    }
    func testServeur() async throws {
        XCTAssertEqual(ServeurIA.base("http://localhost:11434/"), "http://localhost:11434/v1"); XCTAssertEqual(ServeurIA.base("https://x.fr/api/v2"), "https://x.fr/api/v2")
        XCTAssertEqual(ServeurIA.juger("localhost:11434"), .forme); XCTAssertEqual(ServeurIA.juger("http://192.168.1.4:11434"), .bonne); XCTAssertEqual(ServeurIA.juger("http://exemple.com"), .chiffree); XCTAssertEqual(ServeurIA.juger("https://exemple.com"), .bonne)
        let faux: Transport = { q in
            XCTAssertNil(q.value(forHTTPHeaderField: "Authorization"))
            let l: [String]
            if q.url!.path.hasSuffix("/models") { l = [#"{"data":[{"id":"qwen","capabilities":["vision"]},{"id":"nomic-embed-text"},{"id":"llama","input_modalities":["text"]},{"id":"autre"}]}"#] }
            else { XCTAssertEqual(q.url?.absoluteString, "http://localhost:11434/v1/chat/completions"); XCTAssertEqual(J.lire(String(decoding: q.httpBody ?? Data(), as: UTF8.self))?["model"]?.string, "qwen"); l = [#"data: {"choices":[{"delta":{"content":"Salut"},"finish_reason":"stop"}]}"#] }
            return (200, AsyncThrowingStream { c in l.forEach { c.yield($0) }; c.finish() })
        }
        let s = IAEnLigne(serveur: "http://localhost:11434", cle: "", envoyer: faux), m = try await s.modelesServeur()
        XCTAssertEqual(m.l, ["qwen", "llama", "autre"]); XCTAssertEqual(m.vues, ["qwen": true, "llama": false])
        let r = try await s.repondre("qwen", systeme: "S", messages: [(true, "Q")], max: 100, texte: { _ in }, mesure: { _, _, _ in }); XCTAssertEqual(r, "Salut")
    }
}
