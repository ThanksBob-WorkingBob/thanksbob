import AVFoundation
import MetalKit
import SwiftUI

/// Quand rien ne bouge dans Working Bob, le guerrier dégaine son katana et tranche le code qui arrive sur lui. Le premier geste, et il rengaine.
/// Le film (combat.mp4) vient de docs/img/combat.webm, fait par bob3d/combat.py : mêmes nombres qu'ici et que dans docs/js/bob.js.
///     ffmpeg -c:v libvpx-vp9 -i docs/img/combat.webm -an -c:v libx264 -preset slow -crf 23 -bf 0 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -video_track_timescale 2400 -force_key_frames 'expr:eq(n,0)+eq(n,22)+eq(n,366)' -g 96 -movflags +faststart apple/ThanksBob/Bob/combat.mp4
@MainActor @Observable
final class Combat {
    static let commun = Combat()
    // « debut » images où il dégaine, « boucle » images qui tournent en rond, « suite » images répétées pour le web, puis « fin » images où il rengaine.
    private nonisolated static let ips = 24, debut = 22, boucle = 336, suite = 8, fin = 9
    private nonisolated static let rengaine = debut + boucle + suite
    /// La scène déborde de la mascotte : sa place, pour un Bob de côté 1.
    static let place: CGRect = {
        let x0 = -0.42, x1 = 1.74, y0 = -0.50, l = (x1 - x0) * 0.86
        return CGRect(x: (x0 - 0.5) * 0.86 + 0.5, y: (y0 - 0.955) * 0.86 + 0.965, width: l, height: l * 488 / 640)
    }()

    private enum Etape { case rien, lutte, range, efface }
    /// Vrai tant que la scène est à l'écran.
    private(set) var visible = false
    /// Combien la scène se voit, et combien il a rengainé : de 0 à 1.
    @ObservationIgnored private(set) var part = 0.0
    @ObservationIgnored private var d = 0.0
    @ObservationIgnored private var etape = Etape.rien
    @ObservationIgnored private var avant = 0.0
    @ObservationIgnored private var rate = -1e9
    @ObservationIgnored private var charge: Task<Void, Never>?
    @ObservationIgnored private var scene: Lecteur?
    @ObservationIgnored private var range: Lecteur?

    private nonisolated static func instant(_ i: Int) -> CMTime { CMTime(value: CMTimeValue(i * 2 + 1), timescale: CMTimeScale(ips * 2)) }
    private nonisolated static func bord(_ i: Int) -> CMTime { CMTime(value: CMTimeValue(i), timescale: CMTimeScale(ips)) }

