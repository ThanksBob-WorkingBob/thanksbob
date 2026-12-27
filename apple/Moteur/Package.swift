// swift-tools-version: 6.0
import PackageDescription

// llama.cpp, compilé par ses auteurs pour Mac et iPhone. Pour le mettre à jour : changer la version et l'empreinte (shasum -a 256).
let package = Package(
    name: "Moteur",
    platforms: [.macOS("26.0"), .iOS("26.0")],
    products: [.library(name: "Moteur", targets: ["Moteur"])],
    targets: [
        .target(name: "Moteur", dependencies: ["llama"], swiftSettings: [.swiftLanguageMode(.v5)]),
        .binaryTarget(name: "llama", url: "https://github.com/ggml-org/llama.cpp/releases/download/b13735/llama-b13735-xcframework.zip",
                      checksum: "5fadbd0e2ed55e9899d5e2e224d746d1477999aedacfa9fc2c25e36daaa19c7f"),
    ]
)
