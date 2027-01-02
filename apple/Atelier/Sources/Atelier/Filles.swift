import Foundation

// Une discussion peut en ouvrir d'autres pour leur confier un travail (demande du propriétaire) : ce qui est permis, et ce qui revient. Même travail que docs/js/filles.js.

public enum Filles {
    public static let max = 3
    public static let outil = OutilIA(nom: "confier", dit: "Open up to three other discussions, which the person sees, and give each one a part of the work. They run at the same time. Their results come back here as the result of this call. Each one starts from nothing: it knows only its request and the repository. One that changes files works in its own worktree, made from the last commit: changes not committed here are not in it, and its own changes stay there, on its branch, until they are merged. Entirely optional.", schema: J.lire(#"{"type":"object","properties":{"travaux":{"type":"array","maxItems":3,"description":"One to three parts.","items":{"type":"object","properties":{"titre":{"type":"string","description":"A short title, in the language of the person."},"demande":{"type":"string","description":"The whole request, complete by itself."},"modifie":{"type":"boolean","description":"true if it changes files. Otherwise it only reads and runs the tests of the repository."}},"required":["titre","demande"]}}},"required":["travaux"]}"#) ?? .nul)
    /// Une part du travail : son titre, sa demande, et si elle modifie des fichiers.
    public struct Part: Equatable, Sendable {
        public var t: String, m: String, e: Bool
        /// Pour l'élément d'un flux : il travaille au même endroit que les autres, avec son IA et ses applications, et ce que la personne vient d'accepter.
        public var ici = false, ia: String? = nil, applis: [String]? = nil, don: String? = nil, ok: String? = nil
        public init(t: String, m: String, e: Bool) { self.t = t; self.m = m; self.e = e }
    }
    /// Ce que l'IA a demandé, remis d'aplomb, ou pourquoi c'est non.
    public static func parts(_ q: J?) -> (l: [Part], non: String?) {
        let l = (q?.array ?? q?["travaux"]?.array ?? []).compactMap { x -> Part? in
            guard let d = x["demande"]?.string?.trimmingCharacters(in: .whitespacesAndNewlines), !d.isEmpty else { return nil }
            let t = R(#"\s+"#).remplacer(x["titre"]?.string ?? "", par: " ").trimmingCharacters(in: .whitespaces); return Part(t: String((t.isEmpty ? d : t).prefix(70)), m: String(d.prefix(20000)), e: x["modifie"]?.bool == true)
        }
        if l.isEmpty { return ([], "Nothing to hand over: give \"travaux\", each with \"titre\" and \"demande\".") }
        if l.count > max { return ([], "Three discussions at a time at most, \(l.count) were asked for. Nothing was opened.") }
        return (l, nil)
    }
    /// Claude Code et Codex n'ont pas les outils de Working Bob sur Mac : ils le demandent par un bloc à la fin de leur réponse, comme pour lire une autre discussion.
    public static let consigne = "[Working Bob: entirely optional. This discussion can open up to three other discussions, which the person sees, and give each one a part of the work. They run at the same time and their results come back to you. Each one starts from nothing: it knows only its request and the repository. One that changes files works in its own worktree, made from the last commit. To do it, end your answer with one block ```confier holding only JSON: {\"travaux\":[{\"titre\":\"short title, in the language of the person\",\"demande\":\"the whole request, complete by itself\",\"modifie\":true if it changes files}]}]"
    private static let bloc = R(#"```confier[ \t]*\r?\n([\s\S]*?)```"#), debut = R(#"```confier[\s\S]*\z"#)
    /// La réponse sans son bloc, et ce qu'elle confie. Rien si elle ne confie rien.
    public static func lire(_ t: String) -> (t: String, q: J)? {
        guard let g = bloc.tous(t).last, let q = J.lire(g[1]) else { return nil }; return (sans(t), q)
    }
    /// Ce que la personne lit pendant que la réponse s'écrit : le bloc n'y est jamais, même à moitié.
    public static func sans(_ t: String) -> String { t.contains("```confier") ? debut.remplacer(bloc.remplacer(t, par: ""), par: "").trimmingCharacters(in: .whitespacesAndNewlines) : t }
    /// Les règles d'une fille : celles de sa mère, et ne jamais écrire si elle ne l'a pas annoncé. Jamais plus que sa mère.
    public static func regles(_ mere: ReglesAgent?, ecrit: Bool) -> ReglesAgent? { ReglesAgent.serrer(mere, ecrit ? nil : ReglesAgent([.ecrire: .jamais])) }
    /// Ce que la mère apprend d'une fille qui a fini. `branche` : celle de son worktree ; `attend` : ses fichiers attendent la relecture de la personne.
    public static func rendu(_ titre: String, _ texte: String, fichiers: [Bilan] = [], branche: String = "", attend: Bool = false, arret: Bool = false, rate: Bool = false, place: Int = 14000) -> String {
        let f = fichiers.map { "\($0.p) " + ($0.neuf ? "(new)" : $0.retire == true ? "(deleted)" : "+\($0.d.plus) -\($0.d.moins)") }.joined(separator: ", ")
        let ou = !branche.isEmpty ? " in its worktree, branch \"\(branche)\", not committed and not merged here" : attend ? ", waiting for the review of the person in that discussion" : ""
        let etat = arret ? "Stopped by the person before the end." : rate ? "Failed." : "Finished.", court: String = texte.count > place ? String(texte.prefix(place)) + "\n[cut]" : texte
        return "[\(titre)] \(etat)" + (f.isEmpty ? "" : " Files changed\(ou): \(f).") + "\n\(court)"
    }
}
