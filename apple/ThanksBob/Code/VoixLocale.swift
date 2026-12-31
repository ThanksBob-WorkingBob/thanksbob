#if os(macOS)
import Atelier
import AVFoundation
import CryptoKit
import Observation
import SwiftUI
import WebKit

// La voix de Bob : celle du Mac, une voix téléchargée, ou un service en ligne. Même travail que docs/js/voix-bob.js et voix-locale.js.

/// Les voix téléchargées. Elles tournent dans une page cachée, avec les mêmes fichiers que sur PC, et rien de ce qu'elles lisent ne sort d'ici.
@MainActor @Observable
final class VoixLocale: NSObject, WKScriptMessageHandler, WKURLSchemeHandler, WKNavigationDelegate {
    static let commune = VoixLocale()
    typealias Flux = AsyncThrowingStream<[Float], Error>
    nonisolated static let dossier = URL.applicationSupportDirectory.appending(path: "voix")
    nonisolated private static func ou(_ l: String) -> URL { dossier.appending(path: l) }
    /// Les langues dont le modèle est installé.
    private(set) var posees = Set(VoixGratuite.modeles.keys.filter { FileManager.default.fileExists(atPath: VoixLocale.ou($0).appending(path: "verifie").path(percentEncoded: false)) })
    /// La langue qui se télécharge, et la part déjà reçue.
    private(set) var prend: String?
    private(set) var part = 0.0
    @ObservationIgnored private var tache: Task<Void, Never>?
    @ObservationIgnored private var vue: WKWebView?
    @ObservationIgnored private var prete = false
    @ObservationIgnored private var attente: [String] = []
    @ObservationIgnored private var suites: [Int: Flux.Continuation] = [:]
    @ObservationIgnored private var nums = 0
    @ObservationIgnored private var signe = Date()
    @ObservationIgnored private var garde: Task<Void, Never>?

    // MARK: Installer

