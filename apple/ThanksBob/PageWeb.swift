import AuthenticationServices
import SwiftUI
import UserNotifications
import WebKit

#if os(iOS)
struct PageWeb: UIViewRepresentable {
    func makeCoordinator() -> Page { Page() }
    func makeUIView(context: Context) -> WKWebView { context.coordinator.vue }
    func updateUIView(_ vue: WKWebView, context: Context) {}
}
#else
struct PageWeb: NSViewRepresentable {
    func makeCoordinator() -> Page { Page() }
    func makeNSView(context: Context) -> WKWebView { context.coordinator.vue }
    func updateNSView(_ vue: WKWebView, context: Context) {}
}
#endif

/// La page, et ce qu'elle demande au système : connexion à un service, liens, fichiers, micro.
@MainActor
final class Page: NSObject {
    let vue: WKWebView
    private var session: ASWebAuthenticationSession?
    private var enregistres: [ObjectIdentifier: URL] = [:]

    override init() {
        let reglages = WKWebViewConfiguration()
        reglages.setURLSchemeHandler(Fichiers(), forURLScheme: Fichiers.schema)
        reglages.mediaTypesRequiringUserActionForPlayback = []
        #if os(iOS)
        reglages.allowsInlineMediaPlayback = true
        #endif
        if let e = ProcessInfo.processInfo.environment["ESSAI"], let d = Data(base64Encoded: e) {
            reglages.userContentController.addUserScript(WKUserScript(source: String(decoding: d, as: UTF8.self), injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        vue = WKWebView(frame: .zero, configuration: reglages)
        super.init()
        reglages.userContentController.add(self, name: "thanksbob")
        reglages.userContentController.add(self, name: "essai")
        vue.navigationDelegate = self
        vue.uiDelegate = self
        vue.allowsLinkPreview = false
        #if os(iOS)
        vue.isOpaque = false
        vue.backgroundColor = .clear
        vue.scrollView.contentInsetAdjustmentBehavior = .never
        vue.scrollView.bounces = false
        #endif
        #if DEBUG
        vue.isInspectable = true
        #endif
        vue.load(URLRequest(url: Fichiers.accueil))
    }

    /// Texte vide : demande seulement l'autorisation.
    private func notifier(_ texte: String) {
        Task {
            let centre = UNUserNotificationCenter.current()
            guard (try? await centre.requestAuthorization(options: [.alert, .sound])) == true, !texte.isEmpty else { return }
            let contenu = UNMutableNotificationContent()
            contenu.title = texte
            try? await centre.add(UNNotificationRequest(identifier: "thanksbob", content: contenu, trigger: nil))
        }
    }

    private func ouvrirDehors(_ url: URL) {
        guard ["https", "http", "mailto", "tel"].contains(url.scheme?.lowercased() ?? "") else { return }
        #if os(iOS)
        UIApplication.shared.open(url)
        #else
        NSWorkspace.shared.open(url)
        #endif
    }

    /// Ouvre la page de connexion du service dans la fenêtre sécurisée du système, puis rend la réponse à la page.
    private func connecter(_ url: URL) {
        session?.cancel()
        let s = ASWebAuthenticationSession(url: url, callback: .customScheme(Fichiers.schema)) { [weak self] retour, _ in
            DispatchQueue.main.async {
                guard let self else { return }
                self.session = nil
                guard let retour, let r = URLComponents(url: retour, resolvingAgainstBaseURL: false),
                      var ici = URLComponents(url: Fichiers.accueil, resolvingAgainstBaseURL: false) else {
                    self.vue.evaluateJavaScript("dispatchEvent(new Event('connexion-annulee'))")
                    return
                }
                ici.percentEncodedQuery = r.percentEncodedQuery
                ici.percentEncodedFragment = r.percentEncodedFragment
                self.vue.load(URLRequest(url: ici.url!))
            }
        }
        s.presentationContextProvider = self; s.prefersEphemeralWebBrowserSession = true
        session = s
        if !s.start() { vue.evaluateJavaScript("dispatchEvent(new Event('connexion-annulee'))") }
    }
}

extension Page: WKScriptMessageHandler {
    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
        if message.name == "essai" { FileHandle.standardError.write(Data("ESSAI \(message.body)\n".utf8)); return }
        // Seule notre page peut demander une connexion, pas un aperçu de code affiché dedans.
        guard message.frameInfo.isMainFrame, message.frameInfo.request.url?.scheme == Fichiers.schema,
              let demande = message.body as? [String: String] else { return }
        if let texte = demande["notifier"] { return notifier(texte) }
        guard let texte = demande["connexion"], let url = URL(string: texte), url.scheme == "https" else { return }
        connecter(url)
    }
}

extension Page: ASWebAuthenticationPresentationContextProviding {
    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor { vue.window ?? ASPresentationAnchor() }
}

extension Page: WKNavigationDelegate, WKUIDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        if action.shouldPerformDownload { return .download }
        guard let url = action.request.url else { return .cancel }
        if let cadre = action.targetFrame, !cadre.isMainFrame { return .allow }
        if url.scheme == Fichiers.schema { return .allow }
        ouvrirDehors(url)
        return .cancel
    }

