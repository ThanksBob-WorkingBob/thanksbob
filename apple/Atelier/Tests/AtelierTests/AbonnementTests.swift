import XCTest
@testable import Atelier

final class AbonnementTests: XCTestCase {
    func testValeurs() throws {
        let a = try Abonnement.claude.valeurs(ecrit: true, ultra: true).joined(separator: " "); XCTAssertTrue(a.contains("--permission-prompt-tool stdio --permission-mode default") && a.contains("--allowedTools Workflow") && a.contains("Read(**/.env)") && a.contains(#""ultracode":true"#)); XCTAssertFalse(a.contains("acceptEdits")); XCTAssertEqual(try Abonnement.codex.valeurs(session: "abc", ecrit: false).prefix(5), ["exec", "--sandbox", "read-only", "resume", "abc"])
        XCTAssertThrowsError(try Abonnement.claude.valeurs(session: "a; rm -rf", ecrit: true)); XCTAssertThrowsError(try Abonnement.codex.valeurs(modele: "x y", ecrit: true))
    }
    /// La réponse proposée : aucun outil, et rien de gardé. Une réponse ordinaire n'a rien de tout cela.
    func testSeule() throws {
        let a = try Abonnement.claude.valeurs(modele: "haiku", ecrit: false, effort: "low", seule: true); XCTAssertEqual(Array(a.suffix(4)), ["--no-session-persistence", "--strict-mcp-config", "--tools", ""]); XCTAssertFalse(a.contains("--resume"))
        let b = try Abonnement.codex.valeurs(ecrit: false, effort: "low", seule: true); XCTAssertEqual(Array(b.prefix(3)), ["exec", "--sandbox", "read-only"]); XCTAssertTrue(b.contains("--ephemeral") && b.contains("features.shell_tool=false") && b.contains("model_reasoning_effort=low")); XCTAssertEqual(b.last, "-")
        for o in Abonnement.allCases { let l = try o.valeurs(ecrit: false); XCTAssertFalse(l.contains("--ephemeral") || l.contains("--no-session-persistence") || l.contains("--tools")) }
    }
    func testLignes() {
        let c = Abonnement.claude
        XCTAssertEqual(c.lire(#"{"type":"stream_event","event":{"type":"content_block_delta","delta":{"type":"text_delta","text":"Oui"}}}"#)?.texte, "Oui")
        XCTAssertEqual(c.lire(#"{"type":"assistant","message":{"content":[{"type":"tool_use","name":"Edit","input":{"file_path":"a.js"}}]}}"#)?.gestes, ["Edit a.js"])
        let f = c.lire(#"{"type":"result","is_error":false,"result":"Fait","session_id":"s1","usage":{"input_tokens":3,"output_tokens":4}}"#); XCTAssertEqual(f?.reponse, "Fait"); XCTAssertEqual(f?.session, "s1"); XCTAssertEqual(f?.u, Tokens(i: 3, o: 4))
        XCTAssertEqual(c.lire(#"{"type":"result","is_error":true,"result":"Limite"}"#)?.erreur, "Limite")
        let x = Abonnement.codex; XCTAssertEqual(x.lire(#"{"type":"thread.started","thread_id":"t"}"#)?.session, "t"); XCTAssertEqual(x.lire(#"{"type":"item.completed","item":{"type":"file_change","changes":[{"kind":"add","path":"b"}]}}"#)?.gestes, ["add b"])
        XCTAssertEqual(Abonnement.connecte(1, "Not logged in"), false); XCTAssertEqual(Abonnement.connecte(0, "Logged in using ChatGPT"), true); XCTAssertNil(Abonnement.connecte(2, "unknown command"))
        XCTAssertEqual(Abonnement.modelesCodex(#"{"models":[{"slug":"m1","display_name":"M1"},{"slug":"m2","visibility":"hide"}]}"#).map(\.id), ["m1"])
    }
    func testNiveaux() { XCTAssertEqual(Abonnement.modelesCodex(#"{"models":[{"slug":"m1","supported_reasoning_levels":[{"effort":"low"},"high"]}]}"#)[0].eff, ["low", "high"]) }
    func testMemoire() {
        let c = Abonnement.claude, e = c.lire(#"{"type":"assistant","message":{"model":"claude-x","content":[],"usage":{"input_tokens":4,"cache_read_input_tokens":160000,"cache_creation_input_tokens":3000,"output_tokens":996}}}"#); XCTAssertEqual(e?.lu, 164_000); XCTAssertEqual(e?.par, "claude-x")
        XCTAssertNil(c.lire(#"{"type":"assistant","parent_tool_use_id":"t","message":{"model":"claude-h","content":[],"usage":{"input_tokens":9}}}"#))
        let f = c.lire(#"{"type":"result","result":"Oui","usage":{"input_tokens":5},"modelUsage":{"claude-h":{"contextWindow":1000000},"claude-x":{"contextWindow":200000}}}"#, par: "claude-x"); XCTAssertEqual(f?.max, 200_000); XCTAssertNil(c.lire(#"{"type":"result","result":"Oui"}"#)?.max)
        XCTAssertEqual(Abonnement.codex.lire(#"{"type":"turn.completed","usage":{"input_tokens":10,"cached_input_tokens":2,"output_tokens":5}}"#)?.u, Tokens(i: 8, c: 2, o: 5))
    }
    /// Un outil arrêté l'est avec ce qu'il a lancé, même si cela n'écoute pas la première demande d'arrêt.
    func testArret() throws {
        let vu = DispatchSemaphore(value: 0), fin = DispatchSemaphore(value: 0)
        let c = try Coureur("/bin/sh", ["-c", "trap '' INT; sleep 40 & echo pret; wait; sleep 40"], dossier: nil, env: ["PATH": "/usr/bin:/bin"], entree: Data(), recu: { _ in vu.signal() }, fin: { _, _ in fin.signal() })
        XCTAssertEqual(vu.wait(timeout: .now() + 10), .success); c.arreter(); XCTAssertEqual(fin.wait(timeout: .now() + 10), .success)
    }
    /// Des programmes très courts, en même temps : chacun finit par le dire.
    func testBeaucoupDeProgrammes() {
        let v = NSLock(); nonisolated(unsafe) var n = 0
        DispatchQueue.concurrentPerform(iterations: 200) { i in let r = Coureur.court("/bin/sh", ["-c", "echo \(i)"], [:], delai: 20); if r.code == 0, r.texte == "\(i)\n" { v.withLock { n += 1 } } }
        XCTAssertEqual(n, 200)
    }
    func testCoureur() { let r = Coureur.court("/bin/sh", ["-c", "cat; exit 3"], [:], entree: Data("salut".utf8), delai: 10); XCTAssertEqual(r.code, 3); XCTAssertEqual(r.texte, "salut") }
    func testAdresse() {
        XCTAssertEqual(try Nuit.adresse("bob@exemple.fr", "2222"), ["-p", "2222", "bob@exemple.fr"]); XCTAssertThrowsError(try Nuit.adresse("-oProxyCommand=x", nil)); XCTAssertThrowsError(try Nuit.adresse("a b", nil)); XCTAssertThrowsError(try Nuit.adresse("a", "70000"))
        XCTAssertEqual(Nuit.panne("Permission denied (publickey)"), "cle")
    }
    /// Tout le trajet, sans réseau : le programme du serveur travaille dans un dossier d'ici, une fausse IA change un fichier.
    func testTrajet() throws {
        let d = NSTemporaryDirectory() + "nuit-" + UUID().uuidString, r = Machine.vrai({ try? FileManager.default.createDirectory(atPath: d + "/p", withIntermediateDirectories: true); return d + "/p" }())!; defer { try? FileManager.default.removeItem(atPath: d) }
        try Machine.git(r, ["init", "-q"]); try "un\n".write(toFile: r + "/a.txt", atomically: true, encoding: .utf8); try "CLE=1".write(toFile: r + "/.env", atomically: true, encoding: .utf8)
        let t = Travail(demande: "Change", outil: .claude, projet: UUID(), hote: "x", port: nil), base = try Nuit.photo(r, t.id, d)
        XCTAssertEqual(try Machine.git(r, ["ls-tree", "--name-only", base]), "a.txt\n"); XCTAssertThrowsError(try Machine.git(r, ["rev-parse", "HEAD^{commit}"]))
        let m = d + "/s"; try FileManager.default.createDirectory(atPath: m + "/bin", withIntermediateDirectories: true); try Machine.git(r, ["bundle", "create", m + "/depot.bundle", "refs/bob/" + t.id])
        try "Change".write(toFile: m + "/message", atomically: true, encoding: .utf8); try Nuit.programme(t.id, .claude, base).write(toFile: m + "/lance.sh", atomically: true, encoding: .utf8)
        try "#!/bin/sh\ncat >/dev/null; echo deux >> a.txt; echo '{\"type\":\"result\",\"is_error\":false,\"result\":\"Fait\"}'\n".write(toFile: m + "/bin/claude", atomically: true, encoding: .utf8); try FileManager.default.setAttributes([.posixPermissions: 0o755], ofItemAtPath: m + "/bin/claude")
        let c = Coureur.court("/bin/sh", [m + "/lance.sh"], ["HOME": d, "PATH": m + "/bin:/usr/bin:/bin"], delai: 30); XCTAssertEqual(try? String(contentsOfFile: m + "/fin", encoding: .utf8), "0\n", c.erreur)
        try Machine.git(r, ["fetch", "-q", m + "/retour.bundle", "+refs/bob/\(t.id):refs/bob/\(t.id)-fait"]); XCTAssertEqual(try Machine.git(r, ["show", "refs/bob/\(t.id)-fait:a.txt"]), "un\ndeux\n")
        try FileManager.default.createDirectory(atPath: d + "/.workingbob/travaux", withIntermediateDirectories: true); try FileManager.default.moveItem(atPath: m, toPath: d + "/.workingbob/travaux/" + t.id)
        let e = Coureur.court("/bin/sh", ["-c", Nuit.debut + Nuit.etat([t.id])], ["HOME": d, "PATH": "/usr/bin:/bin"], delai: 10), n = Nuit.lire(e.texte.trimmingCharacters(in: .newlines), t)
        XCTAssertEqual(n?.etape, .fini); XCTAssertEqual(n?.reponse, "Fait"); XCTAssertEqual(n?.change, true)
    }
}
