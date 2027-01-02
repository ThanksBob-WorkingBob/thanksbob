import Foundation

/// La réponse proposée : ce que la personne écrirait sans doute ensuite (demande du propriétaire). La même que docs/js/suite.js.
public enum SuiteProposee {
    /// Ce qu'on demande à l'IA. Écrit en anglais : c'est un texte pour elle.
    public static let role = "You guess the next message of a person. You answer with that message only."
    public static func demande(_ question: String, _ reponse: String) -> String {
        "Here is the end of a discussion between a person and an assistant.\n\nPerson:\n<<<\n\(question.suffix(1500))\n>>>\n\nAssistant:\n<<<\n\(reponse.suffix(4000))\n>>>\n\nWrite the short message the person would most likely send next, in the person's language and style, 12 words at most. If the assistant asked a question, answer it the most natural way. If nothing is obvious, answer exactly NONE. Answer with the message only, no quotes."
    }
    /// Nettoyée : une ligne courte, ou rien.
    public static func nette(_ t: String?) -> String? {
        let x = (t ?? "").trimmingCharacters(in: CharacterSet(charactersIn: "\"«»“”'").union(.whitespacesAndNewlines))
        return x.isEmpty || x.range(of: #"^none\b"#, options: [.regularExpression, .caseInsensitive]) != nil || x.contains(where: \.isNewline) || x.count > 140 ? nil : x
    }
}
