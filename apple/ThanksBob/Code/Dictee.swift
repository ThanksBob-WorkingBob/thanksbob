#if os(macOS)
import Atelier
import AVFoundation
import CryptoKit
import Observation
import SwiftUI
import WebKit

// Qui écrit ce qui est dicté : ce Mac, Parakeet, ou un service en ligne avec la clé de la personne. Même travail que docs/js/dictee.js et parakeet.js.

@MainActor
final class Dictee {
    static let commune = Dictee()
    weak var c: Chantier?
    /// Le service en ligne ou Parakeet choisi. Vide : la dictée du Mac.
    var moteur: String { let m = c?.donnees.voix?.moteur ?? ""; return m == "parakeet" && !Parakeet.commun.pret ? "" : m }
    func cle(_ e: EnLigne) -> String? { e.chez.flatMap { Trousseau.lire($0) } ?? Trousseau.lire("dictee-" + e.rawValue) }
    /// Écrit un son. Rend le texte, ou dit ce qui n'a pas marché.
    func ecrire(_ son: [Float]) async throws -> String {
        guard let e = EnLigne(rawValue: moteur) else { return Coupe.vraie(try await Parakeet.commun.ecrire(son)) }
        guard let k = cle(e) else { throw Atelier.Panne("dictee", L("\(e.nom) a refusé votre clé. Reliez-la à nouveau.")) }
        do { return Coupe.vraie(try await e.transcrire(son, cle: k, langue: Langue.ici) { q in let (d, r) = try await URLSession(configuration: .ephemeral, delegate: SansDetour.commun, delegateQueue: nil).data(for: q); return (d, (r as? HTTPURLResponse)?.statusCode ?? 0) }) }
        catch let x as EnLigne.Refus {
            let t = switch x { case .muet: L("\(e.nom) ne répond pas. Vérifiez votre connexion."); case .cle: L("\(e.nom) a refusé votre clé. Reliez-la à nouveau."); case .credit: L("Votre compte \(e.nom) n’a plus de crédit. Ajoutez-en sur son site."); case .trop: L("\(e.nom) reçoit trop de demandes de votre compte. Attendez une minute."); case .autre: L("\(e.nom) n’a pas pu transcrire votre voix. Réessayez.") }
            throw Atelier.Panne("dictee", t)
        }
    }
    /// Le texte dicté, avec les mots de la personne, et nettoyé si elle l'a choisi.
    func entendu(_ t: String) -> String { let v = c?.donnees.voix, x = Entretien.dictionnaire(t, v?.dico ?? ""); return v?.net == true ? Entretien.nettoyer(x) : x.trimmingCharacters(in: .whitespacesAndNewlines) }
    /// Le son d'un fichier, à 16 kHz.
    nonisolated static func son(_ u: URL) throws -> [Float] {
        let f = try AVAudioFile(forReading: u), v = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: 16000, channels: 1, interleaved: false)!
        guard f.length > 0, Double(f.length) / f.processingFormat.sampleRate < 7200, let c = AVAudioConverter(from: f.processingFormat, to: v) else { throw Atelier.Panne("lecture") }
        var r: [Float] = []; r.reserveCapacity(Int(Double(f.length) * 16000 / f.processingFormat.sampleRate)); var fin = false
        while true {
            guard let o = AVAudioPCMBuffer(pcmFormat: v, frameCapacity: 16000) else { break }; var e: NSError?
            let s = c.convert(to: o, error: &e) { n, etat in
                guard !fin, let b = AVAudioPCMBuffer(pcmFormat: f.processingFormat, frameCapacity: n), (try? f.read(into: b, frameCount: n)) != nil, b.frameLength > 0 else { fin = true; etat.pointee = .endOfStream; return nil }; etat.pointee = .haveData; return b
            }
            if let p = o.floatChannelData?[0], o.frameLength > 0 { r.append(contentsOf: UnsafeBufferPointer(start: p, count: Int(o.frameLength))) }; if s == .endOfStream || s == .error || o.frameLength == 0 { break }
        }
        return r
    }
    /// Ce qui est dit dans un fichier son.
    func fichier(_ u: URL) async throws -> String {
        let s = try await Task.detached { try Self.son(u) }.value
        if moteur.isEmpty { return try await Voix.lire(u) }
        var l: [String] = []; for i in stride(from: 0, to: s.count, by: 16000 * 240) { try Task.checkCancellation(); let t = try await ecrire(Array(s[i..<min(s.count, i + 16000 * 240)])); if !t.isEmpty { l.append(t) } }; return l.joined(separator: " ")
    }
}

