import XCTest
@testable import Atelier

final class ThemesTests: XCTestCase {
    /// Ce que docs/js/themes.js calcule, thème par thème : sombre ou clair, contraste, puis les couleurs à la suite.
    private let web = """
    graphite 0 60 2121212121213030301717173a3a3a474747d6d6d6a8a8a8ffffff0000008ab8ffffa8a08be8b31b4a305a20248ab8ff9fd8a8a8a8a8f0b98a8ab8ff9fd8a8
    graphite 0 100 2121212121213030301717173a3a3a474747ffffffd2d2d2ffffff0000008ab8ffffa8a08be8b31b4a305a20248ab8ff9fd8a8d2d2d2f0b98a8ab8ff9fd8a8
    graphite 0 160 2121212121213030301717173a3a3a474747fffffffdfdfdffffff0000008ab8ffffa8a08be8b31b4a305a20248ab8ff9fd8a8fdfdfdf0b98a8ab8ff9fd8a8
    graphite 1 60 ffffffffffffececeaf4f4f2dededbd2d2ce2929296a6a691f1f1effffff2438c4a3160f0b5c33d3f1dcfbd9d52438c40b5c406a6a698a40002438c40b5c40
    graphite 1 100 ffffffffffffececeaf4f4f2dededbd2d2ce0000003b3b391f1f1effffff2438c4a3160f0b5c33d3f1dcfbd9d52438c40b5c403b3b398a40002438c40b5c40
    graphite 1 160 ffffffffffffececeaf4f4f2dededbd2d2ce0000000202021f1f1effffff2438c4a3160f0b5c33d3f1dcfbd9d52438c40b5c400202028a40002438c40b5c40
    encre 0 60 1111111111112626261e1e1e3131313d3d3dd6d6d6a1a1a1ffffff0000008ab8ffffa8a08be8b31b4a305a20248ab8ff9fd8a8a1a1a1f0b98a8ab8ff9fd8a8
    encre 0 100 1111111111112626261e1e1e3131313d3d3dffffffcfcfcfffffff0000008ab8ffffa8a08be8b31b4a305a20248ab8ff9fd8a8cfcfcff0b98a8ab8ff9fd8a8
    encre 0 160 1111111111112626261e1e1e3131313d3d3dfffffffdfdfdffffff0000008ab8ffffa8a08be8b31b4a305a20248ab8ff9fd8a8fdfdfdf0b98a8ab8ff9fd8a8
    encre 1 60 ffffffffffffefefedebebe8dcdcd9d0d0cc2929296a6a691f1f1effffff2438c4a3160f0b5c33d3f1dcfbd9d52438c40b5c406a6a698a40002438c40b5c40
    encre 1 100 ffffffffffffefefedebebe8dcdcd9d0d0cc0000003b3b391f1f1effffff2438c4a3160f0b5c33d3f1dcfbd9d52438c40b5c403b3b398a40002438c40b5c40
    encre 1 160 ffffffffffffefefedebebe8dcdcd9d0d0cc0000000202021f1f1effffff2438c4a3160f0b5c33d3f1dcfbd9d52438c40b5c400202028a40002438c40b5c40
    ardoise 0 60 161b22161b22262e390d1117323d4c3b4757d6d6d6a3abb32f60bdffffff79b8ffffa8a08be8b31b4a305a202479b8ffa5d6ffa3abb3ffab7079b8ffa5d6ff
    ardoise 0 100 161b22161b22262e390d1117323d4c3b4757ffffffd0d8e12f60bdffffff79b8ffffa8a08be8b31b4a305a202479b8ffa5d6ffd0d8e1ffab7079b8ffa5d6ff
    ardoise 0 160 161b22161b22262e390d1117323d4c3b4757fffffffdfdfe2f60bdffffff79b8ffffa8a08be8b31b4a305a202479b8ffa5d6fffdfdfeffab7079b8ffa5d6ff
    ardoise 1 60 ffffffffffffe4ebf4eef3f9d3deecc5d3e5292929646c762553a8ffffff1a4cb0a3160f0b5c33d3f1dcfbd9d51a4cb00b5563646c768a40001a4cb00b5563
    ardoise 1 100 ffffffffffffe4ebf4eef3f9d3deecc5d3e5000000333e4b2553a8ffffff1a4cb0a3160f0b5c33d3f1dcfbd9d51a4cb00b5563333e4b8a40001a4cb00b5563
    ardoise 1 160 ffffffffffffe4ebf4eef3f9d3deecc5d3e50000000202032553a8ffffff1a4cb0a3160f0b5c33d3f1dcfbd9d51a4cb00b55630202038a40001a4cb00b5563
    sable 0 60 2626242626243837341b1a1945433e4a4741d6d6d6afada44c5fb4ffffffb3bfffffa8a08be8b31b4a305a2024b3bfffb7d49aafada4eec08ab3bfffb7d49a
    sable 0 100 2626242626243837341b1a1945433e4a4741ffffffdad7cd4c5fb4ffffffb3bfffffa8a08be8b31b4a305a2024b3bfffb7d49adad7cdeec08ab3bfffb7d49a
    sable 0 160 2626242626243837341b1a1945433e4a4741fffffffefdfd4c5fb4ffffffb3bfffffa8a08be8b31b4a305a2024b3bfffb7d49afefdfdeec08ab3bfffb7d49a
    sable 1 60 fdfcf9fdfcf9ebe7dcf3f0e8ddd8cad0cabb2929296c696243529fffffff3342b4a3160f0b5c33d3f1dcfbd9d53342b43f5a166c69628a40003342b43f5a16
    sable 1 100 fdfcf9fdfcf9ebe7dcf3f0e8ddd8cad0cabb0000003e3a3243529fffffff3342b4a3160f0b5c33d3f1dcfbd9d53342b43f5a163e3a328a40003342b43f5a16
    sable 1 160 fdfcf9fdfcf9ebe7dcf3f0e8ddd8cad0cabb00000002020243529fffffff3342b4a3160f0b5c33d3f1dcfbd9d53342b43f5a160202028a40003342b43f5a16
    bleu 0 60 0709180b0f28111636050714171e4a1b2355d6d6d6a3aad3606ec7ffffffa8b4ffffa8a08be8b31b4a305a20248090ffb8e5ffa9aed1cfb8ffa8b4ff8fcdff
    bleu 0 100 0709180b0f28111636050714171e4a1b2355ffffffc4c9e3606ec7ffffffa8b4ffffa8a08be8b31b4a305a20248090ffb8e5ffa9aed1cfb8ffa8b4ff8fcdff
    bleu 0 160 0709180b0f28111636050714171e4a1b2355fffffff1f2f8606ec7ffffffa8b4ffffa8a08be8b31b4a305a20248090ffb8e5ffa9aed1cfb8ffa8b4ff8fcdff
    bleu 1 60 f4f5fbfbfbfee5e7f5e9ebf7d2d7f4c2c8f029292943486f112ad0ffffff1225a1a3160f0b5c33d3f1dcfbd9d50f24b3823e1745495e651da51225a11c6d9c
    bleu 1 100 f4f5fbfbfbfee5e7f5e9ebf7d2d7f4c2c8f0000000323653112ad0ffffff1225a1a3160f0b5c33d3f1dcfbd9d50f24b3823e1745495e651da51225a11c6d9c
    bleu 1 160 f4f5fbfbfbfee5e7f5e9ebf7d2d7f4c2c8f0000000181b29112ad0ffffff1225a1a3160f0b5c33d3f1dcfbd9d50f24b3823e1745495e651da51225a11c6d9c
    ocean 0 60 0712180b1e28112a36050f1417394a1b4255d6d6d6a3c3d3387c9fffffffa8e2ffffa8a08be8b31b4a305a202480d4ffb8fff3a9c3d1b8c6ffa8e2ff8ffff6
    ocean 0 100 0712180b1e28112a36050f1417394a1b4255ffffffc4d9e3387c9fffffffa8e2ffffa8a08be8b31b4a305a202480d4ffb8fff3a9c3d1b8c6ffa8e2ff8ffff6
    ocean 0 160 0712180b1e28112a36050f1417394a1b4255fffffff1f6f8387c9fffffffa8e2ffffa8a08be8b31b4a305a202480d4ffb8fff3a9c3d1b8c6ffa8e2ff8ffff6
    ocean 1 60 f4f8fbfbfdfee5f0f5e9f2f7d2e9f4c2e0f029292943606f0f7cb3ffffff0f5e85a3160f0b5c33d3f1dcfbd9d50f7cb382172945565e1d1da50f5e851c9c87
    ocean 1 100 f4f8fbfbfdfee5f0f5e9f2f7d2e9f4c2e0f00000003248530f7cb3ffffff0f5e85a3160f0b5c33d3f1dcfbd9d50f7cb382172945565e1d1da50f5e851c9c87
    ocean 1 160 f4f8fbfbfdfee5f0f5e9f2f7d2e9f4c2e0f00000001823290f7cb3ffffff0f5e85a3160f0b5c33d3f1dcfbd9d50f7cb382172945565e1d1da50f5e851c9c87
    foret 0 60 07180f0b281a11362405140d16462e1a5136d6d6d6a3d3bb2e8459ffffffa8ffd4ffa8a08be8b31b4a305a202480ffbfb8ffb8a9d1bdb8fffda8ffd48fff98
    foret 0 100 07180f0b281a11362405140d16462e1a5136ffffffc4e3d42e8459ffffffa8ffd4ffa8a08be8b31b4a305a202480ffbfb8ffb8a9d1bdb8fffda8ffd48fff98
    foret 0 160 07180f0b281a11362405140d16462e1a5136fffffff1f8f52e8459ffffffa8ffd4ffa8a08be8b31b4a305a202480ffbfb8ffb8a9d1bdb8fffda8ffd48fff98
    foret 1 60 f4fbf7fbfefce5f5ede9f7f0d2f4e3c2f0d9292929436f590b8447ffffff0a5730a3160f0b5c33d3f1dcfbd9d50fb361821782455e521d8ea50a57301c9c1c
    foret 1 100 f4fbf7fbfefce5f5ede9f7f0d2f4e3c2f0d90000003253420b8447ffffff0a5730a3160f0b5c33d3f1dcfbd9d50fb361821782455e521d8ea50a57301c9c1c
    foret 1 160 f4fbf7fbfefce5f5ede9f7f0d2f4e3c2f0d90000001829210b8447ffffff0a5730a3160f0b5c33d3f1dcfbd9d50fb361821782455e521d8ea50a57301c9c1c
    braise 0 60 180c0728140b361c11140a054a2617552c1bd6d6d6d3b2a3ae5f3dffffffffc2a8ffa8a08be8b31b4a305a2024ffa680ffb8c6d1b5a9ffeeb8ffc2a8ff8f9c
    braise 0 100 180c0728140b361c11140a054a2617552c1bffffffe3cec4ae5f3dffffffffc2a8ffa8a08be8b31b4a305a2024ffa680ffb8c6d1b5a9ffeeb8ffc2a8ff8f9c
    braise 0 160 180c0728140b361c11140a054a2617552c1bfffffff8f3f1ae5f3dffffffffc2a8ffa8a08be8b31b4a305a2024ffa680ffb8c6d1b5a9ffeeb8ffc2a8ff8f9c
    braise 1 60 fbf6f4fefcfbf5eae5f7ede9f4dcd2f0d0c22929296f5043cb4810ffffff9c3b11a3160f0b5c33d3f1dcfbd9d5b3400f17826d5e4d45a5a01d9c3b119c1c35
    braise 1 100 fbf6f4fefcfbf5eae5f7ede9f4dcd2f0d0c2000000533c32cb4810ffffff9c3b11a3160f0b5c33d3f1dcfbd9d5b3400f17826d5e4d45a5a01d9c3b119c1c35
    braise 1 160 fbf6f4fefcfbf5eae5f7ede9f4dcd2f0d0c2000000291d18cb4810ffffff9c3b11a3160f0b5c33d3f1dcfbd9d5b3400f17826d5e4d45a5a01d9c3b119c1c35
    iris 0 60 1107181c0b282711360e051435174a3d1b55d6d6d6bfa3d39555c3ffffffdba8ffffa8a08be8b31b4a305a2024ca80ffbeb8ffc0a9d1ffb8fbdba8ffa28fff
    iris 0 100 1107181c0b282711360e051435174a3d1b55ffffffd6c4e39555c3ffffffdba8ffffa8a08be8b31b4a305a2024ca80ffbeb8ffc0a9d1ffb8fbdba8ffa28fff
    iris 0 160 1107181c0b282711360e051435174a3d1b55fffffff5f1f89555c3ffffffdba8ffffa8a08be8b31b4a305a2024ca80ffbeb8ffc0a9d1ffb8fbdba8ffa28fff
    iris 1 60 f8f4fbfdfbfeeee5f5f1e9f7e6d2f4ddc2f02929295c436f8011d0ffffff6512a1a3160f0b5c33d3f1dcfbd9d56f0fb379821754455ea51d836512a1261c9c
    iris 1 100 f8f4fbfdfbfeeee5f5f1e9f7e6d2f4ddc2f00000004532538011d0ffffff6512a1a3160f0b5c33d3f1dcfbd9d56f0fb379821754455ea51d836512a1261c9c
    iris 1 160 f8f4fbfdfbfeeee5f5f1e9f7e6d2f4ddc2f00000002218298011d0ffffff6512a1a3160f0b5c33d3f1dcfbd9d56f0fb379821754455ea51d836512a1261c9c
    """

