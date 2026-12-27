import Foundation

/// Eau économisée quand l'IA répond ici plutôt que dans un centre de données. Mêmes règles que docs/js/eau.js. C'est une estimation :
/// Mistral, avec Carbone 4 et l'ADEME, compte 45 mL pour une réponse de 400 jetons (environ 4 caractères chacun).
enum Eau {
    static let source = URL(string: "https://mistral.ai/fr/news/our-contribution-to-a-global-environmental-standard-for-ai/")!
    static func litres(pour texte: String) -> Double { Double(texte.count) * 0.045 / 400 / 4 }

    struct Etape { let litres: Double, un: String, plusieurs: String }
    static let etapes: [Etape] = [
        .init(litres: 0.25, un: "un verre d’eau", plusieurs: "verres d’eau"),
        .init(litres: 1.5, un: "une bouteille d’eau", plusieurs: "bouteilles d’eau"),
        .init(litres: 10, un: "un arrosoir", plusieurs: "arrosoirs"),
        .init(litres: 60, un: "une douche", plusieurs: "douches"),
        .init(litres: 150, un: "une baignoire", plusieurs: "baignoires"),
        .init(litres: 1000, un: "un jacuzzi", plusieurs: "jacuzzis"),
        .init(litres: 3000, un: "un camion de pompiers", plusieurs: "camions de pompiers"),
        .init(litres: 40000, un: "une piscine de jardin", plusieurs: "piscines de jardin"),
        .init(litres: 500_000, un: "une piscine municipale", plusieurs: "piscines municipales"),
        .init(litres: 2_500_000, un: "une piscine olympique", plusieurs: "piscines olympiques"),
    ]

    static func dire(_ l: Double) -> String {
        l.formatted(.number.precision(.fractionLength(0...(l < 10 ? 2 : l < 100 ? 1 : 0))).locale(Locale(identifier: "fr_FR"))) + (l < 2 ? " litre" : " litres")
    }

    static func bilan(_ l: Double) -> (texte: String, suite: Etape?, part: Double) {
        let e = etapes.last { l >= $0.litres }, suite = etapes.first { l < $0.litres }, bas = e?.litres ?? 0
        let n = e.map { Int(l / $0.litres) } ?? 0
        let texte = e.map { n > 1 ? "L’équivalent de \(n) \($0.plusieurs)" : "L’équivalent d’\($0.un)" } ?? "Posez une question pour commencer"
        return (texte, suite, suite.map { (l - bas) / ($0.litres - bas) } ?? 1)
    }
}
