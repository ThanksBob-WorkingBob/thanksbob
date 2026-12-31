import XCTest
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif
@testable import Atelier

final class McpTests: XCTestCase {
    func testUnOutilQuiLitLeDit() {
        let r = J.lire(#"{"tools":[{"name":"a","annotations":{"readOnlyHint":true}},{"name":"b","annotations":{"readOnlyHint":true,"destructiveHint":true}},{"name":"c"}]}"#)!
        XCTAssertEqual(Mcp.outils(r).map { $0.lecture == true }, [true, false, false])
    }
    func testLire() {
        let l = { (t: String) in ServeurMCP.lire(t).map { "\($0.s.nom)|\($0.s.url ?? $0.s.commande ?? "")|\($0.cle ?? "")|\(($0.s.env ?? [:]).map { $0 + "=" + $1 }.joined())" } }
        XCTAssertEqual(l("https://mcp.linear.app/mcp"), ["Linear|https://mcp.linear.app/mcp||"]); XCTAssertEqual(l("npx -y @scope/server-memoire"), ["Memoire|npx -y @scope/server-memoire||"])
        XCTAssertEqual(l("claude mcp add --transport http -H \"Authorization: Bearer k1\" notes https://n.fr/mcp"), ["notes|https://n.fr/mcp|k1|"]); XCTAssertEqual(l("claude mcp add -e A=1 bob -- node x.js 'un deux'"), ["bob|node x.js 'un deux'||A=1"])
        XCTAssertEqual(l(#"{"mcpServers":{"a":{"command":"node","args":["b.js"],"env":{"K":"v"}},"c":{"url":"https://c.fr"}}}"#), ["a|node b.js||K=v", "c|https://c.fr||"])
        for t in ["", "bonjour", "rm -rf /", "http://ailleurs.fr/mcp"] { XCTAssertEqual(l(t), [], t) }
        XCTAssertEqual(Mcp.nomOutil("Mes notes", "dire.mot"), "mcp_mes_notes_dire_mot")
    }
    func testDistant() async throws {
        let m = McpDistant(URL(string: "https://n.fr/mcp")!, cle: "k") { q in
            XCTAssertEqual(q.value(forHTTPHeaderField: "Authorization"), "Bearer k"); let j = J.lire(String(decoding: q.httpBody!, as: UTF8.self))!, id = j["id"]?.int ?? 0
            switch j["method"]?.string { case "initialize": return (200, Data("{\"id\":\(id),\"result\":{}}".utf8)); case "tools/list": return (200, Data("event: message\ndata: {\"id\":\(id),\"result\":{\"tools\":[{\"name\":\"mot\",\"description\":\"Dit\"}]}}\n\n".utf8)); case "tools/call": return (200, Data("{\"id\":\(id),\"error\":{\"message\":\"non\"}}".utf8)); default: return (202, Data()) }
        }
        let o = Mcp.outils(try await m.demander("tools/list")); XCTAssertEqual(o.map(\.nom), ["mot"]); do { _ = try await m.demander("tools/call"); XCTFail() } catch { XCTAssertEqual((error as? Panne)?.dit, "non") }
    }
    #if os(macOS) || os(Linux)
    func testLocal() throws {
        // Un petit serveur écrit avec la coquille : il répond à chaque ligne avec le même numéro.
        let f = FileManager.default.temporaryDirectory.appendingPathComponent("mcp-\(UUID().uuidString).sh"); defer { try? FileManager.default.removeItem(at: f) }
        try "while read l; do i=$(printf '%s' \"$l\" | sed -n 's/.*\"id\":\\([0-9]*\\).*/\\1/p'); [ -n \"$i\" ] && printf '{\"jsonrpc\":\"2.0\",\"id\":%s,\"result\":{\"content\":[{\"type\":\"text\",\"text\":\"%s\"}]}}\\n' \"$i\" \"$MOT\"; done; true".write(to: f, atomically: true, encoding: .utf8)
        let x = try McpLocal.ouvrir("e", "sh " + f.path, ["MOT": "lune"]); XCTAssertEqual(try Mcp.texte(try x.demander("tools/call", [:], delai: 10)), "lune"); XCTAssertTrue(try McpLocal.ouvrir("e", "faux", [:]) === x); McpLocal.fermer("e")
        XCTAssertThrowsError(try McpLocal.ouvrir("f", "echo raté >&2", [:])) { XCTAssertEqual(($0 as? Panne)?.code, "mcp") }
    }
    #endif
    func testAutreFournisseur() async throws {
        let n = Compteur()
        let faux: Transport = { q in
            let k = n.plus(), corps = String(decoding: q.httpBody ?? Data(), as: UTF8.self); XCTAssertEqual(q.url?.absoluteString, "https://api.deepseek.com/chat/completions")
            if k == 2 { XCTAssertTrue(corps.contains(#""role":"tool","tool_call_id":"a1","content":"42""#), corps); XCTAssertTrue(corps.contains(#""reasoning_content":"hum""#)) }
            let l = k == 1 ? [#"data: {"choices":[{"delta":{"reasoning_content":"hum"}}]}"#, #"data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"a1","function":{"name":"lancer","arguments":"{\"comm"}}]}}]}"#, #"data: {"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"arguments":"ande\":\"ls\"}"}}]},"finish_reason":"tool_calls"}]}"#]
                : [#"data: {"choices":[{"delta":{"content":"<think>x</think>Fini"},"finish_reason":"stop"}]}"#, #"data: {"choices":[],"usage":{"prompt_tokens":100,"prompt_cache_hit_tokens":40,"completion_tokens":5,"total_tokens":120}}"#, "data: [DONE]"]
            return (200, AsyncThrowingStream { c in l.forEach { c.yield($0) }; c.finish() })
        }
        nonisolated(unsafe) var vus: [(Tokens, Bool)] = []
        let r = try await IAEnLigne(.deepseek, cle: "K", envoyer: faux).repondre("deepseek~deepseek-flash", systeme: "S", messages: [(true, "Q")], max: 100, outils: OutilsCode.liste, executer: { n, a in XCTAssertEqual(a["commande"]?.string, "ls"); return "42" }, texte: { _ in }, mesure: { vus.append(($1, $2)) })
        XCTAssertEqual(r, "Fini"); XCTAssertEqual(vus.last?.0, Tokens(i: 60, c: 40, o: 20)); XCTAssertEqual(vus.map(\.1), [true, false])
    }
    func testFormes() {
        XCTAssertTrue(Fournisseur.google.forme("AIza" + String(repeating: "x", count: 35))); XCTAssertFalse(Fournisseur.google.forme("sk-ant-" + String(repeating: "x", count: 35))); XCTAssertFalse(Fournisseur.openai.forme("sk-or-" + String(repeating: "x", count: 35))); XCTAssertTrue(Fournisseur.openrouter.forme("sk-or-" + String(repeating: "x", count: 35)))
    }
    final class Compteur: @unchecked Sendable { var n = 0; func plus() -> Int { n += 1; return n } }
}
