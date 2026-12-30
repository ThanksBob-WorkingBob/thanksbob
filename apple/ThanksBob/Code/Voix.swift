#if os(macOS)
import AVFoundation
import Observation
import Speech

/// Parler à Bob, et l'écouter. La reconnaissance se fait sur le Mac quand il sait le faire dans cette langue.
@MainActor @Observable
final class Voix: NSObject, AVSpeechSynthesizerDelegate {
    static let commune = Voix()
    var ecoute = false
    /// Ce qui est compris depuis le début, corrigé au fur et à mesure.
    var texte = ""
    /// Le niveau du son, de 0 à 1.
    var niveau = 0.0
    /// La réponse en train d'être lue.
    var lue: UUID?
    @ObservationIgnored private let moteur = AVAudioEngine()
    @ObservationIgnored private var demande: SFSpeechAudioBufferRecognitionRequest?
    @ObservationIgnored private var tache: SFSpeechRecognitionTask?
    @ObservationIgnored private let bouche = AVSpeechSynthesizer()
    @ObservationIgnored private var fini: (() -> Void)?
    override init() { super.init(); bouche.delegate = self }

    /// Rend une phrase si quelque chose empêche d'écouter. `fini` est appelé après « envoie », dit à la fin.
    func ecouter(fini: @escaping () -> Void) async -> String? {
        guard !ecoute else { arreter(); return nil }
        taire(); self.fini = fini
        guard await AVCaptureDevice.requestAccess(for: .audio) else { return L("Le micro est refusé. Autorisez Working Bob dans Réglages Système, Confidentialité et sécurité, Microphone.") }
        let droit = await withCheckedContinuation { c in SFSpeechRecognizer.requestAuthorization { c.resume(returning: $0) } }
        guard droit == .authorized else { return L("La dictée est refusée. Autorisez Working Bob dans Réglages Système, Confidentialité et sécurité, Reconnaissance vocale.") }
        guard let r = SFSpeechRecognizer(locale: Locale(identifier: Langue.voix)), r.isAvailable else { return L("La dictée n’est pas disponible dans cette langue sur ce Mac.") }
        let q = SFSpeechAudioBufferRecognitionRequest(); q.shouldReportPartialResults = true; q.addsPunctuation = true; q.requiresOnDeviceRecognition = r.supportsOnDeviceRecognition
        let n = moteur.inputNode, forme = n.outputFormat(forBus: 0); guard forme.sampleRate > 0 else { return L("Aucun micro trouvé.") }
        Self.brancher(n, forme, q) { [weak self] v in Task { @MainActor in self?.niveau = v } }
        moteur.prepare(); do { try moteur.start() } catch { n.removeTap(onBus: 0); return L("Aucun micro trouvé.") }
        demande = q; texte = ""; ecoute = true
        tache = Self.reconnaitre(r, q) { [weak self] t, fin in Task { @MainActor in guard let self, self.ecoute else { return }; if let t { self.entendre(t) }; if fin { self.arreter() } } }
        return nil
    }
    // Ces deux-là sont appelés hors du fil principal par le Mac.
    nonisolated private static func brancher(_ n: AVAudioInputNode, _ f: AVAudioFormat, _ q: SFSpeechAudioBufferRecognitionRequest, _ dire: @escaping @Sendable (Double) -> Void) {
        nonisolated(unsafe) let q = q
        n.installTap(onBus: 0, bufferSize: 2048, format: f) { b, _ in
            q.append(b); guard let c = b.floatChannelData?[0], b.frameLength > 0 else { return }
            var s: Float = 0; for i in 0..<Int(b.frameLength) { s += c[i] * c[i] }; dire(min(1, Double((s / Float(b.frameLength)).squareRoot()) * 9))
        }
    }
    nonisolated private static func reconnaitre(_ r: SFSpeechRecognizer, _ q: SFSpeechAudioBufferRecognitionRequest, _ dire: @escaping @Sendable (String?, Bool) -> Void) -> SFSpeechRecognitionTask { r.recognitionTask(with: q) { x, e in dire(x?.bestTranscription.formattedString, e != nil || x?.isFinal == true) } }
    /// « envoie » à la fin de la phrase part tout de suite.
    static func ordre(_ t: String) -> (texte: String, envoie: Bool) {
        let r = try! NSRegularExpression(pattern: #"[\s,.]*\b(envoie|envoyer|envoyez|send it|send|envía|enviar|senden|abschicken|送信|보내기)[\s.!]*$"#, options: .caseInsensitive), n = NSRange(t.startIndex..., in: t)
        guard let m = r.firstMatch(in: t, range: n), let d = Range(m.range, in: t) else { return (t, false) }; let x = String(t[..<d.lowerBound]).trimmingCharacters(in: .whitespaces); return x.isEmpty ? (t, false) : (x, true)
    }
    private func entendre(_ t: String) { let (x, oui) = Self.ordre(t); texte = x; if oui { let f = fini; arreter(); f?() } }
    func arreter() { guard ecoute else { return }; ecoute = false; niveau = 0; moteur.stop(); moteur.inputNode.removeTap(onBus: 0); demande?.endAudio(); tache?.cancel(); demande = nil; tache = nil; fini = nil }

    /// Lit une réponse, sans son code.
    func lire(_ t: String, _ id: UUID) {
        if lue == id { return taire() }; taire(); arreter()
        let net = t.components(separatedBy: "```").enumerated().filter { $0.offset % 2 == 0 }.map(\.element).joined(separator: "\n").replacingOccurrences(of: "[*`#_]", with: "", options: .regularExpression)
        guard !net.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return }
        let u = AVSpeechUtterance(string: net), l = AVSpeechSynthesisVoice.speechVoices().filter { $0.language == Langue.voix }; u.voice = l.max { $0.quality.rawValue < $1.quality.rawValue } ?? AVSpeechSynthesisVoice(language: Langue.voix)
        lue = id; bouche.speak(u)
    }
    func taire() { lue = nil; bouche.stopSpeaking(at: .immediate) }
    nonisolated func speechSynthesizer(_ s: AVSpeechSynthesizer, didFinish u: AVSpeechUtterance) { Task { @MainActor in if !self.bouche.isSpeaking { self.lue = nil } } }
}
#endif
