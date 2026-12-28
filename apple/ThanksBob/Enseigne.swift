import SwiftUI

/// Le passage de Thanks Bob à Working Bob. La bascule et le logo du menu le lisent au même endroit : l'animation continue quand l'écran change de mode.
@MainActor @Observable
final class Duo {
    /// Le mode choisi (la bascule) et le logo choisi (le menu) : ils peuvent différer, voir LogoApp.
    static let mode = Duo(), logo = Duo()
    static let duree = 0.95
    private(set) var working = false
    private(set) var bouge = false
    @ObservationIgnored private var debut = Date.distantPast

    func aller(_ x: Bool, anime: Bool) {
        guard x != working else { return }
        working = x; bouge = anime; debut = anime ? .now : .distantPast
        guard anime else { return }
        let d = debut
        Task { try? await Task.sleep(for: .seconds(Self.duree + 0.1)); if debut == d { bouge = false } }
    }
    /// 0 : Thanks Bob. 1 : Working Bob.
    func part(_ d: Date) -> Double {
        let a = min(max(d.timeIntervalSince(debut) / Self.duree, 0), 1)
        return working ? a : 1 - a
    }
}

/// Les tracés, les mêmes que sur le web (docs/js/enseigne.js).
private enum Trace {
    static let thanks = lire("M1265.3 810V122H1402.3V810ZM1041.3 228V107H1626.3V228ZM2019.3 810V533Q2019.3 490 1992.3 463Q1965.3 436 1922.3 436Q1894.3 436 1872.3 448Q1850.3 460 1837.8 482Q1825.3 504 1825.3 533L1774.3 507Q1774.3 450 1798.3 407.5Q1822.3 365 1864.8 341Q1907.3 317 1962.3 317Q2017.3 317 2059.8 341Q2102.3 365 2126.3 407Q2150.3 449 2150.3 504V810ZM1694.3 810V87H1825.3V810ZM2446.3 820Q2380.3 820 2327.3 787Q2274.3 754 2244.3 697Q2214.3 640 2214.3 569Q2214.3 497 2244.3 440Q2274.3 383 2327.3 350Q2380.3 317 2446.3 317Q2498.3 317 2539.3 338Q2580.3 359 2604.8 396.5Q2629.3 434 2631.3 481V655Q2629.3 703 2604.8 740Q2580.3 777 2539.3 798.5Q2498.3 820 2446.3 820ZM2470.3 699Q2525.3 699 2559.3 662.5Q2593.3 626 2593.3 568Q2593.3 530 2577.8 500.5Q2562.3 471 2534.8 454.5Q2507.3 438 2470.3 438Q2434.3 438 2406.8 454.5Q2379.3 471 2363.8 500.5Q2348.3 530 2348.3 568Q2348.3 607 2363.8 636.5Q2379.3 666 2406.8 682.5Q2434.3 699 2470.3 699ZM2586.3 810V680L2607.3 562L2586.3 446V327H2716.3V810ZM3145.3 810V533Q3145.3 490 3118.3 463Q3091.3 436 3048.3 436Q3020.3 436 2998.3 448Q2976.3 460 2963.8 482Q2951.3 504 2951.3 533L2900.3 507Q2900.3 450 2924.8 407.5Q2949.3 365 2992.8 341Q3036.3 317 3091.3 317Q3144.3 317 3186.3 343.5Q3228.3 370 3252.3 412.5Q3276.3 455 3276.3 504V810ZM2820.3 810V327H2951.3V810ZM3678.3 810 3491.3 561 3677.3 327H3828.3L3610.3 591L3615.3 527L3838.3 810ZM3370.3 810V87H3501.3V810ZM4052.3 821Q4011.3 821 3971.8 810Q3932.3 799 3899.3 779.5Q3866.3 760 3842.3 732L3920.3 653Q3945.3 681 3978.3 695Q4011.3 709 4051.3 709Q4083.3 709 4099.8 700Q4116.3 691 4116.3 673Q4116.3 653 4098.8 642Q4081.3 631 4053.3 623.5Q4025.3 616 3994.8 606.5Q3964.3 597 3936.3 581.5Q3908.3 566 3890.8 538.5Q3873.3 511 3873.3 467Q3873.3 421 3895.8 387Q3918.3 353 3960.3 334Q4002.3 315 4059.3 315Q4119.3 315 4167.8 336Q4216.3 357 4248.3 399L4169.3 478Q4147.3 451 4119.8 439Q4092.3 427 4060.3 427Q4031.3 427 4015.8 436Q4000.3 445 4000.3 461Q4000.3 479 4017.8 489Q4035.3 499 4063.3 506.5Q4091.3 514 4121.8 523.5Q4152.3 533 4179.8 550Q4207.3 567 4224.8 595Q4242.3 623 4242.3 667Q4242.3 738 4191.3 779.5Q4140.3 821 4052.3 821Z")
    static let bob = lire("M4647.3 810V699H4830.3Q4879.3 699 4906.8 669Q4934.3 639 4934.3 598Q4934.3 570 4922.3 547Q4910.3 524 4886.8 510.5Q4863.3 497 4830.3 497H4647.3V387H4815.3Q4857.3 387 4882.8 366Q4908.3 345 4908.3 303Q4908.3 260 4882.8 239Q4857.3 218 4815.3 218H4647.3V107H4831.3Q4901.3 107 4948.8 132.5Q4996.3 158 5020.3 199.5Q5044.3 241 5044.3 290Q5044.3 350 5007.8 393.5Q4971.3 437 4901.3 458L4907.3 414Q4985.3 436 5027.8 486.5Q5070.3 537 5070.3 608Q5070.3 664 5042.8 709.5Q5015.3 755 4962.8 782.5Q4910.3 810 4835.3 810ZM4547.3 810V107H4682.3V810ZM5379.3 820Q5306.3 820 5247.8 786.5Q5189.3 753 5154.8 695.5Q5120.3 638 5120.3 567Q5120.3 496 5154.3 439.5Q5188.3 383 5247.3 349.5Q5306.3 316 5378.3 316Q5452.3 316 5510.8 349.5Q5569.3 383 5603.3 439.5Q5637.3 496 5637.3 567Q5637.3 638 5603.3 695.5Q5569.3 753 5510.8 786.5Q5452.3 820 5379.3 820ZM5378.3 698Q5415.3 698 5443.8 681.5Q5472.3 665 5487.8 635.5Q5503.3 606 5503.3 568Q5503.3 530 5487.3 501Q5471.3 472 5443.3 455.5Q5415.3 439 5378.3 439Q5342.3 439 5314.3 455.5Q5286.3 472 5270.3 501Q5254.3 530 5254.3 568Q5254.3 606 5270.3 635.5Q5286.3 665 5314.3 681.5Q5342.3 698 5378.3 698ZM5977.3 820Q5925.3 820 5883.3 798Q5841.3 776 5816.3 738Q5791.3 700 5789.3 653V481Q5791.3 434 5816.8 396.5Q5842.3 359 5884.3 338Q5926.3 317 5977.3 317Q6044.3 317 6097.3 350Q6150.3 383 6180.8 440Q6211.3 497 6211.3 569Q6211.3 640 6180.8 697Q6150.3 754 6097.3 787Q6044.3 820 5977.3 820ZM5709.3 810V87H5840.3V446L5818.3 562L5839.3 680V810ZM5955.3 699Q5991.3 699 6018.8 682.5Q6046.3 666 6061.8 636.5Q6077.3 607 6077.3 568Q6077.3 530 6061.8 500.5Q6046.3 471 6018.3 454.5Q5990.3 438 5954.3 438Q5918.3 438 5890.8 454.5Q5863.3 471 5847.8 500.5Q5832.3 530 5832.3 568Q5832.3 607 5847.8 636.5Q5863.3 666 5891.3 682.5Q5919.3 699 5955.3 699Z")
    static let workingMot = lire("M250 0 22 -703H156L325 -162H280L446 -703H547L713 -162H667L837 -703H971L742 0H641L474 -540H518L352 0ZM1211 10Q1138 10 1079.5 -23.5Q1021 -57 986.5 -114.5Q952 -172 952 -243Q952 -314 986 -370.5Q1020 -427 1079 -460.5Q1138 -494 1210 -494Q1284 -494 1342.5 -460.5Q1401 -427 1435 -370.5Q1469 -314 1469 -243Q1469 -172 1435 -114.5Q1401 -57 1342.5 -23.5Q1284 10 1211 10ZM1210 -112Q1247 -112 1275.5 -128.5Q1304 -145 1319.5 -174.5Q1335 -204 1335 -242Q1335 -280 1319 -309Q1303 -338 1275 -354.5Q1247 -371 1210 -371Q1174 -371 1146 -354.5Q1118 -338 1102 -309Q1086 -280 1086 -242Q1086 -204 1102 -174.5Q1118 -145 1146 -128.5Q1174 -112 1210 -112ZM1553 0V-483H1684V0ZM1684 -267 1633 -301Q1642 -390 1685 -441.5Q1728 -493 1809 -493Q1844 -493 1872 -481.5Q1900 -470 1923 -444L1841 -350Q1830 -362 1814.5 -368Q1799 -374 1779 -374Q1737 -374 1710.5 -347.5Q1684 -321 1684 -267ZM2277 0 2090 -249 2276 -483H2427L2209 -219L2214 -283L2437 0ZM1969 0V-723H2100V0ZM2479 0V-483H2611V0ZM2545 -561Q2513 -561 2492 -582.5Q2471 -604 2471 -636Q2471 -667 2492 -689Q2513 -711 2545 -711Q2578 -711 2598.5 -689Q2619 -667 2619 -636Q2619 -604 2598.5 -582.5Q2578 -561 2545 -561ZM3052 0V-277Q3052 -320 3025 -347Q2998 -374 2955 -374Q2927 -374 2905 -362Q2883 -350 2870.5 -328Q2858 -306 2858 -277L2807 -303Q2807 -360 2831.5 -402.5Q2856 -445 2899.5 -469Q2943 -493 2998 -493Q3051 -493 3093 -466.5Q3135 -440 3159 -397.5Q3183 -355 3183 -306V0ZM2727 0V-483H2858V0ZM3491 214Q3414 214 3355 186.5Q3296 159 3261 109L3344 26Q3372 59 3406.5 76.5Q3441 94 3490 94Q3551 94 3586.5 63Q3622 32 3622 -23V-144L3644 -250L3623 -356V-483H3753V-25Q3753 47 3719.5 100.5Q3686 154 3627 184Q3568 214 3491 214ZM3485 -13Q3420 -13 3368 -44.5Q3316 -76 3286.5 -131Q3257 -186 3257 -254Q3257 -322 3286.5 -376Q3316 -430 3368 -461.5Q3420 -493 3485 -493Q3539 -493 3580.5 -472Q3622 -451 3646 -414.5Q3670 -378 3672 -329V-177Q3670 -129 3645.5 -91.5Q3621 -54 3579.5 -33.5Q3538 -13 3485 -13ZM3511 -132Q3547 -132 3573.5 -147.5Q3600 -163 3615 -190.5Q3630 -218 3630 -253Q3630 -289 3615 -316Q3600 -343 3573.5 -358.5Q3547 -374 3511 -374Q3475 -374 3448 -358.5Q3421 -343 3406 -315.5Q3391 -288 3391 -253Q3391 -219 3406 -191.5Q3421 -164 3448 -148Q3475 -132 3511 -132Z")
    static let carre = lire("M128 0C222 0 256 34 256 128C256 222 222 256 128 256C34 256 0 222 0 128C0 34 34 0 128 0Z")
    static let cadre = lire("M92 4H164C238.8 4 252 17.2 252 92V164C252 238.8 238.8 252 164 252H92C17.2 252 4 238.8 4 164V92C4 17.2 17.2 4 92 4Z")
    static let paupieres = lire("M44 88H104V130L44 118ZM212 88H152V130L212 118Z")

