import XCTest
@testable import Atelier

final class CouleursTests: XCTestCase {
    /// Thème, jeu, couleur de la personne, puis Couleurs.toutes. Fait par tests/themes-mac.test.mjs à partir de docs/js/themes.js.
    private let attendu = """
    - sombre - 212121ff 212121ff 303030ff 171717ff 3a3a3aff 3a3a3aff 474747ff ffffffff d2d2d2ff ffffff1a ffffffff 000000ff 8ab8ffff ffa8a0ff 8be8b3ff 173f2aff 522124ff 8ab8ffff 9fd8a8ff d2d2d2ff f0b98aff 8ab8ffff 9fd8a8ff
    - clair - ffffffff ffffffff ececeaff f4f4f2ff dededbff dededbff d2d2ceff 000000ff 3b3b39ff 0000001a 1f1f1eff ffffffff 2438c4ff a3160fff 0b5c33ff d3f1dcff fbd9d5ff 2438c4ff 0b5c40ff 3b3b39ff 8a4000ff 2438c4ff 0b5c40ff
    ardoise sombre - 161b22ff 161b22ff 262e39ff 0d1117ff 323d4cff 323d4cff 3b4757ff ffffffff d0d8e1ff ffffff1a 2f60bdff ffffffff 79b8ffff ffa8a0ff 8be8b3ff 173f2aff 522124ff 79b8ffff a5d6ffff d0d8e1ff ffab70ff 79b8ffff a5d6ffff
    ardoise clair - ffffffff ffffffff e4ebf4ff eef3f9ff d3deecff d3deecff c5d3e5ff 000000ff 333e4bff 0000001a 2553a8ff ffffffff 1a4cb0ff a3160fff 0b5c33ff d3f1dcff fbd9d5ff 1a4cb0ff 0b5563ff 333e4bff 8a4000ff 1a4cb0ff 0b5563ff
    sable sombre - 262624ff 262624ff 383734ff 1b1a19ff 45433eff 45433eff 4a4741ff ffffffff dad7cdff ffffff1a 4c5fb4ff ffffffff b3bfffff ffa8a0ff 8be8b3ff 173f2aff 522124ff b3bfffff b7d49aff dad7cdff eec08aff b3bfffff b7d49aff
    sable clair - fdfcf9ff fdfcf9ff ebe7dcff f3f0e8ff ddd8caff ddd8caff d0cabbff 000000ff 3e3a32ff 0000001a 43529fff ffffffff 3342b4ff a3160fff 0b5c33ff d3f1dcff fbd9d5ff 3342b4ff 3f5a16ff 3e3a32ff 8a4000ff 3342b4ff 3f5a16ff
    clair sombre - 212121ff 212121ff 303030ff 171717ff 3a3a3aff 3a3a3aff 474747ff ffffffff d2d2d2ff ffffff1a ffffffff 000000ff 8ab8ffff ffa8a0ff 8be8b3ff 173f2aff 522124ff 8ab8ffff 9fd8a8ff d2d2d2ff f0b98aff 8ab8ffff 9fd8a8ff
    clair clair - ffffffff ffffffff ececeaff f4f4f2ff dededbff dededbff d2d2ceff 000000ff 3b3b39ff 0000001a 1f1f1eff ffffffff 2438c4ff a3160fff 0b5c33ff d3f1dcff fbd9d5ff 2438c4ff 0b5c40ff 3b3b39ff 8a4000ff 2438c4ff 0b5c40ff
    bleu sombre - 070918ff 0b0f28ff 111636ff 050714ff 171e4aff 151c47ff 1b2355ff ffffffff c4c9e3ff 606ec73d 606ec7ff ffffffff a8b4ffff ffa8a0ff 8be8b3ff 173f2aff 522124ff 8090ffff b8e5ffff a9aed1ff cfb8ffff a8b4ffff 8fcdffff
    bleu clair - f4f5fbff fbfbfeff e5e7f5ff e9ebf7ff d2d7f4ff d4d8f7ff c2c8f0ff 000000ff 323653ff 112ad040 112ad0ff ffffffff 1225a1ff a3160fff 0b5c33ff d3f1dcff fbd9d5ff 0f24b3ff 823e17ff 45495eff 651da5ff 1225a1ff 1c6d9cff
    ocean sombre - 071218ff 0b1e28ff 112a36ff 050f14ff 17394aff 153647ff 1b4255ff ffffffff c4d9e3ff 387c9f3d 387c9fff ffffffff a8e2ffff ffa8a0ff 8be8b3ff 173f2aff 522124ff 80d4ffff b8fff3ff a9c3d1ff b8c6ffff a8e2ffff 8ffff6ff
    ocean clair - f4f8fbff fbfdfeff e5f0f5ff e9f2f7ff d2e9f4ff d4ebf7ff c2e0f0ff 000000ff 324853ff 0f7cb340 0f7cb3ff ffffffff 0f5e85ff a3160fff 0b5c33ff d3f1dcff fbd9d5ff 0f7cb3ff 821729ff 45565eff 1d1da5ff 0f5e85ff 1c9c87ff
    foret sombre - 07180fff 0b281aff 113624ff 05140dff 16462eff 15472eff 1a5136ff ffffffff c4e3d4ff 2e84593d 2e8459ff ffffffff a8ffd4ff ffa8a0ff 8be8b3ff 173f2aff 522124ff 80ffbfff b8ffb8ff a9d1bdff b8fffdff a8ffd4ff 8fff98ff
    foret clair - f4fbf7ff fbfefcff e5f5edff e9f7f0ff d2f4e3ff d4f7e6ff c2f0d9ff 000000ff 325342ff 0b844740 0b8447ff ffffffff 0a5730ff a3160fff 0b5c33ff d3f1dcff fbd9d5ff 0fb361ff 821782ff 455e52ff 1d8ea5ff 0a5730ff 1c9c1cff
    braise sombre - 180c07ff 28140bff 361c11ff 140a05ff 4a2617ff 472415ff 552c1bff ffffffff e3cec4ff ae5f3d3d ae5f3dff ffffffff ffc2a8ff ffa8a0ff 8be8b3ff 173f2aff 522124ff ffa680ff ffb8c6ff d1b5a9ff ffeeb8ff ffc2a8ff ff8f9cff
    braise clair - fbf6f4ff fefcfbff f5eae5ff f7ede9ff f4dcd2ff f7ded4ff f0d0c2ff 000000ff 533c32ff cb481040 cb4810ff ffffffff 9c3b11ff a3160fff 0b5c33ff d3f1dcff fbd9d5ff b3400fff 17826dff 5e4d45ff a5a01dff 9c3b11ff 9c1c35ff
    iris sombre - 110718ff 1c0b28ff 271136ff 0e0514ff 35174aff 321547ff 3d1b55ff ffffffff d6c4e3ff 9555c33d 9555c3ff ffffffff dba8ffff ffa8a0ff 8be8b3ff 173f2aff 522124ff ca80ffff beb8ffff c0a9d1ff ffb8fbff dba8ffff a28fffff
    iris clair - f8f4fbff fdfbfeff eee5f5ff f1e9f7ff e6d2f4ff e8d4f7ff ddc2f0ff 000000ff 453253ff 8011d040 8011d0ff ffffffff 6512a1ff a3160fff 0b5c33ff d3f1dcff fbd9d5ff 6f0fb3ff 798217ff 54455eff a51d83ff 6512a1ff 261c9cff
    perso sombre #c2410c 180c07ff 28130bff 361c11ff 140a05ff 4a2617ff 472315ff 552b1bff ffffffff e3cdc4ff ae5d3d3d ae5d3dff ffffffff ffc1a8ff ffa8a0ff 8be8b3ff 173f2aff 522124ff ffa480ff ffb8c7ff d1b4a9ff ffedb8ff ffc1a8ff ff8f9eff
    perso clair #c2410c fbf6f4ff fefcfbff f5eae5ff f7ede9ff f4dcd2ff f7ded4ff f0cfc2ff 000000ff 533b32ff cb451040 cb4510ff ffffffff 9c3911ff a3160fff 0b5c33ff d3f1dcff fbd9d5ff b33d0fff 17826bff 5e4c45ff a59e1dff 9c3911ff 9c1c37ff
    perso sombre #7a7a7a 070918ff 0b0f28ff 111636ff 050714ff 171e4aff 151c47ff 1b2355ff ffffffff c4c9e3ff 606ec73d 606ec7ff ffffffff a8b4ffff ffa8a0ff 8be8b3ff 173f2aff 522124ff 8090ffff b8e5ffff a9aed1ff cfb8ffff a8b4ffff 8fcdffff
    perso clair #7a7a7a f4f5fbff fbfbfeff e5e7f5ff e9ebf7ff d2d7f4ff d4d8f7ff c2c8f0ff 000000ff 323653ff 112ad040 112ad0ff ffffffff 1225a1ff a3160fff 0b5c33ff d3f1dcff fbd9d5ff 0f24b3ff 823e17ff 45495eff 651da5ff 1225a1ff 1c6d9cff
    """

