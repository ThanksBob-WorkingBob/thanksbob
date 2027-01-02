import Foundation

// Les flèches d'un flux : elles contournent les éléments, arrivent toujours droit, et chacune a sa place sur le bord (demande du propriétaire : pas de défaut dans les flèches). Des calculs seulement.
// Même travail que docs/js/flux-trace.js, mêmes essais. Tout est compté en carreaux de `carreau` points. Chaque flèche cherche le chemin le moins cher sur la grille : un virage coûte, longer un élément coûte, passer sur une autre flèche coûte beaucoup.

public struct PointFlux: Hashable, Sendable { public var x: Double, y: Double; public init(_ x: Double, _ y: Double) { self.x = x; self.y = y } }
public struct FluxTrace: Sendable {
    public static let carreau = 16.0, large = Double(FluxAgent.large) * 16, haut = Double(FluxAgent.haut) * 16
    public struct Route: Sendable, Identifiable { public var l: FluxAgent.Fleche, p: [PointFlux]; public var id: String { l.id } }
    /// Un tas : le moins cher sort d'abord.
    private struct Tas {
        var c: [Double] = [], s: [Int] = []
        mutating func mets(_ x: Double, _ y: Int) { var i = c.count; c.append(x); s.append(y); while i > 0 { let p = (i - 1) >> 1; if c[p] <= c[i] { break }; c.swapAt(p, i); s.swapAt(p, i); i = p } }
        mutating func ote() -> (Double, Int) {
            let r = (c[0], s[0]), x = c.removeLast(), y = s.removeLast(), n = c.count; guard n > 0 else { return r }; c[0] = x; s[0] = y; var i = 0
            while true { var m = i; let a = 2 * i + 1; if a < n, c[a] < c[m] { m = a }; if a + 1 < n, c[a + 1] < c[m] { m = a + 1 }; if m == i { return r }; c.swapAt(m, i); s.swapAt(m, i); i = m }
        }
    }
    private struct Bout { var x = 0, y = 0, dx = 0, dy = 0 }
    private static let dx = [1, 0, -1, 0], dy = [0, 1, 0, -1], pres = [0, 0.1, 0.3, 5, 90]

