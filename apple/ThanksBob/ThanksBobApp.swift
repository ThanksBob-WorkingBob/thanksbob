import SwiftUI

@main
struct ThanksBobApp: App {
    @State private var etat = Etat()
    #if os(macOS)
    @NSApplicationDelegateAdaptor private var delegue: Delegue
    #endif

    var body: some Scene {
        WindowGroup {
            Racine()
                .environment(etat)
                .preferredColorScheme(etat.donnees.theme.apparence)
                .tint(.accentColor)
                .scrollIndicators(.hidden)
        }
        #if os(macOS)
        .defaultSize(width: 1180, height: 780)
        .commands {
            CommandGroup(after: .appInfo) { Link("Télécharger la dernière version…", destination: Version.page) }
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

/// Version de l'application, et annonce des nouvelles sur Mac. Rien ne s'installe sans la personne.
enum Version {
    static let ici = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""
    static let page = URL(string: "https://mcofirty.github.io/thanksbob/site/#bureau")!

    static func nouvelle() async -> String? {
        struct Publiee: Decodable { let tag_name: String }
        guard let (d, _) = try? await URLSession.shared.data(from: URL(string: "https://api.github.com/repos/mcofirty/thanksbob/releases/latest")!),
              let v = try? JSONDecoder().decode(Publiee.self, from: d).tag_name.trimmingPrefix("v") else { return nil }
        return String(v).compare(ici, options: .numeric) == .orderedDescending ? String(v) : nil
    }
}

#if os(macOS)
final class Delegue: NSObject, NSApplicationDelegate {
    func applicationShouldTerminateAfterLastWindowClosed(_ app: NSApplication) -> Bool { true }
    // Tout est déjà enregistré. Sortir tout de suite évite que llama.cpp s'arrête pendant un calcul et affiche une erreur.
    func applicationWillTerminate(_ n: Notification) { _exit(0) }
}
#endif

struct Racine: View {
    @Environment(Etat.self) private var etat
    @Environment(\.openURL) private var ouvrir
    @State private var nouvelle: String?
    #if os(iOS)
    @Environment(\.scenePhase) private var phase
    #endif

    var body: some View {
        @Bindable var etat = etat
        Group { if etat.donnees.bienvenueVue { Navigation() } else { Bienvenue() } }
            .overlay { NumeroVersion() }
            .sheet(isPresented: $etat.besoinIA) { PremiereIA() }
            #if os(iOS)
            .onOpenURL { if let u = etat.ouvrir($0) { ouvrir(u) } }
            .onChange(of: phase, initial: true) { if phase == .active { etat.rafraichirWidgets() } else if phase == .background { etat.ecriture?.cancel() } }
            #endif
            #if os(macOS)
            .task { if await !Essai.lancer(etat) { nouvelle = await Version.nouvelle() } }
            .alert("La version \(nouvelle ?? "") est disponible", isPresented: Binding { nouvelle != nil } set: { if !$0 { nouvelle = nil } }) {
                Button("Télécharger") { ouvrir(Version.page) }
                Button("Plus tard", role: .cancel) {}
            } message: { Text("Vos discussions et vos IA installées sont gardées.") }
            #endif
    }
}

/// Le numéro de version, en tout petit dans le coin en bas à droite.
struct NumeroVersion: View {
    var body: some View {
        Color.clear
            .overlay(alignment: .bottomTrailing) { Text(Version.ici).font(.system(size: 9)).foregroundStyle(.secondary).padding(.trailing, Self.marge).padding(.bottom, 6) }
            .ignoresSafeArea()
            .allowsHitTesting(false)
            .accessibilityHidden(true)
    }

    #if os(iOS)
    private static let marge: CGFloat = 26 // à l'écart de l'arrondi de l'écran
    #else
    private static let marge: CGFloat = 8
    #endif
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
