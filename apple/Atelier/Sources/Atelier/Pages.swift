import Foundation

/// Le navigateur : ce qui s'écrit dans la barre d'adresse, les profils, l'adresse qu'annonce un serveur. Comme docs/js/texte.js et docs/js/atelier.js.
public enum Pages {
    static let moteurs = ["": "https://duckduckgo.com/?q=", "google": "https://www.google.com/search?q=", "bing": "https://www.bing.com/search?q=", "qwant": "https://www.qwant.com/?q=", "ecosia": "https://www.ecosia.org/search?q=", "brave": "https://search.brave.com/search?q="]
    /// Des mots, et pas une adresse : ils partent au moteur de recherche choisi.
    public static func recherche(_ t: String, moteur: String?) -> String? {
        let q = t.trimmingCharacters(in: .whitespacesAndNewlines); guard !q.isEmpty, q.range(of: #"^[a-zA-Z][\w+.-]*:"#, options: .regularExpression) == nil else { return nil }
        if !q.contains(" "), q.range(of: #"^\d{2,5}$|^localhost|^[^\s/]+\.[^\s/.]{2,}([/:?#]|$)|^\d{1,3}(\.\d{1,3}){3}"#, options: .regularExpression) != nil { return nil }
        var ok = CharacterSet.alphanumerics; ok.insert(charactersIn: "-_.~"); return (moteurs[moteur ?? ""] ?? moteurs[""]!) + (q.addingPercentEncoding(withAllowedCharacters: ok) ?? "")
    }
    /// Six profils au plus, sans doublon.
    public static func profils(_ t: String?) -> [String] {
        var vus: Set<String> = []; return Array((t ?? "").split(separator: ",").map { String($0.filter { !":\"<>&".contains($0) }.trimmingCharacters(in: .whitespaces).prefix(24)) }.filter { !$0.isEmpty && vus.insert($0.folding(options: [.caseInsensitive, .diacriticInsensitive], locale: nil)).inserted }.prefix(6))
    }
    /// Toujours le même numéro pour un même nom : chaque profil garde ses connexions.
    public static func numero(_ n: String) -> UUID {
        var a: UInt64 = 0xcbf29ce484222325, b: UInt64 = 0x84222325cbf29ce4; for o in n.folding(options: [.caseInsensitive, .diacriticInsensitive], locale: nil).utf8 { a = (a ^ UInt64(o)) &* 0x100000001b3; b = (b ^ UInt64(o) ^ (a >> 7)) &* 0x100000001b3 }
        let x = (0..<8).map { UInt8(truncatingIfNeeded: a >> ($0 * 8)) } + (0..<8).map { UInt8(truncatingIfNeeded: b >> ($0 * 8)) }
        return UUID(uuid: (x[0], x[1], x[2], x[3], x[4], x[5], x[6] & 0x0f | 0x40, x[7], x[8] & 0x3f | 0x80, x[9], x[10], x[11], x[12], x[13], x[14], x[15]))
    }
    /// L'adresse qu'une commande annonce pour un site de cet ordinateur.
    public static func serveur(_ t: String) -> String? {
        let q = String(t.suffix(4000)); guard let r = q.range(of: #"https?://(?:localhost|127\.0\.0\.1|0\.0\.0\.0):\d{2,5}[^\s"'<>)\]]*"#, options: .regularExpression) else { return nil }
        return q[r].replacingOccurrences(of: "0.0.0.0", with: "localhost")
    }
    /// La page du projet à montrer quand un fichier vient de changer. Rien si le projet se voit par son serveur.
    public static func aMontrer(_ change: String, _ fichiers: [String], scripts: [String]) -> String? {
        guard change.range(of: #"\.(html?|css|js)$"#, options: [.regularExpression, .caseInsensitive]) != nil, !scripts.contains(where: { $0.hasSuffix(" dev") || $0.hasSuffix(" start") }) else { return nil }
        let l = fichiers.filter { $0.range(of: #"\.html?$"#, options: [.regularExpression, .caseInsensitive]) != nil }
        return l.first { $0 == change } ?? l.first { $0.range(of: #"^(index|public/index|docs/index|src/index)\.html?$"#, options: [.regularExpression, .caseInsensitive]) != nil }
    }
    /// Un site que la personne a permis à l'IA pour toujours.
    public static func permis(_ hote: String, _ liste: String?) -> Bool { let h = hote.lowercased(), n = h.hasPrefix("www.") ? String(h.dropFirst(4)) : h; return (liste ?? "").lowercased().split { ", \n\t".contains($0) }.contains { $0 == n } }
}
