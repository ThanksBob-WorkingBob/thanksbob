import XCTest
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif
@testable import Atelier

final class GitHubTests: XCTestCase {
    private final class Vus: @unchecked Sendable { var l: [String] = [], corps: [String] = [] }
    private func faux(_ v: Vus, _ r: @escaping @Sendable (String) -> (Int, String)) -> GitHub {
        GitHub(cle: "ghp_secret") { q in v.l.append((q.httpMethod ?? "") + " " + q.url!.absoluteString.replacingOccurrences(of: "https://api.github.com", with: "")); v.corps.append(String(decoding: q.httpBody ?? Data(), as: UTF8.self)); XCTAssertEqual(q.value(forHTTPHeaderField: "Authorization"), "Bearer ghp_secret"); let (n, t) = r(q.url!.path); return (n, Data(t.utf8)) }
    }
    func testListes() async throws {
        let v = Vus(), g = faux(v) { p in p == "/user/repos" ? (200, #"[{"full_name":"a/b","private":true,"default_branch":"trunk"}]"#) : (200, #"{"items":[{"number":3,"title":"Prix","body":null,"state":"open","html_url":"https://github.com/a/b/pull/3","repository_url":"https://api.github.com/repos/a/b","user":{"login":"lea"},"draft":true,"pull_request":{}}]}"#) }
        let l = try await g.depots(); XCTAssertEqual(l, [DepotGH(nom: "a/b", prive: true, branche: "trunk")]); XCTAssertEqual(v.l.count, 1)
        let s = try await g.sujets(demandes: true); XCTAssertEqual(s.first?.id, "a/b#3"); XCTAssertEqual(s.first?.brouillon, true); XCTAssertEqual(s.first?.demande, true); XCTAssertTrue(v.l.last!.contains("q=is%3Aopen%20is%3Apr%20involves%3A%40me"), v.l.last!)
    }
    func testDemande() async throws {
        let v = Vus(), g = faux(v) { p in
            if p.hasSuffix("/files") { return (200, #"[{"filename":"a.js","additions":1,"deletions":1,"patch":"@@ -1,2 +1,2 @@\n-un\n+deux\n trois\n\\ No newline"}]"#) }
            if p.hasSuffix("/check-runs") { return (403, #"{"message":"Resource not accessible"}"#) }
            return (200, #"{"number":3,"title":"Prix","state":"open","head":{"ref":"prix","sha":"abc"},"base":{"ref":"main"},"additions":1,"deletions":1,"mergeable":null}"#)
        }
        let d = try await g.demande("a/b", 3); XCTAssertEqual(d.fichiers.first?.l, [.init("…", ""), .init("-", "un"), .init("+", "deux"), .init(" ", "trois")]); XCTAssertNil(d.fusionnable); XCTAssertEqual(d.essais, []); XCTAssertEqual([d.de, d.vers, d.tete], ["prix", "main", "abc"])
        try await g.fusionner("a/b", 3, tete: d.tete); XCTAssertEqual(v.l.last, "PUT /repos/a/b/pulls/3/merge"); XCTAssertTrue(v.corps.last!.contains(#""sha":"abc""#))
    }
    func testRefus() async {
        let g = faux(Vus()) { p in p == "/user" ? (401, "{}") : (422, #"{"message":"Validation Failed","errors":[{"message":"No commits between main and x"}]}"#) }
        do { _ = try await g.compte(); XCTFail() } catch { XCTAssertEqual((error as? Panne)?.code, "cle") }
        do { _ = try await g.ouvrir("a/b", titre: "x", dit: "", de: "x", vers: "main"); XCTFail() } catch { XCTAssertEqual((error as? Panne)?.dit, "Validation Failed · No commits between main and x") }
        do { _ = try await g.demande("../x", 1); XCTFail() } catch { XCTAssertEqual((error as? Panne)?.code, "chemin") }
        XCTAssertTrue(GitHub.forme("ghp_" + String(repeating: "a", count: 36))); XCTAssertFalse(GitHub.forme("sk-ant-x"))
    }
}
