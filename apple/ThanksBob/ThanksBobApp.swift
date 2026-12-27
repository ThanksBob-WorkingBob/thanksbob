import SwiftUI

@main
struct ThanksBobApp: App {
    var body: some Scene {
        WindowGroup {
            // Le clavier réduit la page : la zone de saisie reste visible.
            PageWeb().ignoresSafeArea(.container)
                .background(Color.fond, ignoresSafeAreaEdges: .all)
        }
        #if os(macOS)
        .defaultSize(width: 1180, height: 780)
        #endif
    }
}
