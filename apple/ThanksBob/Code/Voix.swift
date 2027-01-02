#if os(macOS)
import Atelier
import AVFoundation
import Observation
import Speech

/// Parler sans s'arrêter (un yap), appeler Bob, l'écouter raconter. Même travail que docs/js/voix.js.
/// La voix écrit et demande. Elle ne donne jamais d'accord : une commande ou un fichier se valide toujours d'un clic.
@MainActor @Observable
final class Voix: NSObject, AVSpeechSynthesizerDelegate {
    static let commune = Voix()
    enum Moment { case repos, yap, appel, lit }
    /// Un bout de ce qui est dit. Tant qu'il n'est pas fini, il peut encore changer.
    struct Dit { var texte: String, fini: Bool }
    private(set) var moment = Moment.repos
    private(set) var pause = false
    /// Bob parle, ou réfléchit à sa réponse.
    private(set) var bob = false
    private(set) var pense = false
    private(set) var sansVoix = false
    /// La discussion de l'appel.
    private(set) var fil: UUID?
    /// La réponse en train d'être lue.
    private(set) var lue: UUID?
    var boite = false
    var aide = false
    /// Le mouvement du ruban, lu à chaque image.
    @ObservationIgnored let onde = Onde()
    @ObservationIgnored weak var chantier: Chantier?

    @ObservationIgnored private let moteur = AVAudioEngine()
    @ObservationIgnored private let prise = Prise()
    @ObservationIgnored private var tache: SFSpeechRecognitionTask?
    @ObservationIgnored private var numero = 0
    @ObservationIgnored private var partiel = ""
    @ObservationIgnored private var dits: [String] = []
    @ObservationIgnored private var change = Date()
    @ObservationIgnored private var fort = Date()
    @ObservationIgnored private var ouvre = false
    @ObservationIgnored private var guet: Task<Void, Never>?
    @ObservationIgnored private let bouche = AVSpeechSynthesizer()
    @ObservationIgnored let enceinte = Enceinte()
    /// La phrase que la voix du Mac dit en ce moment, et la lecture en cours.
    @ObservationIgnored private var dite: ObjectIdentifier?
    @ObservationIgnored private var parole: Task<Void, Never>?
    override init() { super.init(); bouche.delegate = self }

    /// Pour les essais : ce que la voix fait à cet instant.
    var etatEssai: String { "\(moment) écoute \(ecoute) pause \(pause) bob \(bob) pense \(pense) partiel « \(partiel) » tours \(tours) chantier \(chantier != nil) question \(chantier?.question?.titre ?? "-") immobile \(Int(Date().timeIntervalSince(change)))" }
    @ObservationIgnored private var tours = 0
    /// Une commande a été comprise : le silence qui suit n'est pas une erreur.
    @ObservationIgnored private var obeie = false

    // MARK: Le micro

    /// Le son coupé aux silences, et ce qui reste à transcrire, dans l'ordre.
    @ObservationIgnored private let coupe = Coupe()
    @ObservationIgnored private var file: Task<Void, Never>?
    @ObservationIgnored private var reste = 0
    /// Ce Mac écrit au fil des mots ; les autres moteurs, à chaque silence.
    private var duMac: Bool { Dictee.commune.moteur.isEmpty }
    private func recevoir(_ b: [Float]) { guard ecoute else { coupe.vider(); return }; if coupe.parle { change = Date() }; if let s = coupe.pousser(b) { transcrire(s) } }
    private func transcrire(_ s: [Float]) {
        let avant = file, m = moment; reste += 1; if m == .appel { pense = true }
        file = Task { [weak self] in
            await avant?.value; guard let self else { return }; defer { self.reste -= 1 }
            do { let t = try await Dictee.commune.ecrire(s); if m == .appel { self.pense = false; guard self.moment == .appel else { return } }; if !t.isEmpty { self.phrase(t, m) } }
            catch { if m == .appel { self.pense = false }; self.chantier?.annonce = (error as? Atelier.Panne)?.dit ?? L("Je n’ai rien entendu.") }
        }
    }
    /// Un fichier son, écrit par la dictée du Mac.
    static func lire(_ u: URL) async throws -> String {
        guard await droit() == .authorized, let r = SFSpeechRecognizer(locale: Locale(identifier: Langue.voix)), r.isAvailable else { throw Atelier.Panne("dictee", L("La dictée n’est pas disponible dans cette langue sur ce Mac.")) }
        let q = SFSpeechURLRecognitionRequest(url: u); q.shouldReportPartialResults = false; q.addsPunctuation = true; q.requiresOnDeviceRecognition = r.supportsOnDeviceRecognition
        return try await ecrit(r, q)
    }
    nonisolated private static func ecrit(_ r: SFSpeechRecognizer, _ q: SFSpeechURLRecognitionRequest) async throws -> String {
        try await withCheckedThrowingContinuation { k in nonisolated(unsafe) var fini = false; r.recognitionTask(with: q) { x, e in guard !fini else { return }; if let x, x.isFinal { fini = true; k.resume(returning: x.bestTranscription.formattedString) } else if let e { fini = true; k.resume(throwing: e) } } }
    }

