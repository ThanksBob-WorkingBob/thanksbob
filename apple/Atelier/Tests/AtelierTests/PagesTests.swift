import XCTest
@testable import Atelier

final class PagesTests: XCTestCase {
    func testBarre() {
        XCTAssertEqual(Pages.recherche("météo à Lyon", moteur: "qwant"), "https://www.qwant.com/?q=m%C3%A9t%C3%A9o%20%C3%A0%20Lyon"); XCTAssertEqual(Pages.recherche("swift", moteur: nil), "https://duckduckgo.com/?q=swift")
        for a in ["3000", "localhost:3000/a", "exemple.fr", "exemple.fr/page?a=1", "https://exemple.fr", "127.0.0.1:80", "javascript:alert(1)", " "] { XCTAssertNil(Pages.recherche(a, moteur: nil), a) }
        XCTAssertEqual(Pages.profils("Travail, perso,, travail ,\"Été\""), ["Travail", "perso", "Été"]); XCTAssertEqual(Pages.numero("Été"), Pages.numero("ete")); XCTAssertNotEqual(Pages.numero("a"), Pages.numero("b"))
    }
    func testVif() {
        XCTAssertEqual(Pages.serveur("  ➜  Local:   http://0.0.0.0:5173/\n prêt"), "http://localhost:5173/"); XCTAssertNil(Pages.serveur("https://exemple.fr:3000/"))
        XCTAssertEqual(Pages.aMontrer("style.css", ["index.html", "a.html", "style.css"], scripts: []), "index.html"); XCTAssertEqual(Pages.aMontrer("a.html", ["index.html", "a.html"], scripts: ["npm run build"]), "a.html")
        XCTAssertNil(Pages.aMontrer("a.html", ["a.html"], scripts: ["npm run dev"])); XCTAssertNil(Pages.aMontrer("main.py", ["index.html"], scripts: []))
        XCTAssertTrue(Pages.permis("www.Exemple.fr", "autre.fr, exemple.fr") && !Pages.permis("mechant-exemple.fr", "exemple.fr") && !Pages.permis("a.fr", nil))
    }
}
