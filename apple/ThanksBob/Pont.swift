import SwiftUI
import WebKit
import AuthenticationServices
import UserNotifications

/// Où vit l'application web. La même adresse est écrite dans docs/js/config.js (SITE) et dans Info.plist (WKAppBoundDomains).
enum Site {
    static let adresse = URL(string: "https://mcofirty.github.io/thanksbob/")!
    static let hote = "mcofirty.github.io"
    static let chemin = "/thanksbob/"
    /// Nom du lien par lequel une connexion (Google, Notion…) revient dans l'application : voir docs/js/apple.js.
    static let retour = "thanksbob"
}

/// Tient la page web et lui rend les services que seul l'appareil peut rendre :
/// connexion à un service dans le navigateur du système, notifications, micro, fichiers.
@MainActor @Observable
final class Pont: NSObject {
    let vue: WKWebView
    /// La page est affichée.
    var prete = false
    /// La page n'a pas pu arriver : pas d'Internet au premier lancement.
    var panne = false
    /// Fichier que la page vient de télécharger, à ranger.
    var recu: URL?
    var aRanger = false

    @ObservationIgnored private var connexion: ASWebAuthenticationSession?
    @ObservationIgnored private var fichiers: [ObjectIdentifier: URL] = [:]

    override init() {
        let reglage = WKWebViewConfiguration()
        // Seul le site de Thanks Bob s'ouvre ici. C'est aussi ce qui autorise la page à se garder pour marcher sans Internet.
        reglage.limitsNavigationsToAppBoundDomains = true
        #if os(iOS)
        reglage.allowsInlineMediaPlayback = true
        #endif
        vue = WKWebView(frame: .zero, configuration: reglage)
        super.init()
        // La page reconnaît l'application à ce canal (docs/js/config.js : APPLE).
        vue.configuration.userContentController.add(self, name: "thanksbob")
        vue.navigationDelegate = self
        vue.uiDelegate = self
        vue.allowsBackForwardNavigationGestures = false
        vue.underPageBackgroundColor = .init(named: "Fond")
        #if os(iOS)
        vue.scrollView.contentInsetAdjustmentBehavior = .never
        vue.scrollView.bounces = false
        #endif
        #if DEBUG
        vue.isInspectable = true
        #endif
        ouvrir()
    }

    func ouvrir() {
        panne = false
        vue.load(URLRequest(url: Site.adresse))
    }

    private func estLeSite(_ u: URL) -> Bool {
        // URL.path retire la barre finale : « /thanksbob » doit compter comme « /thanksbob/ ».
        u.scheme == "https" && u.host == Site.hote && (u.path + "/").hasPrefix(Site.chemin)
    }

    /// Un lien vers ailleurs s'ouvre dans le navigateur de la personne.
    private func dehors(_ u: URL) {
        guard ["https", "http", "mailto"].contains(u.scheme ?? "") else { return }
        #if os(macOS)
        NSWorkspace.shared.open(u)
        #else
        UIApplication.shared.open(u)
        #endif
    }

    /// Connexion à un service : elle se passe dans le navigateur du système, pas dans la page.
    /// Le service renvoie vers le site, qui renvoie ici par un lien « thanksbob://retour ».
    private func connecter(_ u: URL) {
        connexion?.cancel()
        let s = ASWebAuthenticationSession(url: u, callback: .customScheme(Site.retour)) { [weak self] retour, _ in
            Task { @MainActor in
                guard let self, let retour,
                      let r = URLComponents(url: retour, resolvingAgainstBaseURL: false),
                      var c = URLComponents(url: Site.adresse, resolvingAgainstBaseURL: false) else { return }
                c.percentEncodedQuery = r.percentEncodedQuery
                c.percentEncodedFragment = r.percentEncodedFragment
                if let suite = c.url { self.vue.load(URLRequest(url: suite)) }
            }
        }
        s.presentationContextProvider = self
        connexion = s
        s.start()
    }