    /// La demande en cours, partagée avec le fil du son.
    private final class Prise: @unchecked Sendable {
        private let v = NSLock(); private var q: SFSpeechAudioBufferRecognitionRequest?, vers: AVAudioConverter?, dire: (@Sendable ([Float]) -> Void)?
        /// Pour Parakeet et les services en ligne : le son à 16 kHz.
        func suivre(_ f: AVAudioFormat, _ d: (@Sendable ([Float]) -> Void)?) { v.withLock { dire = d; vers = d == nil ? nil : AVAudioConverter(from: f, to: AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: 16000, channels: 1, interleaved: false)!) } }
        private func passer(_ b: AVAudioPCMBuffer) {
            guard let c = vers, let d = dire, let o = AVAudioPCMBuffer(pcmFormat: c.outputFormat, frameCapacity: AVAudioFrameCount(Double(b.frameLength) * 16000 / b.format.sampleRate) + 32) else { return }
            nonisolated(unsafe) var donne = false; c.convert(to: o, error: nil) { _, e in if donne { e.pointee = .noDataNow; return nil }; donne = true; e.pointee = .haveData; return b }
            if let p = o.floatChannelData?[0], o.frameLength > 0 { d(Array(UnsafeBufferPointer(start: p, count: Int(o.frameLength)))) }
        }
        func poser(_ x: SFSpeechAudioBufferRecognitionRequest?) { v.withLock { q?.endAudio(); q = x } }
        func recevoir(_ b: AVAudioPCMBuffer) { v.withLock { q?.append(b); passer(b) } }
    }
    /// Commence un yap ou un appel. La première fois, le Mac demande le droit d'écouter.
    func commencer(_ m: Moment) async {
        guard moment == .repos || moment == .lit, !ouvre else { return }; ouvre = true; defer { ouvre = false }; taire()
        if let p = await pret() { chantier?.annonce = p; return }
        let n = moteur.inputNode, forme = n.outputFormat(forBus: 0); guard forme.sampleRate > 0 else { chantier?.annonce = L("Aucun micro trouvé."); return }
        n.removeTap(onBus: 0); Self.brancher(n, forme, prise) { [weak self] f in DispatchQueue.main.async { MainActor.assumeIsolated { self?.entendre(f) } } }
        moteur.prepare(); do { try moteur.start() } catch { n.removeTap(onBus: 0); chantier?.annonce = L("Aucun micro trouvé."); return }
        coupe.vider(); if duMac { prise.suivre(forme, nil) } else { prise.suivre(forme) { [weak self] b in DispatchQueue.main.async { MainActor.assumeIsolated { self?.recevoir(b) } } } }
        demarrer(m)
    }
    /// Ce qui suit l'ouverture du micro. Les essais commencent ici, sans micro.
    func demarrer(_ m: Moment) {
        obeie = false; dits = []; partiel = ""; pause = false; bob = false; pense = false; moment = m; fil = m == .appel ? chantier?.fil?.id : nil; ecouter(); if m == .appel { chauffer() }
        guet = Task { [weak self] in while !Task.isCancelled { try? await Task.sleep(for: .milliseconds(100)); self?.guetter() } }
    }
    private func pret() async -> String? {
        guard await AVCaptureDevice.requestAccess(for: .audio) else { return L("Le micro est refusé. Autorisez Working Bob dans Réglages Système, Confidentialité et sécurité, Microphone.") }
        if chantier?.donnees.voix?.moteur == "non" { return L("La dictée est désactivée. Réactivez-la dans Réglages, Voix et yap.") }; if !duMac { return nil }
        guard await Self.droit() == .authorized else { return L("La dictée est refusée. Autorisez Working Bob dans Réglages Système, Confidentialité et sécurité, Reconnaissance vocale.") }
        guard let r = SFSpeechRecognizer(locale: Locale(identifier: Langue.voix)), r.isAvailable else { return L("La dictée n’est pas disponible dans cette langue sur ce Mac.") }
        return nil
    }
    // Ces trois-là rappellent hors du fil principal.
    nonisolated private static func droit() async -> SFSpeechRecognizerAuthorizationStatus { await withCheckedContinuation { c in SFSpeechRecognizer.requestAuthorization { c.resume(returning: $0) } } }
    nonisolated private static func brancher(_ n: AVAudioInputNode, _ f: AVAudioFormat, _ p: Prise, _ dire: @escaping @Sendable (Double) -> Void) {
        n.installTap(onBus: 0, bufferSize: 1024, format: f) { b, _ in
            p.recevoir(b); guard let c = b.floatChannelData?[0], b.frameLength > 0 else { return }
            var s: Float = 0; for i in 0..<Int(b.frameLength) { s += c[i] * c[i] }; dire(Double((s / Float(b.frameLength)).squareRoot()))
        }
    }
    nonisolated private static func reconnaitre(_ r: SFSpeechRecognizer, _ q: SFSpeechAudioBufferRecognitionRequest, _ dire: @escaping @Sendable (String?, Bool) -> Void) -> SFSpeechRecognitionTask { r.recognitionTask(with: q) { x, e in dire(x?.bestTranscription.formattedString, e != nil || x?.isFinal == true) } }

    private var ecoute: Bool { (moment == .yap || moment == .appel) && !pause && !bob && !pense && chantier?.question == nil }
    /// Une nouvelle phrase. L'écoute repart à chaque silence : rien ne la limite dans le temps.
    private func ecouter() {
        numero += 1; let n = numero; partiel = ""; change = Date(); tache?.cancel(); tache = nil; prise.poser(nil)
        guard ecoute, duMac, moteur.isRunning, let r = SFSpeechRecognizer(locale: Locale(identifier: Langue.voix)) else { return }
        let q = SFSpeechAudioBufferRecognitionRequest(); q.shouldReportPartialResults = true; q.addsPunctuation = true; q.requiresOnDeviceRecognition = r.supportsOnDeviceRecognition; prise.poser(q)
        tache = Self.reconnaitre(r, q) { [weak self] t, fin in DispatchQueue.main.async { MainActor.assumeIsolated { guard let self, self.numero == n else { return }; if let t { self.compris(t) }; if fin { self.clore(relance: 0.4) } } } }
    }
    /// Le texte de la phrase en cours. Après un souffle, le Mac peut repartir de zéro : ce qui précède est alors gardé.
    func compris(_ t: String) {
        guard ecoute, !t.isEmpty, t != partiel else { return }
        if partiel.count > 12, t.count < partiel.count / 2, !partiel.lowercased().hasPrefix(t.lowercased().prefix(6)) { let a = partiel; partiel = ""; phrase(a); guard ecoute else { return } }
        partiel = t; change = Date(); if moment == .yap { montrer(t, fini: false) }
    }
    private func entendre(_ f: Double) { let v = onde.mesurer(f, ouvert: ecoute); if v { fort = Date() } }
    /// Un silence termine la phrase. Une pièce bruyante ne l'empêche pas : le texte qui ne bouge plus suffit.
    private func guetter() {
        tours += 1
        guard ecoute else { if !partiel.isEmpty || tache != nil { partiel = ""; ecouter() }; return }
        if tache == nil, duMac, moteur.isRunning, Date().timeIntervalSince(change) > 0.5 { return ecouter() }
        let tu = Date().timeIntervalSince(max(change, fort)), immobile = Date().timeIntervalSince(change), assez = moment == .appel ? 1.3 : 0.9
        if !partiel.isEmpty, tu > assez || immobile > 3 { clore() }
    }
    private func clore(relance: Double = 0) {
        let t = partiel; partiel = ""; numero += 1; tache?.cancel(); tache = nil; prise.poser(nil); change = Date()
        if !t.isEmpty { phrase(t) }
        // Sans rien d'entendu, le Mac a fini de lui-même : le guetteur relance l'écoute un instant plus tard.
        if relance == 0 || !t.isEmpty { ecouter() }
    }
    private func fermer() { coupe.vider(); prise.suivre(AVAudioFormat(standardFormatWithSampleRate: 16000, channels: 1)!, nil); guet?.cancel(); guet = nil; numero += 1; tache?.cancel(); tache = nil; prise.poser(nil); if moteur.isRunning { moteur.stop(); moteur.inputNode.removeTap(onBus: 0) }; partiel = ""; onde.vider() }

    /// Une phrase est finie : une commande à Bob, du texte à écrire, ou une demande pendant un appel.
    private func phrase(_ brut: String, _ quand: Moment? = nil) {
        let moment = quand ?? self.moment, t = Dictee.commune.entendu(brut); guard t.contains(where: { $0.isLetter || $0.isNumber }) else { return }
        if chantier?.donnees.voix?.ordres != false, let o = Ordre.lire(t) {
            obeie = true; montrer("", fini: true); let appel = moment == .appel
            if appel { pense = true }
            Task { let r = await chantier?.obeir(o) ?? ""; guard appel, self.moment == .appel else { return }; pense = false; fil = chantier?.fil?.id; if !r.isEmpty, !sansVoix { parler(r) {} } }
            return
        }
        if moment == .yap { dits.append(t); montrer(t, fini: true) } else if moment == .appel { demander(t) }
    }
    private func montrer(_ t: String, fini: Bool) { NotificationCenter.default.post(name: .dicte, object: Dit(texte: t, fini: fini)) }

    // MARK: Yap

    /// Le bouton du micro et son raccourci : commencer, ou finir.
    func dicter() { if moment == .yap { finir() } else if moment == .repos || moment == .lit { Task { await commencer(.yap) } } }
    /// Rien ne part : la personne relit et envoie. Le texte est gardé dans « Mes yaps ».
    func finir() {
        guard moment == .yap else { return }; let r = partiel; partiel = ""; if !r.isEmpty { phrase(r) }
        if !duMac, let s = coupe.finir() { transcrire(s) }
        fermer(); moment = .repos; pause = false
        // Les derniers mots s'écrivent encore : le yap se range après eux.
        if reste > 0 { let f = file; Task { await f?.value; ranger(r) } } else { ranger(r) }
    }
    private func ranger(_ r: String) {
        let t = dits.joined(separator: " "); dits = []
        guard !t.isEmpty else { if r.isEmpty, !obeie { chantier?.annonce = L("Je n’ai rien entendu.") }; return }
        if chantier?.donnees.voix?.yaps != false { chantier?.donnees.yaps = Yap.garder(t, dans: chantier?.donnees.yaps) }
    }
    func basculerPause() {
        if moment == .lit { pause.toggle(); if pause { bouche.pauseSpeaking(at: .word) } else { bouche.continueSpeaking() }; enceinte.pause = pause; return }
        if !pause, moment == .yap, !partiel.isEmpty { let r = partiel; partiel = ""; phrase(r) }
        if !pause, moment == .yap, !duMac, let s = coupe.finir() { transcrire(s) }
        pause.toggle(); ecouter()
    }

    // MARK: Appel

    func raccrocher() { guard moment == .appel else { return }; fermer(); silence(); moment = .repos; pause = false; bob = false; pense = false; fil = nil }
    private func demander(_ t: String) {
        guard let c = chantier else { return }
        if let f = fil, c.occupe(f) { montrer(t, fini: true); return }
        pense = true; if let f = fil { c.envoyer(t, dans: f) } else { c.commencer(t); fil = c.fil?.id }
        // Rien n'est parti : il manque un dossier ou une IA.
        guard let f = fil, c.occupe(f) else { return raccrocher() }
    }
    /// Bob a fini de répondre. Vrai si l'appel s'en charge : il dit la réponse, puis écoute de nouveau.
    func repondu(_ id: UUID, _ m: MessageCode?) -> Bool {
        guard moment == .appel, id == fil else { return false }; pense = false
        guard !sansVoix, let m, m.panne != true else { return true }
        parler([Ordre.dire(m.texte), m.suite == .attente ? L("Les changements vous attendent à l’écran : c’est à vous de cliquer.") : ""].filter { !$0.isEmpty }.joined(separator: "\n")) {}; return true
    }
    func couper() { if pense, !bob { if let f = fil { chantier?.arreter(f) }; pense = false } else { taire() } }
    func basculerVoix() { sansVoix.toggle() }
    /// Jamais de micro ouvert sans la barre pour le dire : sur un autre écran, tout s'arrête.
    func quitter() { switch moment { case .yap: finir(); case .appel: raccrocher(); case .lit: taire(); case .repos: break } }

    // MARK: La voix de Bob

    private func parler(_ t: String, langue: String = "", _ apres: @escaping () -> Void) {
        silence(); guard !t.isEmpty else { return apres() }; bob = true; pause = false
        parole = Task { [weak self] in do { try await self?.direTout(t, langue: langue) } catch { return }; guard !Task.isCancelled, let self, self.bob else { return }; self.bob = false; self.parole = nil; apres() }
    }
    /// Une phrase dite par la voix du Mac.
    func duMac(_ t: String, _ l: String) async throws {
        let u = AVSpeechUtterance(string: t), toutes = AVSpeechSynthesisVoice.speechVoices(), reg = l == Langue.ici ? Langue.voix : ["fr": "fr-FR", "en": "en-US"][l] ?? Langue.voix
        u.rate = AVSpeechUtteranceDefaultSpeechRate * Float(chantier?.donnees.voix?.vitesse ?? 1); u.voice = (l == Langue.ici ? chantier?.aise.voix.flatMap(AVSpeechSynthesisVoice.init(identifier:)) : nil) ?? toutes.filter { $0.language == reg }.max { $0.quality.rawValue < $1.quality.rawValue } ?? AVSpeechSynthesisVoice(language: reg)
        let n = ObjectIdentifier(u); dite = n; bouche.speak(u); var s = 0.0
        // Certaines voix ne disent jamais qu'elles ont fini : passé un temps large, on continue.
        while dite == n { try await Task.sleep(for: .milliseconds(40)); if !pause { s += 0.04 }; if s > 8 + Double(t.count) * 0.2 { bouche.stopSpeaking(at: .immediate); dite = nil } }
    }
    /// Plus rien ne se dit, quelle que soit la voix.
    private func silence() { parole?.cancel(); parole = nil; dite = nil; bouche.stopSpeaking(at: .immediate); enceinte.taire(); VoixLocale.commune.taire() }
    func exemple(_ l: String = "") { quitter(); moment = .lit; parler(l == "en" && Langue.ici != "en" ? "Hello, I am Bob. This is my voice." : l == "fr" && Langue.ici != "fr" ? "Bonjour, je suis Bob. Voici ma voix." : L("Bonjour, je suis Bob. Voici ma voix."), langue: l) { [weak self] in self?.moment = .repos } }
    /// Lit une réponse, sans son code.
    func lire(_ t: String, _ id: UUID) {
        if lue == id { return taire() }; quitter(); let x = Ordre.dire(t); guard !x.isEmpty else { return }
        lue = id; moment = .lit; parler(x) { [weak self] in self?.lue = nil; self?.moment = .repos }
    }
    /// Bob raconte la discussion ouverte, ou la dernière : ce qui a changé, ce qui attend, puis sa réponse.
    func raconter() {
        guard moment == .repos, let c = chantier else { return }
        let f = c.fil.flatMap { $0.messages.isEmpty ? nil : $0 } ?? c.donnees.fils.last { $0.essaiDe == nil && !$0.messages.isEmpty }
        if let f, c.occupe(f.id) { moment = .lit; return parler(L("Je travaille encore. Je vous raconte dès que j’ai fini.")) { [weak self] in self?.moment = .repos } }
        guard let f, let t = Self.recit(f) else { c.annonce = L("Rien à raconter pour l’instant."); return }
        moment = .lit; parler(t) { [weak self] in self?.moment = .repos }
    }
    static func recit(_ f: Fil) -> String? {
        guard let g = f.messages.last(where: { !$0.deMoi && !$0.texte.isEmpty && $0.panne != true }) else { return nil }
        let n = (g.bilan ?? []).map { ($0.p as NSString).lastPathComponent }, noms = n.count > 3 ? L("\(String(n.count)) fichiers") : n.joined(separator: ", "); var l = [String(f.titre.prefix(120)) + "."]
        if !n.isEmpty { l.append(g.suite == .ecrit ? L("J’ai changé \(noms).") : L("J’ai préparé des changements : \(noms).")) }
        l.append(Ordre.dire(g.texte)); if !f.attente.isEmpty { l.append(L("Les changements vous attendent à l’écran : c’est à vous de cliquer.")) }
        return l.joined(separator: "\n")
    }
    func taire() { silence(); bob = false; pause = false; lue = nil; if moment == .lit { moment = .repos } }
    nonisolated func speechSynthesizer(_ s: AVSpeechSynthesizer, didFinish u: AVSpeechUtterance) { finie(ObjectIdentifier(u)) }
    nonisolated func speechSynthesizer(_ s: AVSpeechSynthesizer, didCancel u: AVSpeechUtterance) { finie(ObjectIdentifier(u)) }
    nonisolated private func finie(_ n: ObjectIdentifier) { Task { @MainActor in if self.dite == n { self.dite = nil } } }
    // La voix du Mac ne se mesure pas : le ruban bat à chaque mot qu'elle annonce.
    nonisolated func speechSynthesizer(_ s: AVSpeechSynthesizer, willSpeakRangeOfSpeechString r: NSRange, utterance u: AVSpeechUtterance) { Task { @MainActor in self.onde.battement = Date().timeIntervalSinceReferenceDate } }
}
extension Notification.Name {
    static let dicte = Notification.Name("workingbob.dicte")
    /// Envoyer ou effacer ce qui est écrit, à la voix. L'objet dit lequel.
    static let ecrit = Notification.Name("workingbob.ecrit")
}
struct ReglagesVoix: Codable, Equatable {
    var barre = true, ordres = true, appel = true, raconte = true, yaps = true
    /// Qui écrit la dictée (rien : ce Mac), le nettoyage, le dictionnaire, la vitesse de la voix, et l'enregistrement envoyé tel quel.
    var moteur: String?, net: Bool?, dico: String?, vitesse: Double?, audio: Bool?
    /// Qui parle (rien : ce Mac ; « ici » : une voix téléchargée ; sinon un service), la voix téléchargée de chaque langue, et celle de chaque service.
    var qui: String?, gratuites: [String: String]?, services: [String: Parleur.Une]?
}

