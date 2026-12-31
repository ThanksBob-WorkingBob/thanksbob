import SwiftUI

/// Sur Mac, l'application est Working Bob, et rien d'autre (demande du propriétaire). Le projet Xcode et l'identifiant gardent leur ancien nom :
/// les Mac déjà installés se mettent à jour et retrouvent leurs réglages.
@main
struct ThanksBobApp: App {
    @State private var etat: Etat
    @State private var chantier: Chantier
    @NSApplicationDelegateAdaptor private var delegue: Delegue

    init() { let e = Etat(); _etat = State(initialValue: e); _chantier = State(initialValue: Chantier(e)) }

    var body: some Scene {
        WindowGroup {
            Racine()
                .environment(etat)
                .environment(chantier)
                .onAppear { delegue.chantier = chantier }
                .handlesExternalEvents(preferring: ["*"], allowing: ["*"])
                .preferredColorScheme(Palette.schema)
                .tint(.accentColor)
                .scrollIndicators(.hidden)
        }
        .defaultSize(width: 1180, height: 780)
        .commands {
            MenusBob(c: chantier)
            CommandGroup(after: .appInfo) { Button("Chercher une mise à jour…") { MiseAJour.commune.chercher() } }
        }
        // Une discussion dans sa propre fenêtre.
        WindowGroup(for: UUID.self) { id in FenetreFil(id: id.wrappedValue).environment(etat).environment(chantier) }.defaultSize(width: 620, height: 720)
    }
}

enum Version {
    static let ici = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""
}

final class Delegue: NSObject, NSApplicationDelegate {
    var chantier: Chantier?
    private(set) static weak var actuel: Delegue?
    override init() { super.init(); Self.actuel = self }
    /// Fermer la fenêtre laisse Bob finir son travail. Un clic dans le Dock la rouvre, comme pour les autres applications du Mac.
    func applicationShouldTerminateAfterLastWindowClosed(_ app: NSApplication) -> Bool { false }
    /// ⌘Q peut demander deux appuis, ou un appui long : un geste trop rapide ne ferme plus tout.
    private var premier = Date.distantPast, sur = false
    func applicationShouldTerminate(_ app: NSApplication) -> NSApplication.TerminateReply {
        guard !sur, let c = chantier, let q = c.donnees.confort?.quitter, let e = app.currentEvent, e.type == .keyDown, e.modifierFlags.contains(.command) else { return .terminateNow }
        if q == "double" {
            if Date().timeIntervalSince(premier) < 2 { return .terminateNow }
            premier = Date(); c.annonce = L("Appuyez encore une fois pour quitter."); return .terminateCancel
        }
        c.annonce = L("Gardez les touches enfoncées pour quitter."); let touche = CGKeyCode(e.keyCode)
        Task { @MainActor in
            for _ in 0..<10 { try? await Task.sleep(for: .milliseconds(100)); guard CGEventSource.keyState(.combinedSessionState, key: touche) else { return } }
            sur = true; app.terminate(nil)
        }
        return .terminateCancel
    }
    // Tout est déjà enregistré. Sortir tout de suite évite que llama.cpp s'arrête pendant un calcul et affiche une erreur.
    func applicationWillTerminate(_ n: Notification) { chantier?.enregistrer(); chantier?.sessions.forEach { $0.arreter() }; _exit(0) }
}

struct Racine: View {
    @Environment(Etat.self) private var etat
    private static var ouverte = false

    var body: some View {
        @Bindable var etat = etat
        AtelierVue()
            .sheet(isPresented: $etat.besoinIA) { PremiereIA() }
            .sheet(isPresented: $etat.listeIA) { ListeIA() }
            .task { guard !Self.ouverte else { return }; Self.ouverte = true; if await !Essai.lancer(etat) { MiseAJour.commune.demarrer() } }
    }
}

/// Première installation : une IA conseillée pour cet appareil, un seul bouton.
struct PremiereIA: View {
    @Environment(Etat.self) private var etat
    @Environment(\.dismiss) private var fermer
    private let modele = Modele.conseille

    var body: some View {
        VStack(spacing: 18) {
            // Bob montre du bras le bouton en dessous.
            Mascotte(geste: etat.installation == nil ? .invite : .pense, cote: 148, chatouilles: false)
            Text("Installez votre IA").font(.title.bold())
            Text("\(modele.nom), de \(modele.editeur), est conseillée pour cet appareil. Elle prend \(modele.taille) et marche ensuite sans Internet.")
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
            if let i = etat.installation {
                ProgressView(value: i.part) { Text("Installation : \(i.part, format: .percent.precision(.fractionLength(0)))").monospacedDigit() }
                Button("Arrêter") { etat.annulerInstallation() }.controlSize(.large)
            } else {
                if let p = etat.panneInstallation { Text(p).foregroundStyle(.red).multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true) }
                Button { etat.installer(modele) } label: { Text("Installer").font(.title3.bold()).frame(maxWidth: .infinity).padding(.vertical, 4) }
                    .buttonStyle(.glassProminent).controlSize(.large)
                HStack {
                    // Une feuille se ferme avant que l'autre s'ouvre.
                    Button("Choisir une autre IA") { fermer(); Task { try? await Task.sleep(for: .milliseconds(400)); etat.listeIA = true } }
                    Button("Plus tard") { fermer() }
                }
            }
        }
        .padding(28)
        .frame(maxWidth: 420)
    }
}
