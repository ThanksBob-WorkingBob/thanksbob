#if os(macOS)
import Atelier
import Sparkle

/// Mises à jour du Mac, sans quitter l'application : Sparkle demande l'accord, télécharge, vérifie la signature, remplace l'application et la rouvre.
/// L'adresse et la clé publique sont dans Mac-Info.plist.
@MainActor
final class MiseAJour: NSObject, SPUUpdaterDelegate {
    static let commune = MiseAJour()
    private lazy var sparkle = SPUStandardUpdaterController(startingUpdater: false, updaterDelegate: self, userDriverDelegate: nil)
    /// Essai automatique : une autre adresse, et l'installation sans question.
    private let essai = ProcessInfo.processInfo.environment["THANKSBOB_ESSAI"] == "maj" ? ProcessInfo.processInfo.environment["THANKSBOB_FLUX"] : nil

    /// À chaque ouverture. Une application lancée depuis Xcode ne se remplace pas.
    func demarrer() {
        #if !DEBUG
        // La recherche suit l'ouverture de Sparkle sans attendre : un instant plus tard, il aurait déjà commencé la sienne et refuserait celle-ci.
        if Alerte.commune.chantier?.aise.canal == "avance", essai == nil { Task { await flux(); ouvrir() } } else { ouvrir() }
        #endif
    }

    private func ouvrir() {
        sparkle.startUpdater()
        if essai != nil { sparkle.updater.automaticallyDownloadsUpdates = true }
        sparkle.updater.checkForUpdatesInBackground()
    }

    func chercher() { Task { await flux(); sparkle.checkForUpdates(nil) } }

    /// En avant-première, la fiche vient de la plus haute version publiée, essais compris. Sinon, de la dernière version stable.
    private var avance: String?
    private func flux() async {
        avance = nil; guard essai == nil, Alerte.commune.chantier?.aise.canal == "avance", let u = URL(string: "https://api.github.com/repos/ThanksBob-WorkingBob/workingbob-appPC/releases?per_page=20") else { return }
        if let (d, r) = try? await URLSession.shared.data(for: URLRequest(url: u, timeoutInterval: 15)), (r as? HTTPURLResponse)?.statusCode == 200, let j = J.lire(String(decoding: d, as: UTF8.self)) { avance = Entretien.plusHaute(j) }
    }

    nonisolated func feedURLString(for updater: SPUUpdater) -> String? { MainActor.assumeIsolated { essai ?? avance } }

    nonisolated func updater(_ updater: SPUUpdater, willInstallUpdateOnQuit item: SUAppcastItem, immediateInstallationBlock installer: @escaping () -> Void) -> Bool {
        guard MainActor.assumeIsolated({ essai != nil }) else { return false }
        installer()
        return true
    }

    nonisolated func updater(_ updater: SPUUpdater, didAbortWithError error: Error) { print("Mise à jour : \(error)"); Carnet.noter("Mise à jour : \(error)") }
}
#endif
