import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

// La voix de Bob : couper un texte en phrases, reconnaître leur langue, et parler avec un service en ligne. Même travail que docs/js/voix-coupe.js, voix-liste.js et voix-service.js.

public enum VoixDite {
    /// Des phrases courtes : une voix se coupe mieux entre deux phrases.
    public static func phrases(_ t: String, max m: Int = 220) -> [String] {
        var l: [String] = []
        for p in t.split(whereSeparator: \.isNewline) {
            // Une phrase finit par un point suivi d'un blanc, ou par un point japonais ou coréen.
            var s = "", coupes: [String] = []; let c = Array(p)
            for (i, x) in c.enumerated() {
                s.append(x); let fin = "。！？".contains(x)
                if fin { coupes.append(s); s = "" } else if x.isWhitespace, let k = c[..<i].lastIndex(where: { !"\"»”)]".contains($0) }), ".!?…".contains(c[k]) { coupes.append(s); s = "" }
            }
            coupes.append(s)
            for q in coupes {
                var s = q.trimmingCharacters(in: .whitespacesAndNewlines); guard s.contains(where: { $0.isLetter || $0.isNumber }) else { continue }
                while s.count > m {
                    let a = Array(s), v = a[...m].lastIndex(of: ",") ?? 0, b = a[...m].lastIndex(of: " ") ?? 0, i = v >= 60 ? v : b >= 60 ? b : m
                    l.append(String(a[...i]).trimmingCharacters(in: .whitespaces)); s = String(a[(i + 1)...]).trimmingCharacters(in: .whitespaces)
                }
                if !s.isEmpty { l.append(s) }
            }
        }
        return l
    }
    /// Des phrases trop courtes demandées une à une à un service hachent la voix : les suivantes partent ensemble.
    public static func grouper(_ l: [String]) -> [String] { var r: [String] = []; for p in l { if r.count > 1, r[r.count - 1].count + p.count < 240 { r[r.count - 1] += " " + p } else { r.append(p) } }; return r }
    private static let mots: [String: Set<String>] = ["fr": Set("le la les des une est dans pour que qui vous je il elle sur avec pas ne et au ce cette sont plus".split(separator: " ").map(String.init)), "en": Set("the is are to of and in for that you it with on not this was have be your from can all".split(separator: " ").map(String.init))]
    /// La langue d'une phrase, français ou anglais, d'après ses petits mots. Dans le doute, `sinon`.
    public static func langue(_ t: String, sinon: String) -> String {
        guard mots[sinon] != nil else { return sinon }
        let m = t.lowercased().split { !$0.isLetter }.map(String.init), n = { (l: String) in m.count { mots[l]!.contains($0) } }, f = n("fr") + (t.lowercased().contains { "àâçéèêëîïôùûœ".contains($0) } ? 1 : 0), e = n("en")
        return f >= e + 2 ? "fr" : e >= f + 2 ? "en" : sinon
    }
    /// Le nom court d'une langue : « fr-FR » donne « fr ».
    static func court(_ l: String?) -> String { let c = (l ?? "").lowercased().split { $0 == "-" || $0 == "_" }.first.map(String.init) ?? ""; return c == "gb" ? "en" : c }
}

/// Un service qui parle, avec la clé de la personne. Le texte lu part chez lui, jamais chez Thanks Bob.
/// OpenAI n'y est pas : ses voix à la demande s'arrêtent le 6 janvier 2027.
public enum Parleur: String, CaseIterable, Sendable, Identifiable {
    case elevenlabs, mistral, google, xai, openrouter
    public var id: String { rawValue }
    public var nom: String { switch self { case .elevenlabs: "ElevenLabs"; case .mistral: "Mistral"; case .google: "Gemini"; case .xai: "Grok"; case .openrouter: "OpenRouter" } }
    /// Celles des IA servent aussi à la voix.
    public var chez: Fournisseur? { Fournisseur(rawValue: rawValue) }
    public var pageCles: URL { URL(string: ["elevenlabs": "https://elevenlabs.io/app/settings/api-keys", "mistral": "https://console.mistral.ai/api-keys", "google": "https://aistudio.google.com/apikey", "xai": "https://console.x.ai", "openrouter": "https://openrouter.ai/settings/keys"][rawValue]!)! }
    /// `l` : sa langue maternelle (« * » : toutes) ; `d` : une précision ; `ici` : elle a l'accent de la langue demandée.
    public struct Une: Codable, Hashable, Sendable, Identifiable { public var id: String, n: String, l: String, d: String, ici = false; init(id: String, n: String, l: String, d: String = "") { self.id = id; self.n = n; self.l = l; self.d = d } }
    public enum Refus: Error, Equatable { case muet, droit, credit, cle, trop, autre }