    /// Un tracé SVG écrit en M, L, H, V, Q, C et Z majuscules.
    static func lire(_ d: String) -> Path {
        var p = Path(), ici = CGPoint.zero, lettre: Character = " ", n: [CGFloat] = [], mot = ""
        func point(_ i: Int) -> CGPoint { CGPoint(x: n[i], y: n[i + 1]) }
        func nombre() { if let x = Double(mot) { n.append(CGFloat(x)) }; mot = "" }
        func poser() {
            nombre()
            switch lettre {
            case "M", "L":
                for i in stride(from: 0, to: n.count - 1, by: 2) { ici = point(i); if lettre == "M", i == 0 { p.move(to: ici) } else { p.addLine(to: ici) } }
            case "H": for x in n { ici.x = x; p.addLine(to: ici) }
            case "V": for y in n { ici.y = y; p.addLine(to: ici) }
            case "Q": for i in stride(from: 0, to: n.count - 3, by: 4) { ici = point(i + 2); p.addQuadCurve(to: ici, control: point(i)) }
            case "C": for i in stride(from: 0, to: n.count - 5, by: 6) { ici = point(i + 4); p.addCurve(to: ici, control1: point(i), control2: point(i + 2)) }
            case "Z": p.closeSubpath()
            default: break
            }
            n = []
        }
        for c in d {
            if c.isLetter { poser(); lettre = c } else if c == " " || c == "," { nombre() } else if c == "-", !mot.isEmpty { nombre(); mot = "-" } else { mot.append(c) }
        }
        poser()
        return p
    }
}

