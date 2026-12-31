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
        XCTAssertThrowsError(try Machine.signer(D, "Léa", "pas une adresse")); try Machine.signer(D, "Léa \"L\" Été", "lea@exemple.fr"); XCTAssertEqual(try Machine.git(D, ["config", "user.name"]), "Léa \"L\" Été\n"); XCTAssertEqual(try Machine.git(D, ["config", "user.email"]), "lea@exemple.fr\n")
        XCTAssertEqual(try Machine.etatGit(D).fichiers.count, 3); try Machine.version(D, "Début"); XCTAssertEqual(try Machine.etatGit(D).fichiers, []); XCTAssertEqual(Array(try Machine.git(D, ["log", "-1", "--format=%s"]).unicodeScalars), Array("D\u{e9}but\n".unicodeScalars))
        try "neuf".write(toFile: D + "/README.md", atomically: true, encoding: .utf8); XCTAssertEqual(try Machine.etatGit(D).fichiers, [.init(e: "M", p: "README.md")]); XCTAssertEqual(try Machine.base(D, "README.md"), "# Boutique\n"); XCTAssertNil(try Machine.base(D, "absent"))
        try Machine.branche(D, "essai", neuve: true); XCTAssertEqual(try Machine.etatGit(D).branche, "essai"); XCTAssertEqual(code { try Machine.branche(D, "--x", neuve: false) }, "nom")
        XCTAssertEqual(try Machine.etatGit(D + "/src").fichiers, [])
    }
    private func depot() throws { for a in [["init", "-q", "-b", "main"], ["config", "user.name", "Essai"], ["config", "user.email", "essai@exemple.fr"], ["config", "commit.gpgsign", "false"]] { try Machine.git(D, a) }; try FileManager.default.removeItem(atPath: D + "/dehors"); try Machine.version(D, "Début") }
    func testPointsDeRetour() throws {
        try XCTSkipIf(Machine.git == nil, "pas de Git ici"); XCTAssertNil(try Machine.point(D)); try depot()
        let ecrire = { (p: String, t: String) in try t.write(toFile: self.D + "/" + p, atomically: true, encoding: .utf8) }
        try ecrire("README.md", "deux"); try ecrire("[id].js", "a"); let n = try XCTUnwrap(try Machine.point(D)); XCTAssertEqual(try Machine.pointVoir(D, n), [])
        try ecrire("README.md", "trois"); try ecrire("neuf.txt", "x"); try FileManager.default.removeItem(atPath: D + "/[id].js")
        XCTAssertEqual(Set(try Machine.pointVoir(D, n)), [.init(e: "M", p: "README.md"), .init(e: "D", p: "neuf.txt"), .init(e: "A", p: "[id].js")])
        let avant = try Machine.pointVa(D, n); XCTAssertEqual(try Machine.lire(D, ["README.md", "neuf.txt", "[id].js"]).map(\.h), ["deux", nil, "a"])
        _ = try Machine.pointVa(D, avant); XCTAssertEqual(try Machine.lire(D, ["README.md", "neuf.txt", "[id].js"]).map(\.h), ["trois", "x", nil])
        // Rien ne se voit dans l'histoire de la personne, et un dossier du dépôt ne touche pas aux autres.
        XCTAssertEqual(try Machine.git(D, ["log", "--oneline"]).split(separator: "\n").count, 1); XCTAssertEqual(code { _ = try Machine.pointVa(D, "--help") }, "point")
        let m = try XCTUnwrap(try Machine.point(D + "/src")); try ecrire("src/prix.js", "1"); try ecrire("README.md", "quatre"); XCTAssertEqual(try Machine.pointVoir(D + "/src", m), [.init(e: "M", p: "prix.js")])
        _ = try Machine.pointVa(D + "/src", m); XCTAssertEqual(try Machine.lire(D, ["README.md", "src/prix.js"]).map(\.h), ["quatre", "prix\r\n"])
    }
    func testCopies() throws {
        try XCTSkipIf(Machine.git == nil, "pas de Git ici"); try depot(); try "CLE=1".write(toFile: D + "/.env", atomically: true, encoding: .utf8)
        let c = try Machine.copieNeuve(D, "bob/essai", .init(distant: true, vite: true)); defer { try? FileManager.default.removeItem(atPath: c) }; XCTAssertTrue(c.hasSuffix("-bob-essai"), c); XCTAssertEqual(try Machine.copies(D).map(\.branche), ["main", "bob/essai"]); XCTAssertEqual(try Machine.lire(c, [".env"])[0].h, "CLE=1")
        XCTAssertEqual(code { _ = try Machine.copieNeuve(D, "bob/essai") }, "existe"); XCTAssertEqual(code { _ = try Machine.copieNeuve(D, "../x") }, "nom"); XCTAssertEqual(code { try Machine.copieRetire(D, D) }, "absent")
        try "x".write(toFile: c + "/README.md", atomically: true, encoding: .utf8); XCTAssertEqual(code { try Machine.copieRetire(D, c) }, "git"); try Machine.git(c, ["checkout", "-q", "--", "."]); try FileManager.default.removeItem(atPath: c + "/.env"); XCTAssertTrue(try Machine.copieEtat(D, c).fusion); try Machine.copieRetire(D, c); XCTAssertEqual(try Machine.copies(D).count, 1)
        let ou = D + "-copies"; defer { try? FileManager.default.removeItem(atPath: ou) }; let q = try Machine.copieNeuve(D, "seule", .init(ou: ou)); XCTAssertTrue(q.contains("-copies/"), q); XCTAssertNil(try Machine.lire(q, [".env"])[0].h); try "y".write(toFile: q + "/neuf.txt", atomically: true, encoding: .utf8); XCTAssertTrue(try Machine.copieEtat(D, q).sale); XCTAssertEqual(code { _ = try Machine.copieEtat(D, D) }, "absent")
    }
    func testGitHub() throws {
        for (u, d) in [("https://github.com/a/b.git", "a/b"), ("git@github.com:a/b.c.git", "a/b.c"), ("https://x@github.com/a/b/", "a/b"), ("https://gitlab.com/a/b", nil), ("https://github.com.mechant.fr/a/b", nil)] as [(String, String?)] { XCTAssertEqual(Machine.depotDe(u), d, u) }
        XCTAssertEqual(code { _ = try Machine.cloner("--upload-pack=x", D, cle: nil) }, "chemin")
        try XCTSkipIf(Machine.git == nil, "pas de Git ici"); try depot(); let d = D + "-distant"; defer { try? FileManager.default.removeItem(atPath: d) }
        try Machine.git(D, ["init", "-q", "--bare", d]); try Machine.git(D, ["remote", "add", "origin", d]); XCTAssertNil(try Machine.origine(D)); XCTAssertEqual(try Machine.pousser(D, cle: "secret"), "main")
        XCTAssertFalse(try Machine.git(D, ["config", "--list"]).contains("extraheader")); try Machine.tirer(D, cle: nil)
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
