// swift-tools-version: 6.0
import PackageDescription

// WorkingBob sans écran : projets, Git, commandes, terminal, IA en ligne, mode Auto. Tout s'essaie seul : swift test (Mac ou Linux).
let package = Package(
    name: "Atelier",
    platforms: [.macOS("26.0"), .iOS("26.0")],
    products: [.library(name: "Atelier", targets: ["Atelier"])],
    targets: [
        .target(name: "Atelier", swiftSettings: [.swiftLanguageMode(.v5)]),
        .testTarget(name: "AtelierTests", dependencies: ["Atelier"], swiftSettings: [.swiftLanguageMode(.v5)]),
    ]
)