    /// Une route par flèche, dans l'ordre du schéma.
    public static func routes(_ d: FluxAgent) -> [Route] {
        guard !d.b.isEmpty else { return [] }; let bw = FluxAgent.large, bh = FluxAgent.haut
        let x0 = d.b.map(\.x).min()! - 9, y0 = d.b.map(\.y).min()! - 9, nx = d.b.map(\.x).max()! + bw + 10 - x0, ny = d.b.map(\.y).max()! + bh + 10 - y0
        var mur = [Int](repeating: 0, count: nx * ny), pris = [Bool](repeating: false, count: nx * ny * 2); func I(_ x: Int, _ y: Int) -> Int { (y - y0) * nx + x - x0 }
        // 4 : l'élément ; 3, 2, 1 : de moins en moins près.
        for b in d.b { for m in 0...3 { for y in (b.y - m)...(b.y + bh + m) { for x in (b.x - m)...(b.x + bw + m) { let q = I(x, y); mur[q] = max(mur[q], 4 - m) } } } }
        // Chaque flèche a sa propre place sur le bord de l'élément : deux pointes ne se superposent jamais.
        struct Cle: Hashable { var b: Int, c: Character }
        var pa = [Bout](repeating: Bout(), count: d.l.count), pb = pa, cotes: [Cle: [(i: Int, fin: Bool, vers: Int)]] = [:]
        for (i, l) in d.l.enumerated() {
            cotes[Cle(b: l.a, c: l.k == .ret ? "h" : l.k == .bou ? "b" : "d"), default: []].append((i, false, l.b)); cotes[Cle(b: l.b, c: l.k == .ret ? "h" : l.k == .bou ? "b" : "g"), default: []].append((i, true, l.a))
        }
        for (k, v) in cotes {
            guard let b = d.bloc(k.b) else { continue }; let hz = k.c == "h" || k.c == "b", n = v.count, L = hz ? bw : bh, ou = { (i: Int) -> (Int, Int) in let z = d.bloc(i); return hz ? (z?.x ?? 0, 0) : (z?.y ?? 0, z?.x ?? 0) }
            let t = v.enumerated().sorted { p, q in let a = ou(p.element.vers), c = ou(q.element.vers); return a == c ? p.offset < q.offset : a < c }.map { $0.element }
            for (i, e) in t.enumerated() {
                let pas: Double = n == 1 ? 0 : n == 2 ? 2 : 1, debut: Double = Double(L) / 2 - Double(n - 1) * pas / 2, ici: Double = debut + Double(i) * pas + 0.5, o = max(1, min(L - 1, Int(ici.rounded(.down))))
                let z = switch k.c { case "d": Bout(x: b.x + bw, y: b.y + o, dx: 1, dy: 0); case "g": Bout(x: b.x, y: b.y + o, dx: -1, dy: 0); case "h": Bout(x: b.x + o, y: b.y, dx: 0, dy: -1); default: Bout(x: b.x + o, y: b.y + bh, dx: 0, dy: 1) }
                if e.fin { pb[e.i] = z } else { pa[e.i] = z }
            }
        }
        // Le départ et l'arrivée de chaque flèche sont réservés d'avance : aucune autre ne passe dessus.
        for e in pa + pb { for i in 0...2 { pris[I(e.x + e.dx * i, e.y + e.dy * i) * 2 + (e.dx != 0 ? 1 : 0)] = true } }
        let rang = { (i: Int) in d.l[i].k == .bou ? 2 : d.l[i].k == .ret ? 1 : 0 }, ordre = d.l.indices.sorted { rang($0) == rang($1) ? $0 < $1 : rang($0) < rang($1) }; var out = [[PointFlux]](repeating: [], count: d.l.count)
        for e in ordre {
            let a = pa[e], b = pb[e], d0 = (0..<4).first { dx[$0] == a.dx && dy[$0] == a.dy } ?? 0, d1 = (0..<4).first { dx[$0] == -b.dx && dy[$0] == -b.dy } ?? 0
            let s0 = I(a.x + a.dx * 2, a.y + a.dy * 2) * 4 + d0, but = I(b.x + b.dx * 2, b.y + b.dy * 2)
            var cout = [Double](repeating: 1e9, count: nx * ny * 4), de = [Int](repeating: -1, count: nx * ny * 4), F = Tas(), fin = -1, best = 1e9; cout[s0] = 0; F.mets(0, s0)
            while !F.c.isEmpty {
                let (c, s) = F.ote(); if c >= best { break }; if c > cout[s] { continue }; let p = s >> 2, sens = s & 3, x = p % nx, y = p / nx
                if p == but, (sens + 2) % 4 != d1 { let t = c + (sens == d1 ? 0 : 7); if t < best { best = t; fin = s } }
                for n in 0..<4 where (n + 2) % 4 != sens {
                    let X = x + dx[n], Y = y + dy[n]; if X <= 0 || Y <= 0 || X >= nx - 1 || Y >= ny - 1 { continue }
                    let q = Y * nx + X, v = n & 1 == 1 ? 0 : 1; var w = c + 1; if n != sens { w += 7 }
                    if q != but { w += pres[mur[q]]; if pris[q * 2 + v] { w += 30 } }; if pris[q * 2 + 1 - v] { w += 1.5 }
                    let t = q * 4 + n; if w < cout[t] - 1e-9 { cout[t] = w; de[t] = s; F.mets(w, t) }
                }
            }
            var P: [(Int, Int)] = []; var s = fin; while s >= 0 { let p = s >> 2; P.append((p % nx + x0, p / nx + y0)); s = de[s] }; P.reverse()
            for i in P.indices.dropFirst() { let v = P[i].0 == P[i - 1].0 ? 0 : 1; for q in [P[i], P[i - 1]] { pris[I(q.0, q.1) * 2 + v] = true } }
            P = [(a.x, a.y)] + P + [(b.x, b.y)]; var R = [P[0]]
            for i in 1..<(P.count - 1) { let u = R[R.count - 1], v = P[i], w = P[i + 1]; if u.0 == v.0 && v.0 == w.0 || u.1 == v.1 && v.1 == w.1 { continue }; R.append(v) }
            R.append(P[P.count - 1]); out[e] = R.map { PointFlux(Double($0.0) * carreau, Double($0.1) * carreau) }
        }
        return zip(d.l, out).map { Route(l: $0, p: $1) }
    }

    public enum Trait: Equatable, Sendable { case va(PointFlux), ligne(PointFlux), courbe(PointFlux, PointFlux) }
    /// Le trait, aux coins arrondis, arrêté à la base de la pointe ; puis les trois coins de la pointe. `courbe` : le coin, puis où elle va.
    public static func trace(_ p: [PointFlux]) -> (trait: [Trait], pointe: [PointFlux]) {
        guard p.count > 1 else { return ([], []) }; let n = p.count - 1, e = p[n], signe = { (v: Double) -> Double in v > 0 ? 1 : v < 0 ? -1 : 0 }, sx = signe(e.x - p[n - 1].x), sy = signe(e.y - p[n - 1].y)
        var q = p; q[n] = PointFlux(e.x - sx * 13, e.y - sy * 13); var d = [Trait.va(q[0])]
        for i in 1..<n {
            let a = q[i - 1], b = q[i], c = q[i + 1], la = max(0.001, hypot(b.x - a.x, b.y - a.y)), lc = max(0.001, hypot(c.x - b.x, c.y - b.y)), r = min(12, la / 2, lc / 2)
            let u = r / la, v = r / lc, entree = PointFlux(b.x - (b.x - a.x) * u, b.y - (b.y - a.y) * u), sortie = PointFlux(b.x + (c.x - b.x) * v, b.y + (c.y - b.y) * v)
            d.append(.ligne(entree)); d.append(.courbe(b, sortie))
        }
        let t = PointFlux(e.x - sx * 3, e.y - sy * 3), ux: Double = t.x - sx * 11 - sy * 6.5, uy: Double = t.y - sy * 11 + sx * 6.5, u = PointFlux(ux, uy)
        return (d + [.ligne(q[n])], [t, u, PointFlux(u.x + sy * 13, u.y - sx * 13)])
    }

