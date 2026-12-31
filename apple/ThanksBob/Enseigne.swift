import SwiftUI

/// Les tracés, les mêmes que sur le web (docs/js/enseigne.js).
private enum Trace {
    static let bob = lire("M4647.3 810V699H4830.3Q4879.3 699 4906.8 669Q4934.3 639 4934.3 598Q4934.3 570 4922.3 547Q4910.3 524 4886.8 510.5Q4863.3 497 4830.3 497H4647.3V387H4815.3Q4857.3 387 4882.8 366Q4908.3 345 4908.3 303Q4908.3 260 4882.8 239Q4857.3 218 4815.3 218H4647.3V107H4831.3Q4901.3 107 4948.8 132.5Q4996.3 158 5020.3 199.5Q5044.3 241 5044.3 290Q5044.3 350 5007.8 393.5Q4971.3 437 4901.3 458L4907.3 414Q4985.3 436 5027.8 486.5Q5070.3 537 5070.3 608Q5070.3 664 5042.8 709.5Q5015.3 755 4962.8 782.5Q4910.3 810 4835.3 810ZM4547.3 810V107H4682.3V810ZM5379.3 820Q5306.3 820 5247.8 786.5Q5189.3 753 5154.8 695.5Q5120.3 638 5120.3 567Q5120.3 496 5154.3 439.5Q5188.3 383 5247.3 349.5Q5306.3 316 5378.3 316Q5452.3 316 5510.8 349.5Q5569.3 383 5603.3 439.5Q5637.3 496 5637.3 567Q5637.3 638 5603.3 695.5Q5569.3 753 5510.8 786.5Q5452.3 820 5379.3 820ZM5378.3 698Q5415.3 698 5443.8 681.5Q5472.3 665 5487.8 635.5Q5503.3 606 5503.3 568Q5503.3 530 5487.3 501Q5471.3 472 5443.3 455.5Q5415.3 439 5378.3 439Q5342.3 439 5314.3 455.5Q5286.3 472 5270.3 501Q5254.3 530 5254.3 568Q5254.3 606 5270.3 635.5Q5286.3 665 5314.3 681.5Q5342.3 698 5378.3 698ZM5977.3 820Q5925.3 820 5883.3 798Q5841.3 776 5816.3 738Q5791.3 700 5789.3 653V481Q5791.3 434 5816.8 396.5Q5842.3 359 5884.3 338Q5926.3 317 5977.3 317Q6044.3 317 6097.3 350Q6150.3 383 6180.8 440Q6211.3 497 6211.3 569Q6211.3 640 6180.8 697Q6150.3 754 6097.3 787Q6044.3 820 5977.3 820ZM5709.3 810V87H5840.3V446L5818.3 562L5839.3 680V810ZM5955.3 699Q5991.3 699 6018.8 682.5Q6046.3 666 6061.8 636.5Q6077.3 607 6077.3 568Q6077.3 530 6061.8 500.5Q6046.3 471 6018.3 454.5Q5990.3 438 5954.3 438Q5918.3 438 5890.8 454.5Q5863.3 471 5847.8 500.5Q5832.3 530 5832.3 568Q5832.3 607 5847.8 636.5Q5863.3 666 5891.3 682.5Q5919.3 699 5955.3 699Z")
    static let workingMot = lire("M250 0 22 -703H156L325 -162H280L446 -703H547L713 -162H667L837 -703H971L742 0H641L474 -540H518L352 0ZM1211 10Q1138 10 1079.5 -23.5Q1021 -57 986.5 -114.5Q952 -172 952 -243Q952 -314 986 -370.5Q1020 -427 1079 -460.5Q1138 -494 1210 -494Q1284 -494 1342.5 -460.5Q1401 -427 1435 -370.5Q1469 -314 1469 -243Q1469 -172 1435 -114.5Q1401 -57 1342.5 -23.5Q1284 10 1211 10ZM1210 -112Q1247 -112 1275.5 -128.5Q1304 -145 1319.5 -174.5Q1335 -204 1335 -242Q1335 -280 1319 -309Q1303 -338 1275 -354.5Q1247 -371 1210 -371Q1174 -371 1146 -354.5Q1118 -338 1102 -309Q1086 -280 1086 -242Q1086 -204 1102 -174.5Q1118 -145 1146 -128.5Q1174 -112 1210 -112ZM1553 0V-483H1684V0ZM1684 -267 1633 -301Q1642 -390 1685 -441.5Q1728 -493 1809 -493Q1844 -493 1872 -481.5Q1900 -470 1923 -444L1841 -350Q1830 -362 1814.5 -368Q1799 -374 1779 -374Q1737 -374 1710.5 -347.5Q1684 -321 1684 -267ZM2277 0 2090 -249 2276 -483H2427L2209 -219L2214 -283L2437 0ZM1969 0V-723H2100V0ZM2479 0V-483H2611V0ZM2545 -561Q2513 -561 2492 -582.5Q2471 -604 2471 -636Q2471 -667 2492 -689Q2513 -711 2545 -711Q2578 -711 2598.5 -689Q2619 -667 2619 -636Q2619 -604 2598.5 -582.5Q2578 -561 2545 -561ZM3052 0V-277Q3052 -320 3025 -347Q2998 -374 2955 -374Q2927 -374 2905 -362Q2883 -350 2870.5 -328Q2858 -306 2858 -277L2807 -303Q2807 -360 2831.5 -402.5Q2856 -445 2899.5 -469Q2943 -493 2998 -493Q3051 -493 3093 -466.5Q3135 -440 3159 -397.5Q3183 -355 3183 -306V0ZM2727 0V-483H2858V0ZM3491 214Q3414 214 3355 186.5Q3296 159 3261 109L3344 26Q3372 59 3406.5 76.5Q3441 94 3490 94Q3551 94 3586.5 63Q3622 32 3622 -23V-144L3644 -250L3623 -356V-483H3753V-25Q3753 47 3719.5 100.5Q3686 154 3627 184Q3568 214 3491 214ZM3485 -13Q3420 -13 3368 -44.5Q3316 -76 3286.5 -131Q3257 -186 3257 -254Q3257 -322 3286.5 -376Q3316 -430 3368 -461.5Q3420 -493 3485 -493Q3539 -493 3580.5 -472Q3622 -451 3646 -414.5Q3670 -378 3672 -329V-177Q3670 -129 3645.5 -91.5Q3621 -54 3579.5 -33.5Q3538 -13 3485 -13ZM3511 -132Q3547 -132 3573.5 -147.5Q3600 -163 3615 -190.5Q3630 -218 3630 -253Q3630 -289 3615 -316Q3600 -343 3573.5 -358.5Q3547 -374 3511 -374Q3475 -374 3448 -358.5Q3421 -343 3406 -315.5Q3391 -288 3391 -253Q3391 -219 3406 -191.5Q3421 -164 3448 -148Q3475 -132 3511 -132Z")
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

/// Le logo du menu : le visage du guerrier et le nom.
struct Enseigne: View {
    @Environment(\.colorScheme) private var theme

