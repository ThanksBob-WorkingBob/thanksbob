import XCTest
@testable import Atelier

/// Chaque texte se lit sur son fond : 4,5 pour 1, 3 pour un signe, dans tous les thèmes. Même essai que tests/couleurs.test.mjs.
final class SensTests: XCTestCase {
    func testContrastes() {
        for (id, _) in Teintes.themes { for j in [Couleurs.Jeu.sombre, .clair] {
            let t = Teintes(Couleurs(id, j)); func vu(_ a: UInt32, _ b: UInt32, _ dit: String, _ min: Double = 4.5) { XCTAssertGreaterThanOrEqual(Teintes.ecart(a, b), min, "\(id) \(j) : \(dit)") }
            vu(0xffffff, t.agit, "le bouton à presser"); vu(0xffffff, t[.garde], "garder"); vu(0xffffff, t[.refus], "refuser"); vu(0xffffff, t[.allume], "allumé", 3)
            vu(t.encre, t[.accord], "accord"); vu(t.encre, t[.accordCode], "commande"); vu(t[.accordTexte], t[.accord], "accord, second"); vu(t[.accordSigne], t[.accord], "accord, signe", 3); vu(t[.effaceTexte], t[.efface], "efface")
            for f in [t.fond, t.cote, t.champ] { for s in [Sens.vert, .rouge, .orange] { vu(t[s], f, s.rawValue) }; for s in [Sens.violet, .pointOrange, .pointVert, .pointRouge] { vu(t[s], f, s.rawValue, 3) }; vu(t[.lueur], f, "lueur") }
            vu(t[.surTrouve], t[.trouve], "trouvé"); vu(t[.autoTexte], t[.auto], "accès auto"); vu(t[.completTexte], t[.complet], "accès complet"); vu(t[.skillTexte], t[.skill], "skill"); vu(t[.fichierTexte], t[.fichier], "fichier")
        } }
    }
    /// Les mêmes couleurs que le web, lues dans sa feuille de style quand elle est là.
    func testMemesCouleursQueLeWeb() throws {
        let u = URL(filePath: #filePath).deletingLastPathComponent().appending(path: "../../../../docs/couleurs.css"); guard let css = try? String(contentsOf: u, encoding: .utf8) else { throw XCTSkip("sans la page") }
        let noms: [(String, Sens)] = [("vert", .vert), ("rouge", .rouge), ("orange", .orange), ("acc-f", .accord), ("acc-t", .accordTexte), ("acc-c", .accordCode), ("acc-s", .accordSigne), ("eff-f", .efface), ("eff-t", .effaceTexte), ("garde", .garde), ("refus", .refus), ("suit", .allume), ("trouve", .trouve), ("auto-f", .auto), ("auto-t", .autoTexte), ("tout-f", .complet), ("tout-t", .completTexte), ("sk-f", .skill), ("sk-t", .skillTexte), ("fic-f", .fichier), ("fic-t", .fichierTexte)]
        for (n, s) in noms { let c = String(format: "#%06x", s.valeur(clair: true)), d = String(format: "#%06x", s.valeur(clair: false)); XCTAssertTrue(css.contains("--\(n):light-dark(\(c),\(d))") || c == d && css.contains("--\(n):\(c)"), n) }
    }
}