extension Chantier {
    var voixIci: Bool { if case .fil = page { true } else { page == .accueil } }
    /// Fait ce que la voix commande, et rend ce que Bob en dit. Rien ici ne donne un accord, n'écrit un fichier ni n'envoie sur GitHub.
    func obeir(_ o: Ordre) async -> String {
        func dit(_ t: String) -> String { annonce = t; return t }
        func trouver(_ n: String) -> Projet? { Ordre.proche(n, donnees.projets.map { ($0.nom, $0) }) }
        func changer(_ dite: String, neuve: Bool) async -> String {
            guard let p = projet else { return dit(L("Ouvrez d’abord un dépôt.")) }
            if fil?.attente.isEmpty == false { return dit(L("Des modifications attendent dans ce dépôt. Écrivez-les ou annulez-les d’abord.")) }
            do {
                let g: EtatGit = try await Liaison.commune.faire(.git(p.chemin)); guard let b = neuve ? Ordre.nomBranche(dite) : Ordre.proche(dite, g.branches.map { ($0, $0) }), !b.isEmpty else { return dit(L("Je ne trouve pas la branche « \(dite) ».")) }
                if b != g.branche { try await Liaison.commune.faire(.branche(p.chemin, b, neuve)); await relire() }; return dit(L("Branche \(b)."))
            } catch { dire(error); return annonce ?? "" }
        }
        switch o {
        case .accord: return dit(L("La voix ne peut pas le faire : c’est à vous de cliquer."))
        case .projet: return dit(L("Un projet n’est pas un dépôt. Pour ouvrir du code, dites « dépôt »."))
        case .neuve(let d, let b):
            let p = d.isEmpty ? projet ?? donnees.projets.last : trouver(d); guard let p else { return dit(d.isEmpty ? L("Ouvrez d’abord un dépôt.") : L("Je ne trouve pas le dépôt « \(d) ».")) }
            nouveau(p.id); return b.isEmpty ? dit(L("Nouvelle discussion dans \(p.nom).")) : await changer(b, neuve: false)
        case .depot(let d, let b): guard let p = trouver(d) else { return dit(L("Je ne trouve pas le dépôt « \(d) »."))}; nouveau(p.id); return b.isEmpty ? dit(L("Dépôt \(p.nom).")) : await changer(b, neuve: false)
        case .ajoute(let d):
            guard let p = trouver(d) else { return dit(L("Je ne trouve pas le dépôt « \(d) ».")) }; guard let f = fil else { return dit(L("Ouvrez d’abord un dépôt.")) }
            if f.projet != p.id, !(f.plus ?? []).contains(p.id) { self.changer(f.id) { $0.plus = ($0.plus ?? []) + [p.id] }; await relire() }; return dit(L("\(p.nom) est ajouté à cette discussion."))
        case .branche(let b, let n): return await changer(b, neuve: n)
        case .fil(let t): guard let f = Ordre.proche(t, donnees.fils.reversed().filter { $0.essaiDe == nil && !$0.messages.isEmpty }.map { ($0.titre, $0) }) else { return dit(L("Je ne trouve pas la discussion « \(t) ».")) }; aller(f.id); return dit(String(f.titre.prefix(80)))
        case .ia(let n): guard let x = Ordre.proche(n, ias.map { ($0.nom, $0) }) else { return dit(L("Je ne trouve pas l’IA « \(n) ».")) }; donnees.modele = x.id; return dit(x.nom)
        case .page(let p):
            switch p {
            case .reglages: page = .reglages
            case .pr, .tickets: github.onglet = p == .pr ? .demandes : .tickets; page = .github
            case .usage: page = .usage
            case .accueil: accueillir()
            case .terminal: terminal()
            case .ia: NotificationCenter.default.post(name: .ecrit, object: "ia")
            case .fichiers, .modifications, .navigateur: guard fil != nil else { return dit(L("Ouvrez d’abord un dépôt.")) }; donnees.droite = true; volet = p == .fichiers ? .fichiers : p == .modifications ? .modifications : .navigateur
            }
        case .plan, .question, .agent:
            let m: Mode = o == .plan ? .plan : o == .question ? .question : .agent; if let f = fil { self.changer(f.id) { $0.mode = m == .agent ? nil : m } } else { modeNeuf = m }
        case .faire(let g):
            switch g {
            case .cote: if let f = donnees.fils.last(where: { $0.id != fil?.id && $0.essaiDe == nil && !$0.messages.isEmpty && !cotes.contains($0.id) }) { acote(f.id) }
            case .relire: if let f = fil, !f.attente.isEmpty { await relirePassages(f.id) } else { return dit(L("Il n’y a rien à changer.")) }
            case .plusieurs: if projet != nil, !occupe(fil?.id) { concours = true }
            case .suivante, .precedente: let l = donnees.fils.filter { $0.essaiDe == nil && !$0.messages.isEmpty }; if !l.isEmpty { let i = l.firstIndex { $0.id == fil?.id } ?? 0; aller(l[(i + (g == .suivante ? 1 : -1) + l.count) % l.count].id) }
            case .arreter: if let f = fil { arreter(f.id) }
            }
        case .lanceAgent(let n):
            guard !n.isEmpty else { listeAgents = true; return "" }; guard let t = Ordre.proche(n, (donnees.taches ?? []).map { ($0.titre, $0) }) else { return dit(L("Je ne trouve pas l’agent « \(n) ».")) }; lancerTache(t); return dit(L("Agent lancé : \(t.titre)"))
        case .agentNeuf: faire("agentneuf")
        case .envoie, .efface: NotificationCenter.default.post(name: .ecrit, object: o == .envoie ? "envoie" : "efface")
        case .retour: accueillir()
        case .aide: Voix.commune.aide = true
        }
        return ""
    }
}
#endif