/// Parakeet (NVIDIA) : la dictée sur ce Mac, 25 langues d'Europe. Il tourne dans une page cachée, avec les mêmes fichiers que sur PC.
/// Le modèle est téléchargé et vérifié ici, puis la page le lit par morceaux.
@MainActor @Observable
final class Parakeet: NSObject, WKScriptMessageHandler, WKURLSchemeHandler {
    static let commun = Parakeet()
    struct Piece { let nom: String, taille: Int, empreinte: String }
    nonisolated static let pieces = [Piece(nom: "nemo128.onnx", taille: 138_778, empreinte: "52a876971ab68a567d3654ae5790234601146ca2808381204e00fdc5b99a3c07"), Piece(nom: "encoder-model.int8.onnx", taille: 636_386_400, empreinte: "9aae7296cc0207f48dab8f983a8a359ec21cf7bdc224d0e70af1a817681cc441"),
        Piece(nom: "decoder_joint-model.int8.onnx", taille: 23_543_873, empreinte: "4a4a463225c6fb65618ce2d26b4a38e825a372a170b7dcbc1cd23a3e6d6dc5b0"), Piece(nom: "vocab.txt", taille: 93_939, empreinte: "d58544679ea4bc6ac563d1f545eb7d474bd6cfa467f0a6e2c1dc1c7d37e3c35d")]
    nonisolated static let dossier = URL.applicationSupportDirectory.appending(path: "parakeet"), mo = 660
    nonisolated private static let racine = "https://huggingface.co/istupakov/parakeet-tdt-0.6b-v3-onnx/resolve/14bad591109f9512ad41f964d38c55b3c5d4a67e/"
    nonisolated private static var marque: URL { dossier.appending(path: "verifie") }
    private(set) var pret = FileManager.default.fileExists(atPath: Parakeet.marque.path(percentEncoded: false))
    /// La part déjà reçue, pendant le téléchargement.
    private(set) var part: Double?
    @ObservationIgnored private var tache: Task<Void, Never>?
    @ObservationIgnored private var vue: WKWebView?
    @ObservationIgnored private var attend: CheckedContinuation<String, Error>?
    @ObservationIgnored private var file: Task<String, Error>?
    @ObservationIgnored private var numero = 0