    private func requete(_ u: String, _ cle: String, _ corps: J? = nil) -> URLRequest {
        var q = URLRequest(url: URL(string: u)!, timeoutInterval: 30); switch self { case .elevenlabs: q.setValue(cle, forHTTPHeaderField: "xi-api-key"); case .google: q.setValue(cle, forHTTPHeaderField: "x-goog-api-key"); default: q.setValue("Bearer " + cle, forHTTPHeaderField: "Authorization") }
        if let corps { q.httpMethod = "POST"; q.setValue("application/json", forHTTPHeaderField: "Content-Type"); q.httpBody = Data(corps.ecrit.utf8) }; return q
    }
    private func demander(_ q: URLRequest, _ va: (URLRequest) async throws -> (Data, Int)) async throws -> Data {
        let d: Data, s: Int; do { (d, s) = try await va(q) } catch { if Task.isCancelled { throw CancellationError() }; throw Refus.muet }
        if 200..<300 ~= s { return d }; let t = String(decoding: d.prefix(4000), as: UTF8.self)
        if t.contains("missing_permissions") { throw Refus.droit }; if s == 402 || ["insufficient_quota", "quota_exceeded", "paid_plan_required"].contains(where: t.contains) { throw Refus.credit }
        throw s == 401 || s == 403 ? Refus.cle : s == 429 ? Refus.trop : Refus.autre
    }
    func liste(_ l: String) -> String {
        switch self {
        case .elevenlabs: "https://api.elevenlabs.io/v2/voices?page_size=100"; case .mistral: "https://api.mistral.ai/v1/audio/voices?limit=100&type=all"; case .xai: "https://api.x.ai/v1/tts/voices"; case .openrouter: "https://openrouter.ai/api/v1/models?output_modalities=speech"
        case .google: "https://generativelanguage.googleapis.com/v1beta/voices?page_size=100&language_code=" + (["fr": "fr-FR", "en": "en-US", "es": "es-ES", "de": "de-DE", "ja": "ja-JP", "ko": "ko-KR"][l] ?? l)
        }
    }
    func lire(_ j: J) -> [Une] {
        func un(_ id: String?, _ n: String?, _ l: String, _ d: String = "") -> Une? { guard let id, let n, !id.isEmpty, !n.isEmpty else { return nil }; return Une(id: id, n: n, l: l, d: d) }
        switch self {
        case .elevenlabs:
            return (j["voices"]?.array ?? []).compactMap { v in
                let e = v["labels"], ac = e?["accent"]?.string ?? "", a = e?["language"]?.string ?? (["american", "british", "australian", "irish", "english"].contains { ac.lowercased().contains($0) } ? "en" : ""), c = VoixDite.court(a)
                return un(v["voice_id"]?.string, v["name"]?.string, c.isEmpty ? VoixDite.court(v["verified_languages"]?.array?.first?["language"]?.string) : c, [ac, e?["gender"]?.string ?? ""].filter { !$0.isEmpty }.joined(separator: ", "))
            }
        case .mistral: return (j["items"]?.array ?? []).compactMap { v in let l = v["languages"]?.array?.first?.string; return un(v["id"]?.string, v["name"]?.string, VoixDite.court(l), l?.lowercased().contains("gb") == true ? "gb" : "") }
        case .google: return (j["voices"]?.array ?? []).compactMap { v in let i = v["id"]?.string ?? v["name"]?.string?.split(separator: "/").last.map(String.init); return un(i, v["display_name"]?.string ?? v["id"]?.string, VoixDite.court(v["language_code"]?.string), v["accent"]?.string ?? "") }
        case .xai: return (j["voices"]?.array ?? []).compactMap { v in un(v["voice_id"]?.string, v["name"]?.string ?? v["voice_id"]?.string, "*") }
        case .openrouter:
            // Le nom d'une voix porte sa langue : « fr-FR-Marc », « aura-2-agathe-fr », « fr_marie_neutral ». Une même voix existe chez plusieurs modèles : la première suffit.
            var l: [Une] = [], vues: Set<String> = []; let a = R(#"^([a-z]{2})-([A-Z]{2})-([^:]+)"#, []), b = R(#"^aura-2-([a-z]+)-([a-z]{2})$"#, []), c = R(#"^(en|fr|gb)_([a-z]+)_neutral$"#, [])
            for m in j["data"]?.array ?? [] { guard let id = m["id"]?.string else { continue }; let nom = m["name"]?.string ?? id
                for v in (m["supported_voices"]?.array ?? []).compactMap(\.string) {
                    let u: Une; if let x = a.parts(v) { u = Une(id: id + "|" + v, n: x[3], l: x[1], d: x[2] == "GB" ? "gb" : x[2] == "US" ? "us" : "") } else if let x = b.parts(v) { u = Une(id: id + "|" + v, n: x[1].capitalized, l: VoixDite.court(x[2])) } else if let x = c.parts(v) { u = Une(id: id + "|" + v, n: x[2].capitalized, l: VoixDite.court(x[1]), d: x[1] == "gb" ? "gb" : "") } else { continue }
                    if vues.insert(u.n + u.l + (nom.split { $0 == "/" || $0 == ":" }.first ?? "")).inserted { l.append(u) }
                } }
            return l
        }
    }
    /// Les voix du compte, celles de la langue `l` d'abord.
    public func voix(cle: String, langue l: String, va: (URLRequest) async throws -> (Data, Int)) async throws -> [Une] {
        guard let j = J.lire(String(decoding: try await demander(requete(liste(l), cle), va), as: UTF8.self)) else { throw Refus.autre }
        let v = lire(j).map { var x = $0; x.ici = x.l == l || x.l == "*"; return x }; return v.filter(\.ici) + v.filter { !$0.ici }
    }
    func corps(_ t: String, _ v: String, _ l: String) -> (String, J) {
        switch self {
        case .elevenlabs: return ("https://api.elevenlabs.io/v1/text-to-speech/\(v.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? "")?output_format=mp3_44100_128", .objet([("text", .texte(t)), ("model_id", "eleven_flash_v2_5")] + (l.isEmpty ? [] : [("language_code", .texte(l))])))
        case .mistral: return ("https://api.mistral.ai/v1/audio/speech", ["model": "voxtral-mini-tts-2603", "input": .texte(t), "voice_id": .texte(v), "response_format": "mp3"])
        case .google: return ("https://generativelanguage.googleapis.com/v1beta/interactions", ["model": "gemini-3.8-flash-tts", "input": [["type": "user_input", "content": [["type": "text", "text": .texte(t)]]]], "response_format": ["type": "audio"], "generation_config": ["speech_config": [["voice": .texte(v)]]]])
        case .xai: return ("https://api.x.ai/v1/tts", ["text": .texte(t), "voice_id": .texte(v), "language": .texte(l.isEmpty ? "auto" : l)])
        case .openrouter: let p = v.split(separator: "|", maxSplits: 1).map(String.init); return ("https://openrouter.ai/api/v1/audio/speech", ["model": .texte(p.first ?? ""), "voice": .texte(p.last ?? ""), "input": .texte(t), "response_format": "mp3"])
        }
    }
    /// Le son d'un texte, en MP3 ou en WAV.
    public func dire(_ t: String, voix v: String, langue l: String, cle: String, va: (URLRequest) async throws -> (Data, Int)) async throws -> Data {
        let (u, c) = corps(t, v, l), d = try await demander(requete(u, cle, c), va); var b64: String?
        switch self {
        case .mistral: b64 = J.lire(String(decoding: d, as: UTF8.self))?["audio_data"]?.string
        case .google: b64 = J.lire(String(decoding: d, as: UTF8.self))?["steps"]?.array?.filter { $0["type"]?.string == "model_output" }.flatMap { $0["content"]?.array ?? [] }.last { $0["type"]?.string == "audio" }?["data"]?.string
        default: if d.isEmpty { throw Refus.autre }; return d
        }
        guard let s = b64.flatMap({ Data(base64Encoded: $0) }), !s.isEmpty else { throw Refus.autre }; return s
    }
}

/// Les voix gratuites à télécharger. Chacune parle sa langue maternelle, et seulement elle. Les mêmes que docs/js/voix-liste.js : un essai le vérifie.
public struct VoixGratuite: Sendable, Identifiable, Hashable {
    public var id: String, l: String, n: String, homme: Bool, accent: String
    public struct Piece: Sendable, Hashable { public var chemin: String, taille: Int, empreinte: String; public var nom: String { (chemin as NSString).lastPathComponent }; init(_ c: String, _ t: Int, _ e: String) { chemin = c; taille = t; empreinte = e } }
    public struct Modele: Sendable { public var n: String, par: String, licence: String, mo: Int, racine: String, pieces: [Piece] }
    public static let voix = [VoixGratuite(id: "estelle", l: "fr", n: "Estelle", homme: false, accent: ""), VoixGratuite(id: "harper", l: "en", n: "Harper", homme: false, accent: "us"), VoixGratuite(id: "miles", l: "en", n: "Miles", homme: true, accent: "us"), VoixGratuite(id: "maeve", l: "en", n: "Maeve", homme: false, accent: "gb")]
    public static let modeles: [String: Modele] = [
        "fr": Modele(n: "Pocket TTS", par: "Kyutai", licence: "CC BY 4.0", mo: 121, racine: "https://huggingface.co/Vincweb/pocket-tts-french-onnx/resolve/84541283b060685dbc7f9f9d8066f4b00235820c/", pieces: [
            .init("flow_lm_main_int8.onnx", 76_063_417, "fbdafb5f3f004565114aca628ebf96c4c5c6e861d953f293351c2c585fbc211f"),
            .init("flow_lm_flow_int8.onnx", 9_966_003, "edee960ed0d3783bc31c9d3ae182884562193d78bbc3ab28fefa23bd2949e0e4"),
            .init("mimi_decoder_int8.onnx", 22_688_110, "b7fd081d6ee991521553a32ffc19981bc40a68042c3219cd1b6845c983c84e21"),
            .init("text_embeddings.f16", 8_194_048, "00cbfe5ea0e0a93689e07917750cc99193af02800e35190333dbbcef50a6d2af"),
            .init("tokenizer.json", 246_403, "6211acffe9cb95172f71f0051f18e26ea305b2b32ea00b331ee976551c70887f"),
            .init("manifest.json", 5_318, "feeefe94c2accd81f4f4d87901dc0fe2d318bab5c073ff4fd38bed1b6aa584d8"),
            .init("voices/estelle.f16", 3_784_704, "24b8fed0f9b0b959960c05008b77c1df7d436bd269121dc235b1cc8bd48b26f1")]),
        "en": Modele(n: "Phonon", par: "Gradium", licence: "Apache 2.0", mo: 65, racine: "https://huggingface.co/onnx-community/phonon-31m-en-ONNX/resolve/56191e76bdb2564dc2e3eef862504172abf748a4/", pieces: [
            .init("onnx/model_int8.onnx", 771_209, "58b6cdf0b79a10ad426d960258ef8017083f2eaa0a430985bdf0297070566d66"),
            .init("onnx/model_int8.onnx_data", 38_322_176, "35582f56a6e78e49e03bd21f5adc5581a0ea9b111caf5f691ae3e5d3618cf91b"),
            .init("onnx/mimi_decoder_int8.onnx", 90_402, "3594e7fce7b57d561b7e81816e2eb2b7fe7b3561cafcf58678f713065d1981b6"),
            .init("onnx/mimi_decoder_int8.onnx_data", 24_796_112, "89a98f731f14acf6d17874dfdf706f90cfa5d44279e7249986aeb643147831e5"),
            .init("tokenizer.json", 169_734, "bb2fb782d5a88704e224b6cb23663b44e60a29dc7c15fde71a2991a3efd0bdf0"),
            .init("voices/4SZHfMpw-p46Ywgs.bin", 256_000, "331b969dbe31746edfdff9937fa8c27029d21c1fb3f41a6aa3dee6def0d17ce2"),
            .init("voices/d9XCyhjo4JhkHF1d.bin", 256_000, "ab542932f553e16be04d530ea2cddf1fbfc655d13074343d416bb76efaee86ae"),
            .init("voices/6PWnV0Nq4wu7RVBT.bin", 256_000, "f00756d86bcd873c0ab3c240a52a7470ac7f02e8cb12718e86d7563ecd9fa932")])]
}
