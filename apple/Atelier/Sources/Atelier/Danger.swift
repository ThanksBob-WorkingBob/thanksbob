import Foundation

// Dans une demande d'accord, la partie d'une commande qui efface se montre en rouge (demande du propriétaire). Même découpe que docs/js/danger.js.
// Ceci ne fait qu'éclairer le texte : c'est Risque qui juge la commande. Une partie oubliée ici reste demandée.
public enum Danger {
    private static let efface = [
        R(#"^(rm|rmdir|rd|del|erase|unlink|shred|truncate|remove-item|ri|mkfs(\.\w+)?|rimraf|trash)(\s|$)"#),
        R(#"^git\s+(clean|filter-branch|filter-repo|gc|prune)\b"#, []), R(#"^git\s+reset\b.*--hard"#, []), R(#"^git\s+(checkout|restore)\b(?!.*(--staged|\s-[bS]\b)).*(\s--\s|\s\.(\s|$))"#, []), R(#"^git\s+restore\b(?!.*--staged)"#, []),
        R(#"^git\s+branch\b.*\s-D\b"#, []), R(#"^git\s+stash\s+(drop|clear)"#, []), R(#"^git\s+push\b.*(--force|\s-f\b|--delete|--mirror)"#, []), R(#"^git\s+worktree\s+(remove|prune)"#, []),
        R(#"^find\b.*\s-(delete|exec\s+rm)\b"#, []), R(#"^dd\b.*\bof="#, []),
    ]
    /// Les morceaux d'une commande, entre « && », « ; », « | » et les retours à la ligne. Ce qui est entre guillemets ne coupe pas.
    private static func bouts(_ t: [Character]) -> [Range<Int>] {
        var l: [Range<Int>] = [], d = 0, q: Character? = nil, i = 0
        while i < t.count { let x = t[i]; if x == "\\" { i += 2; continue }; if let y = q { if x == y { q = nil } } else if x == "\"" || x == "'" { q = x } else if x == ";" || x == "&" || x == "|" || x.isNewline { l.append(d..<i); d = i + 1 }; i += 1 }
        if d <= t.count { l.append(d..<t.count) }
        return l.compactMap { r in
            var a = r.lowerBound, b = r.upperBound; while a < b, t[a].isWhitespace || t[a] == "(" { a += 1 }; while b > a, t[b - 1].isWhitespace || t[b - 1] == ")" { b -= 1 }; return b > a ? a..<b : nil
        }
    }
    /// La commande découpée, dans l'ordre et sans rien perdre. `efface` : ce morceau supprime quelque chose.
    public static func parties(_ s: String) -> [(t: String, efface: Bool)] {
        let t = Array(s); var r: [(t: String, efface: Bool)] = [], la = 0
        for x in bouts(t) {
            let m = String(t[x]).replacingOccurrences(of: #"^((sudo|env|command|time|xargs|npx)\s+(-\w+\s+)*|\w+=\S*\s+)+"#, with: "", options: .regularExpression)
            guard efface.contains(where: { $0.trouve(m) }) else { continue }
            if x.lowerBound > la { r.append((String(t[la..<x.lowerBound]), false)) }; r.append((String(t[x]), true)); la = x.upperBound
        }
        if la < t.count || r.isEmpty { r.append((String(t[la...]), false)) }; return r
    }
}