    func installer(_ c: Chantier) {
        guard tache == nil, !pret else { return }; part = 0
        tache = Task { defer { tache = nil; part = nil }
            do {
                var d = Self.dossier; try FileManager.default.createDirectory(at: d, withIntermediateDirectories: true); var r = URLResourceValues(); r.isExcludedFromBackup = true; try? d.setResourceValues(r)
                let libre = try d.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey]).volumeAvailableCapacityForImportantUsage ?? .max; guard libre == 0 || libre > 1_200_000_000 else { throw PanneInstallation.place }
                let total = Double(Self.pieces.reduce(0) { $0 + $1.taille }); var fait = 0.0
                for p in Self.pieces {
                    let u = d.appending(path: p.nom), base = fait; if !FileManager.default.fileExists(atPath: u.path(percentEncoded: false)) { try await Telechargeur.telecharger(URL(string: Self.racine + p.nom)!, vers: u, debut: nil) { x in Task { @MainActor in if Parakeet.commun.part != nil { Parakeet.commun.part = (base + x * Double(p.taille)) / total } } } }
                    guard try await Task.detached(operation: { try Self.empreinte(u) }).value == p.empreinte else { try? FileManager.default.removeItem(at: u); throw PanneInstallation.fichier }; fait += Double(p.taille)
                }
                try Data().write(to: Self.marque); pret = true; var v = c.donnees.voix ?? ReglagesVoix(); v.moteur = "parakeet"; c.donnees.voix = v; c.annonce = L("Parakeet est prêt")
            } catch PanneInstallation.place { c.annonce = L("Il n’y a pas assez de place sur cet appareil pour Parakeet.") } catch PanneInstallation.fichier { c.annonce = L("Parakeet n’a pas pu s’installer sur cet appareil.") } catch { if !Task.isCancelled { c.annonce = L("Le téléchargement s’est arrêté. Relancez-le : il reprendra où il en était.") } }
        }
    }
    func arreter() { tache?.cancel() }
    func supprimer(_ c: Chantier) { fermer(); try? FileManager.default.removeItem(at: Self.dossier); pret = false; if c.donnees.voix?.moteur == "parakeet" { c.donnees.voix?.moteur = nil }; c.annonce = L("Parakeet est supprimé de cet appareil.") }
    nonisolated private static func empreinte(_ u: URL) throws -> String { let f = try FileHandle(forReadingFrom: u); defer { try? f.close() }; var h = SHA256(); while let d = try f.read(upToCount: 8 << 20), !d.isEmpty { h.update(data: d) }; return h.finalize().map { String(format: "%02x", $0) }.joined() }

    // MARK: La page cachée

    /// Un son après l'autre : la page n'en lit qu'un à la fois.
    func ecrire(_ son: [Float]) async throws -> String {
        let avant = file, t = Task { _ = await avant?.result; return try await un(son) }; file = t; return try await t.value
    }
    private func un(_ son: [Float]) async throws -> String {
        guard pret else { throw Atelier.Panne("dictee", L("Parakeet n’a pas pu s’installer sur cet appareil.")) }
        let neuve = vue == nil, v = vue ?? ouvrir(); numero += 1; let n = numero, b = son.withUnsafeBytes { Data($0) }.base64EncodedString()
        Task { try? await Task.sleep(for: .seconds(180)); if numero == n, attend != nil { finir(.failure(Atelier.Panne("dictee", L("Parakeet n’a pas répondu. Réessayez.")))); fermer() } }
        return try await withCheckedThrowingContinuation { k in attend = k; if neuve { enAttente = b } else { v.evaluateJavaScript("bob('\(b)')") { _, e in if e != nil { Task { @MainActor in Parakeet.commun.finir(.failure(Atelier.Panne("dictee", L("Parakeet n’a pas répondu. Réessayez.")))) } } } } }
    }
    @ObservationIgnored private var enAttente: String?
    private func finir(_ r: Result<String, Error>) { attend?.resume(with: r); attend = nil }
    private func fermer() { vue?.stopLoading(); vue?.configuration.userContentController.removeAllScriptMessageHandlers(); vue = nil; enAttente = nil }
    private func ouvrir() -> WKWebView {
        let k = WKWebViewConfiguration(); k.websiteDataStore = .nonPersistent(); k.setURLSchemeHandler(self, forURLScheme: "bobvoix"); k.userContentController.add(self, name: "dit")
        let v = WKWebView(frame: .zero, configuration: k); vue = v; v.load(URLRequest(url: URL(string: "bobvoix://ici/js/page.html")!)); return v
    }
    /// Le script de PC croit être dans son fil à part : on lui prête ce qu'il y trouve. Il ne va jamais sur Internet.
    nonisolated private static let page = """
    <!doctype html><meta charset="utf-8"><script type="module">
    const dit = m => webkit.messageHandlers.dit.postMessage(m), R = globalThis.Response;
    Object.defineProperty(globalThis, 'postMessage', { value: dit, configurable: true });
    const caisse = { match: async k => { k = String(k); if (k.endsWith('#verifie')) return new R('1'); const [u, p] = k.split('?part='); const r = await fetch('/modele/' + u.split('/').at(-1) + '?part=' + p); return r.ok ? r : undefined; }, put: async () => {}, delete: async () => {} };
    Object.defineProperty(globalThis, 'caches', { value: { open: async () => caisse }, configurable: true });
    addEventListener('unhandledrejection', e => dit({ erreur: String(e.reason) }));
    try { await import('./parakeet.js'); } catch (e) { dit({ erreur: String(e) }); }
    globalThis.bob = b => { const s = atob(b), o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); globalThis.onmessage({ data: { son: new Float32Array(o.buffer) } }); };
    dit({ pret: 1 });
    </script>
    """
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard let d = m.body as? [String: Any] else { return }
        if d["pret"] != nil, let b = enAttente { enAttente = nil; vue?.evaluateJavaScript("bob('\(b)')") { _, _ in }; return }
        if let t = d["texte"] as? String { finir(.success(t)) } else if let e = d["erreur"] as? String { Carnet.noter("Parakeet : \(e)"); finir(.failure(Atelier.Panne("dictee", L("Parakeet n’a pas répondu. Réessayez.")))); fermer() }
    }
    func webView(_ w: WKWebView, start t: any WKURLSchemeTask) {
        guard let u = t.request.url else { return t.didFailWithError(URLError(.badURL)) }; let n = u.lastPathComponent; var d: Data?, sorte = "text/javascript"
        if n == "page.html" { d = Data(Self.page.utf8); sorte = "text/html" }
        else if u.path().hasPrefix("/modele/"), let p = Self.pieces.first(where: { $0.nom == n }), let i = URLComponents(url: u, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "part" })?.value.flatMap(Int.init), i >= 0, i * (32 << 20) < p.taille, let f = try? FileHandle(forReadingFrom: Self.dossier.appending(path: n)) {
            try? f.seek(toOffset: UInt64(i * (32 << 20))); d = try? f.read(upToCount: 32 << 20); try? f.close(); sorte = "application/octet-stream"
        } else if ["parakeet.js", "tdt.js", "ort.wasm.min.mjs", "ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"].contains(n), let b = Bundle.main.url(forResource: n, withExtension: nil) { d = try? Data(contentsOf: b); if n.hasSuffix(".wasm") { sorte = "application/wasm" } }
        guard let d, let r = HTTPURLResponse(url: u, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": sorte, "Content-Length": String(d.count)]) else { return t.didFailWithError(URLError(.fileDoesNotExist)) }
        t.didReceive(r); t.didReceive(d); t.didFinish()
    }
    func webView(_ w: WKWebView, stop t: any WKURLSchemeTask) {}
}

