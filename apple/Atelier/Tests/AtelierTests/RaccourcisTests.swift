import XCTest
@testable import Atelier

final class RaccourcisTests: XCTestCase {
    func testTouches() {
        XCTAssertEqual(Touches.ecrit("ctrl+alt+shift+arrowup"), "⌘ ⌥ ⇧ ↑"); XCTAssertEqual(Touches.morceaux("ctrl++"), ["ctrl", "+"]); XCTAssertTrue(Touches.possible("shift+f6") && Touches.possible("alt+m") && !Touches.possible("k") && !Touches.possible("shift+k"))
        XCTAssertTrue(Touches.vaut("sansterm", terminal: false, navigateur: false, discussion: false) && !Touches.vaut("term", terminal: false, navigateur: true, discussion: true) && Touches.vaut(nil, terminal: true, navigateur: false, discussion: false))
        XCTAssertEqual(VSCode.touche("cmd+shift+P"), "ctrl+shift+p"); XCTAssertEqual(VSCode.touche("cmd+k cmd+s"), ""); XCTAssertEqual(VSCode.touche("cmd+c"), ""); XCTAssertEqual(VSCode.touche("shift+a"), ""); XCTAssertEqual(VSCode.touche("alt+up"), "alt+arrowup")
    }
    func testVSCode() throws {
        let m = NSTemporaryDirectory() + "vs-" + UUID().uuidString, u = m + "/Library/Application Support/Cursor/User", x = m + "/.cursor/extensions/un.theme"; defer { try? FileManager.default.removeItem(atPath: m) }
        for d in [u, x] { try FileManager.default.createDirectory(atPath: d, withIntermediateDirectories: true) }
        func e(_ p: String, _ t: String) throws { try t.write(toFile: p, atomically: true, encoding: .utf8) }
        try e(u + "/settings.json", "{ // mes réglages\n \"editor.fontSize\": 15, /* a, */ \"editor.fontFamily\": \"'Fira Code', monospace\", \"editor.wordWrap\": \"on\",\n \"cursor.cpp.enabled\": false, \"url\": \"http://a//b\", \"workbench.colorTheme\": \"Ma nuit\", }")
        try e(u + "/keybindings.json", "[{ \"key\": \"cmd+shift+l\", \"command\": \"inlineChat.start\" }, { \"key\": \"cmd+k cmd+i\", \"command\": \"composer.createNew\" },]")
        try e(x + "/package.json", "{\"contributes\":{\"themes\":[{\"label\":\"Ma nuit\",\"path\":\"./t.json\"}]}}"); try e(x + "/t.json", "{\"type\":\"dark\",\"colors\":{\"button.background\":\"#1122CC\"}}")
        XCTAssertEqual(VSCode.liste(maison: m).map(\.nom), ["Cursor"]); let v = try VSCode.lire("cursor", maison: m), t = v.traduire()
        XCTAssertEqual(t, .init(taille: 15, police: "Fira Code", retour: true, tab: false, jeu: .sombre, couleur: 0x1122CC, touches: ["surplace": "ctrl+shift+l"])); XCTAssertGreaterThan(v.traduire(base: true).touches.count, 5)
        try e(x + "/package.json", "{\"contributes\":{\"themes\":[{\"label\":\"Ma nuit\",\"path\":\"../../../secret.json\"}]}}"); XCTAssertNil(try VSCode.lire("cursor", maison: m).theme); XCTAssertThrowsError(try VSCode.lire("code", maison: m))
        XCTAssertTrue(VSCode(nom: "", reglages: "cassé {", touches: "", theme: nil, extensions: 0).traduire().vide)
    }
}
