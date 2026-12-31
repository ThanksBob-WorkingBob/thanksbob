#if os(macOS)
import AppKit
import Atelier
import Carbon.HIToolbox
import ScreenCaptureKit
import SwiftUI
import UniformTypeIdentifiers
import Vision
import WebKit

// Les captures d'écran, leur raccourci qui marche depuis toutes les applications, et la vidéo de l'écran. Rien n'est pris sans un geste de la personne.

extension Chantier {
    /// La personne choisit une zone ou une fenêtre. `devant` : la fenêtre de devant, tout de suite. L'image se joint à la demande, elle ne part pas toute seule.
    func capturer(devant: Bool = false) async {
        guard aise.sanscap != true else { annonce = L("Les captures d’écran sont éteintes dans Réglages."); return }
        let non = L("La capture n’a pas marché. Autorisez Working Bob dans Réglages Système, Confidentialité et sécurité, Enregistrement de l’écran.")
        do {
            let q: Demande = devant ? Captures.devant().map { .captureFenetre($0) } ?? .capture : .capture
            let d: Data? = try await Liaison.commune.faire(q); guard let d else { return }
            guard let i = NSImage(data: d), let r = Images.reduire(i) else { annonce = non; return }
            if aise.capmuet != true { Captures.son(aise.capson) }; if aise.capsansflash != true { Captures.eclair() }
            let mots = aise.captexte == true ? await Captures.mots(d) : nil
            if !voixIci { accueillir(); try? await Task.sleep(for: .milliseconds(300)) }; NSApp.activate(); NotificationCenter.default.post(name: .joindre, object: Jointe(nom: L("Texte de la fenêtre"), texte: mots, image: r))
        } catch { annonce = non }
    }
    /// Le raccourci de capture, pris dans tout le Mac ou rendu.
    func veillerCapture() {
        let x = Raccourci.tous.first { $0.id == "capture" }; Captures.global(aise.capglobal == true && aise.sanscap != true ? x.map(touches) : nil) { [weak self] in
            guard let self else { return }; if NSApp.isActive { Task { await self.capturer() } } else { Task { await self.capturer(devant: true) } }
        }
    }
    func filmer() { Film.commun.basculer(self) }
}

@MainActor
enum Captures {
    static let sons: [(String, String)] = [("", "Tink"), ("doux", "Pop"), ("cloche", "Glass")]
    static func son(_ k: String?) { NSSound(named: sons.first { $0.0 == k ?? "" }?.1 ?? "Tink")?.play() }
    /// Le texte lu dans l'image, sur ce Mac seulement.
    nonisolated static func mots(_ d: Data) async -> String? {
        var q = RecognizeTextRequest(); q.recognitionLevel = .accurate; q.automaticallyDetectsLanguage = true
        guard let l = try? await q.perform(on: d) else { return nil }; let t = l.compactMap { $0.topCandidates(1).first?.string }.joined(separator: "\n"); return t.isEmpty ? nil : String(t.prefix(20_000))
    }
    /// Un bref éclair à l'écran.
    static func eclair() {
        guard let e = NSScreen.main, !NSWorkspace.shared.accessibilityDisplayShouldReduceMotion else { return }
        let w = NSWindow(contentRect: e.frame, styleMask: .borderless, backing: .buffered, defer: false); w.isReleasedWhenClosed = false; w.backgroundColor = .white; w.alphaValue = 0.55; w.level = .screenSaver; w.ignoresMouseEvents = true; w.orderFrontRegardless()
        NSAnimationContext.runAnimationGroup { $0.duration = 0.35; w.animator().alphaValue = 0 } completionHandler: { MainActor.assumeIsolated { w.close() } }
    }
    /// La fenêtre de devant, qui n'est pas une des nôtres.
    static func devant() -> Int? {
        let moi = ProcessInfo.processInfo.processIdentifier, l = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] ?? []
        return l.first { w in
            guard (w[kCGWindowLayer as String] as? NSNumber)?.intValue == 0, (w[kCGWindowOwnerPID as String] as? NSNumber)?.int32Value != moi, let b = w[kCGWindowBounds as String] as? [String: Any] else { return false }
            return (b["Height"] as? NSNumber)?.doubleValue ?? 0 > 80
        }.flatMap { ($0[kCGWindowNumber as String] as? NSNumber)?.intValue }
    }
    private static var cle: EventHotKeyRef?, guet: EventHandlerRef?, pris: String?, action: () -> Void = {}
    private static let codes: [String: Int] = ["a": kVK_ANSI_A, "b": kVK_ANSI_B, "c": kVK_ANSI_C, "d": kVK_ANSI_D, "e": kVK_ANSI_E, "f": kVK_ANSI_F, "g": kVK_ANSI_G, "h": kVK_ANSI_H, "i": kVK_ANSI_I, "j": kVK_ANSI_J, "k": kVK_ANSI_K, "l": kVK_ANSI_L, "m": kVK_ANSI_M, "n": kVK_ANSI_N, "o": kVK_ANSI_O, "p": kVK_ANSI_P, "q": kVK_ANSI_Q, "r": kVK_ANSI_R, "s": kVK_ANSI_S, "t": kVK_ANSI_T, "u": kVK_ANSI_U, "v": kVK_ANSI_V, "w": kVK_ANSI_W, "x": kVK_ANSI_X, "y": kVK_ANSI_Y, "z": kVK_ANSI_Z, "1": kVK_ANSI_1, "2": kVK_ANSI_2, "3": kVK_ANSI_3, "4": kVK_ANSI_4, "5": kVK_ANSI_5, "6": kVK_ANSI_6, "7": kVK_ANSI_7, "8": kVK_ANSI_8, "9": kVK_ANSI_9, "0": kVK_ANSI_0]
    /// Le Mac sait-il prendre ces touches partout ? Il faut ⌘ ou ⌥ et une lettre ou un chiffre.
    static func possible(_ t: String) -> Bool { Touches.possible(t) && codes[Touches.morceaux(t).last ?? ""] != nil }
    static func global(_ t: String?, _ f: @escaping () -> Void) {
        action = f; guard t != pris else { return }; if let cle { UnregisterEventHotKey(cle) }; cle = nil; pris = nil
        guard let t, possible(t), let k = codes[Touches.morceaux(t).last ?? ""] else { return }; let l = Touches.morceaux(t)
        if guet == nil {
            var q = EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed))
            InstallEventHandler(GetApplicationEventTarget(), { _, _, _ in MainActor.assumeIsolated { Captures.action() }; return noErr }, 1, &q, nil, &guet)
        }
        let m = (l.contains("ctrl") ? cmdKey : 0) | (l.contains("alt") ? optionKey : 0) | (l.contains("shift") ? shiftKey : 0)
        if RegisterEventHotKey(UInt32(k), UInt32(m), EventHotKeyID(signature: OSType(0x574F_4243), id: 1), GetApplicationEventTarget(), 0, &cle) == noErr { pris = t }
    }
}