    /// Texte vide : demander seulement l'autorisation. Sinon, prévenir que la réponse est prête.
    private func notifier(_ texte: String) {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { accord, _ in
            guard accord, !texte.isEmpty else { return }
            let c = UNMutableNotificationContent()
            c.title = "Thanks Bob"
            c.body = String(texte.prefix(200))
            UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: "thanksbob", content: c, trigger: nil))
        }
    }
}

extension Pont: WKScriptMessageHandler {
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        // Seule la page de Thanks Bob elle-même est écoutée, jamais un cadre ni un autre site.
        guard message.frameInfo.isMainFrame, message.frameInfo.securityOrigin.host == Site.hote,
              let demande = message.body as? [String: Any] else { return }
        if let adresse = demande["connexion"] as? String, let u = URL(string: adresse), u.scheme == "https" { connecter(u) }
        if let texte = demande["notifier"] as? String { notifier(texte) }
    }
}

extension Pont: ASWebAuthenticationPresentationContextProviding {
    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        vue.window ?? ASPresentationAnchor()
    }
}

extension Pont: WKNavigationDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction) async -> WKNavigationActionPolicy {
        if navigationAction.shouldPerformDownload { return .download }
        guard let u = navigationAction.request.url else { return .cancel }
        // Les cadres de la page (l'aperçu de l'outil Coder) et les adresses internes suivent leur cours.
        if navigationAction.targetFrame?.isMainFrame == false || ["about", "blob", "data"].contains(u.scheme ?? "") { return .allow }
        if estLeSite(u) { return .allow }
        dehors(u)
        return .cancel
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        prete = true
        panne = false
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        // Un lien ouvert ailleurs ou un téléchargement interrompent aussi le chargement : ce n'est pas une panne.
        if !prete, (error as NSError).domain == NSURLErrorDomain, (error as NSError).code != NSURLErrorCancelled { panne = true }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        // Le système a arrêté la page, souvent faute de mémoire avec une grande IA : on la rouvre.
        webView.reload()
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }

    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) {
        download.delegate = self
    }
}

extension Pont: WKDownloadDelegate {
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String) async -> URL? {
        let dossier = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try? FileManager.default.createDirectory(at: dossier, withIntermediateDirectories: true)
        let fichier = dossier.appendingPathComponent(suggestedFilename.isEmpty ? "thanks-bob" : suggestedFilename)
        fichiers[ObjectIdentifier(download)] = fichier
        return fichier
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let fichier = fichiers.removeValue(forKey: ObjectIdentifier(download)) else { return }
        recu = fichier
        aRanger = true
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        fichiers.removeValue(forKey: ObjectIdentifier(download))
    }
}

extension Pont: WKUIDelegate {
    /// Un lien prévu pour un nouvel onglet (les liens des réponses) s'ouvre dans le navigateur.
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let u = navigationAction.request.url { dehors(u) }
        return nil
    }

    /// Le micro, pour la dictée : seulement pour la page de Thanks Bob. Le système demande ensuite son accord à la personne.
    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType) async -> WKPermissionDecision {
        origin.host == Site.hote && frame.isMainFrame && type == .microphone ? .grant : .deny
    }

    #if os(macOS)
    /// Sur Mac, c'est à l'application d'ouvrir la fenêtre de choix d'un fichier.
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo) async -> [URL]? {
        let choix = NSOpenPanel()
        choix.allowsMultipleSelection = parameters.allowsMultipleSelection
        choix.canChooseDirectories = false
        return await choix.begin() == .OK ? choix.urls : nil
    }
    #endif
}

#if os(macOS)
struct PageWeb: NSViewRepresentable {
    let vue: WKWebView
    func makeNSView(context: Context) -> WKWebView { vue }
    func updateNSView(_ nsView: WKWebView, context: Context) {}
}
#else
struct PageWeb: UIViewRepresentable {
    let vue: WKWebView
    func makeUIView(context: Context) -> WKWebView { vue }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}
#endif
