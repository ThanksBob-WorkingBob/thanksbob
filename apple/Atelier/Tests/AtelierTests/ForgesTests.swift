import XCTest
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif
@testable import Atelier

final class ForgesTests: XCTestCase {
    private final class Vus: @unchecked Sendable { private let v = NSLock(); private(set) var l: [URLRequest] = []; func note(_ q: URLRequest) { v.lock(); l.append(q); v.unlock() } }
    private func client(_ f: Forge, _ a: ClientForge.Acces, _ v: Vus, _ r: @escaping @Sendable (String) -> (Int, String)) throws -> ClientForge { try ClientForge(f, a, cle: "secret") { q in v.note(q); let (n, t) = r(q.url!.absoluteString); return (n, Data(t.utf8)) } }
    func testGitLab() async throws {
        let v = Vus(), c = try client(.gitlab, .init(u: "https://git.exemple.fr/"), v) { u in
            u.contains("/projects?") ? (200, #"[{"id":7}]"#) : u.contains("/projects/7/merge_requests?") ? (404, "") : (200, #"[{"iid":4,"project_id":7,"title":"Prix","sha":"abc","web_url":"https://git.exemple.fr/a/b/-/merge_requests/4","references":{"full":"a/b!4"},"author":{"username":"lea"},"draft":true,"updated_at":"2026-01-02"}]"#)
        }
        let l = try await c.sujets(demandes: true); XCTAssertEqual(l.count, 1); XCTAssertEqual(l[0].depot, "a/b"); XCTAssertEqual(l[0].numero, "4"); XCTAssertTrue(l[0].brouillon)
        XCTAssertTrue(v.l.allSatisfy { $0.url?.host == "git.exemple.fr" && $0.value(forHTTPHeaderField: "PRIVATE-TOKEN") == "secret" })
        try await c.fusionner(l[0]); let q = v.l.last!; XCTAssertEqual(q.httpMethod, "PUT"); XCTAssertTrue(q.url!.path.hasSuffix("/projects/7/merge_requests/4/merge")); XCTAssertTrue(String(decoding: q.httpBody!, as: UTF8.self).contains(#""sha":"abc""#))
    }
    func testAutres() async throws {
        let v = Vus()
        let j = try client(.jira, .init(u: "equipe.atlassian.net", mail: "a@b.fr"), v) { _ in (200, #"{"issues":[{"key":"WB-3","fields":{"summary":"Panne","project":{"name":"Web"},"description":{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Cliquer"}]}]}}}]}"#) }
        let l = try await j.sujets(demandes: false); XCTAssertEqual(l.first?.numero, "WB-3"); XCTAssertEqual(l.first?.dit, "Cliquer\n"); XCTAssertEqual(l.first?.url, "https://equipe.atlassian.net/browse/WB-3")
        let n = try client(.linear, .init(), v) { _ in (200, #"{"errors":[{"message":"auth"}]}"#) }; do { _ = try await n.moi(); XCTFail() } catch { XCTAssertEqual((error as? Panne)?.code, "cle") }
        let f = try client(.forgejo, .init(u: "https://codeberg.org"), v) { u in u.contains("search") ? (200, #"[{"number":2,"title":"WIP: x","html_url":"javascript:1","repository":{"full_name":"a/b"}}]"#) : (200, #"{"head":{"sha":"f00"}}"#) }
        let p = try await f.sujets(demandes: true); XCTAssertEqual(p.first?.url, ""); XCTAssertEqual(p.first?.brouillon, true); try await f.fusionner(p[0]); XCTAssertTrue(String(decoding: v.l.last!.httpBody!, as: UTF8.self).contains("f00"))
    }
    func testAdresses() {
        for u in ["http://git.exemple.fr", "https://moi:mdp@git.exemple.fr", "localhost", ""] { XCTAssertThrowsError(try ClientForge(.gitlab, .init(u: u), cle: "x"), u) }
        XCTAssertThrowsError(try ClientForge(.azure, .init(u: "a/b"), cle: "x"))
    }
}
