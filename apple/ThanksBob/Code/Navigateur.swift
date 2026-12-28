#if os(macOS)
import Atelier
import Observation
import SwiftUI
import UniformTypeIdentifiers
import WebKit

/// Pour voir son site pendant qu'on le construit : une page du projet, ou un serveur qui tourne sur le Mac.
@MainActor @Observable
final class Navigateur: NSObject, WKNavigationDelegate, WKUIDelegate, WKURLSchemeHandler {
    @ObservationIgnored weak var chantier: Chantier?
    var adresse = ""
    var titre = ""
    var charge = false
    var recule = false
    var avance = false
    var panne: String?
    @ObservationIgnored private var suivi: NSKeyValueObservation?
    @ObservationIgnored private var finies: Set<ObjectIdentifier> = []
    @ObservationIgnored lazy var vue: WKWebView = {
        let c = WKWebViewConfiguration(); c.websiteDataStore = .nonPersistent(); c.setURLSchemeHandler(self, forURLScheme: "projet")
        let v = WKWebView(frame: .zero, configuration: c); v.navigationDelegate = self; v.uiDelegate = self; v.allowsBackForwardNavigationGestures = true; v.isInspectable = true
        // Le titre arrive parfois après la page.
        suivi = v.observe(\.title) { [weak self] _, _ in Task { @MainActor in self?.etat() } }
        return v
    }()
    func aller(_ t: String) {
        var a = t.trimmingCharacters(in: .whitespacesAndNewlines); guard !a.isEmpty else { return }
        if let f = chantier?.fichiers.first(where: { $0.p == a }) { a = "projet://site/" + (f.p.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? f.p) }
        else if a.range(of: #"^\d{2,5}$"#, options: .regularExpression) != nil { a = "http://localhost:" + a }
        else if a.hasPrefix("localhost") || a.hasPrefix("127.0.0.1") { a = "http://" + a }
        else if !a.contains("://") { a = "https://" + a }
        guard let u = URL(string: a), Self.permis(u) else { panne = L("Cette adresse n’est pas possible."); return }
        panne = nil; adresse = Self.montre(u); vue.load(URLRequest(url: u))
    }
    nonisolated private static func permis(_ u: URL) -> Bool { ["http", "https", "projet", "about", "blob", "data"].contains(u.scheme?.lowercased() ?? "") }
    private static func montre(_ u: URL) -> String { u.scheme == "projet" ? String(u.path(percentEncoded: false).dropFirst()) : u.absoluteString }
    private func etat() { recule = vue.canGoBack; avance = vue.canGoForward; charge = vue.isLoading; titre = vue.title ?? ""; if let u = vue.url { adresse = Self.montre(u) } }

    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction) async -> WKNavigationActionPolicy { a.request.url.map(Self.permis) == true ? .allow : .cancel }
    func webView(_ w: WKWebView, didStartProvisionalNavigation n: WKNavigation!) { panne = nil; etat() }
    func webView(_ w: WKWebView, didFinish n: WKNavigation!) { etat() }
    func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { etat(); if (e as NSError).code != NSURLErrorCancelled { panne = L("Cette page ne répond pas. Votre serveur est-il lancé ?") } }
    func webView(_ w: WKWebView, didFail n: WKNavigation!, withError e: Error) { etat() }
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? { if let u = a.request.url, Self.permis(u) { w.load(URLRequest(url: u)) }; return nil }

    // Les pages du projet, lues par le service. Les fichiers cachés et les mots de passe n'en sortent pas.
    func webView(_ w: WKWebView, start t: any WKURLSchemeTask) {
        guard let u = t.request.url, let d = chantier?.projet?.chemin else { return t.didFailWithError(URLError(.fileDoesNotExist)) }
        var p = String(u.path(percentEncoded: false).dropFirst()); if p.isEmpty || p.hasSuffix("/") { p += "index.html" }
        let id = ObjectIdentifier(t as AnyObject), chemin = p
        Task {
            defer { finies.remove(id) }
            do {
                let o: Data = try await Liaison.commune.faire(.octets(d, chemin)); guard !finies.contains(id) else { return }
                let type = UTType(filenameExtension: (chemin as NSString).pathExtension), texte = type?.conforms(to: .text) == true
                t.didReceive(HTTPURLResponse(url: u, statusCode: 200, httpVersion: nil, headerFields: ["Content-Type": (type?.preferredMIMEType ?? "text/plain") + (texte ? "; charset=utf-8" : ""), "Content-Length": "\(o.count)", "Cache-Control": "no-store"])!)
                t.didReceive(o); t.didFinish()
            } catch { if !finies.contains(id) { t.didFailWithError(URLError(.fileDoesNotExist)) } }
        }
    }
    func webView(_ w: WKWebView, stop t: any WKURLSchemeTask) { finies.insert(ObjectIdentifier(t as AnyObject)) }
}

struct NavigateurVue: View {
    @Environment(Chantier.self) private var c
    @State private var saisie = ""
    private struct Page: NSViewRepresentable { let vue: WKWebView; func makeNSView(context: Context) -> WKWebView { vue }; func updateNSView(_ v: WKWebView, context: Context) {} }

    var body: some View {
        let n = c.navigateur
        VStack(spacing: 0) {
            HStack(spacing: 4) {
                Bouton("chevron.left", L("Page d’avant")) { n.vue.goBack() }.disabled(!n.recule)
                Bouton("chevron.right", L("Page d’après")) { n.vue.goForward() }.disabled(!n.avance)
                Bouton("arrow.clockwise", L("Actualiser")) { n.vue.reload() }.disabled(n.adresse.isEmpty)
                TextField(L("Adresse, port ou page du projet"), text: $saisie).textFieldStyle(.plain).font(.system(size: 13)).padding(.horizontal, 10).frame(height: 30).cadre(Palette.champ, coins: 8).onSubmit { n.aller(saisie) }
                Bouton("safari", L("Ouvrir dans votre navigateur")) { if let u = n.vue.url, ["http", "https"].contains(u.scheme ?? "") { NSWorkspace.shared.open(u) } }.disabled(!n.adresse.hasPrefix("http"))
            }
            .padding(6)
            Trait()
            if let p = n.panne { vide(p) } else if n.adresse.isEmpty { vide(L("Tapez l’adresse de votre site, ou ouvrez une page du projet.")) } else { Page(vue: n.vue) }
        }
        .onChange(of: n.adresse, initial: true) { saisie = n.adresse }
    }
    private func vide(_ t: String) -> some View {
        VStack(spacing: 8) {
            Text(t).foregroundStyle(Palette.doux).multilineTextAlignment(.center)
            HStack { ForEach(["3000", "5173", "8080"], id: \.self) { p in Button("localhost:" + p) { c.navigateur.aller(p) }.buttonStyle(Second()) } }
            ForEach(c.fichiers.map(\.p).filter { $0.hasSuffix(".html") }.prefix(4), id: \.self) { p in Button(p) { c.navigateur.aller(p) }.buttonStyle(Second()) }
        }
        .padding(24).frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}
#endif
