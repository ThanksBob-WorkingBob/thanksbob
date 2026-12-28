import Foundation
import PDFKit
import UniformTypeIdentifiers
import Vision

/// Lit le texte d'un document choisi par la personne. Tout se passe sur l'appareil.
enum Document {
    static let types: [UTType] = [.pdf, .plainText, .image]

    static func lire(_ url: URL) async -> String? {
        let acces = url.startAccessingSecurityScopedResource()
        defer { if acces { url.stopAccessingSecurityScopedResource() } }
        let type = UTType(filenameExtension: url.pathExtension)
        var texte: String?
        if type?.conforms(to: .pdf) == true { texte = PDFDocument(url: url)?.string }
        else if type?.conforms(to: .image) == true { texte = await photo(url) }
        else { texte = (try? String(contentsOf: url, encoding: .utf8)) ?? (try? String(contentsOf: url, encoding: .isoLatin1)) }
        let t = texte?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        return t.isEmpty ? nil : t
    }

    private static func photo(_ url: URL) async -> String? {
        var lecture = RecognizeTextRequest()
        lecture.recognitionLanguages = [Locale.Language(identifier: Langue.voix), Locale.Language(identifier: "en-US")]
        return try? await lecture.perform(on: url).compactMap { $0.topCandidates(1).first?.string }.joined(separator: "\n")
    }
}
