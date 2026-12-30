import Foundation

// Ce qui s'affiche dans une réponse : formules et mode diffusion. Même travail que docs/js/maths.js et masquer() de docs/js/texte.js.

public enum Affiche {
    /// Mode diffusion : à l'écran seulement, les adresses e-mail, les adresses IP et les clés reconnues sont masquées.
    public static func voiler(_ t: String) -> String {
        var r = t
        for (a, b) in [("[\\w.+-]+@[\\w-]+(\\.[\\w-]+)+", "•••@•••"), ("\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b", "•••.•••.•••.•••"), ("\\b(sk-|ghp_|gho_|ghs_|github_pat_|glpat-|xox[abp]-|hf_|AKIA|AIza)[\\w-]{8,}", "$1••••••••")] { r = r.replacingOccurrences(of: a, with: b, options: .regularExpression) }
        return r
    }
    /// Un clic qui engage la personne : envoyer, payer, supprimer, publier, accepter. Il lui est toujours demandé sur un vrai site.
    public static func engage(_ t: String) -> Bool {
        R("\\b(envo[iy]|send|submit|soumet|valid|confirm|pay|pai|ach[eè]t|buy|order|command|checkout|supprim|delete|remove|effac|retir|publi|post(er)?\\b|accept|agree|sign|souscri|subscri|abonn|r[eé]serv|book|transf|virement|partag|share|invit|enregistr|save|cr[eé]er|create|senden|kauf|bestell|bezahl|l[oö]sch|best[aä]tig|enviar|comprar|pagar|eliminar|confirmar)|送信|購入|注文|削除|支払|保存|확인|전송|구매|결제|삭제|주문|저장").trouve(t)
    }

    // MARK: Formules