    func testMemesCouleursQueLeWeb() {
        let lignes = attendu.split(separator: "\n"); XCTAssertGreaterThan(lignes.count, 20)
        for l in lignes {
            let m = l.split(separator: " ").map(String.init), c = ThemeCode.couleurs(m[0] == "-" ? "" : m[0], clair: m[1] == "clair", couleur: m[2] == "-" ? nil : m[2])
            XCTAssertEqual(c.toutes.map { String(format: "%08x", $0) }, Array(m.dropFirst(3)), "\(m[0]) \(m[1])")
        }
    }
    func testTextesLisibles() {
        for k in ThemeCode.cles { for clair in [false, true] {
            let c = ThemeCode.couleurs(k, clair: clair)
            for f in [c.fond, c.carte, c.champ, c.cote, c.choisi, c.pastille, c.survol] { XCTAssertGreaterThan(ThemeCode.ecart(c.encre, f), 7, k); XCTAssertGreaterThan(ThemeCode.ecart(c.doux, f), 4.5, k) }
            XCTAssertGreaterThan(ThemeCode.ecart(c.surAction, c.action), 4.5, k)
        } }
    }
    func testClairOuSombre() {
        XCTAssertFalse(ThemeCode.clair(nil, jeu: nil, systemeClair: true)); XCTAssertTrue(ThemeCode.clair("clair", jeu: nil, systemeClair: false)); XCTAssertTrue(ThemeCode.clair("iris", jeu: "clair", systemeClair: false))
        XCTAssertTrue(ThemeCode.clair("", jeu: "sys", systemeClair: true)); XCTAssertFalse(ThemeCode.clair("", jeu: "sys", systemeClair: false))
        XCTAssertEqual(ThemeCode.teinte("pas une couleur"), 232); XCTAssertEqual(ThemeCode.teinte("#808080"), 232); XCTAssertEqual(ThemeCode.teinte("#FF0000"), 0)
    }
}
