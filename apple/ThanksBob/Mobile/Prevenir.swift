#if os(iOS)
import BackgroundTasks
import Suivi
import UserNotifications

/// « Bob a fini », « Bob attend votre accord » : l'iPhone regarde GitHub de temps en temps et le dit lui-même.
/// Aucun relais : rien ne passe par un serveur à nous. En échange, c'est l'iPhone qui choisit le moment.
enum Prevenir {
    /// Le même nom que dans iPhone-Info.plist.
    static let tache = "app.thanksbob.ThanksBob.suivi"

    /// Demande le droit de prévenir. Rend faux si la personne a dit non.
    static func demander() async -> Bool { (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge])) == true }
    /// Demande à l'iPhone de rouvrir l'application plus tard, en arrière-plan.
    /// Hors du fil principal, ici comme pour `oublier` : l'iPhone peut tarder à répondre, et l'écran ne doit pas l'attendre.
    static func prevoir() {
        Task.detached(priority: .utility) {
            let d = BGAppRefreshTaskRequest(identifier: tache)
            d.earliestBeginDate = Date(timeIntervalSinceNow: 15 * 60)
            try? BGTaskScheduler.shared.submit(d)
        }
    }
    static func oublier() { Task.detached(priority: .utility) { BGTaskScheduler.shared.cancel(taskRequestWithIdentifier: tache) } }
    /// Le chiffre sur l'icône : ce qui attend une décision.
    static func pastille(_ n: Int) { UNUserNotificationCenter.current().setBadgeCount(n, withCompletionHandler: nil) }

    static func dire(_ a: Annonce) {
        let c = UNMutableNotificationContent()
        switch a.sorte {
        case .accord: c.title = L("Bob attend votre accord")
        case .rates: c.title = L("Les essais ne passent pas")
        case .fini: c.title = L("Bob a fini")
        }
        c.subtitle = a.travail.projet.split(separator: "/").last.map(String.init) ?? a.travail.projet
        c.body = a.travail.titre
        c.sound = .default
        c.threadIdentifier = a.travail.projet
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: a.travail.id + " " + a.sorte.rawValue, content: c, trigger: nil), withCompletionHandler: nil)
    }
}
#endif
