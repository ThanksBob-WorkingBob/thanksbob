#if os(iOS)
import AVFoundation
import Observation
import Speech
import SwiftUI

/// Le micro n'est proposé que si l'iPhone sait transcrire seul cette langue.
/// La question lui est posée une fois, hors du fil principal : la réponse peut tarder, et l'écran ne doit pas l'attendre.
@MainActor @Observable
final class Micro {
    static let commun = Micro()
    private(set) var possible = false
    @ObservationIgnored fileprivate var reco: SFSpeechRecognizer?
    @ObservationIgnored private var demande = false
    private struct Boite: @unchecked Sendable { let reco: SFSpeechRecognizer? }

    func verifier() {
        guard !demande else { return }
        demande = true
        let langue = Langue.voix
        Task.detached(priority: .utility) {
            let b = Boite(reco: SFSpeechRecognizer(locale: Locale(identifier: langue))), oui = b.reco?.supportsOnDeviceRecognition == true
            await MainActor.run { Micro.commun.reco = b.reco; Micro.commun.possible = oui }
        }
    }
}

/// La dictée, faite par l'iPhone lui-même : la voix ne part nulle part.
@MainActor @Observable
final class Dictee {

    private(set) var ecoute = false
    var panne: String?
    private let moteur = AVAudioEngine()
    @ObservationIgnored private var demande: SFSpeechAudioBufferRecognitionRequest?
    @ObservationIgnored private var tache: SFSpeechRecognitionTask?

    /// Commence ou arrête. Ce qui est dit s'ajoute à `depart`.
    func basculer(depart: String, ecrire: @escaping @MainActor (String) -> Void) {
        if ecoute { arreter() } else { Task { await demarrer(depart, ecrire) } }
    }

    private func demarrer(_ depart: String, _ ecrire: @escaping @MainActor (String) -> Void) async {
        guard let reco = Micro.commun.reco, reco.isAvailable else { panne = L("La dictée n’est pas disponible pour l’instant."); return }
        guard await Self.permis() else { panne = L("Autorisez le micro et la dictée pour Thanks Bob, dans les réglages de l’iPhone."); return }
        guard !ecoute else { return }
        do {
            let s = AVAudioSession.sharedInstance()
            try s.setCategory(.record, mode: .measurement, options: .duckOthers)
            try s.setActive(true, options: .notifyOthersOnDeactivation)
            let d = SFSpeechAudioBufferRecognitionRequest()
            d.shouldReportPartialResults = true; d.requiresOnDeviceRecognition = true; d.addsPunctuation = true
            let entree = moteur.inputNode, format = entree.outputFormat(forBus: 0)
            guard format.sampleRate > 0, format.channelCount > 0 else { throw CocoaError(.featureUnsupported) }
            entree.removeTap(onBus: 0)
            entree.installTap(onBus: 0, bufferSize: 1024, format: format, block: Self.vers(d))
            moteur.prepare()
            try moteur.start()
            demande = d; ecoute = true
            let debut = depart.isEmpty || depart.hasSuffix(" ") || depart.hasSuffix("\n") ? depart : depart + " "
            tache = reco.recognitionTask(with: d, resultHandler: Self.suite { [weak self] texte, fini in
                guard let self, self.demande === d else { return }   // une dictée arrêtée n'écrit plus rien
                if let texte { ecrire(debut + texte) }
                if fini { self.arreter() }
            })
        } catch {
            arreter(force: true)
            panne = L("Le micro n’a pas pu démarrer.")
        }
    }

    func arreter(force: Bool = false) {
        guard ecoute || force else { return }
        tache?.cancel(); tache = nil
        demande?.endAudio(); demande = nil
        if moteur.isRunning { moteur.stop() }
        moteur.inputNode.removeTap(onBus: 0)
        ecoute = false
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }

    // Le micro et la transcription répondent hors du fil principal : ces deux passerelles y ramènent.
    nonisolated private static func vers(_ d: SFSpeechAudioBufferRecognitionRequest) -> AVAudioNodeTapBlock { { tampon, _ in d.append(tampon) } }
    nonisolated private static func suite(_ f: @escaping @MainActor (String?, Bool) -> Void) -> (SFSpeechRecognitionResult?, Error?) -> Void {
        { r, e in
            let texte = r?.bestTranscription.formattedString, fini = e != nil || r?.isFinal == true
            Task { @MainActor in f(texte, fini) }
        }
    }
    nonisolated private static func permis() async -> Bool {
        let voix = await withCheckedContinuation { (k: CheckedContinuation<Bool, Never>) in SFSpeechRecognizer.requestAuthorization { k.resume(returning: $0 == .authorized) } }
        guard voix else { return false }
        return await AVAudioApplication.requestRecordPermission()
    }
}

