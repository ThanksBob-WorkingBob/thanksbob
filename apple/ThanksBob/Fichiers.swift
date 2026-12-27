import UniformTypeIdentifiers
import WebKit

/// Sert la version web embarquée dans l'app (dossier `docs` du dépôt) à l'adresse thanksbob://app/.
final class Fichiers: NSObject, WKURLSchemeHandler {
    static let schema = "thanksbob"
    static let accueil = URL(string: "thanksbob://app/index.html")!

    private static let types = [
        "html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "mjs": "text/javascript; charset=utf-8",
        "css": "text/css; charset=utf-8", "wasm": "application/wasm", "json": "application/json",
        "webmanifest": "application/manifest+json", "svg": "image/svg+xml", "webp": "image/webp", "woff2": "font/woff2",
    ]
    private let racine = Bundle.main.resourceURL!.appending(path: "docs").standardizedFileURL

    func webView(_ webView: WKWebView, start tache: any WKURLSchemeTask) {
        guard let url = tache.request.url else { return tache.didFailWithError(URLError(.badURL)) }
        let chemin = url.path(percentEncoded: false)
        let fichier = racine.appending(path: chemin.hasSuffix("/") || chemin.isEmpty ? chemin + "index.html" : chemin).standardizedFileURL
        guard url.host() == "app", fichier.path.hasPrefix(racine.path + "/"), let contenu = try? Data(contentsOf: fichier, options: .mappedIfSafe) else {
            tache.didReceive(HTTPURLResponse(url: url, statusCode: 404, httpVersion: nil, headerFields: nil)!)
            return tache.didFinish()
        }
        let ext = fichier.pathExtension.lowercased()
        tache.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: [
            "Content-Type": Self.types[ext] ?? UTType(filenameExtension: ext)?.preferredMIMEType ?? "application/octet-stream",
            "Content-Length": String(contenu.count),
            // Autorisent le calcul sur plusieurs cœurs.
            "Cross-Origin-Opener-Policy": "same-origin",
            "Cross-Origin-Embedder-Policy": "require-corp",
            "Cross-Origin-Resource-Policy": "same-origin",
        ])!)
        tache.didReceive(contenu)
        tache.didFinish()
    }

    func webView(_ webView: WKWebView, stop tache: any WKURLSchemeTask) {}
}
