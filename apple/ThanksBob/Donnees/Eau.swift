import Foundation

/// Eau économisée quand l'IA répond ici plutôt que dans un centre de données. Mêmes règles que docs/js/eau.js. C'est une estimation :
/// Mistral, avec Carbone 4 et l'ADEME, compte 45 mL pour une réponse de 400 jetons (environ 4 caractères chacun).
enum Eau {
    static let source = URL(string: "https://mistral.ai/\(Langue.ici == "fr" ? "fr/" : "")news/our-contribution-to-a-global-environmental-standard-for-ai/")!
    static func litres(pour texte: String) -> Double { Double(texte.count) * 0.045 / 400 / 4 }

    struct Etape { let litres: Double, un: String, plusieurs: String }
    static let etapes: [Etape] = [
        .init(litres: 0.25, un: String(localized: "un verre d’eau"), plusieurs: String(localized: "verres d’eau")),
        .init(litres: 1.5, un: String(localized: "une bouteille d’eau"), plusieurs: String(localized: "bouteilles d’eau")),
        .init(litres: 10, un: String(localized: "un arrosoir"), plusieurs: String(localized: "arrosoirs")),
        .init(litres: 60, un: String(localized: "une douche"), plusieurs: String(localized: "douches")),
        .init(litres: 150, un: String(localized: "une baignoire"), plusieurs: String(localized: "baignoires")),
        .init(litres: 1000, un: String(localized: "un jacuzzi"), plusieurs: String(localized: "jacuzzis")),
        .init(litres: 3000, un: String(localized: "un camion de pompiers"), plusieurs: String(localized: "camions de pompiers")),
        .init(litres: 40000, un: String(localized: "une piscine de jardin"), plusieurs: String(localized: "piscines de jardin")),
        .init(litres: 500_000, un: String(localized: "une piscine municipale"), plusieurs: String(localized: "piscines municipales")),
        .init(litres: 2_500_000, un: String(localized: "une piscine olympique"), plusieurs: String(localized: "piscines olympiques")),
    ]

    static func dire(_ l: Double) -> String {
        let n = l.formatted(.number.precision(.fractionLength(0...(l < 10 ? 2 : l < 100 ? 1 : 0))))
        return l < 2 ? String(localized: "\(n) litre") : String(localized: "\(n) litres")
    }

    static func bilan(_ l: Double) -> (texte: String, suite: Etape?, part: Double) {
        let e = etapes.last { l >= $0.litres }, suite = etapes.first { l < $0.litres }, bas = e?.litres ?? 0
        let n = e.map { Int(l / $0.litres) } ?? 0
        let texte = e.map { n > 1 ? String(localized: "L’équivalent de \(String(n)) \($0.plusieurs)") : String(localized: "L’équivalent d’\($0.un)") } ?? String(localized: "Posez une question pour commencer")
        return (texte, suite, suite.map { (l - bas) / ($0.litres - bas) } ?? 1)
    }
}