/// Dessine le logo à un moment du passage.
private struct Pinceau {
    let p: Double, sombre: Bool

    private typealias T = (Double, Double, Double)
    private static let nuit: T = (11, 16, 38), vif: T = (77, 104, 255), marque: T = (20, 51, 255), blanc: T = (255, 255, 255)
    private func teinte(_ a: T, _ b: T, _ x: Double) -> Color {
        Color(.sRGB, red: (a.0 + (b.0 - a.0) * x) / 255, green: (a.1 + (b.1 - a.1) * x) / 255, blue: (a.2 + (b.2 - a.2) * x) / 255)
    }
    /// L'avancée d'une pièce, qui part à a et arrive à b.
    private func de(_ a: Double, _ b: Double) -> Double { let x = min(max((p - a) / (b - a), 0), 1); return x * x * (3 - 2 * x) }
    private func entre(_ a: Double, _ b: Double, _ x: Double) -> Double { a + (b - a) * x }

    /// Le visage, dans un carré de 256. nu : sans fond ni joues côté Thanks Bob, comme dans le logo du menu.
    func visage(_ g: GraphicsContext, nu: Bool) {
        let c = de(0, 0.45), forme = nu ? Trace.cadre : Trace.carre, encre = nu && !sombre ? Self.marque : Self.blanc
        var fond = g; if nu { fond.opacity = de(0.22, 0.5) }
        let teinteFond = nu ? teinte(Self.nuit, Self.nuit, 1) : teinte(Self.marque, Self.nuit, c)
        fond.fill(forme, with: .color(teinteFond))
        let trait = teinte(encre, Self.vif, c), yeux = de(0.15, 0.6), t = entre(1, 1.13, yeux)
        for x in [74.0, 182] { g.fill(Path(ellipseIn: CGRect(x: x - 20 * t, y: 116 + 16 * yeux - 27 * t, width: 40 * t, height: 54 * t)), with: .color(trait)) }
        if !nu {
            var joues = g; joues.opacity = 1 - de(0, 0.3)
            for x in [44.0, 212] { joues.fill(Path(ellipseIn: CGRect(x: x - 25, y: 152, width: 50, height: 32)), with: .color(teinte((111, 134, 255), (111, 134, 255), 0))) }
        }
        // Les paupières tombent en dernier : c'est là qu'il se concentre.
        let ferme = de(0.62, 0.92)
        if ferme > 0 {
            var haut = g; haut.clip(to: forme); haut.translateBy(x: 0, y: -46 * (1 - ferme)); haut.fill(Trace.paupieres, with: .color(teinteFond))
        }
        let b = de(0.15, 0.6)
        var bouche = Path(); bouche.move(to: CGPoint(x: entre(94, 104, b), y: entre(152, 190, b)))
        bouche.addQuadCurve(to: CGPoint(x: entre(162, 152, b), y: entre(152, 190, b)), control: CGPoint(x: 128, y: entre(196, 190, b)))
        g.stroke(bouche, with: .color(trait), style: StrokeStyle(lineWidth: 16, lineCap: .round))
        let barre = de(0.3, 0.7)
        if barre > 0 {
            var h = g; h.opacity = barre; h.clip(to: forme); h.translateBy(x: 0, y: -40 * (1 - barre))
            let vif = GraphicsContext.Shading.color(teinte(Self.vif, Self.vif, 1))
            h.fill(Path(CGRect(x: 8, y: 59, width: 240, height: nu ? 6 : 7)), with: vif)
            let y = nu ? 38.0 : 40.0, r = nu ? 9.0 : 8.0, premier = nu ? 42.0 : 58.0, pas = nu ? 26.0 : 24.0
            for i in 0..<3 {
                let x = premier + Double(i) * pas; h.fill(Path(ellipseIn: CGRect(x: x - r, y: y - r, width: 2 * r, height: 2 * r)), with: vif)
            }
        }
        var bord = g; bord.opacity = de(0.2, 0.5)
        let e = nu ? 0.976 : 0.955; bord.translateBy(x: 128, y: 128); bord.scaleBy(x: e, y: e); bord.translateBy(x: -128, y: -128)
        bord.stroke(forme, with: .color(teinte(Self.vif, Self.vif, 1)), lineWidth: nu ? 6.2 : 12)
    }

