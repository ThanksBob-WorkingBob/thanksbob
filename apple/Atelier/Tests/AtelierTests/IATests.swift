import XCTest
@testable import Atelier
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// Un faux fournisseur : il rend les réponses prévues et garde ce qu'il a reçu.
final class Faux: @unchecked Sendable {
    var reponses: [(Int, [String])], recu: [(URLRequest, J)] = []
    init(_ r: [(Int, [String])]) { reponses = r }
    var transport: Transport { { [self] q in
        recu.append((q, J.lire(String(decoding: q.httpBody ?? Data("{}".utf8), as: UTF8.self))!)); let (s, l) = reponses.removeFirst()
        return (s, AsyncThrowingStream { c in l.forEach { c.yield($0) }; c.finish() })
    } }
}
/// Un faux projet, en mémoire.
final class Memoire: Terrain, @unchecked Sendable {
    var f = ["src/prix.js": "a\r\nb\r\n", ".env": "CLE=1", "x.txt": "deux deux"], pose: [String: String] = [:], retires: Set<String> = [], accepte = false, direct = false
    var connus: Set<String> { Set(f.keys).union(pose.keys).subtracting(retires) }
    func contenu(_ p: String) async throws -> String? { retires.contains(p) ? nil : pose[p] ?? f[p] }
    func poser(_ p: String, _ h: String?) async throws -> Bool { if let h { pose[p] = h; retires.remove(p) } else { retires.insert(p) }; return direct }
    func chercher(_ t: String) async throws -> [Trouve] { [Trouve(p: ".env", n: 1, t: "CLE=1"), Trouve(p: "x.txt", n: 1, t: "deux deux")] }
    func lancer(_ c: String) async throws -> Sortie? { accepte ? Sortie(fin: 0, t: "42") : nil }
    var enAttente: Bool { !pose.isEmpty && !direct }
}
private func sse(_ l: String...) -> [String] { l.flatMap { ["event: x", "data: " + $0, ""] } }