    func installer(_ l: String, _ c: Chantier) {
        guard tache == nil, let m = VoixGratuite.modeles[l] else { return }; prend = l; part = 0
        tache = Task { defer { tache = nil; prend = nil }
            do {
                let d = Self.ou(l); try FileManager.default.createDirectory(at: d, withIntermediateDirectories: true); var racine = Self.dossier, r = URLResourceValues(); r.isExcludedFromBackup = true; try? racine.setResourceValues(r)
                let libre = try d.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey]).volumeAvailableCapacityForImportantUsage ?? .max; guard libre == 0 || libre > 400_000_000 else { throw PanneInstallation.place }
                let total = Double(m.pieces.reduce(0) { $0 + $1.taille }); var fait = 0.0
                for p in m.pieces {
                    let u = d.appending(path: p.nom), base = fait; if !FileManager.default.fileExists(atPath: u.path(percentEncoded: false)) { try await Telechargeur.telecharger(URL(string: m.racine + p.chemin)!, vers: u, debut: nil) { x in Task { @MainActor in if VoixLocale.commune.prend == l { VoixLocale.commune.part = (base + x * Double(p.taille)) / total } } } }
                    guard try await Task.detached(operation: { try Self.empreinte(u) }).value == p.empreinte else { try? FileManager.default.removeItem(at: u); throw PanneInstallation.fichier }; fait += Double(p.taille); part = fait / total
                }
                try Data().write(to: d.appending(path: "verifie")); posees.insert(l); var v = c.donnees.voix ?? ReglagesVoix(); v.qui = "ici"; c.donnees.voix = v; c.annonce = L("La voix est prête")
            } catch PanneInstallation.place { c.annonce = L("Il n’y a pas assez de place sur cet appareil pour cette voix.") } catch PanneInstallation.fichier { c.annonce = L("La voix n’a pas pu s’installer sur cet appareil.") } catch { if !Task.isCancelled { c.annonce = L("Le téléchargement s’est arrêté. Relancez-le : il reprendra où il en était.") } }
        }
    }
    func arreter() { tache?.cancel() }
    func supprimer(_ l: String, _ c: Chantier) { fermer(); try? FileManager.default.removeItem(at: Self.ou(l)); posees.remove(l); if posees.isEmpty, c.donnees.voix?.qui == "ici" { c.donnees.voix?.qui = nil }; c.annonce = L("Les voix sont supprimées de cet appareil.") }
    nonisolated private static func empreinte(_ u: URL) throws -> String { let f = try FileHandle(forReadingFrom: u); defer { try? f.close() }; var h = SHA256(); while let d = try f.read(upToCount: 8 << 20), !d.isEmpty { h.update(data: d) }; return h.finalize().map { String(format: "%02x", $0) }.joined() }

    // MARK: Parler

    /// La voix d'une langue : celle choisie, sinon la première.
    func voix(_ l: String, _ r: ReglagesVoix?) -> VoixGratuite? { guard posees.contains(l) else { return nil }; let v = VoixGratuite.voix.filter { $0.l == l }; return v.first { $0.id == r?.gratuites?[l] } ?? v.first }
    /// Le son d'une phrase, par morceaux, dès qu'ils sont prêts.
    func dire(_ t: String, _ v: VoixGratuite) -> Flux {
        nums += 1; let n = nums; if vue == nil { ouvrir() }
        return Flux { k in suites[n] = k; guetter(); envoyer(.objet([("n", .nombre(String(n))), ("dire", .texte(t)), ("voix", .texte(v.id))])) }
    }
    /// Le modèle se charge d'avance : la première phrase n'attend pas.
    func chauffer(_ v: VoixGratuite) { _ = dire("", v) }
    func taire() { guard vue != nil, !suites.isEmpty else { return }; envoyer(.objet([("stop", .nombre(String(nums)))])); for k in suites.values { k.finish() }; suites = [:] }
    private func envoyer(_ j: J) { let s = "bob(\(j.ecrit.replacingOccurrences(of: "\u{2028}", with: " ").replacingOccurrences(of: "\u{2029}", with: " ")))"; if prete { vue?.evaluateJavaScript(s) { _, _ in } } else { attente.append(s) } }
    /// Une page tombée ou muette ne doit jamais faire attendre pour toujours : la voix du Mac prend la suite.
    private func guetter() {
        signe = Date(); guard garde == nil else { return }
        garde = Task { [weak self] in
            while let s = self, !s.suites.isEmpty, !Task.isCancelled { if Date().timeIntervalSince(s.signe) > 60 { s.garde = nil; return s.tomber("rien depuis une minute") }; try? await Task.sleep(for: .seconds(2)) }
            self?.garde = nil
        }
    }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { if w === vue { tomber("la page s'est arrêtée") } }
    private func tomber(_ e: String) { Carnet.noter("Voix : \(e)"); for k in suites.values { k.finish(throwing: Atelier.Panne("voix")) }; suites = [:]; fermer() }
    func fermer() { for k in suites.values { k.finish() }; suites = [:]; vue?.stopLoading(); vue?.configuration.userContentController.removeAllScriptMessageHandlers(); vue = nil; prete = false; attente = [] }
    /// La page n'est jamais montrée : sans « none », macOS endort ce qu'on ne voit pas, et la voix s'arrête.
    private func ouvrir() {
        let k = WKWebViewConfiguration(); k.websiteDataStore = .nonPersistent(); k.preferences.inactiveSchedulingPolicy = .none; k.setURLSchemeHandler(self, forURLScheme: "bobvoix"); k.userContentController.add(self, name: "dit")
        let v = WKWebView(frame: .zero, configuration: k); v.navigationDelegate = self; vue = v; prete = false; v.load(URLRequest(url: URL(string: "bobvoix://ici/js/page.html")!))
    }
    /// Le script de PC croit être dans son fil à part : on lui prête ce qu'il y trouve. Il ne va jamais sur Internet.
    nonisolated private static let page = """
    <!doctype html><meta charset="utf-8"><script type="module">
    const dit = m => webkit.messageHandlers.dit.postMessage(m), R = globalThis.Response;
    const b64 = f => { const o = new Uint8Array(f.buffer, f.byteOffset, f.byteLength); let s = ''; for (let i = 0; i < o.length; i += 32768) s += String.fromCharCode.apply(null, o.subarray(i, i + 32768)); return btoa(s); };
    Object.defineProperty(globalThis, 'postMessage', { value: m => dit(m.son ? { n: m.n, son: b64(m.son) } : m), configurable: true });
    const caisse = { match: async k => { k = String(k); if (k.endsWith('#verifie')) return new R('1'); const [u, p] = k.split('?part='); const r = await fetch('/modele/' + (u.includes('/Vincweb/') ? 'fr' : 'en') + '/' + u.split('/').at(-1) + '?part=' + p); return r.ok ? r : undefined; }, put: async () => {}, delete: async () => {} };
    Object.defineProperty(globalThis, 'caches', { value: { open: async () => caisse }, configurable: true });
    addEventListener('unhandledrejection', e => dit({ panne: String(e.reason) }));
    try { await import('./voix-locale.js'); globalThis.bob = d => globalThis.onmessage({ data: d }); dit({ pret: 1 }); } catch (e) { dit({ panne: String(e) }); }
    </script>
    """
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard let d = m.body as? [String: Any] else { return }; signe = Date()
        if d["pret"] != nil { prete = true; let l = attente; attente = []; for s in l { vue?.evaluateJavaScript(s) { _, _ in } }; return }
        if let e = d["panne"] as? String { return tomber(e) }; guard let n = d["n"] as? Int, let k = suites[n] else { return }
        if let s = d["son"] as? String, let b = Data(base64Encoded: s) { k.yield(b.withUnsafeBytes { r in (0..<b.count / 4).map { r.loadUnaligned(fromByteOffset: $0 * 4, as: Float.self) } }) }
        else if let e = d["erreur"] as? String { Carnet.noter("Voix : \(e)"); suites[n] = nil; k.finish(throwing: Atelier.Panne("voix")) } else if d["fin"] != nil { suites[n] = nil; k.finish() }
    }
    func webView(_ w: WKWebView, start t: any WKURLSchemeTask) {
        guard let u = t.request.url else { return t.didFailWithError(URLError(.badURL)) }; let n = u.lastPathComponent, c = u.pathComponents; var d: Data?, sorte = "text/javascript"
        if n == "page.html" { d = Data(Self.page.utf8); sorte = "text/html" }
        else if c.count == 4, c[1] == "modele", let p = VoixGratuite.modeles[c[2]]?.pieces.first(where: { $0.nom == n }), let i = URLComponents(url: u, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "part" })?.value.flatMap(Int.init), i >= 0, i * (32 << 20) < p.taille, let f = try? FileHandle(forReadingFrom: Self.ou(c[2]).appending(path: n)) {
            try? f.seek(toOffset: UInt64(i * (32 << 20))); d = try? f.read(upToCount: 32 << 20); try? f.close(); sorte = "application/octet-stream"
        } else if ["voix-locale.js", "voix-liste.js", "voix-moteur.js", "morceaux.js", "ort.wasm.min.mjs", "ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"].contains(n), let b = Bundle.main.url(forResource: n, withExtension: nil) { d = try? Data(contentsOf: b); if n.hasSuffix(".wasm") { sorte = "application/wasm" } }
        guard let d, let r = HTTPURLResponse(url: u, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": sorte, "Content-Length": String(d.count)]) else { return t.didFailWithError(URLError(.fileDoesNotExist)) }
        t.didReceive(r); t.didReceive(d); t.didFinish()
    }
    func webView(_ w: WKWebView, stop t: any WKURLSchemeTask) {}
}