    private static let signes: [String: String] = {
        let t = "alpha α beta β gamma γ delta δ epsilon ε varepsilon ε zeta ζ eta η theta θ vartheta ϑ iota ι kappa κ lambda λ mu μ nu ν xi ξ pi π rho ρ sigma σ tau τ upsilon υ phi φ varphi φ chi χ psi ψ omega ω Gamma Γ Delta Δ Theta Θ Lambda Λ Xi Ξ Pi Π Sigma Σ Phi Φ Psi Ψ Omega Ω infty ∞ partial ∂ nabla ∇ ell ℓ hbar ℏ emptyset ∅ varnothing ∅ prime ′ times × cdot · div ÷ pm ± mp ∓ leq ≤ le ≤ geq ≥ ge ≥ neq ≠ ne ≠ approx ≈ equiv ≡ sim ∼ simeq ≃ propto ∝ in ∈ notin ∉ subset ⊂ subseteq ⊆ supset ⊃ cup ∪ cap ∩ setminus ∖ forall ∀ exists ∃ neg ¬ land ∧ lor ∨ wedge ∧ vee ∨ to → rightarrow → leftarrow ← Rightarrow ⇒ implies ⇒ Leftarrow ⇐ iff ⇔ Leftrightarrow ⇔ leftrightarrow ↔ mapsto ↦ ldots … cdots ⋯ dots … mid ∣ parallel ∥ perp ⊥ angle ∠ circ ∘ oplus ⊕ otimes ⊗ langle ⟨ rangle ⟩ lfloor ⌊ rfloor ⌋ lceil ⌈ rceil ⌉ ll ≪ gg ≫ therefore ∴ because ∵ degree ° sum ∑ prod ∏ int ∫ iint ∬ oint ∮".split(separator: " ").map(String.init)
        var r: [String: String] = [:]; for i in stride(from: 0, to: t.count - 1, by: 2) { r[t[i]] = t[i + 1] }; return r
    }()
    private static let haut = Dictionary(uniqueKeysWithValues: zip("0123456789+-−=()nixyabcdekmtT′", "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻⁼⁽⁾ⁿⁱˣʸᵃᵇᶜᵈᵉᵏᵐᵗᵀ′")), bas = Dictionary(uniqueKeysWithValues: zip("0123456789+-−=()aeioxnkmtjr", "₀₁₂₃₄₅₆₇₈₉₊₋₋₌₍₎ₐₑᵢₒₓₙₖₘₜⱼᵣ"))
    private static let doubles: [Character: Character] = ["R": "ℝ", "N": "ℕ", "Z": "ℤ", "Q": "ℚ", "C": "ℂ", "P": "ℙ"]
    /// Une formule écrite en LaTeX, en signes lisibles.
    public static func formule(_ t: String) -> String { var l = Lecteur(t.prefix(4000)); return l.suite(nil).replacingOccurrences(of: " {2,}", with: " ", options: .regularExpression).trimmingCharacters(in: .whitespaces) }
    private struct Lecteur {
        var l: [Character], i = 0, prof = 0
        init(_ t: Substring) { l = Array(t) }
        mutating func blancs() { while i < l.count, l[i].isWhitespace { i += 1 } }
        mutating func arg() -> String { blancs(); guard i < l.count else { return "" }; if l[i] == "{" { i += 1; return suite("}") }; return un() }
        mutating func suite(_ fin: Character?) -> String {
            prof += 1; defer { prof -= 1 }; var r = ""; guard prof < 40 else { i = l.count; return r }
            while i < l.count { if l[i] == fin { i += 1; break }; r += un() }; return r
        }
        private static func serre(_ a: String) -> String { a.count < 2 || a.allSatisfy { $0.isLetter || ("0"..."9").contains($0) || $0 == "." || $0 == "," } ? a : "(\(a))" }
        private static func petit(_ a: String, _ d: [Character: Character], _ s: String) -> String { let x = a.filter { $0 != " " }; return !x.isEmpty && x.allSatisfy { d[$0] != nil } ? String(x.map { d[$0]! }) : s + (x.count > 1 ? "(\(a))" : a) }
        mutating func un() -> String {
            guard i < l.count else { return "" }; let x = l[i]; i += 1
            switch x {
            case "{": return suite("}")
            case "}", "&": return x == "&" ? " " : ""
            case "^": return Self.petit(arg(), Affiche.haut, "^")
            case "_": return Self.petit(arg(), Affiche.bas, "_")
            case "'": return "′"
            case "-": return "−"
            case "\\": break
            default: return String(x)
            }
            guard i < l.count else { return "" }
            guard l[i].isASCII, l[i].isLetter else { let y = l[i]; i += 1; return y == "\\" ? "\n" : ",;: ".contains(y) ? " " : y == "!" ? "" : y == "|" ? "‖" : String(y) }
            var c = ""; while i < l.count, l[i].isASCII, l[i].isLetter { c.append(l[i]); i += 1 }
            switch c {
            case "frac", "dfrac", "tfrac": let a = arg(); return Self.serre(a) + "/" + Self.serre(arg())
            case "binom": let a = arg(); return "C(\(a), \(arg()))"
            case "sqrt":
                blancs(); if i < l.count, l[i] == "[" { i += 1; let n = suite("]"); return Self.petit(n, Affiche.haut, "") + "√" + Self.serre(arg()) }; return "√" + Self.serre(arg())
            case "text", "textbf", "textit", "mathrm", "operatorname", "mbox", "mathbf", "mathcal", "mathit", "mathsf": return arg()
            case "mathbb": return String(arg().map { Affiche.doubles[$0] ?? $0 })
            case "hat", "widehat": return arg() + "\u{302}"
            case "bar", "overline": return arg() + "\u{304}"
            case "vec": return arg() + "\u{20D7}"
            case "tilde": return arg() + "\u{303}"
            case "dot": return arg() + "\u{307}"
            case "left", "right": blancs(); if i < l.count, l[i] == "." { i += 1 }; return ""
            case "begin", "end": let n = arg(); return n == "cases" && c == "begin" ? "{ " : ""
            case "quad", "qquad": return "  "
            case "displaystyle", "textstyle", "limits", "nolimits", "big", "Big", "bigg", "Bigg", "bigl", "bigr": return ""
            default: return Affiche.signes[c] ?? c
            }
        }
    }
    /// Remplace les formules d'un texte. Deux prix en dollars ne sont pas une formule.
    public static func formules(_ t: String) -> String {
        guard t.contains("$") || t.contains("\\(") || t.contains("\\[") else { return t }
        var r = ""
        // Ce qui est entre deux accents graves est du code : il ne bouge pas.
        for (n, m) in t.components(separatedBy: "`").enumerated() {
            if n > 0 { r += "`" }; guard n % 2 == 0 else { r += m; continue }; var x = m
            for (a, seule) in [("(?s)\\$\\$(.+?)\\$\\$", true), ("(?s)\\\\\\[(.+?)\\\\\\]", true), ("\\\\\\((.+?)\\\\\\)", false), ("\\$([^$\\n]{1,300}?)\\$", false)] {
                guard let e = try? NSRegularExpression(pattern: a) else { continue }
                for z in e.matches(in: x, range: NSRange(x.startIndex..., in: x)).reversed() {
                    guard let tout = Range(z.range, in: x), let g = Range(z.range(at: 1), in: x) else { continue }; let f = String(x[g])
                    if a.hasPrefix("\\$("), !estFormule(f) { continue }
                    x.replaceSubrange(tout, with: seule ? "\n" + formule(f) + "\n" : formule(f))
                }
            }
            r += x
        }
        return r
    }
    static func estFormule(_ t: String) -> Bool {
        guard let a = t.first, let b = t.last, !a.isWhitespace, !b.isWhitespace else { return false }
        if t.contains(where: { "\\^_=".contains($0) }) || (t.count == 1 && a.isLetter) { return true }
        return R("^[a-zA-Z0-9\\s+\\-*/().,<>]+$", []).trouve(t) && R("[a-zA-Z]").trouve(t) && R("[+\\-*/<>]").trouve(t) && !R("[a-zA-Z]{4,}").trouve(t)
    }
}
