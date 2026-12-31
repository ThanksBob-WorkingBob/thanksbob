#if os(macOS)
import Atelier
import SwiftUI

/// Ce que le ruban dessine : la force de la voix, deux secondes en arrière.
@MainActor
final class Onde {
    private var niv = [Double](repeating: 0, count: 120), n = 0, cible = 0.0, bruit = 0.004, dernier = 0.0
    var battement = 0.0, vif = 0.45, bleu = 0.0
    /// Vrai si la personne parle. Le bruit de la pièce est mesuré en continu : un ventilateur ne compte pas pour une voix.
    func mesurer(_ f: Double, ouvert: Bool) -> Bool {
        bruit = f < bruit ? bruit * 0.8 + f * 0.2 : min(f, bruit * 1.004 + 1e-6); let seuil = max(0.009, min(0.05, bruit * 2.8))
        cible = ouvert ? pow(min(1, max(0, (f - seuil * 0.5) * 9)), 0.7) : 0; return ouvert && f > seuil
    }
    func vider() { cible = 0; bruit = 0.004 }
    private func parole(_ t: Double) -> Double { max(0.12, pow(max(0, sin(t * 27)), 1.3) * (0.55 + 0.25 * sin(t * 1.7)) * (t - battement < 0.5 ? 1 : 0.7)) }
    /// Avance jusqu'à l'instant t.
    func avancer(_ t: Double, _ v: Voix) {
        let actif = v.moment != .repos && !v.pause, parle = v.bob && !v.pause, dt = min(0.1, max(0.001, t - dernier)), k = 1 - exp(-dt * 7); dernier = t
        let force = actif && !v.pense ? parle ? parole(t) : cible : 0, but = Int(t * 60); if but - n > 120 || but < n { n = but - 120 }
        while n < but { let a = niv[(n + 119) % 120]; niv[n % 120] = a + (force - a) * (force > a ? 0.45 : 0.14); n += 1 }
        vif += ((actif ? v.pense ? 0.7 : 1 : 0.45) - vif) * k; bleu += ((v.bob || v.pense || v.moment == .lit ? 1 : 0) - bleu) * k
    }
    func voix(_ t: Double) -> Double { niv[((Int((t * 60).rounded()) % 120) + 120) % 120] }
}
/// Le ruban : de toutes les couleurs quand la personne parle, bleu quand c'est Bob.
private struct Ruban: View {
    let v: Voix
    @Environment(\.accessibilityReduceMotion) private var calme
    private static let multi: [UInt32] = [0x353799, 0x336cc7, 0x57aeb1, 0x9db98a, 0xc9bd84, 0xc97f95, 0x7d58c9, 0x3c9c96, 0x205a7b], bleus: [UInt32] = [0x24408f, 0x336cc7, 0x5a93d8, 0x8ab8ff, 0x4a7bd0, 0x2f55b4, 0x4287c6, 0x79aee6, 0x29479a]
    private static func meler(_ a: UInt32, _ b: UInt32, _ k: Double) -> Color { let c = { (d: UInt32) in (Double(a >> d & 255) * (1 - k) + Double(b >> d & 255) * k) / 255 }; return Color(red: c(16), green: c(8), blue: c(0)) }
    var body: some View {
        TimelineView(.animation(minimumInterval: v.moment == .repos ? 0.5 : 1 / 30, paused: calme || v.moment == .repos)) { d in
            let t = d.date.timeIntervalSinceReferenceDate
            Canvas { x, s in v.onde.avancer(t, v); dessiner(x, s, calme || v.moment == .repos ? 1.3 : t) }
        }
        .mask { LinearGradient(stops: [.init(color: .clear, location: 0), .init(color: .black, location: 0.2), .init(color: .black, location: 0.8), .init(color: .clear, location: 1)], startPoint: .top, endPoint: .bottom) }
        .allowsHitTesting(false).accessibilityHidden(true)
    }
    @MainActor private func dessiner(_ x: GraphicsContext, _ s: CGSize, _ t: Double) {
        let w = s.height; guard w > 20 else { return }; let o = v.onde; var p = Path()
        // La voix part du milieu et gagne les deux bouts.
        for px in stride(from: 0.0, through: w, by: 2) {
            let u = px / w, bord = pow(max(0, sin(.pi * min(1, u))), 0.6), d = (pow((u - 0.5) * w, 2) + 500).squareRoot(), n = v.moment == .repos ? 0 : o.voix(t - d / 900)
            let voix = 6.5 * n * (0.6 * sin(d / 24 - t * 10) + 0.4 * sin(d / 57 - t * 6.1 + 1)), calme = 3.25 * sin(u * 4.4 - t * 0.8) + 1.43 * sin(u * 9 + t * 0.5)
            let q = CGPoint(x: s.width / 2 + bord * (voix + calme), y: px); if px == 0 { p.move(to: q) } else { p.addLine(to: q) }
        }
        let c = zip(Self.multi, Self.bleus).map { Self.meler($0, $1, o.bleu) }, g0 = -(t * 0.035).truncatingRemainder(dividingBy: 1) * w * 1.6
        let g = GraphicsContext.Shading.linearGradient(Gradient(colors: c + c + [c[0]]), startPoint: CGPoint(x: 0, y: g0), endPoint: CGPoint(x: 0, y: g0 + 3.2 * w)), rond = { (l: Double) in StrokeStyle(lineWidth: l, lineCap: .round, lineJoin: .round) }
        for (flou, alpha, trait) in [(10.0, 0.34, 26.0), (4.0, 0.42, 9.0), (0.0, 1.0, 2.0)] { var y = x; y.opacity = alpha * o.vif; if flou > 0 { y.addFilter(.blur(radius: flou)) }; y.stroke(p, with: g, style: rond(trait)) }
        var y = x; y.opacity = 0.22 * o.vif; y.stroke(p, with: .color(.white), style: rond(0.9))
    }
}
/// La barre de voix, à gauche de la discussion : que des boutons, avec un ruban entre eux.
struct BarreVoix: View {
    /// Couchée, sans son ruban, quand la fenêtre est trop basse.
    var couche = false
    @Environment(Chantier.self) private var c
    private let v = Voix.commune
    var body: some View {
        let r = c.donnees.voix ?? ReglagesVoix()
        let rang = couche ? AnyLayout(HStackLayout(spacing: 4)) : AnyLayout(VStackLayout(spacing: 4))
        rang {
            switch v.moment {
            case .repos:
                b("mic", L("Parler sans s’arrêter")) { v.dicter() }.repere(.micro); ruban
                if r.appel { b("phone", L("Appeler Bob")) { Task { await v.commencer(.appel) } } }
                if r.raconte { b("speaker.wave.2", L("Raconte-moi")) { v.raconter() } }
                if r.yaps { b("waveform", L("Mes yaps")) { v.boite = true } }
            case .yap:
                b("mic", L("J’ai fini"), v.pause ? .simple : .vif) { v.finir() }; ruban
                b(v.pause ? "play" : "pause", v.pause ? L("Continuer") : L("Pause")) { v.basculerPause() }
                b("checkmark", L("J’ai fini"), .oui) { v.finir() }
            case .appel:
                let lui = v.bob || v.pense
                if lui { b("mic", L("Reprendre la parole")) { v.couper() } } else { b(v.pause ? "mic.slash" : "mic", v.pause ? L("Rouvrir le micro") : L("Couper le micro"), v.pause ? .simple : .vif) { v.basculerPause() } }
                ruban
                if lui { b("speaker.slash", L("Couper Bob"), .bleu) { v.couper() } } else { b("speaker.slash", v.sansVoix ? L("Laisser Bob parler") : L("Bob répond sans parler"), v.sansVoix ? .bleu : .simple) { v.basculerVoix() } }
                b("phone.down", L("Raccrocher"), .non) { v.raccrocher() }
            case .lit:
                b("speaker.wave.2", L("Terminer"), .bleu) { v.taire() }; ruban
                b(v.pause ? "play" : "pause", v.pause ? L("Continuer") : L("Pause")) { v.basculerPause() }
                b("checkmark", L("Terminer")) { v.taire() }
            }
        }
        .padding(4).frame(width: couche ? nil : 40).frame(minHeight: couche ? 40 : 156, maxHeight: couche ? 40 : 460).verre(15).accessibilityElement(children: .contain).accessibilityLabel(L("Voix"))
    }
    @ViewBuilder private var ruban: some View { if !couche { Ruban(v: v).padding(.horizontal, -4).frame(maxHeight: .infinity) } }
    private enum Genre { case simple, vif, oui, non, bleu }
    private func b(_ i: String, _ n: String, _ g: Genre = .simple, _ f: @escaping () -> Void) -> some View {
        Button(action: f) {
            Image(systemName: i).font(.wb(size: 14, weight: .medium)).frame(width: 32, height: 32)
                .foregroundStyle(g == .oui ? Palette.surBleu : g == .non ? Palette.rouge : g == .bleu ? Palette.accent : Palette.encre)
                .background(g == .oui ? Palette.bleu : g == .bleu ? Palette.accent.opacity(0.2) : g == .vif ? Palette.touche : .clear, in: .rect(cornerRadius: 11, style: .continuous))
                .overlay(alignment: .topTrailing) { if g == .vif { Circle().fill(Palette.rouge).frame(width: 6, height: 6).padding(4) } }.contentShape(.rect)
        }
        .buttonStyle(.plain).help(n).accessibilityLabel(n)
    }
}
/// Tout ce qui a été dit, à reprendre plus tard.
struct MesYaps: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    var body: some View {
        let l = c.donnees.yaps ?? []
        VStack(alignment: .leading, spacing: 14) {
            HStack { Text(L("Mes yaps")).font(.title2.bold()); Spacer(); Bouton("xmark", L("Fermer")) { fermer() }.keyboardShortcut(.cancelAction) }
            if l.isEmpty { Text(L("Touchez le micro et parlez sans vous arrêter. Chaque yap est gardé ici, sur cet appareil.")).foregroundStyle(Palette.doux) }
            ScrollView {
                VStack(spacing: 0) {
                    ForEach(l) { y in
                        HStack {
                            Button { fermer(); NotificationCenter.default.post(name: .dicte, object: Voix.Dit(texte: y.texte, fini: true)) } label: { VStack(alignment: .leading, spacing: 3) { Text(y.texte).lineLimit(3).multilineTextAlignment(.leading); Text(y.le.formatted(date: .abbreviated, time: .shortened)).font(.callout).foregroundStyle(Palette.doux) }.frame(maxWidth: .infinity, alignment: .leading).contentShape(.rect) }.buttonStyle(.plain).help(L("Remettre dans la zone d’écriture"))
                            Bouton("trash", L("Supprimer")) { let a = c.donnees.yaps; c.donnees.yaps?.removeAll { $0.id == y.id }; c.annonce = L("Yap supprimé"); c.defaire = { [weak c] in c?.donnees.yaps = a } }
                        }
                        .padding(12)
                        if y.id != l.last?.id { Trait() }
                    }
                }
            }
            .frame(maxHeight: 420).fixedSize(horizontal: false, vertical: true)
        }
        .environment(\.surVerre, true).padding(22).frame(width: 520).foregroundStyle(Palette.encre).preferredColorScheme(Palette.schema)
    }
}
struct AideVoix: View {
    @Environment(\.dismiss) private var fermer
    private let l = [L("Bob, nouvelle discussion"), L("Bob, nouvelle discussion dans le dépôt boutique sur la branche main"), L("Bob, ouvre le dépôt boutique"), L("Bob, ajoute le dépôt api"), L("Bob, va sur la branche correction"), L("Bob, crée une branche panier"), L("Bob, prends Opus"), L("Bob, lance l’agent veille"), L("Bob, passe en mode plan"), L("Bob, côte à côte"), L("Bob, ouvre la discussion panier"), L("Bob, ouvre les paramètres"), L("Bob, envoie"), L("Bob, efface"), L("Bob, arrête"), L("Bob, retour")]
    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack { Text(L("Commander à la voix")).font(.title2.bold()); Spacer(); Bouton("xmark", L("Fermer")) { fermer() }.keyboardShortcut(.cancelAction) }
            Text(L("Pendant un yap ou un appel, commencez par « Bob ». Tout le reste s’écrit normalement. Accepter, écrire ou supprimer reste à vous, d’un clic.")).foregroundStyle(Palette.doux)
            VStack(alignment: .leading, spacing: 8) { ForEach(l, id: \.self) { Text($0) } }.padding(14).frame(maxWidth: .infinity, alignment: .leading).cadre()
        }
        .environment(\.surVerre, true).padding(22).frame(width: 520).foregroundStyle(Palette.encre).preferredColorScheme(Palette.schema)
    }
}
/// La barre se pose à gauche. Le texte ne se décale que s'il passerait dessous.
struct AvecVoix: ViewModifier {
    @Environment(Chantier.self) private var c
    @State private var taille = CGSize(width: 1000, height: 700)
    func body(content: Content) -> some View {
        @Bindable var v = Voix.commune
        // Une fenêtre basse couche la barre au lieu de la cacher : jamais de micro ouvert sans elle.
        let la = c.donnees.voix?.barre != false && c.voixIci, bas = taille.height <= 156 + 174, etroit = taille.width / (c.cotes.isEmpty ? 1 : 2) < 900
        content.padding(.leading, la && !bas && etroit ? 56 : 0)
            .safeAreaInset(edge: .top, spacing: 0) { if la && bas { HStack { BarreVoix(couche: true); Spacer() }.padding(.leading, 16).padding(.top, 6) } }
            .overlay(alignment: .topLeading) { if la && !bas { BarreVoix().padding(.leading, 16).padding(.top, 12).padding(.bottom, 162) } }
            .onGeometryChange(for: CGSize.self) { $0.size } action: { taille = $0 }
            .onChange(of: la) { if !la { v.quitter() } }
            .sheet(isPresented: $v.boite) { MesYaps() }.sheet(isPresented: $v.aide) { AideVoix() }
            .onAppear { v.chantier = c }.onChange(of: c.voixIci) { if !c.voixIci { v.quitter() } }
    }
}
#endif