    /// « Thanks » s'efface lettre par lettre, « Working » se tape, « Bob » se pousse. Chaque mot est posé par son repère.
    func mots(_ g: GraphicsContext, menu: Bool) {
        let c = de(0, 0.45), efface = (min(p / 0.33, 1) * 6).rounded(.down) / 6, tape = (min(max((p - 0.36) / 0.54, 0), 1) * 7).rounded(.down) / 7
        let clair: T = menu ? Self.marque : (74, 87, 144), deux = sombre ? Self.blanc : Self.marque, un: T = sombre ? (201, 211, 255) : clair
        let x0 = menu ? 10.0 : -1041
        if efface < 1 { var h = g; h.translateBy(x: x0, y: 0); h.clip(to: Path(CGRect(x: 1030, y: -200, width: 3560 * (1 - efface), height: 1500))); h.fill(Trace.thanks, with: .color(teinte(un, un, 0))) }
        if tape > 0 {
            var h = g; h.translateBy(x: menu ? 985 : 0, y: menu ? 706.2 : 810); if menu { h.scaleBy(x: 0.9094, y: 0.9094) }
            h.clip(to: Path(CGRect(x: 0, y: -1000, width: 3950 * tape, height: 1500))); h.fill(Trace.workingMot, with: .color(teinte(Self.vif, Self.vif, 0)))
        }
        let pousse = de(0.3, 0.68), e = menu ? entre(1, 0.9094, pousse) : 1
        var h = g; h.translateBy(x: (menu ? 548.2 : 570.8) * pousse, y: (menu ? -30.4 : 0) * pousse); h.scaleBy(x: e, y: e); h.translateBy(x: x0, y: 0)
        h.fill(Trace.bob, with: .color(teinte(deux, Self.vif, c)))
    }
}

