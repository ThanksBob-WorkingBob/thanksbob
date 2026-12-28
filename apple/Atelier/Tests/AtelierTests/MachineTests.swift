#if os(macOS) || os(Linux)
import XCTest
@testable import Atelier

final class MachineTests: XCTestCase {
    var D = ""
    override func setUpWithError() throws {
        let d = FileManager.default.temporaryDirectory.appending(path: "projet-" + UUID().uuidString).path; try FileManager.default.createDirectory(atPath: d + "/src", withIntermediateDirectories: true); D = Machine.vrai(d)!
        try "# Boutique\n".write(toFile: D + "/README.md", atomically: true, encoding: .utf8); try "prix\r\n".write(toFile: D + "/src/prix.js", atomically: true, encoding: .utf8)
        try FileManager.default.createSymbolicLink(atPath: D + "/dehors", withDestinationPath: "/etc")
    }
    override func tearDown() { try? FileManager.default.removeItem(atPath: D) }
    private func code(_ f: () throws -> Void) -> String { do { try f(); return "" } catch { return (error as? Panne)?.code ?? "\(error)" } }

    func testRienNeSort() throws {
        for p in ["../x", "/etc/passwd", ".git/config", "src/../../x", "a//b", "dehors/passwd", "dehors/neuf", "a\\b"] {
            XCTAssertEqual(try Machine.lire(D, [p])[0].e, "absent", p); XCTAssertEqual(code { _ = try Machine.ecrire(D, [Ecriture(p: p, h: "x", s: "")]) }, "chemin", p)
        }
        for d in ["/", NSHomeDirectory(), "/usr"] { XCTAssertEqual(code { _ = try Machine.racine(d) }, "large", d) }
        XCTAssertEqual(code { _ = try Machine.racine("relatif") }, "absent"); XCTAssertEqual(code { _ = try Machine.racine(D + "/absent") }, "absent")
    }
    func testEcrire() throws {
        let l = try Machine.lire(D, ["src/prix.js", "neuf/a.txt"]); XCTAssertEqual(l[0].h, "prix\r\n"); XCTAssertEqual(l[1].e, "absent")
        XCTAssertEqual(try Machine.liste(D).l.map(\.p), ["README.md", "src/prix.js"])
        let r = try Machine.ecrire(D, [Ecriture(p: "src/prix.js", h: "2\r\n", s: l[0].s!), Ecriture(p: "neuf/a.txt", h: "é", s: "")]); XCTAssertTrue(r.change.isEmpty); XCTAssertEqual(try Machine.lire(D, ["neuf/a.txt"])[0].h, "é")
        // Changé entre-temps : rien n'est écrit, pas même l'autre fichier.
        XCTAssertEqual(try Machine.ecrire(D, [Ecriture(p: "README.md", h: "x", s: Machine.empreinte("# Boutique\n")), Ecriture(p: "src/prix.js", h: "3", s: l[0].s!)]).change, ["src/prix.js"]); XCTAssertEqual(try Machine.lire(D, ["README.md"])[0].h, "# Boutique\n")
        _ = try Machine.ecrire(D, r.avant); XCTAssertEqual(try Machine.lire(D, ["src/prix.js", "neuf/a.txt"]).map(\.h), ["prix\r\n", nil])
        XCTAssertEqual(code { try Machine.renommer(D, "README.md", "src/prix.js") }, "existe"); try Machine.renommer(D, "README.md", "doc/LISEZ.md"); XCTAssertEqual(try Machine.chercher(D, "boutique"), [Trouve(p: "doc/LISEZ.md", n: 1, t: "# Boutique")])
        try Data([0, 1, 2]).write(to: URL(filePath: D + "/b.bin")); XCTAssertEqual(try Machine.lire(D, ["b.bin"])[0].e, "binaire")
    }
    func testGit() throws {
        try XCTSkipIf(Machine.git == nil, "pas de Git ici"); XCTAssertEqual(code { _ = try Machine.etatGit(D) }, "sansgit")
        for a in [["init", "-q", "-b", "main"], ["config", "user.name", "Essai"], ["config", "user.email", "essai@exemple.fr"], ["config", "commit.gpgsign", "false"]] { try Machine.git(D, a) }
        XCTAssertEqual(try Machine.etatGit(D).fichiers.count, 3); try Machine.version(D, "Début"); XCTAssertEqual(try Machine.etatGit(D).fichiers, [])
        try "neuf".write(toFile: D + "/README.md", atomically: true, encoding: .utf8); XCTAssertEqual(try Machine.etatGit(D).fichiers, [.init(e: "M", p: "README.md")]); XCTAssertEqual(try Machine.base(D, "README.md"), "# Boutique\n"); XCTAssertNil(try Machine.base(D, "absent"))
        try Machine.branche(D, "essai", neuve: true); XCTAssertEqual(try Machine.etatGit(D).branche, "essai"); XCTAssertEqual(code { try Machine.branche(D, "--x", neuve: false) }, "nom")
        XCTAssertEqual(try Machine.etatGit(D + "/src").fichiers, [])
    }
    func testTerminal() throws {
        let v = NSLock(); var t = "", fin: Int?; let clos = expectation(description: "fermé")
        let p = try Pseudo(dossier: D, colonnes: 90, lignes: 30, recu: { d in v.withLock { t += String(decoding: d, as: UTF8.self) } }, fini: { fin = $0; clos.fulfill() })
        p.taille(100, 40); p.ecrire(Data("echo $((40+2))vrai; stty size; pwd; exit 3\n".utf8)); wait(for: [clos], timeout: 20)
        v.withLock { XCTAssertTrue(t.contains("42vrai"), t); XCTAssertTrue(t.contains("40 100"), t); XCTAssertTrue(t.contains(D), t) }; XCTAssertEqual(fin, 3)
    }
    func testBeaucoupDeTexteEtArret() throws {
        let clos = expectation(description: "fermé"), v = NSLock(); var n = 0, tout = Data(); nonisolated(unsafe) var p: Pseudo!; let pret = DispatchSemaphore(value: 0)
        p = try Pseudo(dossier: D, commande: "seq 1 400000", colonnes: 80, lignes: 24, recu: { d in v.withLock { n += d.count; tout.append(d) }; DispatchQueue.global().async { pret.wait(); pret.signal(); p.lu(d.count) } }, fini: { XCTAssertEqual($0, 0); clos.fulfill() }); pret.signal()
        wait(for: [clos], timeout: 30); v.withLock {
            // Quand sa file est pleine, le terminal de macOS redouble parfois un retour chariot, sans effet à l'écran : on compare le texte, ligne par ligne.
            let l = String(decoding: tout.filter { $0 != 13 }, as: UTF8.self).split(separator: "\n")
            XCTAssertEqual(l.count, 400_000); XCTAssertNil(l.indices.first { l[$0] != String($0 + 1) }); XCTAssertEqual(n, tout.count)
        }
        let fin = expectation(description: "arrêté"), q = try Pseudo(dossier: D, commande: "sleep 60 & sleep 60", colonnes: 80, lignes: 24, recu: { _ in }, fini: { XCTAssertGreaterThan($0, 128); fin.fulfill() }); q.arreter(); wait(for: [fin], timeout: 10)
    }
    func testCommandes() { XCTAssertTrue(Machine.commandeSure("npm test")); for c in ["", " ", "a\u{202E}b", "a\u{0}", "a\u{1B}[2J"] { XCTAssertFalse(Machine.commandeSure(c)) } }
}
#endif
