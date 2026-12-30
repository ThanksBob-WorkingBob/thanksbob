import SwiftUI

/// Le petit katana qui tourne pendant que Bob travaille : une bande de 40 images (bob3d/katana.py).
struct Katana: View {
    @Environment(Etat.self) private var etat
    @Environment(\.accessibilityReduceMotion) private var reduire
    var hauteur: CGFloat = 18
    private static let images: [CGImage] = {
        guard let u = Bundle.main.url(forResource: "katana", withExtension: "webp"), let s = CGImageSourceCreateWithURL(u as CFURL, nil), let i = CGImageSourceCreateImageAtIndex(s, 0, nil) else { return [] }
        let l = i.width / 40
        return (0..<40).compactMap { i.cropping(to: CGRect(x: $0 * l, y: 0, width: l, height: i.height)) }
    }()

    var body: some View {
        TimelineView(.animation(minimumInterval: 0.05, paused: reduire && !Humeur.commune.force || etat.donnees.sansAnimations == true)) { t in
            if !Self.images.isEmpty { Image(decorative: Self.images[Int(t.date.timeIntervalSinceReferenceDate / 0.05) % Self.images.count], scale: 1).resizable() }
        }
        .frame(width: hauteur * 2, height: hauteur).accessibilityHidden(true)
    }
}

/// Bob dans la visite guidée : une pose, et un mouvement de tout le corps. Les mêmes que dans docs/style.css (vcherche, vcourt…).
struct BobQuiMontre: View {
    enum Pose { case calme, salut, cherche, surprise, ecoute, pense, sabre, court, tourne, tape, clin, dodo, gonfle, joie }
    let pose: Pose
    let cote: CGFloat
    @Environment(Etat.self) private var etat
    @Environment(\.accessibilityReduceMotion) private var reduire
    @State private var debut = Date.now

    private struct Cle { let a: Double; var x = 0.0, y = 0.0, tour = 0.0, l = 1.0, h = 1.0 }
    private var geste: Mascotte.Geste { switch pose { case .salut: .salut; case .surprise: .surprise; case .ecoute: .ecoute; case .pense: .pense; case .clin: .clin; case .dodo: .dodo; case .joie: .joie; default: .repos } }
    /// La durée d'un tour, en secondes, et les étapes du mouvement, de 0 à 100.
    private var film: (Double, [Cle])? {
        switch pose {
        case .cherche: (4, [Cle(a: 0), Cle(a: 15, x: -5, tour: -11), Cle(a: 40, x: -5, tour: -11), Cle(a: 50, y: -3), Cle(a: 60, x: 9, tour: 11), Cle(a: 88, x: 9, tour: 11), Cle(a: 100)])
        case .court: (2.8, [Cle(a: 0), Cle(a: 6, x: 12, y: -7, tour: 8), Cle(a: 12, x: 24, tour: 5), Cle(a: 18, x: 36, y: -7, tour: 8), Cle(a: 24, x: 48, tour: 5), Cle(a: 30, x: 60, y: -7, tour: 8), Cle(a: 38, x: 70), Cle(a: 46, x: 70), Cle(a: 50, x: 70, l: -1), Cle(a: 56, x: 58, y: -7, tour: -8, l: -1), Cle(a: 62, x: 46, tour: -5, l: -1), Cle(a: 68, x: 34, y: -7, tour: -8, l: -1), Cle(a: 74, x: 22, tour: -5, l: -1), Cle(a: 80, x: 10, y: -7, tour: -8, l: -1), Cle(a: 88, l: -1), Cle(a: 95, l: -1), Cle(a: 100)])
        case .tourne: (3.4, [Cle(a: 0), Cle(a: 20), Cle(a: 26, l: 1.06, h: 0.9), Cle(a: 36, y: -10, l: -1), Cle(a: 46, y: -14), Cle(a: 56, y: -10, l: -1), Cle(a: 66, l: 1.06, h: 0.9), Cle(a: 75), Cle(a: 100)])
        case .tape: (0.34, [Cle(a: 0, tour: -2.5), Cle(a: 50, y: -3, tour: 2.5), Cle(a: 100, tour: -2.5)])
        case .gonfle: (3, [Cle(a: 0), Cle(a: 20), Cle(a: 30, l: 1.08, h: 0.88), Cle(a: 45, l: 1.28, h: 1.28), Cle(a: 75, l: 1.28, h: 1.28), Cle(a: 90), Cle(a: 100)])
        case .sabre: (2, [Cle(a: 0), Cle(a: 18), Cle(a: 26, x: -7, tour: -9), Cle(a: 40, x: 9, tour: 10), Cle(a: 60), Cle(a: 100)])
        case .surprise: (4, [Cle(a: 0), Cle(a: 5, l: 1.05, h: 0.92), Cle(a: 12, x: -4, y: -14, tour: -5), Cle(a: 22, x: -4, l: 1.05, h: 0.94), Cle(a: 30, x: -4), Cle(a: 50), Cle(a: 100)])
        case .salut: (4, [Cle(a: 0), Cle(a: 8), Cle(a: 16, y: -9, tour: -8), Cle(a: 26, tour: 9), Cle(a: 36, tour: -7), Cle(a: 46, tour: 7), Cle(a: 62), Cle(a: 100)])
        case .clin: (2.6, [Cle(a: 0), Cle(a: 16), Cle(a: 26, x: 6, tour: 13), Cle(a: 48, x: 6, tour: 13), Cle(a: 62), Cle(a: 100)])
        case .joie: (3.3, [Cle(a: 0), Cle(a: 7.6, y: -13, tour: -9), Cle(a: 15.2), Cle(a: 22.7, y: -13, tour: 9), Cle(a: 30.3), Cle(a: 37.9, y: -15, tour: -6), Cle(a: 45.5), Cle(a: 100)])
        case .ecoute: (3, [Cle(a: 0), Cle(a: 30, x: 5, tour: 8), Cle(a: 70, x: 5, tour: 8), Cle(a: 100)])
        case .calme, .pense, .dodo: nil
        }
    }
    private func ici(_ d: Date) -> Cle {
        guard let (duree, l) = film else { return Cle(a: 0) }
        let t = max(0, d.timeIntervalSince(debut)).truncatingRemainder(dividingBy: duree) / duree * 100, i = max(1, l.firstIndex { $0.a > t } ?? l.count - 1), a = l[i - 1], b = l[i]
        let k = min(1, max(0, (t - a.a) / (b.a - a.a))), e = k * k * (3 - 2 * k)
        func m(_ x: Double, _ y: Double) -> Double { x + (y - x) * e }
        return Cle(a: t, x: m(a.x, b.x), y: m(a.y, b.y), tour: m(a.tour, b.tour), l: m(a.l, b.l), h: m(a.h, b.h))
    }

    var body: some View {
        let calme = reduire && !Humeur.commune.force || etat.donnees.sansAnimations == true
        TimelineView(.animation(paused: calme || film == nil)) { t in
            let p = calme ? Cle(a: 0) : ici(t.date), pied = UnitPoint(x: 0.5, y: 0.92)
            Mascotte(geste: geste, cote: cote, tenue: .guerrier, tenu: true, chatouilles: false)
                .scaleEffect(x: p.l, y: p.h, anchor: pied).rotationEffect(.degrees(p.tour), anchor: pied).offset(x: p.x, y: p.y)
        }
        .overlay(alignment: .leading) { if pose == .sabre { Katana(hauteur: 46).offset(x: cote * 0.9) } }
        .onChange(of: pose) { debut = .now }
    }
}