/// La seule saisie de Working Bob sur téléphone, en bas, sous le pouce : le micro, le texte, l'envoi.
struct SaisieMobile: View {
    @Environment(SuiviMobile.self) private var suivi
    let invite: String
    /// Rend vrai quand c'est parti : le champ se vide.
    let envoyer: (String) async -> Bool
    @State private var texte = ""
    @State private var envoi = false
    @State private var dictee = Dictee()
    @FocusState private var actif: Bool

    private var vide: Bool { texte.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }

    var body: some View {
        GlassEffectContainer(spacing: 8) {
            HStack(alignment: .bottom, spacing: 8) {
                if Micro.commun.possible {
                    Button(dictee.ecoute ? L("Arrêter la dictée") : L("Dicter"), systemImage: dictee.ecoute ? "waveform" : "mic") {
                        dictee.basculer(depart: texte) { texte = $0 }
                    }
                    .labelStyle(.iconOnly)
                    .font(.title3)
                    .buttonStyle(.glass)
                    .buttonBorderShape(.circle)
                    .controlSize(.large)
                    .tint(dictee.ecoute ? Palette.rouge : nil)
                    .symbolEffect(.variableColor.iterative, isActive: dictee.ecoute)
                }
                TextField(invite, text: $texte, axis: .vertical)
                    .textFieldStyle(.plain)
                    .lineLimit(1...5)
                    .focused($actif)
                    .padding(.horizontal, 18)
                    .padding(.vertical, 14)
                    .glassEffect(.regular.interactive(), in: .rect(cornerRadius: 26))
                Button(L("Envoyer"), systemImage: "arrow.up", action: valider)
                    .labelStyle(.iconOnly)
                    .font(.title3.bold())
                    .buttonStyle(.glassProminent)
                    .buttonBorderShape(.circle)
                    .controlSize(.large)
                    .disabled(vide || envoi)
            }
        }
        .frame(maxWidth: 760)
        .padding(.horizontal, 16)
        .padding(.vertical, 10)
        .task { Micro.commun.verifier() }
        .onChange(of: dictee.panne) { if let p = dictee.panne { suivi.annonce = p; dictee.panne = nil } }
        .onDisappear { dictee.arreter() }
    }

    private func valider() {
        guard !vide, !envoi else { return }
        dictee.arreter()
        let t = texte.trimmingCharacters(in: .whitespacesAndNewlines)
        envoi = true
        Task {
            if await envoyer(t) { texte = ""; actif = false }
            envoi = false
        }
    }
}

/// « Confier un travail » : la demande, dictée ou écrite, devient un ticket dans le projet choisi.
struct Confier: View {
    @Environment(SuiviMobile.self) private var suivi
    /// Sur la page d'un projet, c'est lui.
    var projet: String?
    @State private var choisi: String?

    private var cible: String? { projet ?? suivi.garde.projets.first { $0.nom == choisi }?.nom ?? suivi.cible }

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            if projet == nil, suivi.garde.projets.count > 1, let p = suivi.garde.projets.first(where: { $0.nom == cible }) {
                Menu {
                    Picker(L("Projet"), selection: Binding { p.nom } set: { choisi = $0 }) {
                        ForEach(suivi.garde.projets) { Text(verbatim: $0.court).tag($0.nom) }
                    }
                } label: {
                    HStack(spacing: 5) {
                        Text(L("Pour \(p.court)"))
                        Image(systemName: "chevron.up.chevron.down").imageScale(.small)
                    }
                    .font(.footnote.weight(.semibold))
                    .foregroundStyle(Palette.encre)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 7)
                    .glassEffect(.regular.interactive(), in: .capsule)
                }
                .padding(.leading, 20)
            }
            SaisieMobile(invite: L("Confier un travail")) { texte in
                guard let cible else { return false }
                return await suivi.confier(texte, a: cible)
            }
        }
    }
}
#endif
