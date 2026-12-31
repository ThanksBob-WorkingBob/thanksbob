import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif
import XCTest
@testable import Atelier

final class VoixDiteTests: XCTestCase {
    func testPhrases() {
        XCTAssertEqual(VoixDite.phrases("Un. Deux ! Trois ?"), ["Un.", "Deux !", "Trois ?"]); XCTAssertEqual(VoixDite.phrases("はい。元気です。"), ["はい。", "元気です。"]); XCTAssertEqual(VoixDite.phrases("version 6.4.0 prête"), ["version 6.4.0 prête"])
        let long = VoixDite.phrases(String(repeating: "mot ", count: 200), max: 150); XCTAssertTrue(long.allSatisfy { $0.count <= 151 } && long.joined(separator: " ").split(separator: " ").count == 200)
        XCTAssertEqual(VoixDite.grouper(["a.", "b.", "c."]), ["a.", "b. c."])
        XCTAssertEqual(VoixDite.langue("The build is ready for you", sinon: "fr"), "en"); XCTAssertEqual(VoixDite.langue("Hello, Bob.", sinon: "fr"), "fr"); XCTAssertEqual(VoixDite.langue("la que in", sinon: "es"), "es")
    }
    func testServices() async throws {
        nonisolated(unsafe) var vu: URLRequest?
        let l = try await Parleur.elevenlabs.voix(cle: "k", langue: "fr") { q in vu = q; return (Data(#"{"voices":[{"voice_id":"a","name":"Bill","labels":{"accent":"american","gender":"male"}},{"voice_id":"b","name":"Marie","labels":{"language":"fr"}}]}"#.utf8), 200) }
        XCTAssertEqual(l.map(\.n), ["Marie", "Bill"]); XCTAssertEqual(l.map(\.ici), [true, false]); XCTAssertEqual(vu?.value(forHTTPHeaderField: "xi-api-key"), "k")
        let o = Parleur.openrouter.lire(J.lire(#"{"data":[{"id":"m/x","name":"M: X","supported_voices":["fr-FR-Marc","aura-2-agathe-fr","gb_jane_neutral","autre"]},{"id":"m/y","name":"M: Y","supported_voices":["fr-FR-Marc"]}]}"#)!)
        XCTAssertEqual(o.map(\.n), ["Marc", "Agathe", "Jane"]); XCTAssertEqual(o.map(\.l), ["fr", "fr", "en"])
        let s = try await Parleur.mistral.dire("Bonjour", voix: "v", langue: "fr", cle: "k") { q in vu = q; return (Data(#"{"audio_data":"T0s="}"#.utf8), 200) }; XCTAssertEqual(String(decoding: s, as: UTF8.self), "OK"); XCTAssertEqual(J.lire(String(decoding: vu?.httpBody ?? Data(), as: UTF8.self))?["voice_id"]?.string, "v")
        let g = try await Parleur.google.dire("x", voix: "v", langue: "fr", cle: "k") { _ in (Data(#"{"steps":[{"type":"model_output","content":[{"type":"audio","data":"T0s="}]}]}"#.utf8), 200) }; XCTAssertEqual(g.count, 2)
        for (c, t, r) in [(401, "{}", Parleur.Refus.cle), (403, "missing_permissions", .droit), (400, "quota_exceeded", .credit), (429, "", .trop), (500, "", .autre)] { do { _ = try await Parleur.xai.dire("x", voix: "v", langue: "", cle: "k") { _ in (Data(t.utf8), c) }; XCTFail() } catch { XCTAssertEqual(error as? Parleur.Refus, r) } }
    }
    /// Les fichiers à télécharger sont ceux du PC, à l'octet près.
    func testMemesVoixQueSurPC() throws {
        let j = try String(contentsOf: URL(filePath: #filePath).appending(path: "../../../../../docs/js/voix-liste.js").standardized, encoding: .utf8)
        for (l, m) in VoixGratuite.modeles { XCTAssertTrue(j.contains(m.racine) && j.contains("mo: \(m.mo)"), l); for p in m.pieces { XCTAssertTrue(j.contains("['\(p.chemin)', \(p.taille), '\(p.empreinte)']"), p.chemin) } }
        for v in VoixGratuite.voix { XCTAssertTrue(j.contains("\(v.id): { l: '\(v.l)', n: '\(v.n)', g: '\(v.homme ? "h" : "f")'"), v.id) }
    }
}