    func webView(_ webView: WKWebView, createWebViewWith c: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url { ouvrirDehors(url) }
        return nil
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }

    /// Une IA trop lourde pour l'appareil fait arrêter la page par le système : on la rouvre en le disant.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        FileHandle.standardError.write(Data("ESSAI PAGE ARRETEE PAR LE SYSTEME\n".utf8))
        #if os(iOS)
        let visible = UIApplication.shared.applicationState == .active
        #else
        let visible = true
        #endif
        webView.load(URLRequest(url: URL(string: Fichiers.accueil.absoluteString + (visible ? "?memoire=1" : ""))!))
    }

    func webView(_ webView: WKWebView, decideMediaCapturePermissionsFor origin: WKSecurityOrigin, initiatedBy frame: WKFrameInfo, type: WKMediaCaptureType) async -> WKPermissionDecision {
        // L'autorisation du système reste demandée la première fois.
        frame.isMainFrame && origin.protocol == Fichiers.schema ? .grant : .deny
    }

    #if os(macOS)
    func webView(_ webView: WKWebView, runOpenPanelWith p: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo) async -> [URL]? {
        let choix = NSOpenPanel()
        choix.allowsMultipleSelection = p.allowsMultipleSelection
        choix.canChooseDirectories = p.allowsDirectories
        return await choix.begin() == .OK ? choix.urls : nil
    }
    #endif
}

extension Page: WKDownloadDelegate {
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename nom: String) async -> URL? {
        #if os(iOS)
        let dossier = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        try? FileManager.default.createDirectory(at: dossier, withIntermediateDirectories: true)
        let url = dossier.appending(path: URL(filePath: nom).lastPathComponent)
        enregistres[ObjectIdentifier(download)] = url
        return url
        #else
        let choix = NSSavePanel()
        choix.nameFieldStringValue = nom
        guard await choix.begin() == .OK, let url = choix.url else { return nil }
        // Le choix a déjà confirmé le remplacement, et WebKit refuse d'écrire sur un fichier existant.
        try? FileManager.default.removeItem(at: url)
        return url
        #endif
    }

    func downloadDidFinish(_ download: WKDownload) {
        #if os(iOS)
        guard let url = enregistres.removeValue(forKey: ObjectIdentifier(download)) else { return }
        let partage = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        partage.popoverPresentationController?.sourceView = vue
        partage.popoverPresentationController?.sourceRect = CGRect(x: vue.bounds.midX, y: vue.bounds.midY, width: 0, height: 0)
        partage.popoverPresentationController?.permittedArrowDirections = []
        vue.window?.rootViewController?.present(partage, animated: true)
        #endif
    }

    func download(_ download: WKDownload, didFailWithError error: any Error, resumeData: Data?) {
        enregistres.removeValue(forKey: ObjectIdentifier(download))
    }
}