/// Fait entendre un son : des morceaux qui arrivent au fur et à mesure, ou un fichier entier. La hauteur de la voix ne change pas avec sa vitesse.
@MainActor final class Enceinte {
    private let moteur = AVAudioEngine(), lecteur = AVAudioPlayerNode(), pas = AVAudioUnitTimePitch(), forme = AVAudioFormat(standardFormatWithSampleRate: 24000, channels: 1)!
    private var branche = false, disque: AVAudioPlayer?, tour = 0
    /// Le compte des morceaux qui restent à entendre, touché depuis le fil du son.
    private final class Reste: @unchecked Sendable { private let v = NSLock(); private var n = 0; func plus(_ x: Int) { v.withLock { n += x } }; var vide: Bool { v.withLock { n == 0 } } }
    var pause = false { didSet { if pause { lecteur.pause(); disque?.pause() } else { if moteur.isRunning { lecteur.play() }; disque?.play() } } }
    func taire() { tour += 1; pause = false; lecteur.stop(); disque?.stop(); disque = nil; if moteur.isRunning { moteur.stop() } }
    private func battre(_ f: () -> Void, tant: () -> Bool) async throws { while tant() { try await Task.sleep(for: .milliseconds(60)); if !pause { f() } } }
    func jouer(_ s: VoixLocale.Flux, vite: Double, battement: () -> Void) async throws {
        if !branche { moteur.attach(lecteur); moteur.attach(pas); moteur.connect(lecteur, to: pas, format: forme); moteur.connect(pas, to: moteur.mainMixerNode, format: forme); branche = true }
        let t = tour, reste = Reste(); pas.rate = Float(vite); if !moteur.isRunning { try moteur.start() }
        for try await x in s where !x.isEmpty {
            try Task.checkCancellation(); guard t == tour, let b = AVAudioPCMBuffer(pcmFormat: forme, frameCapacity: AVAudioFrameCount(x.count)) else { throw CancellationError() }; b.frameLength = AVAudioFrameCount(x.count); x.withUnsafeBufferPointer { b.floatChannelData![0].update(from: $0.baseAddress!, count: x.count) }
            reste.plus(1); Self.poser(b, lecteur, reste); if !pause { lecteur.play() }; battement()
        }
        try await battre(battement) { t == self.tour && !reste.vide }; try Task.checkCancellation()
    }
    // Le rappel vient du fil du son.
    nonisolated private static func poser(_ b: AVAudioPCMBuffer, _ l: AVAudioPlayerNode, _ r: Reste) { l.scheduleBuffer(b, completionCallbackType: .dataPlayedBack) { _ in r.plus(-1) } }
    func jouer(_ d: Data, vite: Double, battement: () -> Void) async throws {
        let t = tour, a = try AVAudioPlayer(data: d); a.enableRate = true; a.rate = Float(vite); disque = a; if !pause { guard a.play() else { throw Atelier.Panne("voix") } }
        try await battre(battement) { t == self.tour && (self.pause || a.isPlaying) }; try Task.checkCancellation()
    }
}