    var body: some View {
        Canvas { g, taille in
            let e = taille.width / 6237, bleu = GraphicsContext.Shading.color(theme == .dark ? Color(.sRGB, red: 119 / 255, green: 156 / 255, blue: 245 / 255) : Color(.sRGB, red: 77 / 255, green: 104 / 255, blue: 1)) // plus clair sur fond sombre, comme sur le web
            var g = g; g.scaleBy(x: e, y: e); g.translateBy(x: 0, y: 40) // le visage et le « g » dépassent un peu
            // Le visage, dans un carré de 256. Les paupières sont découpées : le fond se voit à travers.
            var tete = g; tete.translateBy(x: -252, y: -345); tete.scaleBy(x: 5.1, y: 5.1)
            var regard = tete; regard.clip(to: Trace.paupieres, options: .inverse)
            for x in [74.0, 182] { regard.fill(Path(ellipseIn: CGRect(x: x - 22.6, y: 101.49, width: 45.2, height: 61.02)), with: bleu) }
            var bouche = Path(); bouche.move(to: CGPoint(x: 104, y: 190)); bouche.addLine(to: CGPoint(x: 152, y: 190))
            tete.stroke(bouche, with: bleu, style: StrokeStyle(lineWidth: 16, lineCap: .round))
            var mot = g; mot.translateBy(x: 985, y: 706.2); mot.scaleBy(x: 0.9094, y: 0.9094); mot.fill(Trace.workingMot, with: bleu)
            var bob = g; bob.translateBy(x: 548.2, y: -30.4); bob.scaleBy(x: 0.9094, y: 0.9094); bob.translateBy(x: 10, y: 0); bob.fill(Trace.bob, with: bleu)
        }
        .aspectRatio(6237 / 965, contentMode: .fit)
        .accessibilityElement().accessibilityLabel(Text(verbatim: "Working Bob"))
    }
}
