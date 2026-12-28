#if os(iOS)
import Foundation

/// Recherche libre sur Internet, comme la version web (docs/js/web.js) : Exa d'abord, Parallel s'il ne répond pas. Seuls les mots cherchés partent.
enum Recherche {
    static func chercher(_ q: String) async throws -> String {
        let but = String(localized: "Pages récentes et fiables, de préférence en français, avec la réponse précise.")
        let mots = String(q.prefix(200))
        if let t = try? await mcp("https://mcp.exa.ai/mcp", "web_search_exa", ["query": mots, "numResults": 5, "objective": mots + ". " + but]) { return t }
        return try await mcp("https://search.parallel.ai/mcp", "web_search", ["objective": mots + ". " + but, "search_queries": [String(mots.prefix(120))]])
    }

    private static func appel(_ url: String, _ methode: String, _ params: [String: Any]?, _ session: String?) async throws -> (Brut, String?) {
        var r = URLRequest(url: URL(string: url)!, timeoutInterval: 20)
        r.httpMethod = "POST"
        r.setValue("application/json", forHTTPHeaderField: "Content-Type")
        r.setValue("application/json, text/event-stream", forHTTPHeaderField: "Accept")
        if let session { r.setValue(session, forHTTPHeaderField: "Mcp-Session-Id") }
        if methode != "initialize" { r.setValue("2025-06-18", forHTTPHeaderField: "MCP-Protocol-Version") }
        var c: [String: Any] = ["jsonrpc": "2.0", "method": methode]
        if let params { c["params"] = params }
        if !methode.hasPrefix("notifications/") { c["id"] = 1 }
        r.httpBody = try JSONSerialization.data(withJSONObject: c)
        guard let (d, h) = try? await URLSession.shared.data(for: r), let h = h as? HTTPURLResponse, (200..<300).contains(h.statusCode) else { throw PanneSource.reseau }
        // La réponse arrive en JSON, ou en événements : la dernière ligne « data: » qui porte un résultat.
        let lignes = String(decoding: d, as: UTF8.self).split(whereSeparator: \.isNewline).filter { $0.hasPrefix("data:") }.map { Data($0.dropFirst(5).utf8) }
        let b = (lignes.isEmpty ? [d] : lignes).compactMap { try? JSONSerialization.jsonObject(with: $0) }.map { Brut(v: $0) }.last { $0["result"].v != nil }
        return (b?["result"] ?? Brut(v: nil), h.value(forHTTPHeaderField: "Mcp-Session-Id") ?? session)
    }

    private static func mcp(_ url: String, _ outil: String, _ args: [String: Any]) async throws -> String {
        let (_, s) = try await appel(url, "initialize", ["protocolVersion": "2025-06-18", "capabilities": [String: Any](), "clientInfo": ["name": "Thanks Bob", "version": "1.0"]], nil)
        _ = try? await appel(url, "notifications/initialized", nil, s)
        let (r, _) = try await appel(url, "tools/call", ["name": outil, "arguments": args], s)
        let t = r["content"].l.map { $0["text"].t }.joined(separator: "\n")
        guard !t.isEmpty, (r["isError"].v as? Bool) != true else { throw PanneSource.reseau }
        return t
    }
}
#endif
