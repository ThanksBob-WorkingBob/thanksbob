import Foundation

// Les touches des raccourcis, écrites comme sur PC : « ctrl+shift+k ». Sur Mac, « ctrl » veut dire ⌘. Et la reprise des réglages de VS Code et de Cursor (docs/js/vscode.js).

public enum Touches {
    /// Il faut ⌘ ou ⌥, ou une touche F1 … F12 : une lettre seule doit rester une lettre.
    public static func possible(_ c: String) -> Bool { c.hasPrefix("ctrl+") || c.hasPrefix("alt+") || c.range(of: #"^(shift\+)?f\d{1,2}$"#, options: .regularExpression) != nil }
    /// Les touches que le Mac garde pour lui : couper, copier, coller, tout choisir, annuler, quitter, masquer, fermer.
    public static let gardees: Set<String> = ["ctrl+c", "ctrl+v", "ctrl+x", "ctrl+a", "ctrl+z", "ctrl+shift+z", "ctrl+q", "ctrl+h", "ctrl+w", "ctrl+m"]
    /// Tel qu'il s'écrit sur les touches d'un Mac.
    public static func ecrit(_ c: String) -> String {
        let noms = ["ctrl": "⌘", "alt": "⌥", "shift": "⇧", "espace": "␣", "enter": "↩", "escape": "⎋", "arrowup": "↑", "arrowdown": "↓", "arrowleft": "←", "arrowright": "→", "tab": "⇥", "backspace": "⌫", "delete": "⌦"]
        return morceaux(c).map { noms[$0] ?? $0.uppercased() }.joined(separator: " ")
    }
    public static func morceaux(_ c: String) -> [String] {
        var r: [String] = [], t = Substring(c); for m in ["ctrl", "alt", "shift"] where t.hasPrefix(m + "+") { r.append(m); t = t.dropFirst(m.count + 1) }
        if !t.isEmpty { r.append(String(t)) }; return r
    }
    /// Où un raccourci répond.
    public static func vaut(_ q: String?, terminal: Bool, navigateur: Bool, discussion: Bool) -> Bool {
        switch q { case "sansterm"?: !terminal; case "term"?: terminal; case "nav"?: navigateur; case "discussion"?: discussion; default: true }
    }
}

public struct VSCode: Codable, Sendable {
    public var nom: String, reglages: String, touches: String, theme: String?, extensions: Int
    public init(nom: String, reglages: String, touches: String, theme: String?, extensions: Int) { self.nom = nom; self.reglages = reglages; self.touches = touches; self.theme = theme; self.extensions = extensions }
    static let editeurs: [(k: String, nom: String, dossier: String, extensions: String)] = [("code", "VS Code", "Code", ".vscode"), ("cursor", "Cursor", "Cursor", ".cursor"), ("codium", "VSCodium", "VSCodium", ".vscode-oss"), ("insiders", "VS Code Insiders", "Code - Insiders", ".vscode-insiders")]
    public struct Trouve: Codable, Sendable, Identifiable { public var id: String, nom: String }
    private static func ou(_ d: String, _ maison: String) -> String { maison + "/Library/Application Support/" + d + "/User" }
    /// Les éditeurs trouvés. Rien n'est lu.
    public static func liste(maison: String = NSHomeDirectory()) -> [Trouve] { editeurs.filter { FileManager.default.fileExists(atPath: ou($0.dossier, maison)) }.map { Trouve(id: $0.k, nom: $0.nom) } }
    public static func lire(_ k: String, maison: String = NSHomeDirectory()) throws -> VSCode {
        guard let e = editeurs.first(where: { $0.k == k }), FileManager.default.fileExists(atPath: ou(e.dossier, maison)) else { throw Panne("absent") }
        func texte(_ f: String, _ max: Int = 2_000_000) -> String { guard let n = (try? FileManager.default.attributesOfItem(atPath: f)[.size]) as? Int, n <= max else { return "" }; return (try? String(contentsOfFile: f, encoding: .utf8)) ?? "" }
        let d = ou(e.dossier, maison), r = texte(d + "/settings.json"), x = maison + "/" + e.extensions + "/extensions"
        return VSCode(nom: e.nom, reglages: r, touches: texte(d + "/keybindings.json"), theme: (json(r)["workbench.colorTheme"]?.string).flatMap { theme(x, $0, texte) }, extensions: json(texte(x + "/extensions.json", 20_000_000)).array?.count ?? 0)
    }
    /// Le fichier de couleurs du thème choisi, s'il vient d'une extension installée, et reste dans son dossier.
    private static func theme(_ base: String, _ nom: String, _ texte: (String, Int) -> String) -> String? {
        for x in ((try? FileManager.default.contentsOfDirectory(atPath: base)) ?? []).sorted().prefix(500) {
            let l = json(texte(base + "/" + x + "/package.json", 2_000_000))["contributes"]?["themes"]?.array ?? []
            guard let t = l.first(where: { $0["id"]?.string == nom || $0["label"]?.string == nom }), let p = t["path"]?.string else { continue }
            let f = ((base + "/" + x + "/" + p) as NSString).standardizingPath; guard f.hasPrefix(base + "/" + x + "/") else { return nil }; return texte(f, 2_000_000)
        }
        return nil
    }
    /// Le JSON de VS Code : avec des commentaires et des virgules de trop.
    static func json(_ t: String) -> J {
        let l = Array(t.drop { $0 == "\u{FEFF}" }.unicodeScalars); var r = String.UnicodeScalarView(), i = 0
        /// Saute les blancs et les commentaires.
        func apres(_ n: Int) -> Int {
            var j = n
            while j < l.count {
                if l[j].properties.isWhitespace { j += 1 } else if l[j] == "/", j + 1 < l.count, l[j + 1] == "/" { while j < l.count, l[j] != "\n" { j += 1 } }
                else if l[j] == "/", j + 1 < l.count, l[j + 1] == "*" { j += 2; while j + 1 < l.count, !(l[j] == "*" && l[j + 1] == "/") { j += 1 }; j = min(l.count, j + 2) } else { break }
            }
            return j
        }
        while i < l.count {
            if l[i] == "\"" { var j = i + 1; while j < l.count, l[j] != "\"" { j += l[j] == "\\" ? 2 : 1 }; r.append(contentsOf: l[i..<min(l.count, j + 1)]); i = j + 1; continue }
            let j = apres(i); if j > i { r.append(" "); i = j; continue }
            if l[i] == "," { let k = apres(i + 1); if k < l.count, l[k] == "}" || l[k] == "]" { i = k; continue } }
            r.append(l[i]); i += 1
        }
        return J.lire(String(r)) ?? .nul
    }
    /// « cmd+k » en touches d'ici. Une suite de deux appuis n'existe pas ici.
    static func touche(_ k: String) -> String {
        let q = k.lowercased().trimmingCharacters(in: .whitespaces); guard !q.isEmpty, !q.contains(" ") else { return "" }
        var p = q.split(separator: "+").map(String.init); if q.hasSuffix("++") { p.append("+") }; guard var x = p.popLast() else { return "" }
        x = ["up": "arrowup", "down": "arrowdown", "left": "arrowleft", "right": "arrowright", "space": "espace", "oem_plus": "=", "oem_minus": "-", "oem_comma": ",", "oem_period": "."][x] ?? x
        guard x.range(of: #"^([a-z0-9]|f\d{1,2}|arrow\w+|espace|enter|escape|tab|delete|backspace|[=\-,.;'/\\\[\]`])$"#, options: .regularExpression) != nil else { return "" }
        let r = (p.contains { ["ctrl", "cmd", "meta", "win"].contains($0) } ? "ctrl+" : "") + (p.contains("alt") ? "alt+" : "") + (p.contains("shift") ? "shift+" : "") + x
        return Touches.possible(r) && !Touches.gardees.contains(r) ? r : ""
    }
    static let commandes: [String: (String, String)] = [
        "workbench.action.showCommands": ("palette", "ctrl+shift+p"),
        "workbench.action.quickOpen": ("fichier", "ctrl+p"),
        "workbench.action.findInFiles": ("cherche", "ctrl+shift+f"),
        "workbench.view.search": ("cherche", ""),
        "workbench.action.files.openFolder": ("dossier", "ctrl+o"),
        "workbench.action.toggleSidebarVisibility": ("menu", "ctrl+b"),
        "workbench.action.toggleAuxiliaryBar": ("droite", "ctrl+alt+b"),
        "workbench.action.terminal.toggleTerminal": ("terminal", "ctrl+`"),
        "workbench.action.togglePanel": ("terminal", ""),
        "workbench.action.terminal.new": ("neufterm", "ctrl+shift+`"),
        "workbench.action.openSettings": ("param", "ctrl+,"),
        "workbench.view.scm": ("modifs", "ctrl+shift+g"),
        "editor.action.marker.next": ("fautes", ""),
        "editor.action.marker.nextInFiles": ("fautes", "f8"),
        "workbench.action.files.save": ("enregistrer", "ctrl+s"),
        "workbench.action.closeActiveEditor": ("fermer", "ctrl+w"),
        "workbench.action.reopenClosedEditor": ("rouvrir", "ctrl+shift+t"),
        "workbench.action.zoomIn": ("zoomplus", "ctrl+="),
        "workbench.action.zoomOut": ("zoommoins", "ctrl+-"),
        "workbench.action.zoomReset": ("zoomzero", "ctrl+0"),
        "inlineChat.start": ("surplace", "ctrl+i"),
        "aipopup.action.modal.generate": ("surplace", "ctrl+k"),
        "composer.createNew": ("neuve", ""),
        "workbench.action.chat.newChat": ("neuve", ""),
        "workbench.action.chat.open": ("ecrire", ""),
        "aichat.newchataction": ("ecrire", "")
    ]
    /// Ce que deviennent ces réglages ici.
    public struct Traduit: Equatable, Sendable { public var taille: Int?, police: String?, retour: Bool?, tab: Bool?, jeu: Couleurs.Jeu?, couleur: UInt32?, touches: [String: String] = [:]; public var vide: Bool { self == Traduit() } }
    public func traduire(base: Bool = false) -> Traduit {
        let s = Self.json(reglages); var r = Traduit()
        func nombre(_ k: String) -> Double? { if case .nombre(let n)? = s[k] { Double(n) } else { s[k]?.string.flatMap(Double.init) } }
        if let n = nombre("editor.fontSize"), n > 0 { r.taille = max(11, min(18, Int(n.rounded()))) }
        if let f = s["editor.fontFamily"]?.string?.split(separator: ",").first.map({ $0.trimmingCharacters(in: CharacterSet(charactersIn: " '\"")) }), !f.isEmpty, f.count < 60 { r.police = f }
        if let w = s["editor.wordWrap"]?.string { r.retour = w != "off" }
        r.tab = s["cursor.cpp.enabled"]?.bool ?? s["editor.inlineSuggest.enabled"]?.bool
        let nom = s["workbench.colorTheme"]?.string ?? "", t = theme.map(Self.json) ?? .nul
        func dit(_ q: String) -> Bool { nom.range(of: q, options: [.regularExpression, .caseInsensitive]) != nil }
        let genre = t["type"]?.string ?? (dit("light|clair|quiet|latte|day") && !dit("dark|dracula|monokai|night|nord|noir|abyss|kimbie|red|tokyo|one ?dark|mocha|macchiato|frapp") ? "light" : nom.isEmpty ? "" : "dark")
        if !genre.isEmpty { r.jeu = s["window.autoDetectColorScheme"]?.bool == true ? .systeme : genre.lowercased().contains("light") ? .clair : .sombre }
        for k in ["button.background", "activityBarBadge.background", "statusBar.background", "focusBorder", "editor.background"] { if let c = t["colors"]?[k]?.string, c.range(of: "^#[0-9a-fA-F]{6}", options: .regularExpression) != nil, let n = UInt32(c.dropFirst().prefix(6), radix: 16) { r.couleur = n; break } }
        let l = Self.json(touches).array ?? [], sans = Set(l.compactMap { $0["command"]?.string }.filter { $0.hasPrefix("-") }.map { String($0.dropFirst()) })
        if base { for (k, v) in Self.commandes.sorted(by: { $0.key < $1.key }) where !v.1.isEmpty && !sans.contains(k) && r.touches[v.0] == nil { let q = Self.touche(v.1); if !q.isEmpty { r.touches[v.0] = q } } }
        for x in l { if let c = x["command"]?.string, let v = Self.commandes[c], let k = x["key"]?.string { let q = Self.touche(k); if !q.isEmpty { r.touches[v.0] = q } } }
        return r
    }
}
