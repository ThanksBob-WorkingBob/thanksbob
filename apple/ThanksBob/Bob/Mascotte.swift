import MetalKit
import SwiftUI

/// L'humeur de Bob, la même sur tous les écrans : il s'endort quand rien ne bouge, sursaute au réveil et saute de joie.
@MainActor @Observable
final class Humeur {
    static let commune = Humeur()
    static let sommeil = 60.0
    private(set) var dort = false
    @ObservationIgnored private(set) var geste = heure
    @ObservationIgnored private(set) var reveil = 0.0
    @ObservationIgnored private(set) var fete = 0.0

    private static let debut = CACurrentMediaTime()
    static var heure: Double { CACurrentMediaTime() - debut }

    private init() {
        #if os(iOS)
        let signaux = [UIApplication.didBecomeActiveNotification, UITextField.textDidChangeNotification, UITextView.textDidChangeNotification]
        #else
        let signaux = [NSApplication.didBecomeActiveNotification]
        NSEvent.addLocalMonitorForEvents(matching: [.mouseMoved, .leftMouseDown, .leftMouseDragged, .keyDown, .scrollWheel]) { e in
            MainActor.assumeIsolated { Humeur.commune.bouge() }
            return e
        }
        #endif
        for n in signaux {
            NotificationCenter.default.addObserver(forName: n, object: nil, queue: .main) { _ in MainActor.assumeIsolated { Humeur.commune.bouge() } }
        }
    }

    func bouge() {
        geste = Self.heure
        if dort { dort = false; reveil = geste + 0.9 }
    }

    /// Une IA est prête, une réponse est finie.
    func feter() {
        geste = Self.heure
        fete = geste + 1.5
        dort = false
    }

    func endormir() { if !dort { dort = true } }
}

/// Bob, animé. Quand on le touche ou qu'on le frotte, il rit comme sous des chatouilles.
struct Mascotte: View {
    enum Geste { case repos, pense, salut, invite }
    var geste = Geste.repos
    let cote: CGFloat
    /// Avant l'entrée dans l'application, Bob ne se laisse pas chatouiller.
    var chatouilles = true

    @Environment(Etat.self) private var etat
    @Environment(\.accessibilityReduceMotion) private var reduire
    private var calme: Bool { reduire || etat.donnees.sansAnimations == true }
    private var ronfle: Bool { Humeur.commune.dort && cote > 60 && geste != .pense && geste != .invite }

    var body: some View {
        Group {
            if Peintre.commun != nil { BobVue(geste: geste, calme: calme, chatouilles: chatouilles) } else { Image(.bob).resizable().scaledToFit() }
        }
        .frame(width: cote, height: cote)
        .overlay { if ronfle { Ronflement(calme: calme).allowsHitTesting(false) } }
        .accessibilityHidden(true)
    }
}

/// De petits z montent de sa tête.
private struct Ronflement: View {
    let calme: Bool

    var body: some View {
        TimelineView(.animation(paused: calme)) { temps in
            Canvas { g, taille in
                let n = taille.width, t = calme ? 1 : temps.date.timeIntervalSinceReferenceDate.truncatingRemainder(dividingBy: 3600)
                for i in 0..<3 {
                    let a = (t * 0.32 + Double(i) / 3).truncatingRemainder(dividingBy: 1)
                    g.opacity = sin(.pi * a) * 0.95
                    g.draw(Text("z").font(.system(size: n * (0.055 + 0.06 * a), weight: .heavy, design: .rounded)).foregroundStyle(Color(red: 0.616, green: 0.722, blue: 1)),
                           at: CGPoint(x: n * (0.80 + 0.10 * a + 0.015 * sin(a * 9)), y: n * (0.38 - 0.27 * a)))
                }
            }
        }
    }
}

/// La vue qui redessine Bob à chaque image de l'écran.
private final class BobMetal: MTKView {
    var bob = Mascotte.Geste.repos
    var calme = false { didSet { preferredFramesPerSecond = calme ? 3 : 60 } }
    var chatouilles = true

    private static var lum = 0.0 // l'éclat passe d'un écran à l'autre sans saut
    private var ne = Humeur.heure, avant = Humeur.heure
    private var elan = 0.0, rire = 0.0, montre = 0.0, joie = 0.0, fin = 0.0, visages = [0.0, 0, 0, 0]
    private var doigt = SIMD2<Float>(0, 0.6)

    init() {
        super.init(frame: .zero, device: Peintre.commun?.puce)
        colorPixelFormat = .bgra8Unorm
        clearColor = MTLClearColor(red: 0, green: 0, blue: 0, alpha: 0)
        preferredFramesPerSecond = 60
        #if os(iOS)
        isOpaque = false
        backgroundColor = .clear
        #else
        layer?.isOpaque = false
        colorspace = CGColorSpace(name: CGColorSpace.sRGB)
        #endif
    }

    required init(coder: NSCoder) { fatalError() }

    /// Un battement de paupières.
    private func cil(_ t: Double) -> Double {
        func f(_ z: Double) -> Double { z < 0.2 ? abs(z - 0.1) / 0.1 : 1 }
        return min(f(t.truncatingRemainder(dividingBy: 4.3)), f((t + 1.1).truncatingRemainder(dividingBy: 11.7)))
    }

