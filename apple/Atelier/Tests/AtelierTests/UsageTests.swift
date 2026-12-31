import Foundation
import XCTest
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif
@testable import Atelier

final class UsageTests: XCTestCase {
    private func dossier() -> String { let d = NSTemporaryDirectory() + "usage-" + UUID().uuidString; try? FileManager.default.createDirectory(atPath: d, withIntermediateDirectories: true); addTeardownBlock { try? FileManager.default.removeItem(atPath: d) }; return d }
    private func ecrire(_ f: String, _ t: String) throws { try FileManager.default.createDirectory(atPath: (f as NSString).deletingLastPathComponent, withIntermediateDirectories: true); try t.write(toFile: f, atomically: true, encoding: .utf8) }
    private func iso(_ d: Date) -> String { ISO8601DateFormatter().string(from: d) }

    func testDates() {
        let f = ISO8601DateFormatter(); for t in ["2026-12-30T18:05:09Z", "2024-02-29T23:59:59Z", "2025-03-01T00:00:00Z", "1999-12-31T12:00:00Z"] { XCTAssertEqual(Usage.date(t), f.date(from: t), t) }
        XCTAssertEqual(Usage.date("2026-12-30T20:52:00.250000+02:00")!.timeIntervalSince(f.date(from: "2026-12-30T18:52:00Z")!), 0.25, accuracy: 0.001); XCTAssertNil(Usage.date("hier")); XCTAssertNil(Usage.date("2026-13-30T18:05:09Z"))
    }
    func testLimites() {
        let c = Usage.limitesClaude(J.lire(#"{"subscription_type":"max","rate_limits":{"five_hour":{"utilization":13,"resets_at":"2026-12-30T20:52:00Z"},"seven_day":{"utilization":92.4},"model_scoped":[{"display_name":"Opus","utilization":5}]}}"#))
        XCTAssertEqual(c?.plan, "max"); XCTAssertEqual(c?.l.map(\.minutes), [300, 10080, 10080]); XCTAssertEqual(c?.l.map(\.pc), [13, 92.4, 5]); XCTAssertEqual(c?.l.last?.nom, "Opus"); XCTAssertNotNil(c?.l.first?.fin); XCTAssertNil(Usage.limitesClaude(J.lire(#"{"rate_limits":null}"#)))
        let x = Usage.limitesCodex(J.lire(#"{"rateLimits":{"planType":"plus","primary":{"usedPercent":40}},"rateLimitsByLimitId":{"codex":{"limitId":"codex","primary":{"usedPercent":40,"windowDurationMins":300,"resetsAt":1800000000},"secondary":{"usedPercent":7,"windowDurationMins":10080}}}}"#))
        XCTAssertEqual(x?.plan, "plus"); XCTAssertEqual(x?.l.map(\.minutes), [300, 10080]); XCTAssertEqual(x?.l.first?.fin, Date(timeIntervalSince1970: 1_800_000_000)); XCTAssertNil(Usage.limitesCodex(nil))
    }
    /// Les journaux : une réponse écrite sur deux lignes compte une fois, et Codex ne compte pas deux fois ce qu'il relit.
    func testJournaux() throws {
        let d = dossier(), t = iso(Date()), r = ReglagesOutil(dossier: d)
        let l = { (id: String, o: Int) in #"{"type":"assistant","timestamp":"\#(t)","requestId":"r\#(id)","message":{"id":"\#(id)","model":"claude-opus-5-6","usage":{"input_tokens":10,"cache_read_input_tokens":100,"output_tokens":\#(o)}}}"# }
        try ecrire(d + "/projects/a/s.jsonl", [l("1", 3), l("1", 20), l("2", 5), "pas du JSON \"usage\"", #"{"type":"user","message":"usage"}"#].joined(separator: "\n"))
        let c = Abonnement.claude.releve(r)[Journal.jour()]?["claude-opus-5-6"]; XCTAssertEqual(c?.fois, 2); XCTAssertEqual(c?.u, Tokens(i: 20, c: 200, o: 25))
        let k = { (tot: Int) in #"{"timestamp":"\#(t)","type":"event_msg","payload":{"type":"token_count","info":{"total_token_usage":{"total_tokens":\#(tot)},"last_token_usage":{"input_tokens":100,"cached_input_tokens":60,"output_tokens":9},"model_context_window":272000}}}"# }
        let s = "0199aaaa-bbbb"; try ecrire(d + "/sessions/2026/12/30/rollout-x-\(s).jsonl", [#"{"timestamp":"\#(t)","type":"turn_context","payload":{"model":"gpt-6-codex"}}"#, k(109), k(109), k(218)].joined(separator: "\n"))
        let x = Abonnement.codex.releve(r)[Journal.jour()]?["gpt-6-codex"]; XCTAssertEqual(x?.fois, 2); XCTAssertEqual(x?.u, Tokens(i: 80, c: 120, o: 18))
        XCTAssertEqual(Abonnement.codex.contexte(s, r), [109, 272_000]); XCTAssertNil(Abonnement.codex.contexte("../../etc", r))
    }
    func testMelange() {
        var j = Journal(); j.noter("cli-claude~opus", Tokens(i: 10, o: 1), gratuit: true); j.noter("claude-opus-5-6", Tokens(i: 7, o: 1)); let k = Journal.jour()
        var n = Journal.Ligne(); n.u = Tokens(i: 500); let r = j.avec("cli-claude", [k: ["cli-claude~claude-opus-5-6": n]])
        XCTAssertEqual(Set(r.jours[k]!.keys), ["cli-claude~claude-opus-5-6", "claude-opus-5-6"])
        n.u = Tokens(i: 3); XCTAssertNotNil(j.avec("cli-claude", [k: ["cli-claude~x": n]]).jours[k]?["cli-claude~opus"]); XCTAssertEqual(Journal.chez("gpt-6"), "openai"); XCTAssertEqual(Journal.chez("mistral-large"), "")
        var grand = Journal.Ligne(); grand.u = Tokens(i: 9); XCTAssertEqual(Usage.cumuler([k: ["a": grand], "2020-01-01": ["a": grand]], [k: ["a": n]]), [k: ["a": grand]])
    }
    func testCompte() async throws {
        let jour = "2026-12-30T00:00:00Z"
        let faux: GitHub.Envoi = { q in
            let u = q.url!.absoluteString; if q.value(forHTTPHeaderField: "x-api-key") != "bonne" { return (401, Data("{}".utf8)) }
            if u.contains("cost_report") { return (200, Data(#"{"data":[{"starting_at":"\#(jour)","results":[{"amount":"1250.5"}]}],"has_more":false}"#.utf8)) }
            return u.contains("page=p2") ? (200, Data(#"{"data":[{"starting_at":"\#(jour)","results":[{"model":"claude-opus-5-6","output_tokens":5}]}],"has_more":false}"#.utf8)) : (200, Data(#"{"data":[{"starting_at":"\#(jour)","results":[{"model":"claude-opus-5-6","uncached_input_tokens":100,"cache_creation":{"ephemeral_5m_input_tokens":7}}]}],"has_more":true,"next_page":"p2"}"#.utf8))
        }
        let r = try await Usage.Compte.anthropic.releve("bonne", faux); XCTAssertEqual(r.mois, 12.505, accuracy: 0.0001); XCTAssertEqual(r.jours["2026-12-30"]?["claude-opus-5-6"]?.u, Tokens(i: 100, w: 7, o: 5))
        do { _ = try await Usage.Compte.anthropic.releve("fausse", faux); XCTFail() } catch { XCTAssertEqual((error as? Panne)?.code, "comptecle") }
        XCTAssertTrue(Usage.Compte.anthropic.forme("sk-ant-admin01-" + String(repeating: "a", count: 30))); XCTAssertFalse(Usage.Compte.anthropic.forme("sk-ant-api03-" + String(repeating: "a", count: 30)))
    }
    /// Un faux Codex, puis un faux Claude Code : la conversation se fait en deux temps, et le programme s'arrête après.
    func testQuestion() throws {
        let d = dossier(), x = d + "/codex", c = d + "/claude"
        try ecrire(x, "#!/bin/sh\nread a; echo '{\"id\":1,\"result\":{}}'; read b; read c; echo '{\"id\":2,\"result\":{\"rateLimits\":{\"planType\":\"plus\",\"primary\":{\"usedPercent\":12,\"windowDurationMins\":300}}}}'; read z\n")
        try ecrire(c, "#!/bin/sh\nread a; read b; echo '{\"type\":\"control_response\",\"response\":{\"request_id\":\"bob-2\",\"response\":{\"rate_limits\":{\"five_hour\":{\"utilization\":13}}}}}'; read z\n")
        for f in [x, c] { try FileManager.default.setAttributes([.posixPermissions: 0o755], ofItemAtPath: f) }
        XCTAssertEqual(Abonnement.codex.limites(ReglagesOutil(commande: x), delai: 10)?.l.first?.pc, 12); XCTAssertEqual(Abonnement.claude.limites(ReglagesOutil(commande: c), delai: 10)?.l.first?.pc, 13); XCTAssertNil(Abonnement.codex.limites(ReglagesOutil(commande: d + "/rien")))
    }
    func testBilan() {
        var j = Journal(); j.noter("claude-opus-5-6", Tokens(i: 1_000_000, c: 1_000_000, o: 100_000)); j.noter("cli-claude~claude-opus-5-6", Tokens(i: 50), gratuit: true); j.noter("local", Tokens(o: 5), gratuit: true)
        for p in BilanUsage.Periode.allCases {
            let b = BilanUsage(j, p, ici: ["local"]); XCTAssertEqual(b.cases.count, p == .jour ? 24 : Int(p.rawValue)!); XCTAssertEqual(b.tout.tokens, 2_100_055, p.rawValue); XCTAssertEqual(b.tout.dollars, 6.2, accuracy: 0.0001)
            XCTAssertEqual(Set(b.chez.keys), ["anthropic", "cli-claude", "ici"]); XCTAssertEqual(b.coutType.reduce(0, +), 6.2, accuracy: 0.0001); XCTAssertEqual(b.economie, 3.8, accuracy: 0.0001); XCTAssertEqual(b.cases.last?.tout.tokens, 2_100_055)
        }
        XCTAssertEqual(BilanUsage(j, .mois, de: "cli-claude").tout.tokens, 50); XCTAssertEqual(j.total(.mois).tout.fois, 3)
        var n = Journal.Ligne(); n.u = Tokens(i: 700); let h = Journal.heure(), r = j.avec("cli-claude", [h: ["cli-claude~x": n]]); XCTAssertEqual(r.heures?[h]?["cli-claude~x"]?.u.i, 700); XCTAssertNil(r.jours[h])
        XCTAssertNil(Usage.cumuler(["2020-01-01T10": ["a": n]], [h: ["a": n]])["2020-01-01T10"])
    }
}