extension Voix {
    static func cle(_ p: Parleur) -> String? { p.chez.flatMap { Trousseau.lire($0) } ?? Trousseau.lire("dictee-" + p.rawValue) }
    static func poser(_ p: Parleur, _ k: String) { if let f = p.chez { Trousseau.poser(f, k) } else { Trousseau.poser("dictee-" + p.rawValue, k) } }
    static let va: @Sendable (URLRequest) async throws -> (Data, Int) = { q in let (d, r) = try await URLSession(configuration: .ephemeral, delegate: SansDetour.commun, delegateQueue: nil).data(for: q); return (d, (r as? HTTPURLResponse)?.statusCode ?? 0) }
    static func motif(_ p: Parleur, _ e: Error) -> String {
        switch e as? Parleur.Refus {
        case .muet: L("\(p.nom) ne répond pas. Vérifiez votre connexion."); case .droit: L("Votre clé \(p.nom) n’a pas le droit de parler. Sur son site, donnez-lui « Text to Speech » et la lecture des voix (« Voices »).")
        case .credit: L("Votre compte \(p.nom) n’a plus de crédit, ou cette voix demande une offre payante."); case .cle: L("\(p.nom) a refusé votre clé. Reliez-la à nouveau."); case .trop: L("\(p.nom) reçoit trop de demandes de votre compte. Attendez une minute."); default: L("\(p.nom) n’a pas pu lire ce texte.")
        }
    }
    /// Qui parle : rien (ce Mac), une voix téléchargée ou un service. Un choix devenu impossible revient au Mac.
    enum Qui: Equatable { case mac, ici, service(Parleur) }
    var qui: Qui { let q = chantier?.donnees.voix?.qui ?? ""; if q == "ici" { return VoixLocale.commune.posees.isEmpty ? .mac : .ici }; return Parleur(rawValue: q).flatMap { Self.cle($0) == nil ? nil : .service($0) } ?? .mac }
    private func gratuite(_ l: String) -> VoixGratuite? { let v = VoixLocale.commune, r = chantier?.donnees.voix; return v.voix(l, r) ?? v.voix(Langue.ici, r) ?? v.posees.sorted().first.flatMap { v.voix($0, r) } }
    func chauffer() { if qui == .ici, let v = gratuite(Langue.ici) { VoixLocale.commune.chauffer(v) } }
    private func service(_ p: Parleur, _ t: String, _ l: String) async throws -> Data {
        guard let k = Self.cle(p) else { throw Parleur.Refus.cle }; var v = chantier?.donnees.voix?.services?[p.rawValue]
        if v == nil, let x = try await p.voix(cle: k, langue: Langue.ici, va: Self.va).first { v = x; var r = chantier?.donnees.voix ?? ReglagesVoix(); r.services = (r.services ?? [:]).merging([p.rawValue: x]) { $1 }; chantier?.donnees.voix = r }
        guard let v else { throw Parleur.Refus.autre }; return try await p.dire(t, voix: v.id, langue: l, cle: k, va: Self.va)
    }
    /// Lit un texte, phrase par phrase. Une phrase se prépare pendant que la précédente se dit : on n'attend que la première. Si une voix tombe en panne, celle du Mac finit le texte.
    func direTout(_ t: String, langue: String = "") async throws {
        // Une phrase trop courte pour se reconnaître (« Hello, Bob. ») garde la langue du texte entier.
        let base = langue.isEmpty ? VoixDite.langue(t, sinon: Langue.ici) : langue; var q = qui, l = VoixDite.phrases(t, max: q == .ici ? 150 : 220); if case .service = q { l = VoixDite.grouper(l) }
        let vite = chantier?.donnees.voix?.vitesse ?? 1, bat = { [onde] in onde.battement = Date().timeIntervalSinceReferenceDate }
        var flux: [Int: VoixLocale.Flux] = [:], sons: [Int: Task<Data, Error>] = [:]; defer { sons.values.forEach { $0.cancel() } }
        func prendre(_ i: Int) {
            guard l.indices.contains(i) else { return }; let g = VoixDite.langue(l[i], sinon: base), s = l[i]
            switch q { case .mac: break; case .ici: if flux[i] == nil, let v = gratuite(g) { flux[i] = VoixLocale.commune.dire(s, v) }; case .service(let p): if sons[i] == nil { sons[i] = Task { try await self.service(p, s, g) } } }
        }
        for i in l.indices {
            try Task.checkCancellation(); prendre(i); var panne: String?
            do {
                switch q {
                case .mac: break
                case .ici: guard let s = flux.removeValue(forKey: i) else { throw Atelier.Panne("voix") }; prendre(i + 1); try await enceinte.jouer(s, vite: vite == 0.8 ? 0.85 : vite, battement: bat); continue
                case .service: guard let s = sons.removeValue(forKey: i) else { throw Atelier.Panne("voix") }; let d = try await withTaskCancellationHandler { try await s.value } onCancel: { s.cancel() }; prendre(i + 1); try await enceinte.jouer(d, vite: vite == 0.8 ? 0.85 : vite, battement: bat); continue
                }
            } catch { try Task.checkCancellation(); if case .service(let p) = q, error is Parleur.Refus { panne = Self.motif(p, error) } else { panne = L("La voix choisie n’a pas marché.") } }
            if let panne { q = .mac; VoixLocale.commune.taire(); sons.values.forEach { $0.cancel() }; sons = [:]; chantier?.annonce = panne + " " + L("Bob continue avec la voix de l’ordinateur.") }
            try await duMac(l[i], VoixDite.langue(l[i], sinon: base))
        }
    }
}

