import Foundation

// Mode Auto : classe chaque demande en simple, moyenne ou complexe, puis prend l'IA la moins chère qui suffit. Même travail que docs/js/auto.js.
// Tout se passe sur l'appareil : classer une demande n'envoie rien et ne coûte aucun token.

/// Une IA qui peut être choisie.
public struct Candidate: Hashable, Sendable, Identifiable {
    public var id: String, nom: String
    /// Le nom de l'IA chez son fournisseur, ou nil pour une IA de l'appareil.
    public var api: String?, chez: Fournisseur?
    public var mo = 0, fenetre = 0
    public init(id: String, nom: String, api: String? = nil, chez: Fournisseur? = nil, mo: Int = 0, fenetre: Int = 0) { self.id = id; self.nom = nom; self.api = api; self.chez = chez; self.mo = mo; self.fenetre = fenetre }
}

public enum Auto {
    public enum Raison: String, Codable, Sendable { case court, simple, travail, complexe, code, etapes, long, suite, rate, plus }
    // Mots qui annoncent un gros travail, un travail normal ou une petite demande, dans les six langues de l'application.
    static let complexe = R(#"architectur|refactor|réécri[rst]|migr(e|er|ate|ation|ar|ieren)\b|optimis|optimiz|optimier|concurren|nebenläufig|deadlock|race condition|fuite (de )?mémoire|memory leak|speicherleck|sécuris|vulnérab|vulnerab|sicherheitsl|algorithm|démontr|\bprouve|\bprove\b|demuestra|beweise|stratégi|strateg(y|ie)\b|estrategia|en profondeur|in depth|a fondo|ausführlich|(tout|toute) (le |la |l’|l')?(projet|application|code|site)|entire (project|app|codebase|site)|whole (project|app|codebase|site)|todo el (proyecto|código)|(ganze|gesamte)[ns]? (projekt|code|app)|(de zéro|from scratch|desde cero|von grund auf)|設計|最適化|リファクタ|移行|脆弱性|全体|証明|設計して|설계|최적화|리팩터|마이그레이션|취약점|전체|증명"#)
    static let moyen = R(#"\b(crée|créer|ajoute|corrige|répare|analyse|compare|implémente|développe|teste|explique|rédige|calcule|résous|programme|débogue|rends)|\b(create|add|fix|repair|analy[sz]e|compare|implement|develop|build|test|explain|write|solve|debug|make)\b|\b(crea|añade|agrega|corrige|arregla|analiza|compara|implementa|desarrolla|explica|redacta|resuelve|haz)\b|\b(erstell|füge|behebe|korrigier|analysier|vergleich|implementier|entwickl|erklär|schreib|löse|mach)|\b(bug|erreur|error|fehler|exception|traceback)\b|作成|追加|修正|分析|比較|実装|説明|書いて|エラー|して|만들|추가|수정|분석|비교|구현|설명|작성|오류|해줘"#)
    static let simple = R(#"\b(tradui|translat|traduc|traduz|übersetz)|翻訳|번역|\b(renomme|rename|renombra|umbenenn)|(faute|typo|orthograph|spelling|ortograf|rechtschreib|tippfehler)|誤字|오타|\b(couleur|color|colour|farbe)\b|\b(commentaire|comment|comentario|kommentar)\b|\b(résum|summar|resum|zusammenfass)|要約|요약|(quelle heure|what time|définition|definition|synonym)"#)
    // « Oui », « continue » : la suite garde le niveau de la demande d'avant. « Ça ne marche pas » : une IA plus forte reprend.
    static let suite = R(#"^\s*(oui|ouais|ok|d.accord|vas[- ]y|continue[rz]?|la suite|encore|parfait|yes|yep|go( ahead)?|do it|next|keep going|sí|si|vale|sigue|continúa|adelante|ja|weiter|mach( weiter)?|gut|はい|続けて|お願い(します)?|네|응|계속(해줘)?|좋아)[\s.!,…]*$"#), rate = R(#"(ne (marche|fonctionne) (toujours )?pas|marche pas|toujours pas|(still|does ?n.t|not) work|no funciona|sigue sin|funktioniert (immer noch )?nicht|geht (immer noch )?nicht|動かない|動きません|안 ?(돼|됩니다|된다)|작동하지)"#)
    static let bloc = R("```[\\s\\S]*?(```|$)"), finCode = R(#"[{};]\s*$"#, [.anchorsMatchLines]), serre = R(#"[\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]"#), cite = R(#"(^|\s)@[^\s@]+"#), puce = R(#"^\s*(\d+[.)]|[-*•])\s"#, [.anchorsMatchLines])

    /// Niveau d'une demande : 0 simple, 1 moyenne, 2 complexe, avec ce qui l'a décidé.
    public static func classer(_ texte: String, projet: Bool = false, joint: Int = 0, avant: Int? = nil) -> (n: Int, p: Raison) {
        let t = String(texte.prefix(20000)), net = bloc.remplacer(t, par: " "), code = net.utf16.count < t.utf16.count || finCode.trouve(t)
        if let avant {
            if suite.trouve(t) { return (avant, .suite) }
            if t.count < 400, rate.trouve(t) { return (min(2, avant + 1), .rate) }
        }
        // Une langue sans espaces dit la même chose en deux à trois fois moins de signes.
        let long = Double(net.count) * (serre.trouve(net) ? 2.5 : 1), fichiers = cite.combien(t), etapes = puce.combien(net)
        var s = 0, p = Raison.court
        if simple.trouve(net) { s -= 1; p = .simple }
        if moyen.trouve(net) { s += 2; if p == .court { p = .travail } }
        if complexe.trouve(net) { s += 4; p = .complexe }
        if code { s += 1; if p == .court { p = .code } }
        if etapes >= 3 || fichiers >= 3 { s += 2; if p != .complexe { p = .etapes } }
        if long > 1500 { s += 3; if p != .complexe { p = .long } } else if long > 350 { s += 1; if p == .court { p = .long } }
        if joint > 30000 { s += 2; if p != .complexe { p = .long } } else if joint > 4000 { s += 1 }
        if projet, s > 0 { s += 1 }
        return (s >= 5 ? 2 : s >= 2 ? 1 : 0, p)
    }

    static let petite = R("haiku|luna|mini|nano"), grande = R(#"fable|mythos|opus|astra|gpt-5\.[56](-sol)?$"#)
    /// Force d'une IA : 0 toute petite, 1 pour le simple, 2 pour le travail normal, 3 pour le difficile.
    public static func force(_ x: Candidate) -> Double {
        guard let id = x.api else { return x.mo >= 2400 ? 1 : 0 }
        return petite.trouve(id) ? 1 : grande.trouve(id) ? 3 : 2
    }

    public struct Contexte: Sendable {
        public var projet = false, contexte = 0, nouveau = 200, sans: Set<String> = [], depense = true, avec: String?, chaud = false
        public init(projet: Bool = false, contexte: Int = 0, nouveau: Int = 200, sans: Set<String> = [], depense: Bool = true, avec: String? = nil, chaud: Bool = false) { self.projet = projet; self.contexte = contexte; self.nouveau = nouveau; self.sans = sans; self.depense = depense; self.avec = avec; self.chaud = chaud }
    }
    /// Prix attendu de la demande, en dollars. Rester sur la même IA relit la discussion à prix réduit : changer peut coûter plus cher.
    public static func attendu(_ x: Candidate, _ n: Int, _ o: Contexte = .init()) -> Double {
        guard let api = x.api else { return 0 }
        guard let p = Prix.de(api) else { return 1 }
        return (Double(o.contexte) * (o.chaud && o.avec == x.id ? p.relus : p.caches) + Double(o.nouveau) * p.caches + [400, 2000, 8000][n] * p.recus) / 1e6
    }
    /// L'IA la moins chère qui suffit. Si aucune n'est assez forte, la plus forte de la liste.
    public static func choisir(_ n: Int, _ liste: [Candidate], _ o: Contexte = .init()) -> Candidate? {
        func garde(_ l: [Candidate], _ f: (Candidate) -> Bool) -> [Candidate] { let r = l.filter(f); return r.isEmpty ? l : r }
        var l = garde(liste) { o.depense || $0.api == nil }
        l = garde(l) { $0.fenetre == 0 || Double($0.fenetre) > Double(o.contexte + o.nouveau) * 1.2 + 8000 }
        l = garde(l) { !o.sans.contains($0.id) }
        // Dans un projet, il faut savoir lire et modifier plusieurs fichiers : pas une petite IA de l'appareil.
        func f(_ x: Candidate) -> Double { o.projet && x.api == nil ? min(force(x), 0.5) : force(x) }
        let but = min(Double(n + 1), l.map(f).max() ?? 0)
        // À prix égal : l'IA déjà en route, puis la plus juste, puis la plus légère sur l'appareil.
        return l.enumerated().filter { f($0.element) >= but }.min { a, b in
            let (x, y) = (a.element, b.element), (c, d) = (attendu(x, n, o), attendu(y, n, o))
            if c != d { return c < d }
            if (x.id == o.avec) != (y.id == o.avec) { return x.id == o.avec }
            if f(x) != f(y) { return f(x) < f(y) }
            return x.mo != y.mo ? x.mo < y.mo : a.offset < b.offset
        }?.element
    }
    /// Réflexion adaptée au niveau, parmi celles que l'IA accepte.
    public static func effort(_ n: Int, _ x: Candidate) -> Effort? { let e = [Effort.low, .medium, .high][n]; return x.api.map { Prix.efforts($0).contains(e) } == true ? e : nil }
}