/// Le logo du menu : le visage et le nom.
struct Enseigne: View {
    @Environment(\.colorScheme) private var theme
    private let duo = Duo.logo

    var body: some View {
        TimelineView(.animation(paused: !duo.bouge)) { temps in
            let p = duo.bouge ? duo.part(temps.date) : duo.working ? 1 : 0
            Canvas { g, taille in
                let e = taille.width / 6237, pinceau = Pinceau(p: p, sombre: theme == .dark), a = p * p * (3 - 2 * p), z = 1 + (0.642 - 1) * a
                var g = g; g.scaleBy(x: e, y: e); g.translateBy(x: 0, y: 40) // le visage et le « g » dépassent un peu
                var tete = g; tete.translateBy(x: 158.4 * a, y: 111.8 * a); tete.scaleBy(x: z, y: z); tete.translateBy(x: -252, y: -230); tete.scaleBy(x: 5.1, y: 5.1)
                pinceau.visage(tete, nu: true)
                pinceau.mots(g, menu: true)
            }
        }
        .aspectRatio(6237 / 965, contentMode: .fit)
        .accessibilityElement().accessibilityLabel(Text(verbatim: duo.working ? "Working Bob" : "Thanks Bob"))
    }
}

/// En haut des réglages : passe de Thanks Bob à Working Bob, et l'inverse.
struct Bascule: View {
    @Binding var working: Bool
    @Environment(\.colorScheme) private var theme
    private let duo = Duo.mode

