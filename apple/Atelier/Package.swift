// swift-tools-version: 6.0
import PackageDescription

// WorkingBob sans écran : projets, Git, commandes, terminal, IA en ligne, mode Auto. Tout s'essaie seul : swift test (Mac ou Linux).
// « Suivi » est la part du téléphone : il suit GitHub, classe les travaux, et ne touche ni aux fichiers ni au terminal.
let package = Package(
    name: "Atelier",
    platforms: [.macOS("26.0"), .iOS("26.0")],
    products: [.library(name: "Atelier", targets: ["Atelier"]), .library(name: "Suivi", targets: ["Suivi"])],
    targets: [
        .target(name: "Atelier", swiftSettings: [.swiftLanguageMode(.v5)]),
        .testTarget(name: "AtelierTests", dependencies: ["Atelier"], swiftSettings: [.swiftLanguageMode(.v5)]),
        .target(name: "Suivi", swiftSettings: [.swiftLanguageMode(.v5)]),
        .testTarget(name: "SuiviTests", dependencies: ["Suivi"], swiftSettings: [.swiftLanguageMode(.v5)]),
    ]
)
