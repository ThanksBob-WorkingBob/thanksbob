import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// Coupe le son à 16 kHz en morceaux, à chaque silence, comme docs/js/voix-coupe.js.
/// Le bruit de la pièce est mesuré en continu : un ventilateur ne compte pas pour une voix.
public final class Coupe {
    var silence: Double, long = 14.0, max = 24.0, bruit: Float = 0.004
    private var avant: [[Float]] = [], l: [[Float]] = [], tu = 0.0, voix = 0.0, duree = 0.0
    public private(set) var parle = false
    public init(silence: Double = 0.7) { self.silence = silence }
    public func vider() { avant = []; l = []; parle = false; tu = 0; voix = 0; duree = 0 }
    private var seuil: Float { Swift.max(0.009, min(0.05, bruit * 2.8)) }
    /// Ajoute un bloc de son. Rend le morceau qui vient de se finir.
    public func pousser(_ b: [Float]) -> [Float]? {
        guard !b.isEmpty else { return nil }
        let f = (b.reduce(0) { $0 + $1 * $1 } / Float(b.count)).squareRoot(), d = Double(b.count) / 16000, fort = f > seuil * (parle ? 0.6 : 1)
        bruit = f < bruit ? bruit * 0.8 + f * 0.2 : min(f, bruit * (parle ? 1.0008 : 1.01) + 1e-6)
        if !parle {
            avant.append(b); if avant.count > 10 { avant.removeFirst() }
            guard fort else { voix = 0; return nil }; voix += d; if voix < 0.06 { return nil }
            parle = true; l = avant; avant = []; tu = 0; duree = Double(l.count) * d; return nil
        }
        l.append(b); duree += d; if fort { voix += d; tu = 0 } else { tu += d }
        return tu >= (duree > long ? min(0.25, silence) : silence) || duree >= max ? finir() : nil
    }
    /// Ce qui a été dit jusqu'ici. Un claquement de porte ne compte pas.
    public func finir() -> [Float]? { let r = l, garde = parle && voix >= 0.22; vider(); return garde ? Array(r.joined()) : nil }
    /// Un texte entendu, sans ce que les moteurs inventent dans un silence.
    public static func vraie(_ t: String) -> String {
        let t = R(#"\s+"#).remplacer(R(#"[\[(♪][^\])♪]{0,60}[\])♪]"#).remplacer(t, par: " "), par: " ").trimmingCharacters(in: .whitespaces)
        return !t.contains { $0.isLetter || $0.isNumber } || t.count < 90 && R(#"amara\.org|sous-titr(es|age)\b.*(par|fr|soci)|^merci d.avoir regard|^thanks? (you )?for watching"#).trouve(t) ? "" : t
    }
}

/// La dictée en ligne : la voix part chez le fournisseur choisi, avec la clé de la personne. Rien ne passe par Thanks Bob.
public enum EnLigne: String, CaseIterable, Sendable, Identifiable {
    case openai, xai, openrouter, elevenlabs
    public var id: String { rawValue }
    public var nom: String { switch self { case .openai: "OpenAI"; case .xai: "Grok"; case .openrouter: "OpenRouter"; case .elevenlabs: "ElevenLabs" } }
    /// Celles des IA servent aussi à la dictée.
    public var chez: Fournisseur? { Fournisseur(rawValue: rawValue) }
    public var pageCles: URL { let u = switch self { case .openai: "https://platform.openai.com/api-keys"; case .xai: "https://console.x.ai"; case .openrouter: "https://openrouter.ai/settings/keys"; case .elevenlabs: "https://elevenlabs.io/app/settings/api-keys" }; return URL(string: u)! }
    var url: URL { let u = switch self { case .openai: "https://api.openai.com/v1/audio/transcriptions"; case .xai: "https://api.x.ai/v1/stt"; case .openrouter: "https://openrouter.ai/api/v1/audio/transcriptions"; case .elevenlabs: "https://api.elevenlabs.io/v1/speech-to-text" }; return URL(string: u)! }
    /// Un modèle retiré par son éditeur laisse la place au suivant.
    var modeles: [String] { switch self { case .openai: ["gpt-transcribe", "gpt-4o-transcribe", "whisper-1"]; case .xai: ["grok-voice-transcribe-2.0", ""]; case .openrouter: ["openai/gpt-4o-transcribe", "openai/whisper-large-v3"]; case .elevenlabs: ["scribe_v3", "scribe_v2", "scribe_v1"] } }
    public enum Refus: Error, Equatable { case muet, cle, credit, trop, autre }

    func demande(_ m: String, cle: String, wav: Data, langue l: String) -> URLRequest {
        var q = URLRequest(url: url, timeoutInterval: 120); q.httpMethod = "POST"
        if self == .elevenlabs { q.setValue(cle, forHTTPHeaderField: "xi-api-key") } else { q.setValue("Bearer " + cle, forHTTPHeaderField: "Authorization") }
        if self == .openrouter {
            var o: [(String, J)] = [("model", .texte(m)), ("input_audio", ["data": .texte(wav.base64EncodedString()), "format": "wav"])]; if !l.isEmpty { o.append(("language", .texte(l))) }
            q.setValue("application/json", forHTTPHeaderField: "Content-Type"); q.httpBody = Data(J.objet(o).ecrit.utf8); return q
        }
        let champs = switch self { case .openai: [("model", m), (m == "gpt-transcribe" ? "languages[]" : "language", l)]; case .xai: [("model", m), ("language", l), ("format", l.isEmpty ? "" : "true")]; default: [("model_id", m), ("language_code", l)] }
        let b = "bob-" + UUID().uuidString; var d = Data(); q.setValue("multipart/form-data; boundary=" + b, forHTTPHeaderField: "Content-Type")
        for (k, v) in champs where !v.isEmpty { d.append(Data("--\(b)\r\nContent-Disposition: form-data; name=\"\(k)\"\r\n\r\n\(v)\r\n".utf8)) }
        // Le fichier en dernier : xAI le demande.
        d.append(Data("--\(b)\r\nContent-Disposition: form-data; name=\"file\"; filename=\"voix.wav\"\r\nContent-Type: audio/wav\r\n\r\n".utf8)); d.append(wav); d.append(Data("\r\n--\(b)--\r\n".utf8)); q.httpBody = d; return q
    }
    /// Fait transcrire un son.
    public func transcrire(_ son: [Float], cle: String, langue: String, va: (URLRequest) async throws -> (Data, Int)) async throws -> String {
        let w = Entretien.wav(son)
        for (i, m) in modeles.enumerated() {
            let d: Data, n: Int; do { (d, n) = try await va(demande(m, cle: cle, wav: w, langue: langue)) } catch is CancellationError { throw CancellationError() } catch { throw Refus.muet }
            let t = String(decoding: d, as: UTF8.self); if (200..<300).contains(n) { return (J.lire(t)?["text"]?.string ?? "").trimmingCharacters(in: .whitespacesAndNewlines) }
            if i < modeles.count - 1, [400, 404, 422].contains(n) { continue }
            throw n == 401 || n == 403 ? Refus.cle : n == 402 || t.contains("insufficient_quota") || t.contains("quota_exceeded") ? .credit : n == 429 ? .trop : .autre
        }
        throw Refus.autre
    }
}
extension Fournisseur {
    /// Cette IA écoute un enregistrement tel quel.
    public func entend(_ api: String) -> Bool { self == .google || self == .openai && api.hasPrefix("gpt-6.3-astra") }
}
