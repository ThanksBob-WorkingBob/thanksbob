#if os(macOS)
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
        sparkle.startUpdater()
        if essai != nil { sparkle.updater.automaticallyDownloadsUpdates = true }
        sparkle.updater.checkForUpdatesInBackground()
        #endif
    }

    func chercher() { sparkle.checkForUpdates(nil) }

    nonisolated func feedURLString(for updater: SPUUpdater) -> String? { MainActor.assumeIsolated { essai } }

    nonisolated func updater(_ updater: SPUUpdater, willInstallUpdateOnQuit item: SUAppcastItem, immediateInstallationBlock installer: @escaping () -> Void) -> Bool {
        guard MainActor.assumeIsolated({ essai != nil }) else { return false }
        installer()
        return true
    }

    nonisolated func updater(_ updater: SPUUpdater, didAbortWithError error: Error) { print("Mise à jour : \(error)") }
}
#endif
