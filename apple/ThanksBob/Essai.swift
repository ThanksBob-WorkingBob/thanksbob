#if os(macOS)
import Foundation

/// Essai automatique sur GitHub (THANKSBOB_ESSAI=1) : installe la plus petite IA, lui parle, écrit le résultat, puis laisse la fenêtre ouverte.
@MainActor
enum Essai {
    static func lancer(_ etat: Etat) async -> Bool {
        guard let sorte = ProcessInfo.processInfo.environment["THANKSBOB_ESSAI"] else { return false }
        func dire(_ t: String) { print("ESSAI " + t); fflush(stdout) }
        func attendre(_ s: Int, _ fini: () -> Bool) async { for _ in 0..<(s * 5) where !fini() { try? await Task.sleep(for: .milliseconds(200)) } }
        etat.donnees.bienvenueVue = true
        etat.donnees.discussions = []
        dire("langue \(Langue.ici) : \(String(localized: "Que voulez-vous faire ?"))")
        if sorte == "accueil" { return true }
        dire("version \(Version.ici), mémoire \(Modele.memoireAppareil) Go, IA conseillée \(Modele.conseille.nom)")
        let m = Modele.trouver("q08")!
        if !etat.installe(m) {
            etat.installer(m)
            await attendre(300) { etat.installation == nil }
            dire(etat.installe(m) ? "ok IA installée" : "RATÉ installation : \(etat.panneInstallation ?? "")")
        } else { dire("ok IA gardée après fermeture") }
        func parler(_ outil: Outil, _ demande: String, _ piece: String? = nil) async {
            etat.commencer(outil)
            guard case .discussion(let id)? = etat.ecran else { return dire("RATÉ discussion") }
            let t = Date()
            etat.envoyer(demande, piece: piece, dans: id)
            await attendre(240) { etat.enCours == nil }
            let r = etat.discussion(id)?.messages.last
            dire("\(r?.deMoi == false && r?.panne != true ? "ok" : "RATÉ") réponse en \(Int(Date().timeIntervalSince(t))) s : \(r?.texte.replacingOccurrences(of: "\n", with: " ") ?? "")")
        }
        let lettre = Outil.document.exemples[0]
        await parler(.document, lettre.demande, lettre.piece)
        await parler(.question, "Pourquoi le ciel est bleu ? Répondez en une phrase.")
        dire("FIN")
        return true
    }
}
#endif
