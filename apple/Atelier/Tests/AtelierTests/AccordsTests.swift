import XCTest
@testable import Atelier

final class AccordsTests: XCTestCase {
    private var d = ""
    override func setUpWithError() throws { let x = NSTemporaryDirectory() + "accords-" + UUID().uuidString; try FileManager.default.createDirectory(atPath: x + "/src", withIntermediateDirectories: true); d = Machine.vrai(x)!; try Data("CLE=1".utf8).write(to: URL(fileURLWithPath: d + "/.env")); try Data("un\n".utf8).write(to: URL(fileURLWithPath: d + "/src/a.js")) }
    override func tearDown() { try? FileManager.default.removeItem(atPath: d) }
    private func avis(_ o: String, _ e: J, lecture: Bool = false, direct: Bool = false, commandes: Bool = true) -> Accords.Avis { Accords.avisIci(Permission(id: "", outil: o, e: e, geste: ""), [d], lecture: lecture, direct: direct, commandes: commandes) }
    private func non(_ a: Accords.Avis) -> Bool { if case .non = a { true } else { false } }

    func testFichiers() throws {
        XCTAssertEqual(avis("Read", ["file_path": .texte(d + "/src/a.js")]), .oui); XCTAssertTrue(non(avis("Read", ["file_path": .texte(d + "/.env")]))); XCTAssertTrue(non(avis("Grep", ["glob": "*.pem"])))
        try FileManager.default.createSymbolicLink(atPath: d + "/note.txt", withDestinationPath: d + "/.env"); XCTAssertTrue(non(avis("Read", ["file_path": "note.txt"])))
        XCTAssertEqual(avis("Edit", ["file_path": .texte(d + "/src/a.js")]), .relire(0, "src/a.js")); XCTAssertEqual(avis("Write", ["file_path": "neuf/b.js"]), .relire(0, "neuf/b.js")); XCTAssertEqual(avis("Write", ["file_path": "neuf/b.js"], direct: true), .oui)
        for f in ["/etc/hosts", "../dehors.txt", ".git/config", ".env"] { XCTAssertTrue(non(avis("Write", ["file_path": .texte(f)], direct: true)), f) }
        XCTAssertTrue(non(avis("Edit", ["file_path": "src/a.js"], lecture: true, direct: true))); XCTAssertTrue(non(avis("NotebookEdit", ["notebook_path": "a.ipynb"]))); XCTAssertTrue(non(avis("ExitPlanMode", [:]))); XCTAssertEqual(avis("WebFetch", ["url": "https://a.fr"]), .autre)
        XCTAssertEqual(try Accords.secrets(d), [".env"])
    }
    func testCommandes() throws {
        XCTAssertEqual(avis("Bash", ["command": "npm test"]), .commande("npm test", "npm test", Risque(n: 1))); XCTAssertTrue(non(avis("Bash", ["command": "npm test"], commandes: false)))
        for c in ["cat .env", "cat '.e'nv", "cat .en?", "head src/../.env.local", "env", "FOO=1 printenv", "export -p", "cat /proc/self/environ", "find . -exec cat {} ;", "openssl rsa -in a.pem"] { XCTAssertTrue(non(avis("Bash", ["command": .texte(c)])), c) }
        for c in ["cat .env.example", "ls -la", "export A=1", "git status"] { XCTAssertFalse(non(avis("Bash", ["command": .texte(c)])), c) }
        let g = Accords.sansSecrets("cd src && grep -rn prix ."); XCTAssertTrue(g.hasPrefix("cd src && grep --exclude='.env' ")); XCTAssertTrue(g.hasSuffix(" -rn prix .")); XCTAssertEqual(Accords.sansSecrets("grep prix a.js"), "grep prix a.js"); XCTAssertTrue(Accords.sansSecrets("rg prix").contains("-g '!.env'"))
        try Machine.git(d, ["init", "-q"]); XCTAssertFalse(non(avis("Bash", ["command": "git diff"]))); try Machine.git(d, ["add", "-A"]); XCTAssertTrue(non(avis("Bash", ["command": "git diff --cached"]))); XCTAssertFalse(non(avis("Bash", ["command": "git status"])))
        XCTAssertTrue(non(avis("Bash", ["command": "ls\u{202e}"]))); XCTAssertTrue(non(avis("Bash", ["command": " "])))
    }
    func testAcces() {
        XCTAssertEqual([nil, "", "direct", "auto", "demande", "complet", "x"].map(Acces.lu), [.auto, .auto, .auto, .auto, .demande, .complet, .auto])
        XCTAssertEqual(Acces.allCases.map { a in [Risque.lit, .courant, .efface, .inconnue].map(a.passe) }, [[true, false, false, false], [true, true, false, false], [true, true, true, true]])
        XCTAssertTrue(Acces.auto.laisse("WebFetch") && !Acces.demande.laisse("WebFetch") && Acces.demande.laisse("Task") && !Acces.auto.laisse("mcp__x") && Acces.complet.laisse("mcp__x") && Acces.sansEffet("Skill") && !Acces.sansEffet("Bash"))
        XCTAssertEqual(avis("Bash", ["command": "git push"]), .commande("git push", "git push", .publie)); XCTAssertEqual(avis("Bash", ["command": "ls"]), .commande("ls", "ls", .lit))
        for (e, t, v) in [(false, false, "read-only"), (true, false, "workspace-write"), (true, true, "danger-full-access")] { XCTAssertEqual(try? Array(Abonnement.codex.valeurs(ecrit: e, tout: t).prefix(3)), ["exec", "--sandbox", v]) }
    }
    func testLignes() {
        let c = Abonnement.claude, l = c.lire(#"{"type":"control_request","request_id":"r1","request":{"subtype":"can_use_tool","tool_name":"Bash","input":{"command":"ls"},"tool_use_id":"t1"}}"#)
        XCTAssertEqual(l?.permission, Permission(id: "r1", outil: "Bash", e: ["command": "ls"], geste: "t1")); XCTAssertEqual(c.lire(#"{"type":"control_request","request_id":"r2","request":{"subtype":"x"}}"#)?.controle, "r2")
        XCTAssertEqual(c.lire(#"{"type":"user","message":{"content":[{"type":"tool_result","tool_use_id":"t1"},{"type":"tool_result","tool_use_id":"t2","is_error":true}]}}"#)?.aboutis, ["t1"]); XCTAssertEqual(c.lire(#"{"type":"user","message":{"content":[{"type":"tool_result","tool_use_id":"t2","is_error":true}]}}"#)?.rendu, true); XCTAssertNil(c.lire(#"{"type":"user","message":{"content":[{"type":"text","text":"x"}]}}"#)); XCTAssertEqual(Abonnement.codex.lire(#"{"type":"item.completed","item":{"type":"command_execution"}}"#)?.rendu, true)
        XCTAssertEqual(c.lire(#"{"type":"assistant","message":{"content":[{"type":"tool_use","id":"t1","name":"Read","input":{"file_path":"/p/a"}}]}}"#)?.lances, [.init(id: "t1", nom: "Read", fichier: "/p/a")])
        XCTAssertTrue(Accords.garde("Read", "/p/a", ["/p"])); XCTAssertFalse(Accords.garde("Read", "/q/a", ["/p"])); XCTAssertTrue(Accords.garde("Write", "", [])); XCTAssertFalse(Accords.garde("Glob", "/p", ["/p"]))
        let o = J.lire(String(decoding: Accords.reponse("r1", .oui(["command": "ls"])), as: UTF8.self)); XCTAssertEqual(o?["response"]?["response"]?["behavior"], "allow"); XCTAssertEqual(o?["response"]?["response"]?["updatedInput"]?["command"], "ls")
        XCTAssertEqual(J.lire(String(decoding: Accords.reponse("r1", nil), as: UTF8.self))?["response"]?["subtype"], "error"); XCTAssertEqual(J.lire(String(decoding: Accords.demande("a\n\"b\""), as: UTF8.self))?["message"]?["content"], "a\n\"b\"")
    }
    func testModifier() {
        XCTAssertEqual(Accords.remplacer(["old_string": "a\nb", "new_string": "c\nd"], dans: "x\r\na\r\nb\r\n"), "x\r\nc\r\nd\r\n"); XCTAssertNil(Accords.remplacer(["old_string": "z", "new_string": ""], dans: "a"))
        XCTAssertEqual(Accords.remplacer(["old_string": "a", "new_string": "$1", "replace_all": true], dans: "aXa"), "$1X$1"); XCTAssertEqual(Accords.remplacer(["edits": [["old_string": "a", "new_string": "b"], ["old_string": "b", "new_string": "c"]]], dans: "a"), "c")
        XCTAssertEqual(Depot.reunir("1\n2\n3\n4\n5", "1\nB\n3\n4\n5", "1\n2\n3\n4\nE"), "1\nB\n3\n4\nE"); XCTAssertNil(Depot.reunir("1\n2\n3", "1\nB\n3", "1\nC\n3"))
    }
    /// Un fichier garde son codage quand il est réécrit ; il ne passe en UTF-8 que s'il n'a pas le choix.
    func testCodage() throws {
        let f = d + "/vieux.txt", u = URL(fileURLWithPath: f); try Data([0x43, 0x61, 0x66, 0xe9, 0x20, 0x80]).write(to: u); var l = try Machine.lire(d, ["vieux.txt"])[0]; XCTAssertEqual(l.h, "Café €"); XCTAssertEqual(l.c, .w1252)
        XCTAssertNil(try Machine.ecrire(d, [Ecriture(p: "vieux.txt", h: "Thé €", s: l.s!)]).convertis); XCTAssertEqual(try Data(contentsOf: u), Data([0x54, 0x68, 0xe9, 0x20, 0x80])); l = try Machine.lire(d, ["vieux.txt"])[0]
        XCTAssertEqual(try Machine.ecrire(d, [Ecriture(p: "vieux.txt", h: "茶é", s: l.s!)]).convertis, ["vieux.txt"]); XCTAssertEqual(try Data(contentsOf: u), Data("茶é".utf8))
        for (c, t) in [(Codage.utf16le, [0xff, 0xfe, 0x41, 0, 0x36, 0x83] as [UInt8]), (.utf16be, [0xfe, 0xff, 0, 0x41, 0x83, 0x36])] { let x = Codage.lire(Data(t)); XCTAssertEqual(x?.h, "A茶"); XCTAssertEqual(x?.c, c); XCTAssertEqual(c.ecrire("A茶"), Data(t)) }
        XCTAssertNil(Codage.lire(Data([1, 0xe9]))); XCTAssertNil(Codage.lire(Data([0x41, 0])))
    }
}
