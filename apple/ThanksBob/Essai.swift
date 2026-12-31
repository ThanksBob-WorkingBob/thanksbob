#if os(macOS)
import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

/// Essai automatique sur GitHub (THANKSBOB_ESSAI=1) : installe la plus petite IA, lui parle, écrit le résultat, puis laisse la fenêtre ouverte.
@MainActor
enum Essai {
    /// Bob dans chaque pose, sur une seule image. Les Mac virtuels ne prêtent pas toujours leur puce graphique.
    private static func photographier(_ dire: (String) -> Void) {
        guard let peintre = Peintre.commun else { return dire("sans Bob animé : pas de puce graphique") }
        let poses: [Pose] = [
            Pose(), Pose(v: [1, 0, 0, 0]), Pose(v: [0, 1, 0, 0]), Pose(v: [0, 0, 1, 0]),
            Pose(a: [0.5, 1, 1, 0], v: [0, 0, 0, 1]), Pose(a: [0.05, 0, 1, 0], c: [0, 1, 0, 0]), Pose(a: [0.3, 0, 1, 0], c: [0, 0, 1, 0]), Pose(c: [0, 0, 0, 1], d: [0, 0.6, 0.085, 0]),
        ]
        let n = 340, u = URL.temporaryDirectory.appending(path: "bob.png")
        guard let g = CGContext(data: nil, width: n * 4, height: n * 2, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return }
        g.setFillColor(red: 0.96, green: 0.97, blue: 0.99, alpha: 1)
        g.fill(CGRect(x: 0, y: 0, width: n * 4, height: n * 2))
        for (i, p) in poses.enumerated() { if let x = peintre.photo(p, cote: n) { g.draw(x, in: CGRect(x: i % 4 * n, y: (1 - i / 4) * n, width: n, height: n)) } }
        if let x = g.makeImage(), let d = CGImageDestinationCreateWithURL(u as CFURL, UTType.png.identifier as CFString, 1, nil) { CGImageDestinationAddImage(d, x, nil); CGImageDestinationFinalize(d) }
        dire("photo de Bob : \(u.path(percentEncoded: false))")
    }

    static func lancer(_ etat: Etat) async -> Bool {
        guard let sorte = ProcessInfo.processInfo.environment["THANKSBOB_ESSAI"], sorte != "maj" else { return false }
        if sorte == "site" { await PhotosSite.lancer(etat); return true }
        if sorte == "workingbob" { await EssaiCode.lancer(etat); return true }
        func dire(_ t: String) { print("ESSAI " + t); fflush(stdout) }
        func attendre(_ s: Int, _ fini: () -> Bool) async { for _ in 0..<(s * 5) where !fini() { try? await Task.sleep(for: .milliseconds(200)) } }
        await attendre(10) { Delegue.actuel?.chantier != nil }
        guard let c = Delegue.actuel?.chantier else { dire("RATÉ Working Bob ne s’ouvre pas"); return true }
        dire("langue \(Langue.ici) : \(L("Nouvelle discussion"))")
        c.donnees = SauvegardeCode(); c.accueillir()
        if sorte == "accueil" { return true }
        dire("version \(Version.ici), mémoire \(Modele.memoireAppareil) Go, IA conseillée \(Modele.conseille.nom)")
        photographier(dire)
        let m = Modele.trouver("q08")!
        if !etat.installe(m) {
            etat.installer(m)
            await attendre(300) { etat.installation == nil }
            dire(etat.installe(m) ? "ok IA installée" : "RATÉ installation : \(etat.panneInstallation ?? "")")
        } else { dire("ok IA gardée après fermeture") }
        // Une vraie réponse sur un vrai dossier, par l'IA de ce Mac.
        guard let dossier = ProcessInfo.processInfo.environment["THANKSBOB_PROJET"] else { dire("RATÉ pas de projet"); return true }
        await c.ouvrir(dossier: dossier); await attendre(15) { !c.fichiers.isEmpty }
        c.donnees.modele = m.id
        for q in ["À quoi sert ce projet ? Répondez en une phrase.", "Pourquoi le ciel est bleu ? Répondez en une phrase."] {
            let t = Date()
            if c.fil == nil { c.commencer(q) } else { c.envoyer(q) }
            await attendre(240) { c.enCours == nil }
            let r = c.fil?.messages.last
            dire("\(r?.deMoi == false && r?.panne != true ? "ok" : "RATÉ") réponse en \(Int(Date().timeIntervalSince(t))) s : \(r?.texte.replacingOccurrences(of: "\n", with: " ") ?? "")")
        }
        dire("FIN")
        return true
    }
}
#endif
