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
    func testNouvelles() async throws {
        let v = Vus(), b = try client(.bitbucketdc, .init(u: "https://bb.exemple.fr"), v) { u in u.contains("/merge") ? (200, "{}") : (200, #"{"values":[{"id":3,"version":2,"title":"Prix","state":"OPEN","updatedDate":1767225600000,"toRef":{"repository":{"slug":"site","project":{"key":"WB"}}},"links":{"self":[{"href":"https://bb.exemple.fr/pr/3"}]}}]}"#) }
        let l = try await b.sujets(demandes: true); XCTAssertEqual(l.count, 1); XCTAssertEqual(l.first?.depot, "WB/site"); XCTAssertEqual(l.first?.maj, "2026-01-01T00:00:00Z")
        try await b.fusionner(l[0], methode: "rebase"); XCTAssertEqual(v.l.last?.url?.query, "version=2"); XCTAssertTrue(String(decoding: v.l.last!.httpBody!, as: UTF8.self).contains("rebase-ff-only"))
        let g = try client(.gitcafe, .init(), v) { u in u.contains("/repos?") ? (200, #"{"items":[{"owner":"lea","name":"site"}]}"#) : u.contains("/status") ? (200, #"{"version":5,"headOid":"a","baseOid":"b"}"#) : u.contains("/merge") ? (200, #"{"state":"failed"}"#) : (200, #"{"items":[{"number":9,"title":"Menu","state":"open","updatedAt":"2026-01-02T00:00:00Z"}]}"#) }
        let m = try await g.sujets(demandes: true); XCTAssertEqual(m.first?.url, "https://git.cafe/lea/site/pull/9"); do { try await g.fusionner(m[0]); XCTFail() } catch { XCTAssertEqual((error as? Panne)?.dit, "409") }
        let t = try client(.tanstack, .init(), v) { u in u.hasSuffix("/user") ? (200, #"{"username":"lea"}"#) : (200, u.contains("role=author") ? #"{"items":[{"repo":"@lea/site","number":4,"title":"Menu","state":"open","updatedAt":"2026-01-02T00:00:00Z"}]}"# : #"{"items":[]}"#) }
        let i = try await t.sujets(demandes: false); XCTAssertEqual(i.first?.auteur, "lea"); XCTAssertEqual(i.first?.url, "https://source.tanstack.com/@lea/site/issues/4")
        let o = try client(.origin, .init(), v) { u in u.contains("namespaces") ? (200, #"{"namespaces":[{"namespace":{"slug":"equipe"}}]}"#) : (200, #"{"pullRequests":[{"number":8,"title":"Prix","state":"open","webUrl":"https://cursor.com/codebase/equipe/site/pull/8","head":{"sha":"0123456789012345678901234567890123456789"}}]}"#) }
        let p = try await o.sujets(demandes: true); XCTAssertEqual(p.first?.depot, "equipe/site"); XCTAssertEqual(ClientForge.outil(v.l.last!)?.prefix(3), ["api", "-X", "GET"]); try await o.fusionner(p[0])
        XCTAssertEqual(ClientForge.outil(v.l.last!)?.suffix(2), ["-f", "expectedHeadSha=0123456789012345678901234567890123456789"]); XCTAssertNil(ClientForge.outil(URLRequest(url: URL(string: "https://x.fr/user")!)))
        XCTAssertEqual(ClientForge.rendu(Rendu(code: 1, sortie: Data(), erreur: "please log in")).0, 401)
    }
    func testQuestionsDuPlan() {
        let r = QuestionPlan.lire("1. Faire\n\n```questions\n[{\"q\":\"Quelle couleur ?\",\"o\":[\"Bleu\",\"Vert\"]}]\n```"); XCTAssertEqual(r.t, "1. Faire"); XCTAssertEqual(r.q, [QuestionPlan(q: "Quelle couleur ?", o: ["Bleu", "Vert"])])
        XCTAssertEqual(QuestionPlan.lire("Plan\n```questions\n[{").t, "Plan"); XCTAssertEqual(QuestionPlan.lire("Sans question").q, [])
    }
    func testAdresses() {
        for u in ["http://git.exemple.fr", "https://moi:mdp@git.exemple.fr", "localhost", ""] { XCTAssertThrowsError(try ClientForge(.gitlab, .init(u: u), cle: "x"), u) }
        XCTAssertThrowsError(try ClientForge(.azure, .init(u: "a/b"), cle: "x"))
    }
}