    private func pose() -> Pose {
        let humeur = Humeur.commune, ms = Humeur.heure, dt = min(ms - avant, 0.1), t = calme ? 0 : ms
        avant = ms
        func vers(_ x: Double, _ but: Double, _ vite: Double) -> Double { calme ? but : x + (but - x) * (1 - exp(-dt * vite)) }
        let pense = bob == .pense, invite = bob == .invite, rit = ms < fin
        Self.lum = vers(Self.lum, pense ? 1 : 0, 5)
        elan = vers(elan, pense ? 1 : 0, 4)
        rire = vers(rire, rit ? 1 : 0, rit ? 16 : 5)
        montre = vers(montre, invite ? 1 : 0, 4)
        let age = ms - ne, salue = bob == .salut && !calme ? sin(.pi * min(max(age.truncatingRemainder(dividingBy: 9) - 0.5, 0) / 2.2, 1)) : 0
        // Un seul visage à la fois : le rire passe devant, puis la surprise, la réflexion, le sommeil et le clin d'œil.
        let libre = !rit && !pense && !invite, saute = ms < humeur.fete && !rit
        if libre, !saute, ms - humeur.geste > Humeur.sommeil { humeur.endormir() }
        let tour = age.truncatingRemainder(dividingBy: 19), clin = libre && !saute && !calme && !humeur.dort && tour > 14 && tour < 14.7
        let buts = [libre && humeur.dort, libre && ms < humeur.reveil, clin, pense && !rit && (calme || age.truncatingRemainder(dividingBy: 7) > 1.2)]
        for k in 0..<4 { visages[k] = vers(visages[k], buts[k] ? 1 : 0, k == 0 ? 3 : 18) }
        joie = calme ? 0 : vers(joie, saute ? 1 : 0, 10)
        var saut = 0.0
        if saute, !calme {
            let pas = ((1.5 - (humeur.fete - ms)) / 0.5).truncatingRemainder(dividingBy: 1)
            saut = pas < 0.7 ? sin(.pi * pas / 0.7) * 0.085 : -sin(.pi * (pas - 0.7) / 0.3) * 0.10
        }
        let mine = max(visages[0], visages[1], visages[2]), yeux = 1 - (1 - (calme ? 1 : cil(t))) * (1 - rire) * (1 - mine)
        return Pose(a: SIMD4(Float(t), Float(Self.lum), Float(yeux), Float(salue)),
                    c: SIMD4(Float(elan), Float(rire), Float(montre), Float(joie)),
                    v: SIMD4(visages.map { Float($0 * (1 - rire)) }),
                    d: SIMD4(calme ? 0 : doigt.x, doigt.y, Float(saut), 0))
    }

    override func draw(_ rect: CGRect) {
        guard window != nil, let passe = currentRenderPassDescriptor, let image = currentDrawable else { return }
        Peintre.commun?.peindre(pose(), passe, montrer: image)
    }

    /// Mêmes repères que l'image : x de -1 (gauche) à 1 (droite), y de 0 (haut) à 1 (bas).
    private func chatouiller(_ x: CGFloat, _ y: CGFloat) {
        guard chatouilles, bounds.width > 0 else { return }
        doigt = SIMD2(Float((x / bounds.width - 0.5) / 0.43), Float((y / bounds.height - 0.965) / 0.86 + 0.955))
        fin = Humeur.heure + 1.3
    }

    #if os(iOS)
    override func didMoveToWindow() {
        super.didMoveToWindow()
        guard let window, !(window.gestureRecognizers ?? []).contains(where: { $0 is Guetteur }) else { return }
        window.addGestureRecognizer(Guetteur())
    }

    private func toucher(_ l: Set<UITouch>) { if let p = l.first?.location(in: self) { chatouiller(p.x, p.y) } }
    override func touchesBegan(_ l: Set<UITouch>, with e: UIEvent?) { toucher(l) }
    override func touchesMoved(_ l: Set<UITouch>, with e: UIEvent?) { toucher(l) }
    #else
    override var isOpaque: Bool { false }
    override func hitTest(_ p: NSPoint) -> NSView? { chatouilles ? super.hitTest(p) : nil }
    private func toucher(_ e: NSEvent) { let p = convert(e.locationInWindow, from: nil); chatouiller(p.x, isFlipped ? p.y : bounds.height - p.y) }
    override func mouseDown(with e: NSEvent) { toucher(e) }
    override func mouseDragged(with e: NSEvent) { toucher(e) }
    #endif
}

#if os(iOS)
/// Voit chaque toucher de la fenêtre, sans jamais en retenir un : c'est ce qui réveille Bob.
private final class Guetteur: UIGestureRecognizer {
    init() {
        super.init(target: nil, action: nil)
        cancelsTouchesInView = false
        delaysTouchesEnded = false
    }

    override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent) {
        Humeur.commune.bouge()
        state = .failed
    }
}

private struct BobVue: UIViewRepresentable {
    let geste: Mascotte.Geste, calme: Bool, chatouilles: Bool
    func makeUIView(context: Context) -> BobMetal { BobMetal() }
    func updateUIView(_ v: BobMetal, context: Context) { v.bob = geste; v.calme = calme; v.chatouilles = chatouilles; v.isUserInteractionEnabled = chatouilles }
}
#else
private struct BobVue: NSViewRepresentable {
    let geste: Mascotte.Geste, calme: Bool, chatouilles: Bool
    func makeNSView(context: Context) -> BobMetal { BobMetal() }
    func updateNSView(_ v: BobMetal, context: Context) { v.bob = geste; v.calme = calme; v.chatouilles = chatouilles }
}
#endif
