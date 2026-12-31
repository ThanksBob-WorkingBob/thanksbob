import AppKit
import Atelier
import PDFKit
import UniformTypeIdentifiers
import Vision

/// Lit un document choisi par la personne. Tout se passe sur l'appareil.
enum Document {
    static let types: [UTType] = [.pdf, .plainText, .image, .text, .sourceCode, .json, .rtf, .html, .zip, .epub, .calendarEvent, .emailMessage, .spreadsheet, .presentation] + ["docx", "xlsx", "pptx", "odt", "ods", "odp", "doc", "xls", "ppt", "ics", "eml", "epub"].compactMap { UTType(filenameExtension: $0) }
    /// Ce qu'un document contient. `coupe` : pages lues, pages en tout.
    struct Lu { var texte = "", images: [Data] = [], coupe: (Int, Int)? }

    static func lire(_ url: URL) async -> String? { try? await lire(url, voit: false).texte }

    /// `voit` : l'IA regarde elle-même les images et les pages scannées. Sinon leur texte est lu ici.
    static func lire(_ url: URL, voit: Bool) async throws -> Lu {
        let acces = url.startAccessingSecurityScopedResource(); defer { if acces { url.stopAccessingSecurityScopedResource() } }
        guard ((try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? 0) < 600_000_000 else { throw Atelier.Panne("taille") }
        let d = try Data(contentsOf: url, options: .mappedIfSafe); var r: Lu
        if d.starts(with: Data("%PDF".utf8)) { r = try await pdf(d, voit) }
        else {
            let m = mots(), n = url.lastPathComponent, x = try await Task.detached { try Papiers.lire(d, nom: n, mots: m) }.value; r = Lu(texte: x.texte)
            if voit { for i in x.images { if let n = NSImage(data: i), let p = await Images.reduire(n) { r.images.append(p) } } }
            else { for i in x.images.prefix(8) { if let t = await photo(i), !t.isEmpty { r.texte += (r.texte.isEmpty ? "" : "\n\n") + t } } }
        }
        r.texte = r.texte.trimmingCharacters(in: .whitespacesAndNewlines); guard !r.texte.isEmpty || !r.images.isEmpty else { throw Atelier.Panne("vide") }; return r
    }
    /// Ce qui empêche de lire un fichier, dit simplement.
    static func dit(_ e: any Error, _ n: String) -> String {
        switch (e as? Atelier.Panne)?.code {
        case "ancien": L("\(n) est un ancien format. Enregistrez-le en PDF, .docx ou .xlsx.")
        case "taille": L("\(n) dépasse 600 Mo.")
        case "zero": L("\(n) est vide.")
        case "mdp": L("\(n) est protégé par un mot de passe. Enregistrez une copie sans mot de passe, puis joignez-la.")
        case "abime": L("\(n) est abîmé ou incomplet. Ouvrez-le sur votre appareil, puis enregistrez-le de nouveau.")
        case "vide": L("\(n) ne contient ni texte ni image à lire.")
        default: L("\(n) ne peut pas être lu.")
        }
    }
    private static func mots() -> Papiers.Mots {
        var m = Papiers.Mots(); let k = "%@"
        m.feuille = L("Feuille « \(k) »"); m.page = L("Diapositive \(k)"); m.images = L("[Ce document contient aussi des images, non jointes : \(k).]"); m.fichier = L("Fichier « \(k) »"); m.image = L("Fichier « \(k) » : image"); m.illisible = L("Fichier « \(k) » : illisible")
        m.premiers = L("[Seuls les \("%1$@") premiers fichiers sur \("%2$@") sont lus.]"); m.agenda = L("Rendez-vous du calendrier"); m.sansTitre = L("Sans titre"); m.repete = L("(se répète)"); m.de = L("De"); m.a = L("À"); m.objet = L("Objet"); m.vrai = L("vrai"); m.faux = L("faux"); return m
    }

    private static func pdf(_ d: Data, _ voit: Bool) async throws -> Lu {
        guard let p = PDFDocument(data: d) else { throw Atelier.Panne("abime") }; guard !p.isLocked else { throw Atelier.Panne("mdp") }
        var pages: [String] = [], taille = 0
        for i in 0..<p.pageCount { let t = (p.page(at: i)?.string ?? "").trimmingCharacters(in: .whitespacesAndNewlines); if i > 0, taille + t.count > Papiers.max { break }; pages.append(t); taille += t.count }
        let tout = p.pageCount, ecrit = taille > 40, vides = pages.indices.filter { pages[$0].count < 20 }; var r = Lu(), vu = 0, lus: [String] = []
        // Une page sans texte est une page scannée : une IA qui voit la reçoit en image, une autre en reçoit le texte lu ici.
        for i in ecrit && !voit ? [] : Array(vides.prefix(voit ? Papiers.imagesMax : 8)) {
            guard let g = p.page(at: i) else { continue }; vu = i + 1; let b = g.bounds(for: .cropBox), k = 2200 / max(b.width, b.height, 1), n = g.thumbnail(of: CGSize(width: b.width * k, height: b.height * k), for: .cropBox)
            guard let x = await Images.reduire(n, max: voit ? nil : 2200), !blanche(n) else { continue }
            if voit { r.images.append(x) } else if let t = await photo(x), !t.isEmpty { lus.append(t) }
        }
        func dite(_ n: Int) -> String { n < tout ? L("[Pages 1 à \(String(n)) sur \(String(tout)) : la suite n’est pas jointe.]") + "\n" : "" }
        if ecrit { r.texte = dite(pages.count) + (r.images.isEmpty ? "" : L("[Pages scannées, jointes en images : \(vides.filter { $0 < vu }.map { String($0 + 1) }.joined(separator: ", ")).]") + "\n") + pages.joined(separator: "\n\n"); r.coupe = pages.count < tout ? (pages.count, tout) : nil }
        else { r.texte = lus.isEmpty ? pages.joined(separator: "\n") : dite(vu) + lus.joined(separator: "\n\n"); if !r.images.isEmpty { r.texte = dite(vu) + r.texte }; r.coupe = vu > 0 && vu < tout ? (vu, tout) : nil }
        return r
    }
    /// Une page blanche ne sert à rien à l'IA.
    private static func blanche(_ i: NSImage) -> Bool {
        guard let c = i.cgImage(forProposedRect: nil, context: nil, hints: nil) else { return true }; var o = [UInt8](repeating: 255, count: 64 * 64)
        return o.withUnsafeMutableBytes { b in guard let x = CGContext(data: b.baseAddress, width: 64, height: 64, bitsPerComponent: 8, bytesPerRow: 64, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue) else { return false }; x.setFillColor(gray: 1, alpha: 1); x.fill(CGRect(x: 0, y: 0, width: 64, height: 64)); x.interpolationQuality = .high; x.draw(c, in: CGRect(x: 0, y: 0, width: 64, height: 64)); return !b.contains { $0 < 250 } }
    }
    /// Ce qui est écrit sur une image, lu sur ce Mac.
    static func photo(_ d: Data) async -> String? {
        var lecture = RecognizeTextRequest(); lecture.recognitionLanguages = [Locale.Language(identifier: Langue.voix), Locale.Language(identifier: "en-US")]
        return try? await lecture.perform(on: d).compactMap { $0.topCandidates(1).first?.string }.joined(separator: "\n")
    }
}