final class IATests: XCTestCase {
    func testRetirer() async throws {
        let m = Memoire(), o = OutilsCode(m) { _ in }
        _ = try await o.executer("retirer", ["chemin": "x.txt"]); let b = await o.bilan(); XCTAssertEqual(b.map(\.p), ["x.txt"]); XCTAssertEqual(b.first?.retire, true); XCTAssertEqual(b.first?.d.moins, 1)
        do { _ = try await o.executer("retirer", ["chemin": ".env"]); XCTFail() } catch {}
        XCTAssertEqual(OutilsCode.lecture.map(\.nom), ["lister", "lire", "chercher"])
    }
    func testClaudeAvecOutils() async throws {
        let faux = Faux([(529, ["{}"]), (200, sse(
            #"{"type":"message_start","message":{"model":"claude-opus-5-6","usage":{"input_tokens":10,"cache_read_input_tokens":5,"output_tokens":1}}}"#,
            #"{"type":"content_block_start","index":0,"content_block":{"type":"thinking","thinking":"","signature":""}}"#, #"{"type":"content_block_delta","index":0,"delta":{"type":"thinking_delta","thinking":"Je regarde."}}"#, #"{"type":"content_block_delta","index":0,"delta":{"type":"signature_delta","signature":"SIG="}}"#, #"{"type":"content_block_stop","index":0}"#,
            #"{"type":"content_block_start","index":1,"content_block":{"type":"tool_use","id":"t1","name":"modifier","input":{}}}"#, #"{"type":"content_block_delta","index":1,"delta":{"type":"input_json_delta","partial_json":"{\"chemin\":\"src/prix.js\",\"avant\":\"a\\nb\","}}"#, #"{"type":"content_block_delta","index":1,"delta":{"type":"input_json_delta","partial_json":"\"apres\":\"c\\nd\"}"}}"#, #"{"type":"content_block_stop","index":1}"#,
            #"{"type":"content_block_start","index":2,"content_block":{"type":"tool_use","id":"t2","name":"lire","input":{}}}"#, #"{"type":"content_block_delta","index":2,"delta":{"type":"input_json_delta","partial_json":"{\"chemin\":\".env\"}"}}"#, #"{"type":"content_block_stop","index":2}"#,
            #"{"type":"message_delta","delta":{"stop_reason":"tool_use"},"usage":{"output_tokens":30}}"#, #"{"type":"message_stop"}"#)),
            (200, sse(#"{"type":"message_start","message":{"model":"claude-opus-5-6","usage":{"input_tokens":3,"output_tokens":1}}}"#, #"{"type":"content_block_start","index":0,"content_block":{"type":"text","text":""}}"#, #"{"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"C’est "}}"#, #"{"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"fait."}}"#, #"{"type":"content_block_stop","index":0}"#, #"{"type":"message_delta","delta":{"stop_reason":"end_turn"},"usage":{"output_tokens":4}}"#, #"{"type":"message_stop"}"#))])
        let m = Memoire(); nonisolated(unsafe) var etapes: [Etape] = [], vus: [String] = [], notes: [String] = [], total = Tokens()
        let o = OutilsCode(m) { etapes.append($0) }
        let r = try await IAEnLigne(.anthropic, cle: "K", envoyer: faux.transport).repondre("claude-opus-5-6", systeme: "S", messages: [(true, "Q")], max: 1000, effort: .high, outils: OutilsCode.liste, executer: o.executer, texte: { vus.append($0) }, note: { notes.append($0) }, mesure: { _, u, e in total = total + u; XCTAssertFalse(e) })
        XCTAssertEqual(r, "C’est fait."); XCTAssertEqual(vus.last, "C’est fait."); XCTAssertEqual(notes, ["Je regarde."]); XCTAssertEqual(total, Tokens(i: 13, c: 5, w: 0, o: 34))
        XCTAssertEqual(m.pose["src/prix.js"], "c\r\nd\r\n"); XCTAssertEqual(etapes, [Etape(.ecrit, "src/prix.js +2 −2")])
        let a = faux.recu[1], b = faux.recu[2]
        XCTAssertEqual(a.0.url?.absoluteString, "https://api.anthropic.com/v1/messages"); XCTAssertEqual(a.0.value(forHTTPHeaderField: "x-api-key"), "K"); XCTAssertEqual(a.0.value(forHTTPHeaderField: "anthropic-beta"), "server-side-fallback-2026-07-01,thinking-display-updates-2026-08-18")
        XCTAssertEqual(a.1["output_config"]?["effort"]?.string, "high"); XCTAssertNil(a.1["temperature"]); XCTAssertEqual(a.1["tools"]?.array?.count, 7)
        // Le fil est gardé tel quel, et les mots de passe ne partent pas.
        let fil = b.1["messages"]!.array!; XCTAssertEqual(fil.count, 3); XCTAssertEqual(fil[1]["content"]!.array![0].ecrit, #"{"type":"thinking","thinking":"Je regarde.","signature":"SIG="}"#); XCTAssertEqual(fil[1]["content"]!.array![1]["input"]!.ecrit, #"{"chemin":"src/prix.js","avant":"a\nb","apres":"c\nd"}"#)
        XCTAssertEqual(fil[2]["content"]!.array![1]["is_error"], true); XCTAssertFalse(b.1.ecrit.contains("CLE=1"))
        let bilan = await o.bilan(); XCTAssertEqual(bilan.count, 1); XCTAssertEqual(bilan[0].d.plus, 2)
    }
    func testGPT() async throws {
        let faux = Faux([(200, sse(#"{"type":"response.completed","response":{"status":"completed","model":"gpt-6.2-sol","output":[{"type":"reasoning","encrypted_content":"ENC"},{"type":"function_call","call_id":"c1","name":"lancer","arguments":"{\"commande\":\"npm test\"}"},{"type":"function_call","call_id":"c2","name":"chercher","arguments":"{\"texte\":\"deux\"}"}],"usage":{"input_tokens":100,"input_tokens_details":{"cached_tokens":40},"output_tokens":7}}}"#)),
            (200, sse(#"{"type":"response.output_text.delta","delta":"Fini"}"#, #"{"type":"response.completed","response":{"status":"completed","model":"gpt-6.2-sol","output":[{"type":"message","content":[{"type":"output_text","text":"Fini"}]}],"usage":{"input_tokens":1,"output_tokens":1}}}"#))])
        nonisolated(unsafe) var u = Tokens(); let o = OutilsCode(Memoire()) { _ in }
        let r = try await IAEnLigne(.openai, cle: "K", envoyer: faux.transport).repondre("gpt-6.2-sol", systeme: "S", messages: [(true, "Q")], max: 1000, outils: OutilsCode.liste, executer: o.executer, texte: { _ in }, mesure: { _, x, _ in u = u + x })
        XCTAssertEqual(r, "Fini"); XCTAssertEqual(u, Tokens(i: 61, c: 40, o: 8)); XCTAssertEqual(faux.recu[0].1["store"], false); XCTAssertEqual(faux.recu[0].0.value(forHTTPHeaderField: "Authorization"), "Bearer K")
        let fil = faux.recu[1].1["input"]!.array!; XCTAssertEqual(fil.count, 6); XCTAssertEqual(fil[1]["encrypted_content"]?.string, "ENC"); XCTAssertTrue(fil[4]["output"]!.string!.contains("refused")); XCTAssertEqual(fil[5]["output"]?.string, "x.txt:1: deux deux")
    }
    func testRefus() async {
        func essai(_ f: Fournisseur, _ r: [(Int, [String])], permis: Bool = true) async -> (RefusIA?, Tokens, Bool) {
            nonisolated(unsafe) var u = Tokens(), est = false
            do { _ = try await IAEnLigne(f, cle: "K", envoyer: Faux(r).transport).repondre("claude-opus-5-6", systeme: "", messages: [(true, "Q")], max: 10, texte: { _ in }, mesure: { u = u + $1; est = $2 }, permis: { permis }); return (nil, u, est) } catch { return (error as? RefusIA, u, est) }
        }
        let cle = await essai(.openai, [(401, [#"{"error":{"message":"bad key","code":"invalid_api_key"}}"#])]); XCTAssertEqual(cle.0?.sorte, .cle); XCTAssertEqual(cle.0?.dit, "bad key")
        let credit = await essai(.anthropic, [(400, [#"{"error":{"type":"invalid_request_error","message":"Your credit balance is too low"}}"#])]); XCTAssertEqual(credit.0?.sorte, .credit)
        let budget = await essai(.anthropic, [], permis: false); XCTAssertEqual(budget.0?.sorte, .budget)
        let refus = await essai(.anthropic, [(200, sse(#"{"type":"message_start","message":{"model":"m","usage":{"input_tokens":1}}}"#, #"{"type":"message_delta","delta":{"stop_reason":"refusal"}}"#, #"{"type":"message_stop"}"#))]); XCTAssertEqual(refus.0?.sorte, .refus)
        // Une réponse coupée en route compte quand même, et se dit estimée.
        let coupee = await essai(.anthropic, [(200, sse(#"{"type":"message_start","message":{"model":"m","usage":{"input_tokens":9}}}"#))]); XCTAssertEqual(coupee.0?.sorte, .muette); XCTAssertEqual(coupee.1.i, 9); XCTAssertTrue(coupee.2)
    }
    func testVerifier() async throws {
        let c = try await IAEnLigne(.anthropic, cle: "K", envoyer: Faux([(200, [#"{"data":[{"id":"claude-opus-5-6","display_name":"Claude Opus 5.6","max_input_tokens":1000000},{"id":"autre"}]}"#])]).transport).verifier(); XCTAssertEqual(c, [IAOuverte(id: "claude-opus-5-6", nom: "Claude Opus 5.6", fenetre: 1_000_000)])
        let g = try await IAEnLigne(.openai, cle: "K", envoyer: Faux([(200, [#"{"data":[{"id":"gpt-5.4-mini"},{"id":"gpt-6.2-sol"},{"id":"dall-e"}]}"#])]).transport).verifier(); XCTAssertEqual(g.map(\.nom), ["GPT-6.2 Sol", "GPT-5.4 Mini"]); XCTAssertEqual(Prix.conseillee(g.map(\.id)), "gpt-6.2-sol")
    }
    func testOutilsRefusent() async {
        let m = Memoire(), o = OutilsCode(m) { _ in }
        func rate(_ n: String, _ a: J) async -> String { do { return "ok " + (try await o.executer(n, a)) } catch { return (error as! Panne).code } }
        let a = await rate("modifier", ["chemin": "x.txt", "avant": "deux", "apres": "3"]); XCTAssertTrue(a.contains("several times"))
        let b = await rate("lire", ["chemin": "../x"]); XCTAssertTrue(b.contains("not possible")); let c = await rate("ecrire", ["chemin": ".env", "contenu": "x"]); XCTAssertTrue(c.contains("secrets")); let d = await rate("lire", ["chemin": "x.txt", "debut": 9, "fin": 2]); XCTAssertEqual(d, "ok deux deux")
    }
    func testLaCleDitAQuiElleEst() {
        let a = String(repeating: "a", count: 32)
        for (k, f) in [("sk-ant-api03-" + a, "anthropic"), ("sk-or-v1-" + a, "openrouter"), ("sk-" + a, "deepseek"), ("sk-proj-" + a, "openai"), ("gsk_" + a, "groq"), ("xai-" + a, "xai"), ("AIza" + a, "google"), ("ghp_" + a, "github"), (a, "mistral")] { XCTAssertEqual(Fournisseur.deviner(k), f, k) }
        XCTAssertNil(Fournisseur.deviner("bonjour, voici un texte copié"))
    }
}