    public struct Rect: Hashable, Sendable { public var g: Double, h: Double, d: Double, b: Double; public init(_ c: PointFlux, _ w: Double, _ t: Double) { g = c.x - w / 2; d = c.x + w / 2; h = c.y - t / 2; b = c.y + t / 2 }
        init(_ p: PointFlux, _ q: PointFlux) { g = min(p.x, q.x); d = max(p.x, q.x); h = min(p.y, q.y); b = max(p.y, q.y) }
        func touche(_ r: Rect) -> Bool { let x = d >= r.g && g <= r.d, y = b >= r.h && h <= r.b; return x && y }
    }
    /// Où poser un mot de largeur `w` : sur sa flèche, là où il ne touche ni un élément, ni une autre flèche, ni un autre mot. `prises` : les places déjà données. `rang` : sa flèche.
    public static func place(_ D: FluxAgent, _ R: [Route], _ rang: Int, _ w: Double, _ prises: [Rect], h: Double = 24) -> PointFlux {
        let p = R[rang].p; guard let e = p.last, p.count > 1 else { return PointFlux(0, 0) }
        let autres = R.enumerated().filter { $0.offset != rang }.flatMap { r in zip(r.element.p, r.element.p.dropFirst()).map { ($0, $1) } }
        // Des rectangles plutôt que de longues conditions : le compilateur les lit vite.
        let boites = D.b.map { Rect(PointFlux(Double($0.x) * carreau + large / 2, Double($0.y) * carreau + haut / 2), large + 6, haut + 6) }
        let ici = { (x: Double, y: Double) -> Rect in Rect(PointFlux(x, y), w, h) }
        let net = { (x: Double, y: Double) -> Bool in let z = Rect(PointFlux(x, y), w + 8, h + 8); return autres.allSatisfy { !z.touche(Rect($0.0, $0.1)) } }
        let libre = { (x: Double, y: Double) -> Bool in let z = ici(x, y); return !boites.contains { z.touche($0) } && !prises.contains { z.touche($0) } }
        // Pas sur la pointe ; si rien n'est libre sur la flèche, juste à côté.
        let fin = Rect(e, 32, 32), loin = { (x: Double, y: Double) -> Bool in !ici(x, y).touche(fin) }
        var C: [(x: Double, y: Double, v: Double)] = []
        for i in 1..<p.count {
            let a = p[i - 1], b = p[i], L = hypot(b.x - a.x, b.y - a.y), hz = a.y == b.y, bout: Double = i == 1 || i == p.count - 1 ? 40 : 0
            for t in stride(from: 0, through: L, by: 8) {
                let k: Double = L > 0 ? t / L : 0, part: Double = hz ? 0.5 : 0.35, milieu: Double = abs(t - L / 2) - L * part, demi: Double = hz ? w / 2 : h / 2, serre: Double = min(t, L - t) < demi + 12 ? 60 : 0
                let x: Double = a.x + (b.x - a.x) * k, y: Double = a.y + (b.y - a.y) * k; C.append((x, y, milieu + bout + serre))
            }
        }
        C = C.enumerated().sorted { $0.element.v == $1.element.v ? $0.offset < $1.offset : $0.element.v < $1.element.v }.map { $0.element }
        for c in C where libre(c.x, c.y) && loin(c.x, c.y) && net(c.x, c.y) { return PointFlux(c.x, c.y) }
        for o in [20.0, -20, 36, -36, 52, -52] { for c in C where libre(c.x, c.y + o) && net(c.x, c.y + o) { return PointFlux(c.x, c.y + o) } }
        for c in C { for o in [w / 2 + 6, -w / 2 - 6] where libre(c.x + o, c.y) && net(c.x + o, c.y) { return PointFlux(c.x + o, c.y) } }
        for c in C where libre(c.x, c.y) && loin(c.x, c.y) { return PointFlux(c.x, c.y) }
        for o in [20.0, -20, 36, -36, 60, -60, 90, -90, 130, -130] { for c in C { if libre(c.x, c.y + o) { return PointFlux(c.x, c.y + o) }; if libre(c.x + o * 2, c.y) { return PointFlux(c.x + o * 2, c.y) } } }
        return PointFlux(C[0].x, C[0].y)
    }
}
