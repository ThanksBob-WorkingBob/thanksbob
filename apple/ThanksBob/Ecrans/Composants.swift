import SwiftUI

struct Pastille: View {
    let modele: Modele

    var body: some View {
        LogoIA(nom: modele.nom, cote: 44).overlay { RoundedRectangle(cornerRadius: 11.4).strokeBorder(.quaternary) }
    }
}

/// Le logo d'une IA, sur fond blanc comme dans le reste de l'application.
struct LogoIA: View {
    let nom: String
    var cote: CGFloat = 26
    private static let familles: [(String, String)] = [("claude", "claude"), ("gemini", "gemini"), ("grok", "grok"), ("groq", "groq"), ("deepseek", "deepseek"), ("openrouter", "openrouter"), ("llama", "meta"), ("kimi", "kimi"), ("glm", "zai"), ("minimax", "minimax"), ("codestral", "mistral"), ("devstral", "mistral"), ("magistral", "mistral"), ("gpt", "openai"), ("ministral", "mistral"), ("mistral", "mistral"), ("qwen", "qwen"), ("gemma", "gemma"), ("granite", "ibm"), ("phi", "microsoft"), ("smollm", "hf"), ("minicpm", "openbmb"), ("luciole", "openllm"), ("eurollm", "eurollm"), ("apertus", "apertus")]
    private var image: String? { let n = nom.lowercased(); return Self.familles.first { n.hasPrefix($0.0) }.map { "ia-" + $0.1 } }
    var body: some View {
        Group { if let image { Image(image).resizable().scaledToFit().padding(cote * 0.16) } else { Text(nom.prefix(1)).bold().foregroundStyle(.black) } }
            .frame(width: cote, height: cote).background(.white, in: .rect(cornerRadius: cote * 0.26)).accessibilityHidden(true)
    }
}