// MARK: Les réglages

struct VoixDeBobVue: View {
    @Environment(Chantier.self) private var c
    @State private var relie: Parleur?
    @State private var choisit: Parleur?
    private func changer(_ f: (inout ReglagesVoix) -> Void) { var r = c.donnees.voix ?? ReglagesVoix(); f(&r); c.donnees.voix = r }
    private static let duMac: [AVSpeechSynthesisVoice] = AVSpeechSynthesisVoice.speechVoices().filter { $0.language.prefix(2) == Langue.voix.prefix(2) }
    static func accent(_ d: String) -> String { d == "gb" ? L("accent britannique") : d == "us" ? L("accent américain") : d }
    private func prendre(_ q: String) {
        Voix.commune.taire()
        if q == "ici", VoixLocale.commune.posees.isEmpty { return telecharger(Langue.ici == "en" ? "en" : "fr") }
        if let p = Parleur(rawValue: q) { if Voix.cle(p) == nil { relie = p; return }; changer { $0.qui = q }; if c.donnees.voix?.services?[q] == nil { choisit = p } else { Voix.commune.exemple() }; return }
        if q.isEmpty { VoixLocale.commune.fermer() }; changer { $0.qui = q.isEmpty ? nil : q }; Voix.commune.exemple()
    }
    private func telecharger(_ l: String) {
        guard VoixLocale.commune.prend == nil, let m = VoixGratuite.modeles[l] else { c.annonce = L("Le téléchargement est en cours."); return }
        c.demander(l == "fr" ? L("Télécharger les voix françaises ?") : L("Télécharger les voix anglaises ?"), VoixGratuite.voix.filter { $0.l == l }.map(\.n).joined(separator: ", ") + ". " + L("Elles parlent sans Internet et sans compte, et rien de ce qu’elles lisent ne sort de cet appareil.") + "\n\n" + L("\(String(m.mo)) Mo, une seule fois. Modèle \(m.n), de \(m.par), licence \(m.licence).") + "\n\n" + L("C’est une voix de synthèse : ne la faites pas passer pour une vraie personne."), oui: L("Télécharger")) { if $0 { VoixLocale.commune.installer(l, c); c.annonce = L("La voix se télécharge. Vous pouvez continuer.") } }
    }
    private func un(_ q: String, _ n: String, _ d: String, _ ici: String, logo: String? = nil) -> some View { CarteDessinee(nom: n, dit: d, dessin: "rgvq:" + q, logo: logo, oui: ici == q) { prendre(q) } }
    var body: some View {
        let v = VoixLocale.commune, q = switch Voix.commune.qui { case .mac: ""; case .ici: "ici"; case .service(let p): p.rawValue }
        VStack(alignment: .leading, spacing: 14) {
            Text(L("La voix de Bob")).font(.headline)
            Text(L("C’est la voix qui lit les réponses et qui vous parle pendant un appel. La dictée, plus bas, écrit ce que vous dites : elle se choisit à part.")).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true)
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 200), spacing: 10)], spacing: 10) {
                un("", L("Ordinateur"), L("Les voix déjà sur cet appareil."), q); un("ici", L("À télécharger"), L("Gratuites, sans compte. Français et anglais."), q)
                ForEach(Parleur.allCases) { p in un(p.rawValue, p.nom, Voix.cle(p) != nil ? L("En ligne. Clé reliée.") : L("En ligne, avec votre clé."), q, logo: Fournisseur(rawValue: p.rawValue)?.famille ?? p.nom) }
            }
            if q.isEmpty, !Self.duMac.isEmpty { Picker(L("Voix"), selection: Binding { c.aise.voix ?? "" } set: { c.aise.voix = $0.isEmpty ? nil : $0; Voix.commune.exemple() }) { Text(L("Automatique")).tag(""); ForEach(Self.duMac, id: \.identifier) { Text($0.name).tag($0.identifier) } }.fixedSize() }
            if q == "ici" {
                ForEach(["fr", "en"], id: \.self) { l in if v.posees.contains(l) { HStack {
                    let ici = v.voix(l, c.donnees.voix)?.id
                    Souple { ForEach(VoixGratuite.voix.filter { $0.l == l }) { x in Button { changer { $0.gratuites = ($0.gratuites ?? [:]).merging([l: x.id]) { $1 } }; Voix.commune.exemple(l) } label: { HStack(spacing: 6) { if ici == x.id { Image(systemName: "checkmark") }; Text(x.n).bold(); Text([x.homme ? L("Voix d’homme") : L("Voix de femme"), Self.accent(x.accent)].filter { !$0.isEmpty }.joined(separator: ", ")).foregroundStyle(Palette.doux) } }.buttonStyle(Second()) } }
                    Spacer(); Button(l == "fr" ? L("Supprimer les voix françaises") : L("Supprimer les voix anglaises")) { v.supprimer(l, c) }.buttonStyle(Second())
                } } else if v.prend != l { Button(l == "fr" ? L("Ajouter les voix françaises") : L("Ajouter les voix anglaises")) { telecharger(l) }.buttonStyle(Second()) } }
                Text(L("Chaque voix parle sa langue maternelle. Une réponse en anglais se lit avec la voix anglaise, une réponse en français avec la française.")).font(.callout).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true)
            }
            if let l = v.prend, let m = VoixGratuite.modeles[l] { ProgressView(value: v.part) { Text(L("La voix se télécharge : \(String(Int(v.part * Double(m.mo)))) sur \(String(m.mo)) Mo")) }; Button(L("Arrêter")) { v.arreter() }.buttonStyle(Second()) }
            if let p = Parleur(rawValue: q) {
                HStack { Text(L("Voix")).bold(); Text(c.donnees.voix?.services?[q]?.n ?? L("Automatique")); Spacer(); Button(L("Choisir")) { choisit = p }.buttonStyle(Second()); Button(L("Changer la clé")) { relie = p }.buttonStyle(Second()) }
                Text(L("\(p.nom) reçoit le texte que Bob lit, et le facture selon votre compte.")).font(.callout).foregroundStyle(Palette.doux)
            }
            ChoixDessine(L("Vitesse"), dessin: "rgvit", [(0.8, L("Lente"), "0.8"), (1.0, L("Normale"), ""), (1.2, L("Rapide"), "1.2")], Binding { c.donnees.voix?.vitesse ?? 1 } set: { x in changer { $0.vitesse = x == 1 ? nil : x } })
            HStack { Spacer(); Button(L("Écouter un exemple")) { Voix.commune.exemple() }.buttonStyle(Second()) }
        }
        .padding(16).frame(maxWidth: .infinity, alignment: .leading).cadre()
        .sheet(item: $relie) { p in RelierVoix(p: p) { changer { $0.qui = p.rawValue }; Task { try? await Task.sleep(for: .milliseconds(350)); choisit = p } } }
        .sheet(item: $choisit) { p in VoixDuService(p: p) }
    }
}
private struct RelierVoix: View {
    let p: Parleur, fait: () -> Void
    @Environment(\.dismiss) private var fermer
    @State private var cle = ""
    @State private var panne = false
    var body: some View {
        Feuille(L("Parler avec \(p.nom)"), large: 440) {
            Text(L("\(p.nom) reçoit le texte que Bob lit à voix haute, et vous facture selon votre compte. La clé reste sur cet appareil.")).fixedSize(horizontal: false, vertical: true)
            if p == .elevenlabs { Text(L("Sur le site d’ElevenLabs, donnez à la clé « Text to Speech » et la lecture des voix (« Voices »).")).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true) }
            Link(L("Obtenir une clé"), destination: p.pageCles)
            SecureField(L("Collez votre clé"), text: $cle).textFieldStyle(.plain).padding(.horizontal, 10).frame(height: 32).cadre(Palette.champ, coins: 8); if panne { Text(L("Cette clé n’a pas la bonne forme.")).foregroundStyle(Palette.rouge) }
        } bas: {
            Button(L("Annuler")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            Button(L("Relier")) { let k = cle.trimmingCharacters(in: .whitespacesAndNewlines); guard p.chez?.forme(k) ?? (k.range(of: #"^\S{20,200}$"#, options: .regularExpression) != nil) else { panne = true; return }; Voix.poser(p, k); fermer(); fait() }.buttonStyle(Premier()).keyboardShortcut(.defaultAction)
        }
    }
}
/// Les voix du compte. Celles qui ont l'accent de la langue de l'application d'abord, les autres sous un titre qui le dit.
private struct VoixDuService: View {
    let p: Parleur
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    @State private var l: [Parleur.Une]?
    @State private var panne: String?
    var body: some View {
        Feuille(L("Voix \(p.nom)"), large: 520) {
            if let panne { Text(panne).foregroundStyle(Palette.rouge).fixedSize(horizontal: false, vertical: true) } else if let l {
                let ici = l.filter(\.ici), pas = l.filter { !$0.ici }, ln = Langue.nom(Langue.ici)
                ScrollView { VStack(alignment: .leading, spacing: 10) {
                    if ici.isEmpty { Text(p == .elevenlabs ? L("Aucune voix de votre compte n’a pour langue maternelle : \(ln). Ajoutez-en une depuis la bibliothèque de voix d’ElevenLabs, elle apparaîtra ici.") : L("Aucune voix de ce compte n’a pour langue maternelle : \(ln).")).fixedSize(horizontal: false, vertical: true) } else { Text(ici.allSatisfy { $0.l == "*" } ? L("Voix qui parlent toutes les langues") : L("Voix natives · \(ln)")).font(.headline); rang(ici) }
                    if !pas.isEmpty { Text(L("Autres voix, avec leur accent")).font(.headline); rang(pas) }
                }.frame(maxWidth: .infinity, alignment: .leading) }.frame(height: 360)
            } else { HStack { ProgressView().controlSize(.small); Text(L("Je demande les voix…")) } }
        } bas: { Button(L("Fermer")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction) }
            .task { guard let k = Voix.cle(p) else { panne = Voix.motif(p, Parleur.Refus.cle); return }; do { l = try await p.voix(cle: k, langue: Langue.ici, va: Voix.va) } catch { panne = Voix.motif(p, error) } }
    }
    private func rang(_ v: [Parleur.Une]) -> some View {
        Souple { ForEach(v) { x in Button { var r = c.donnees.voix ?? ReglagesVoix(); r.services = (r.services ?? [:]).merging([p.rawValue: x]) { $1 }; r.qui = p.rawValue; c.donnees.voix = r; fermer(); Voix.commune.exemple() } label: { HStack(spacing: 6) { if c.donnees.voix?.services?[p.rawValue]?.id == x.id { Image(systemName: "checkmark") }; Text(x.n).bold(); if !x.d.isEmpty { Text(VoixDeBobVue.accent(x.d)).foregroundStyle(Palette.doux) } } }.buttonStyle(Second()) } }
    }
}
#endif