    /// Un lecteur, et sa dernière image pour la puce graphique.
    @MainActor private final class Lecteur {
        let lecteur: AVPlayer, sortie = AVPlayerItemVideoOutput(pixelBufferAttributes: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA, kCVPixelBufferMetalCompatibilityKey as String: true])
        private var cache: CVMetalTextureCache?
        private(set) var image: (texture: MTLTexture, garde: Any)?
        init?(_ a: AVAsset, puce: MTLDevice, a i: Int) async {
            let x = AVPlayerItem(asset: a); x.add(sortie); lecteur = AVPlayer(playerItem: x); lecteur.isMuted = true; lecteur.automaticallyWaitsToMinimizeStalling = false; lecteur.preventsDisplaySleepDuringVideoPlayback = false
            guard CVMetalTextureCacheCreate(nil, nil, puce, nil, &cache) == kCVReturnSuccess else { return nil }
            let d = Date()
            while x.status == .unknown { if Date().timeIntervalSince(d) > 10 || Task.isCancelled { return nil }; try? await Task.sleep(for: .milliseconds(20)) }
            guard x.status == .readyToPlay else { print("Bob : combat illisible, \(String(describing: x.error))"); return nil }
            _ = await lecteur.seek(to: Combat.instant(i), toleranceBefore: .zero, toleranceAfter: .zero)
        }
        var temps: Double { lecteur.currentTime().seconds }
        func jouer() { if lecteur.rate == 0 { lecteur.play() } }
        func lire() -> (texture: MTLTexture, garde: Any)? {
            let t = lecteur.rate == 0 ? lecteur.currentTime() : sortie.itemTime(forHostTime: CACurrentMediaTime())
            guard image == nil || sortie.hasNewPixelBuffer(forItemTime: t), let b = sortie.copyPixelBuffer(forItemTime: t, itemTimeForDisplay: nil), let cache else { return image }
            var x: CVMetalTexture?
            CVMetalTextureCacheCreateTextureFromImage(nil, cache, b, nil, .bgra8Unorm, CVPixelBufferGetWidth(b), CVPixelBufferGetHeight(b), 0, &x)
            if let x, let t = CVMetalTextureGetTexture(x) { image = (t, x) }
            return image
        }
    }

    /// Où en est le film, en secondes.
    var temps: Double { scene?.temps ?? 0 }

    private func preparer() {
        guard charge == nil, let puce = Peintre.commun?.puce, let u = Bundle.main.url(forResource: "combat", withExtension: "mp4") else { return }
        charge = Task {
            do {
                // La boucle, mise bout à bout pour une heure : aucun raccord à l'écran.
                let a = AVURLAsset(url: u), m = AVMutableComposition()
                guard let piste = try await a.loadTracks(withMediaType: .video).first, let p = m.addMutableTrack(withMediaType: .video, preferredTrackID: kCMPersistentTrackID_Invalid) else { throw URLError(.cannotDecodeContentData) }
                let tour = CMTimeRange(start: Self.bord(Self.debut), end: Self.bord(Self.debut + Self.boucle))
                try p.insertTimeRange(CMTimeRange(start: .zero, end: tour.end), of: piste, at: .zero)
                for i in 1...260 { try p.insertTimeRange(tour, of: piste, at: Self.bord(Self.debut + Self.boucle * i)) }
                let s = await Lecteur(m, puce: puce, a: 0), r = await Lecteur(a, puce: puce, a: Self.rengaine)
                guard !Task.isCancelled else { return }
                guard let s, let r else { throw URLError(.cannotDecodeContentData) }
                (scene, range) = (s, r)
            } catch { print("Bob : \(error)"); rate = Humeur.heure; charge = nil }
        }
    }
    /// Le film quitte la mémoire.
    private func oublier() {
        charge?.cancel(); charge = nil; scene?.lecteur.pause(); range?.lecteur.pause(); scene = nil; range = nil
        etape = .rien; part = 0; d = 0; if visible { visible = false }
    }

    /// Fait avancer le combat, le même pour tous les Bob de l'écran. Rend vrai si la scène se joue.
    func avancer(_ ms: Double, veut: Bool, calme: Bool) -> Bool {
        guard ms - avant > 0.004 else { return etape != .rien }
        let dt = min(ms - avant, 0.1), humeur = Humeur.commune; avant = ms
        if veut, ms - humeur.geste > Humeur.sommeil - 5, ms - rate > 60 { preparer() }
        guard let scene, let range else { return false }
        let lutte = veut && humeur.dort
        switch etape {
        case .rien:
            if lutte { etape = .lutte; part = 0; d = 0; visible = true; surveiller() } else if !humeur.dort, ms - humeur.geste < 1 { oublier() }
        case .lutte:
            if calme { // sans mouvement : il reste en garde
                guard lutte else { oublier(); break }
                if part < 1 { part = 1; scene.lecteur.seek(to: Self.instant(Self.debut + 3), toleranceBefore: .zero, toleranceAfter: .zero) }
            } else if !lutte { // on le dérange : il rengaine d'où qu'il soit ; s'il n'a pas encore pris son sabre, il s'efface simplement
                if scene.temps > 10 / Double(Self.ips) { etape = .range; range.jouer() } else { etape = .efface }
            } else { part = min(1, part + dt / 0.25); if part == 1 { scene.jouer() } }
        case .range:
            d = min(1, d + dt / 0.12); if d == 1 { scene.lecteur.pause() }
            if range.temps >= Self.instant(Self.rengaine + Self.fin).seconds { part -= dt / 0.10; if part <= 0 { oublier() } }
        case .efface:
            part -= dt / 0.15; if part <= 0 { oublier() }
        }
        return etape != .rien
    }
    /// Si Bob quitte l'écran au milieu du combat, plus rien ne fait avancer la scène : elle s'arrête.
    private func surveiller() { Task { while visible { try? await Task.sleep(for: .seconds(1)); if Humeur.heure - avant > 0.9 { oublier() } } } }

    fileprivate func dessiner(_ passe: MTLRenderPassDescriptor, _ image: MTLDrawable) {
        guard let p = Peintre.commun, let s = scene?.lire() else { Peintre.commun?.effacer(passe, montrer: image); return }
        let r = d > 0 ? range?.lire() : nil
        p.filmer(s.texture, r?.texture, d: d, a: max(0, part), passe, montrer: image, garder: [s.garde] + (r.map { [$0.garde] } ?? []))
    }
}

/// La scène, posée par-dessus la mascotte. Elle ne gêne aucun bouton.
struct SceneCombat: NSViewRepresentable {
    private final class Vue: MTKView {
        init() {
            super.init(frame: .zero, device: Peintre.commun?.puce)
            colorPixelFormat = .bgra8Unorm; clearColor = MTLClearColor(red: 0, green: 0, blue: 0, alpha: 0); preferredFramesPerSecond = 60; layer?.isOpaque = false; colorspace = CGColorSpace(name: CGColorSpace.sRGB)
        }
        required init(coder: NSCoder) { fatalError() }
        override var isOpaque: Bool { false }
        override func hitTest(_ p: NSPoint) -> NSView? { nil }
        override func draw(_ r: CGRect) { guard window != nil, let p = currentRenderPassDescriptor, let i = currentDrawable else { return }; Combat.commun.dessiner(p, i) }
    }
    func makeNSView(context: Context) -> MTKView { Vue() }
    func updateNSView(_ v: MTKView, context: Context) {}
}
