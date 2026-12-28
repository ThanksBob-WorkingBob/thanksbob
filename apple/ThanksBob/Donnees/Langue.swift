import Foundation

/// Langue de l'application : celle de l'appareil, ou celle choisie dans les réglages. Les textes sont dans Localizable.xcstrings.
enum Langue {
    static let toutes = ["fr", "en", "es", "de", "ja", "ko"]
    static func nom(_ code: String) -> String { ["fr": "Français", "en": "English", "es": "Español", "de": "Deutsch", "ja": "日本語", "ko": "한국어"][code] ?? code }
    static let ici = Bundle.main.preferredLocalizations.first.map { String($0.prefix(2)) } ?? "en"
    /// Pour lire à voix haute et reconnaître le texte d'une photo.
    static let voix = ["fr": "fr-FR", "en": "en-US", "es": "es-ES", "de": "de-DE", "ja": "ja-JP", "ko": "ko-KR"][ici] ?? "en-US"
    /// Prise en compte à la prochaine ouverture.
    static func choisir(_ code: String) { UserDefaults.standard.set([code], forKey: "AppleLanguages") }
}
