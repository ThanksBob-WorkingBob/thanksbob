import SwiftUI

@main
struct ThanksBobApp: App {
    @State private var etat = Etat()
    #if os(macOS)
    @NSApplicationDelegateAdaptor private var delegue: Delegue
    @State private var chantier: Chantier?
    private var anime: Bool { etat.donnees.sansAnimations != true && !NSWorkspace.shared.accessibilityDisplayShouldReduceMotion }
    #else
    private var anime: Bool { etat.donnees.sansAnimations != true && !UIAccessibility.isReduceMotionEnabled }
    #endif

    var body: some Scene {
        WindowGroup {
            Racine()
                .environment(etat)
                #if os(macOS)
                .environment(chantier)
                .onChange(of: etat.donnees.workingBob, initial: true) { if etat.donnees.workingBob == true, chantier == nil { chantier = Chantier(etat); delegue.chantier = chantier } }
                .handlesExternalEvents(preferring: ["*"], allowing: ["*"])
                .onOpenURL { if $0.scheme == "thanksbob", $0.host() == "workingbob" { etat.donnees.bienvenueVue = true; etat.donnees.workingBob = true } }
                #endif
                .preferredColorScheme(etat.donnees.workingBob == true ? .dark : etat.donnees.theme.apparence) // Working Bob est toujours sombre
                .tint(.accentColor)
                .scrollIndicators(.hidden)
                #if os(macOS)
                .onChange(of: LogoApp.working(etat.donnees), initial: true) { a, b in
                    if a || b { LogoApp.appliquer(working: b) }
                    Duo.logo.aller(b, anime: a != b && anime)
                }
                #endif
                .onChange(of: etat.donnees.workingBob == true, initial: true) { a, b in Duo.mode.aller(b, anime: a != b && anime) }
        }
        #if os(iOS)
        // De temps en temps, l'iPhone rouvre l'application en arrière-plan : Working Bob regarde GitHub et prévient (Mobile/Prevenir.swift).
        .backgroundTask(.appRefresh(Prevenir.tache)) { await SuiviMobile.commun.enFond() }
        #endif
        #if os(macOS)
        .defaultSize(width: 1180, height: 780)
        .commands {
            CommandGroup(after: .appInfo) { Button("Chercher une mise à jour…") { MiseAJour.commune.chercher() } }
        }
        #endif
    }
}

extension Theme {
    var apparence: ColorScheme? {
        switch self {
        case .automatique: nil
        case .clair: .light
        case .sombre: .dark
        }
    }
}

enum Version {
    static let ici = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""
}

#if os(macOS)
final class Delegue: NSObject, NSApplicationDelegate {
    var chantier: Chantier?
    private(set) static weak var actuel: Delegue?
    override init() { super.init(); Self.actuel = self }
    func applicationShouldTerminateAfterLastWindowClosed(_ app: NSApplication) -> Bool { true }
    // Tout est déjà enregistré. Sortir tout de suite évite que llama.cpp s'arrête pendant un calcul et affiche une erreur.
    func applicationWillTerminate(_ n: Notification) { chantier?.enregistrer(); chantier?.sessions.forEach { $0.arreter() }; _exit(0) }
}
#endif

struct Racine: View {
    @Environment(Etat.self) private var etat
    #if os(iOS)
    @Environment(\.scenePhase) private var phase
    @Environment(\.openURL) private var ouvrir
    #else
    @Environment(Chantier.self) private var chantier: Chantier?
    #endif

    var body: some View {
        @Bindable var etat = etat
        Group {
            #if os(macOS)
            if etat.donnees.workingBob == true, let chantier { AtelierVue().environment(chantier) } else if etat.donnees.bienvenueVue { Navigation() } else { Bienvenue() }
            #else
            if etat.donnees.workingBob == true { NavigationMobile().environment(SuiviMobile.commun) } else if etat.donnees.bienvenueVue { Navigation() } else { Bienvenue() }
            #endif
        }
            .sheet(isPresented: $etat.besoinIA) { PremiereIA() }
            #if os(iOS)
            // Un widget touché ouvre Thanks Bob, même si l'on était dans Working Bob.
            .onOpenURL { if $0.scheme == "thanksbob" { etat.passer(working: false) }; if let u = etat.ouvrir($0) { ouvrir(u) } }
            .task { EssaiMobile.preparer(etat) }
            .onChange(of: phase, initial: true) { if phase == .active { etat.rafraichirWidgets() } else if phase == .background { etat.ecriture?.cancel() } }
            #endif
            #if os(macOS)
            .task { if await !Essai.lancer(etat) { MiseAJour.commune.demarrer() } }
            #endif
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
                    Button("Choisir une autre IA") { fermer(); etat.rayonIA = true; etat.ecran = .decouvrir }
                    Button("Plus tard") { fermer() }
                }
            }
        }
        .padding(28)
        .frame(maxWidth: 420)
        .presentationDetents([.medium, .large])
    }
}

struct Bienvenue: View {
    @Environment(Etat.self) private var etat

    var body: some View {
        VStack(spacing: 24) {
            Spacer()
            Mascotte(geste: .salut, cote: 260, chatouilles: false)
            Image(.logo).resizable().scaledToFit().frame(maxWidth: 280).accessibilityLabel("Thanks Bob")
            Text("L’IA open source, pour tous").font(.title2.bold()).foregroundStyle(.white).multilineTextAlignment(.center)
            Spacer()
            Button { etat.donnees.bienvenueVue = true; etat.besoinIA = etat.modele == nil } label: {
                Text("Commencer").font(.title3.bold()).frame(maxWidth: 360).padding(.vertical, 6)
            }
            .buttonStyle(.glassProminent)
            .controlSize(.large)
            .tint(Color.marque)
            Button("Vous codez ? Ouvrez Working Bob") { etat.donnees.bienvenueVue = true; etat.donnees.workingBob = true }.controlSize(.large)
        }
        .padding(24)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background {
            // Une lueur bleue derrière Bob, qui se fond dans la nuit sans bord visible.
            RadialGradient(colors: [Color(red: 0.17, green: 0.25, blue: 0.69), Color(red: 0.06, green: 0.08, blue: 0.22), .ciel], center: UnitPoint(x: 0.5, y: 0.36), startRadius: 0, endRadius: 460).ignoresSafeArea()
        }
        .environment(\.colorScheme, .dark)
    }
}
