import SwiftUI

/// Le logo de l'application, au choix : Thanks Bob ou Working Bob.
/// Sur iPhone et iPad, le système change l'icône de l'écran d'accueil et le dit. Sur Mac, l'icône du Dock change tant que l'application est ouverte.
enum LogoApp {
    /// Le logo suit le mode, sauf choix contraire dans les réglages.
    @MainActor static func working(_ d: Sauvegarde) -> Bool {
        #if os(macOS)
        d.logoWorking ?? (d.workingBob == true)
        #else
        d.logoWorking == true
        #endif
    }
    @MainActor static func appliquer(working: Bool) {
        #if os(iOS)
        let nom = working ? "AppIconWorking" : nil
        guard UIApplication.shared.supportsAlternateIcons, UIApplication.shared.alternateIconName != nom else { return }
        UIApplication.shared.setAlternateIconName(nom) { if let e = $0 { print("Logo :", e.localizedDescription) } }
        #else
        NSApplication.shared.applicationIconImage = working ? NSImage(resource: .iconeWorking) : nil
        #endif
    }
}

struct ChoixLogo: View {
    @Environment(Etat.self) private var etat

    var body: some View {
        HStack(spacing: 12) {
            choix(false, "Thanks Bob", .iconeThanks)
            choix(true, "Working Bob", .iconeWorking)
        }
        .buttonStyle(.plain)
    }

    private func choix(_ working: Bool, _ nom: String, _ image: ImageResource) -> some View {
        let pris = LogoApp.working(etat.donnees) == working
        return Button {
            etat.donnees.logoWorking = working
            LogoApp.appliquer(working: working)
        } label: {
            VStack(spacing: 8) {
                Image(image).resizable().scaledToFit().frame(width: 60, height: 60)
                Text(verbatim: nom).font(.subheadline.weight(.semibold))
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 12)
            .overlay { RoundedRectangle(cornerRadius: 14).strokeBorder(pris ? Color.accentColor : Color.secondary.opacity(0.3), lineWidth: pris ? 3 : 1) }
            .contentShape(.rect)
        }
        .accessibilityLabel(Text(verbatim: nom))
        .accessibilityAddTraits(pris ? .isSelected : [])
    }
}