    var body: some View {
        HStack(spacing: 14) {
            TimelineView(.animation(paused: !duo.bouge)) { temps in
                let pinceau = Pinceau(p: duo.bouge ? duo.part(temps.date) : duo.working ? 1 : 0, sombre: theme == .dark)
                HStack(spacing: 14) {
                    Canvas { g, taille in var g = g; g.scaleBy(x: taille.width / 256, y: taille.width / 256); pinceau.visage(g, nu: false) }.frame(width: 56, height: 56)
                    VStack(alignment: .leading, spacing: 3) {
                        Canvas { g, taille in var g = g; g.scaleBy(x: taille.width / 5760, y: taille.width / 5760); pinceau.mots(g, menu: false) }.frame(width: 172, height: 31)
                        Text(working ? "Thème sombre, pensé pour coder" : "Passer à Working Bob, pour coder").font(.subheadline).foregroundStyle(.secondary)
                    }
                }
                .accessibilityHidden(true)
            }
            Spacer(minLength: 0)
            Toggle("Mode Working Bob", isOn: $working).labelsHidden().toggleStyle(.switch).controlSize(.large)
        }
        .padding(.vertical, 4)
        .contentShape(.rect)
        .onTapGesture { working.toggle() }
    }
}

#if os(macOS)
struct Planche: View {
    var body: some View {
        VStack(spacing: 6) { ForEach(0..<2, id: \.self) { k in HStack(spacing: 20) { ForEach(0..<2, id: \.self) { j in VStack(spacing: 6) { ForEach(0..<7, id: \.self) { i in
            let q = Pinceau(p: Double(k * 7 + i) / 13, sombre: j == 1)
            HStack(spacing: 16) {
                Canvas { g, _ in var g = g; g.scaleBy(x: 200 / 6237, y: 200 / 6237); g.translateBy(x: 0, y: 40); let a = q.p * q.p * (3 - 2 * q.p), z = 1 - 0.358 * a
                    var t = g; t.translateBy(x: 158.4 * a, y: 111.8 * a); t.scaleBy(x: z, y: z); t.translateBy(x: -252, y: -230); t.scaleBy(x: 5.1, y: 5.1); q.visage(t, nu: true); q.mots(g, menu: true) }.frame(width: 200, height: 31)
                Canvas { g, _ in var g = g; g.scaleBy(x: 44.0 / 256, y: 44.0 / 256); q.visage(g, nu: false) }.frame(width: 44, height: 44)
                Canvas { g, _ in var g = g; g.scaleBy(x: 172.0 / 5760, y: 172.0 / 5760); q.mots(g, menu: false) }.frame(width: 172, height: 31)
            }.padding(4).background(j == 1 ? Color(red: 0.03, green: 0.04, blue: 0.09) : .white)
        } } } } } }.padding(20).background(.gray)
    }
}
#endif