    func testMemesCouleursQueLeWeb() {
        var n = 0
        for l in web.split(separator: "\n") {
            let m = l.split(separator: " ").map(String.init), t = Teintes(Couleurs(m[0], m[1] == "1" ? .clair : .sombre, contraste: Double(m[2])!))
            let c = [t.fond, t.carte, t.champ, t.cote, t.choisi, t.survol, t.encre, t.doux, t.action, t.surAction, t.vif, t.rouge, t.vert, t.plus, t.moins, t.mot, t.texte, t.note, t.nombre, t.geste, t.type]
            XCTAssertEqual(c.map { String(format: "%06x", $0) }.joined(), m[3], "\(m[0]) \(m[1]) \(m[2])"); n += 1
        }
        XCTAssertEqual(n, 54)
    }
    func testTeinteEtSysteme() {
        XCTAssertEqual(Teintes.teinte(0x808080), 232); XCTAssertEqual(Teintes.teinte(0x00ff00), 120); XCTAssertEqual(Teintes.teinte(0x4D68FF), 231)
        XCTAssertTrue(Teintes(Couleurs("graphite", .systeme), systemeClair: true).clair); XCTAssertFalse(Teintes(Couleurs("graphite", .systeme)).clair)
        for (id, _) in Teintes.themes { for j in [Couleurs.Jeu.sombre, .clair] { let t = Teintes(Couleurs(id, j)); XCTAssertGreaterThan(Teintes.ecart(t.encre, t.fond), 7, id); XCTAssertGreaterThan(Teintes.ecart(t.surAction, t.action), 4.5, id) } }
    }
}