/// Une vidéo de l'écran. Le Mac demande quelle fenêtre ou quel écran montrer ; la vidéo reste sur le Mac.
@MainActor @Observable
final class Film: NSObject, SCContentSharingPickerObserver, SCStreamDelegate, SCRecordingOutputDelegate {
    static let commun = Film()
    private(set) var debut: Date?
    /// Les touches montrées dans la vidéo.
    private(set) var touche = ""
    @ObservationIgnored private weak var c: Chantier?
    @ObservationIgnored private var flux: SCStream?
    @ObservationIgnored private var sortie: SCRecordingOutput?
    @ObservationIgnored private var place: URL?
    @ObservationIgnored private var guet: Any?
    @ObservationIgnored private var efface: Task<Void, Never>?

    func basculer(_ c: Chantier) {
        self.c = c; if flux != nil { return arreter() }
        let p = SCContentSharingPicker.shared; p.add(self); p.isActive = true; p.present()
    }
    func arreter() { let f = flux; Task { try? await f?.stopCapture() } }
    private func lancer(_ filtre: SCContentFilter) async {
        SCContentSharingPicker.shared.isActive = false; guard flux == nil, let c else { return }; let a = c.aise
        let q = SCStreamConfiguration(); let k = CGFloat(filtre.pointPixelScale); q.width = Int(filtre.contentRect.width * k) & ~1; q.height = Int(filtre.contentRect.height * k) & ~1
        q.minimumFrameInterval = CMTime(value: 1, timescale: a.vidfps == "60" ? 60 : 30); q.captureMicrophone = a.vidvoix == true; q.showMouseClicks = a.vidtouches == true; q.queueDepth = 6
        let u = FileManager.default.temporaryDirectory.appending(path: "video-\(UUID().uuidString).mp4"), r = SCRecordingOutputConfiguration(); r.outputURL = u; r.outputFileType = .mp4
        do {
            let s = SCStream(filter: filtre, configuration: q, delegate: self), o = SCRecordingOutput(configuration: r, delegate: self)
            try s.addRecordingOutput(o); try await s.startCapture(); flux = s; sortie = o; place = u; debut = Date()
            if a.vidtouches == true { guet = NSEvent.addLocalMonitorForEvents(matching: .keyDown) { [weak self] e in MainActor.assumeIsolated { self?.montrer(e) }; return e } }
        } catch { try? FileManager.default.removeItem(at: u); c.annonce = L("La vidéo n’a pas pu commencer.") }
    }
    /// Ce qui est tapé dans un mot de passe n'apparaît jamais.
    private func montrer(_ e: NSEvent) {
        let r = e.window?.firstResponder; if (r as? NSTextView)?.delegate is NSSecureTextField || r?.estTerminal == true { return }
        let t = Raccourci.touches(e), brut = Touches.ecrit(t); guard !t.isEmpty else { return }
        var v = r as? NSView; while let x = v, !(x is WKWebView) { v = x.superview }
        if let w = v as? WKWebView { Task { if let k = try? await w.callAsyncJavaScript("let e=document.activeElement;while(e?.shadowRoot?.activeElement)e=e.shadowRoot.activeElement;return e?.tagName==='IFRAME'||e?.type==='password'?'non':'oui'", arguments: [:], in: nil, contentWorld: .defaultClient) as? String, k == "oui" { poser(brut) } } } else { poser(brut) }
    }
    private func poser(_ t: String) { touche = t; efface?.cancel(); efface = Task { try? await Task.sleep(for: .seconds(1.2)); if !Task.isCancelled { touche = "" } } }
    private func finir(_ rate: Bool) {
        guard let u = place else { return }; flux = nil; sortie = nil; place = nil; debut = nil; touche = ""; if let guet { NSEvent.removeMonitor(guet) }; guet = nil
        guard !rate, FileManager.default.fileExists(atPath: u.path) else { try? FileManager.default.removeItem(at: u); c?.annonce = L("La vidéo s’est arrêtée avant la fin."); return }
        let p = NSSavePanel(); p.allowedContentTypes = [.mpeg4Movie]; p.nameFieldStringValue = L("Vidéo") + " " + Date().formatted(.iso8601.year().month().day()) + ".mp4"; p.directoryURL = FileManager.default.urls(for: .moviesDirectory, in: .userDomainMask).first; NSApp.activate()
        guard p.runModal() == .OK, let vers = p.url else { try? FileManager.default.removeItem(at: u); return }
        do { try? FileManager.default.removeItem(at: vers); try FileManager.default.moveItem(at: u, to: vers); c?.annonce = L("Vidéo enregistrée"); NSWorkspace.shared.activateFileViewerSelecting([vers]) } catch { c?.annonce = L("La vidéo n’a pas pu être enregistrée.") }
    }
    nonisolated func contentSharingPicker(_ p: SCContentSharingPicker, didCancelFor s: SCStream?) { Task { @MainActor in SCContentSharingPicker.shared.isActive = false } }
    nonisolated func contentSharingPicker(_ p: SCContentSharingPicker, didUpdateWith f: SCContentFilter, for s: SCStream?) { nonisolated(unsafe) let q = f; Task { @MainActor in await self.lancer(q) } }
    nonisolated func contentSharingPickerStartDidFailWithError(_ e: Error) { Task { @MainActor in self.c?.annonce = L("La vidéo n’a pas pu commencer.") } }
    nonisolated func recordingOutputDidFinishRecording(_ o: SCRecordingOutput) { Task { @MainActor in self.finir(false) } }
    nonisolated func recordingOutput(_ o: SCRecordingOutput, didFailWithError e: Error) { Task { @MainActor in self.finir(true) } }
    nonisolated func stream(_ s: SCStream, didStopWithError e: Error) { Task { @MainActor in try? await Task.sleep(for: .seconds(1)); self.finir(false) } }
}
/// Le temps qui passe pendant une vidéo, et les touches.
struct FilmVue: View {
    private var f: Film { .commun }
    var body: some View {
        VStack(spacing: 10) {
            if !f.touche.isEmpty { Text(f.touche).font(.wb(size: 22, weight: .semibold, design: .rounded)).padding(.horizontal, 20).padding(.vertical, 10).verre(16) }
            if let d = f.debut { HStack(spacing: 10) { Circle().fill(Palette.rouge).frame(width: 9, height: 9); Text(d, style: .timer).monospacedDigit(); Bouton("stop.fill", L("Arrêter la vidéo")) { f.arreter() } }.padding(.horizontal, 14).frame(height: 40).verre(20) }
        }
        .padding(.bottom, 18)
    }
}