/// Le choix du moteur, le dictionnaire, la vitesse.
struct DicteeVue: View {
    @Environment(Chantier.self) private var c
    @State private var relie: EnLigne?
    private func b<T>(_ k: WritableKeyPath<ReglagesVoix, T>) -> Binding<T> { Binding { (c.donnees.voix ?? ReglagesVoix())[keyPath: k] } set: { var r = c.donnees.voix ?? ReglagesVoix(); r[keyPath: k] = $0; c.donnees.voix = r } }
    private func choisir(_ m: String) {
        if m == "parakeet", !Parakeet.commun.pret {
            guard Parakeet.commun.part == nil else { c.annonce = L("Le téléchargement est en cours."); return }
            c.demander(L("Télécharger Parakeet ?"), L("Parakeet, de NVIDIA, écrit ce que vous dites sans Internet. Il reconnaît tout seul 25 langues d’Europe.") + "\n\n" + L("\(String(Parakeet.mo)) Mo, une seule fois. Votre voix reste sur cet appareil. Comptez 2 Go de mémoire libre."), oui: L("Télécharger")) { if $0 { Parakeet.commun.installer(c); c.annonce = L("Parakeet se télécharge. Vous pouvez continuer.") } }; return
        }
        if let e = EnLigne(rawValue: m), Dictee.commune.cle(e) == nil { relie = e; return }; b(\.moteur).wrappedValue = m.isEmpty ? nil : m
    }
    private func un(_ m: String, _ n: String, _ d: String) -> some View {
        let choisi = (c.donnees.voix?.moteur ?? "") == m
        return Button { choisir(m) } label: { VStack(alignment: .leading, spacing: 3) { HStack { Text(n).bold(); Spacer(); if choisi { Image(systemName: "checkmark.circle.fill").foregroundStyle(Palette.accent) } }; Text(d).font(.callout).foregroundStyle(Palette.doux).multilineTextAlignment(.leading) }.padding(12).frame(maxWidth: .infinity, minHeight: 62, alignment: .topLeading).contentShape(.rect) }
            .buttonStyle(.plain).cadre(Palette.champ, coins: 10).accessibilityAddTraits(choisi ? .isSelected : [])
    }
    var body: some View {
        let p = Parakeet.commun, m = c.donnees.voix?.moteur ?? ""
        VStack(alignment: .leading, spacing: 14) {
            Text(L("Dictée")).font(.headline)
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 200), spacing: 10)], spacing: 10) {
                un("non", L("Désactivée"), L("Sans bouton micro")); un("", L("Dictée d’Apple"), L("Elle travaille sur ce Mac quand il connaît votre langue ; sinon, Apple reçoit le son.")); un("parakeet", "Parakeet", p.pret ? L("Sur cet appareil. Rapide et privé.") : L("À télécharger. Rapide et privé."))
                ForEach(EnLigne.allCases) { e in un(e.rawValue, e.nom, Dictee.commune.cle(e) != nil ? L("En ligne. Clé reliée.") : L("En ligne, avec votre clé.")) }
            }
            if let x = p.part { ProgressView(value: x) { Text(L("Parakeet se télécharge : \(String(Int(x * Double(Parakeet.mo)))) sur \(String(Parakeet.mo)) Mo")) }; Button(L("Arrêter")) { p.arreter() }.buttonStyle(Second()) }
            else if p.pret { HStack { Text(L("Parakeet est installé sur cet appareil.")).foregroundStyle(Palette.doux); Button(L("Supprimer")) { p.supprimer(c) }.buttonStyle(Second()) } }
            if let e = EnLigne(rawValue: m) { HStack { Text(L("\(e.nom) reçoit votre voix quand vous dictez.")).foregroundStyle(Palette.doux); Button(L("Changer la clé")) { relie = e }.buttonStyle(Second()); if e.chez == nil { Button(L("Retirer la clé")) { Trousseau.poser("dictee-" + e.rawValue, nil); b(\.moteur).wrappedValue = nil }.buttonStyle(Second()) } } }
            Toggle(isOn: Binding { c.donnees.voix?.net == true } set: { b(\.net).wrappedValue = $0 ? true : nil }) { Text(L("Nettoyer ce que vous dictez")).frame(maxWidth: .infinity, alignment: .leading); Text(L("Sans « euh », sans mot répété, avec une majuscule et un point.")) }
            VStack(alignment: .leading, spacing: 4) {
                Text(L("Votre dictionnaire")).bold()
                TextField("", text: Binding { c.donnees.voix?.dico ?? "" } set: { b(\.dico).wrappedValue = $0.isEmpty ? nil : String($0.prefix(1500)) }, prompt: Text(L("Des mots à écrire comme vous, séparés par des virgules : Anthropic, TypeScript, Maëlys")), axis: .vertical).textFieldStyle(.plain).lineLimit(3...6).padding(10).cadre(Palette.champ, coins: 8).accessibilityLabel(L("Votre dictionnaire"))
                Text(L("Quand la dictée entend un de ces mots, à une lettre près, elle l’écrit comme ici.")).font(.callout).foregroundStyle(Palette.doux)
            }
            Toggle(isOn: Binding { c.donnees.voix?.audio == true } set: { b(\.audio).wrappedValue = $0 ? true : nil }) { Text(L("Joindre l’enregistrement tel quel")).frame(maxWidth: .infinity, alignment: .leading); Text(L("Un fichier son ajouté à un message part directement à l’IA, sans être transcrit. Gemini et GPT-6.3 Astra le permettent avec votre clé ; les autres IA reçoivent le texte.")) }
            Text(L("Voix de Bob")).font(.headline)
            HStack { Picker(L("Vitesse"), selection: Binding { c.donnees.voix?.vitesse ?? 1 } set: { b(\.vitesse).wrappedValue = $0 == 1 ? nil : $0 }) { Text(L("Lente")).tag(0.8); Text(L("Normale")).tag(1.0); Text(L("Rapide")).tag(1.2) }.pickerStyle(.segmented).fixedSize(); Spacer(); Button(L("Écouter un exemple")) { Voix.commune.exemple() }.buttonStyle(Second()) }
        }
        .toggleStyle(.switch).padding(16).frame(maxWidth: .infinity, alignment: .leading).cadre()
        .sheet(item: $relie) { e in RelierDictee(e: e) { b(\.moteur).wrappedValue = e.rawValue; c.annonce = L("\(e.nom) transcrira votre voix") } }
    }
}
private struct RelierDictee: View {
    let e: EnLigne, fait: () -> Void
    @Environment(\.dismiss) private var fermer
    @State private var cle = ""
    @State private var panne = false
    var body: some View {
        Feuille(L("Dicter avec \(e.nom)"), large: 440) {
            Text(L("\(e.nom) reçoit votre voix quand vous dictez, l’écrit, et vous facture selon votre compte. La clé reste sur cet appareil.")); Link(L("Obtenir une clé"), destination: e.pageCles)
            SecureField(L("Collez votre clé"), text: $cle).textFieldStyle(.plain).padding(.horizontal, 10).frame(height: 32).cadre(Palette.champ, coins: 8); if panne { Text(L("Cette clé n’a pas la bonne forme.")).foregroundStyle(Palette.rouge) }
        } bas: {
            Button(L("Annuler")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            Button(L("Relier")) { let k = cle.trimmingCharacters(in: .whitespacesAndNewlines); guard k.range(of: #"^\S{20,300}$"#, options: .regularExpression) != nil else { panne = true; return }; if let f = e.chez { Trousseau.poser(f, k) } else { Trousseau.poser("dictee-" + e.rawValue, k) }; fait(); fermer() }.buttonStyle(Premier()).keyboardShortcut(.defaultAction)
        }
    }
}
#endif
