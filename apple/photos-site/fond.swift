// Le fond d'écran, sur chaque écran. Sinon, le meilleur réglage de l'écran d'origine : « swift fond.swift image grand »
import AppKit
if CommandLine.arguments.count > 2 {
    let d = CGMainDisplayID(), l = (CGDisplayCopyAllDisplayModes(d, [kCGDisplayShowDuplicateLowResolutionModes: true] as CFDictionary) as! [CGDisplayMode])
    for m in l { print("mode", m.width, m.height, m.pixelWidth) }
    if let m = l.filter({ $0.width >= 1280 && $0.width <= 1920 }).max(by: { ($0.pixelWidth, -$0.width) < ($1.pixelWidth, -$1.width) }) { print("choisi", m.width, m.height, m.pixelWidth, CGDisplaySetDisplayMode(d, m, nil).rawValue); sleep(3) }
}
for e in NSScreen.screens { do { try NSWorkspace.shared.setDesktopImageURL(URL(fileURLWithPath: CommandLine.arguments[1]), for: e, options: [:]); print("fond posé", e.frame, e.backingScaleFactor) } catch { print("fond :", error) } }