// MARK: Le navigateur

extension Chantier {
    var profil: String? { Pages.profils(aise.profils).first { $0 == aise.profil } }
    /// Où le navigateur garde les connexions : nulle part, sur le Mac, ou à part pour un profil.
    var magasin: WKWebsiteDataStore { ProcessInfo.processInfo.environment["THANKSBOB_ESSAI"] != nil || aise.navprive == true ? .nonPersistent() : profil.map { WKWebsiteDataStore(forIdentifier: Pages.numero($0)) } ?? .default() }
    var magasinVoulu: String { aise.navprive == true ? "prive" : profil ?? "" }
    /// Efface connexions, cookies et pages gardées, de tous les profils.
    func viderNavigateur() async {
        for m in [WKWebsiteDataStore.default()] + Pages.profils(aise.profils).map({ WKWebsiteDataStore(forIdentifier: Pages.numero($0)) }) { await m.removeData(ofTypes: WKWebsiteDataStore.allWebsiteDataTypes(), modifiedSince: .distantPast) }
        renouvelerPages(); annonce = L("Données du navigateur effacées")
    }
    /// Une adresse des réponses : celles de cet ordinateur toujours ici, les autres selon le réglage.
    /// Une pull request ou un ticket, dans le navigateur de Working Bob si la personne l'a choisi.
    func ouvrirDemande(_ u: URL) -> Bool {
        guard aise.prici == true, u.scheme == "https", u.path.range(of: #"/(pull|pulls|pullrequest|merge_requests|pull-requests|issues|work_items|browse)/[\w-]+"#, options: .regularExpression) != nil else { return false }
        donnees.droite = true; volet = .navigateur; if navigateur.adresse.isEmpty { navigateur.aller(u.absoluteString) } else { nouvellePage(u.absoluteString) }; return true
    }
    func ouvrirLien(_ u: URL) -> Bool {
        guard ["http", "https"].contains(u.scheme ?? ""), Navigateur.ici(u) || aise.liens == true, fil != nil else { return false }
        donnees.droite = true; volet = .navigateur; if navigateur.adresse.isEmpty { navigateur.aller(u.absoluteString) } else { nouvellePage(u.absoluteString) }; return true
    }
    /// Des fichiers viennent de changer : la page montrée se recharge ; sinon, une page du projet s'ouvre à côté de la discussion.
    func voirNaitre(_ l: [String]) {
        guard aise.sansvif != true else { return }; if !navigateur.adresse.isEmpty { return navigateur.rafraichir() }
        guard page == fil.map({ .fil($0.id) }), let p = projet, let q = l.first(where: { $0.lowercased().hasSuffix(".html") }) ?? l.first else { return }
        Task { let s = await scripts(p); if let a = Pages.aMontrer(q, fichiers.map(\.p), scripts: s), navigateur.adresse.isEmpty, projet?.id == p.id { donnees.droite = true; volet = .navigateur; navigateur.aller(a) } }
    }
    /// Une commande annonce l'adresse d'un site sur ce Mac : il s'affiche à côté de la discussion.
    func serveurVu(_ k: Commande) {
        guard !k.vu, aise.sansvif != true, fil != nil, let u = Pages.serveur(k.texte) else { return }; k.vu = true
        guard navigateur.adresse.isEmpty || Navigateur.ici(navigateur.vue.url) else { return }
        Task { try? await Task.sleep(for: .milliseconds(600)); if k.fin == nil, fil != nil { donnees.droite = true; volet = .navigateur; navigateur.aller(u) } }
    }
}
/// Panneau fermé, la page reste visible en petit, dans un coin.
struct ApercuFlottant: View {
    @Environment(Chantier.self) private var c
    @State private var cache = ""
    @State private var place = CGSize.zero
    @State private var pris = CGSize.zero
    var body: some View {
        let n = c.navigateur
        if c.aise.navflotte == true, !c.donnees.droite, c.fil != nil, c.volet == .navigateur, !n.adresse.isEmpty, cache != n.adresse {
            VStack(spacing: 0) {
                HStack(spacing: 2) { Text(n.titre.isEmpty ? n.adresse : n.titre).font(.wb(size: 11.5)).lineLimit(1); Spacer(); Bouton("arrow.up.left.and.arrow.down.right", L("Agrandir")) { c.donnees.droite = true }; Bouton("xmark", L("Fermer")) { cache = n.adresse } }.padding(.leading, 12).frame(height: 32).contentShape(.rect)
                    .gesture(DragGesture(coordinateSpace: .global).onChanged { place = CGSize(width: pris.width + $0.translation.width, height: pris.height + $0.translation.height) }.onEnded { _ in pris = place })
                PageWeb(vue: n.vue).id(ObjectIdentifier(n)).frame(width: 330, height: 206)
            }
            .frame(width: 330).clipShape(.rect(cornerRadius: 16, style: .continuous)).verre(16).padding(18).offset(place)
        }
    }
}
struct PageWeb: NSViewRepresentable { let vue: WKWebView; func makeNSView(context: Context) -> WKWebView { vue }; func updateNSView(_ v: WKWebView, context: Context) {} }
#endif
