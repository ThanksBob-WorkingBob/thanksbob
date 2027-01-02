#if os(macOS)
import AppKit
import Atelier
import SwiftUI

// Le schéma d'un flux : on déplace un élément, on tire une flèche, on ajoute avec « + », on règle en touchant. Même travail que docs/js/page-flux.js.
// Ce qui est permis est dans FluxRegles.swift, le dessin des flèches dans FluxTrace.swift, la marche dans FluxMarche.swift. Tout s'enregistre au fur et à mesure ; « Annuler » revient en arrière.

/// Les flèches et leurs mots, calculés une fois par changement du schéma, pas à chaque mouvement de la souris.
struct DessinFlux {
    struct Mot: Identifiable { var id: String, t: String, x: Double, y: Double, w: Double }
    var routes: [FluxTrace.Route] = [], mots: [Mot] = [], plus: [String: PointFlux] = [:]
}
/// Ce que l'écran d'un flux retient : ce qui est choisi, la vue, les gestes en cours, et de quoi annuler.
@MainActor @Observable final class EcranFlux {
    struct Menu: Equatable { var x: Double, y: Double, fleche: String?, ou: PointFlux? }
    struct Glisse: Equatable { var b: Int, x: Int, y: Int }
    enum Geste { case bloc(Int, Int, Int), tire(Int), fleche(String), toile(Double, Double) }
    var qui: UUID?; var sel = 0; var fleche: String?; var hist: [ReglagesAgent] = []; var menu: Menu?; var neuf = false; var dire = false
    /// La discussion cachée où l'IA dessine.
    var pense: UUID?
    var z = 1.0; var px = 0.0; var py = 0.0; var taille = CGSize.zero; var glisse: Glisse?; var fil: CGPoint?; var survol = 0; var pres: String?
    @ObservationIgnored var geste: Geste?
    @ObservationIgnored var bouge = false
    @ObservationIgnored var champ = ""
    @ObservationIgnored var souris: CGPoint?
    @ObservationIgnored var guet: Any?
    @ObservationIgnored private var memo: (d: FluxAgent, r: Tache.Rythme, v: DessinFlux)?

    func ouvrir(_ id: UUID?) { guard qui != id else { return }; qui = id; choisir(); hist = []; menu = nil; glisse = nil; geste = nil; fil = nil; taille = .zero }
    func choisir(_ b: Int = 0, fleche f: String? = nil) { sel = b; fleche = f; champ = "" }
    func garder(_ r: ReglagesAgent) { hist.append(r); if hist.count > 60 { hist.removeFirst() } }

    func dessin(_ d: FluxAgent, _ r: Tache.Rythme, _ mot: (FluxAgent.Fleche) -> String) -> DessinFlux {
        if let m = memo, m.r == r, m.d == d { return m.v }
        var v = DessinFlux(), prises: [FluxTrace.Rect] = []; v.routes = FluxTrace.routes(d); let police = Police.nsTexte(13)
        for (i, x) in v.routes.enumerated() {
            let t = mot(x.l); if t.isEmpty { continue }; let w = Double((t as NSString).size(withAttributes: [.font: police]).width) * 1.07 + 18, p = FluxTrace.place(d, v.routes, i, w, prises)
            prises.append(FluxTrace.Rect(p, w + 4, 28)); v.mots.append(.init(id: x.id, t: t, x: p.x, y: p.y, w: w))
        }
        for (i, x) in v.routes.enumerated() where x.l.k != .bou { v.plus[x.id] = FluxTrace.place(d, v.routes, i, 24, prises) }
        memo = (d, r, v); return v
    }
    /// Le dernier dessin : les gestes lisent ce qui est à l'écran.
    var vu: DessinFlux { memo?.v ?? DessinFlux() }

    // MARK: La vue
    var large: Double { Double(taille.width) }
    var haut: Double { Double(taille.height) }
    func zoomer(_ f: Double, _ ici: CGPoint? = nil) {
        let x = ici.map { Double($0.x) } ?? large / 2, y = ici.map { Double($0.y) } ?? haut / 2, n = max(0.15, min(1.6, z * f)), k = n / z
        px = x - (x - px) * k; py = y - (y - py) * k; z = n
    }
    func tout(_ d: FluxAgent) {
        guard large > 40, !d.b.isEmpty else { return }; var X: [Double] = [], Y: [Double] = []
        for b in d.b { let x = Double(b.x) * FluxTrace.carreau, y = Double(b.y) * FluxTrace.carreau; X += [x, x + FluxTrace.large]; Y += [y, y + FluxTrace.haut] }
        for r in vu.routes { X += r.p.map(\.x); Y += r.p.map(\.y) }; for m in vu.mots { X += [m.x - m.w / 2, m.x + m.w / 2]; Y += [m.y - 12, m.y + 12] }
        let a = X.min() ?? 0, b = X.max() ?? 1, h = Y.min() ?? 0, k = Y.max() ?? 1, zx: Double = (large - 64) / max(1, b - a), zy: Double = (haut - 110) / max(1, k - h)
        z = max(0.15, min(1.05, zx, zy)); px = (large - (a + b) * z) / 2; py = (haut - 30 - (h + k) * z) / 2
    }
    /// Les réglages s'ouvrent à droite : le schéma garde sa taille, et l'élément choisi reste sous les yeux.
    func suivre(_ d: FluxAgent) {
        guard let b = d.bloc(sel) else { return }; let x = Double(b.x) * FluxTrace.carreau * z + px, y = Double(b.y) * FluxTrace.carreau * z + py
        px += min(0, large - 30 - x - FluxTrace.large * z) + max(0, 30 - x); py += min(0, haut - 30 - y - FluxTrace.haut * z) + max(0, 30 - y)
    }
    /// La molette déplace, le pincement ou Commande agrandit. Vrai : le mouvement est pris.
    func molette(_ v: NSEvent) -> Bool {
        guard let p = souris, menu == nil, v.window?.attachedSheet == nil, v.window?.isSheet != true else { return false }
        if v.type == .magnify { zoomer(1 + Double(v.magnification), p); return true }
        let k = v.hasPreciseScrollingDeltas ? 1.0 : 10.0, x = Double(v.scrollingDeltaX) * k, y = Double(v.scrollingDeltaY) * k
        if v.modifierFlags.contains(.command) || v.modifierFlags.contains(.control) { zoomer(exp(y / 300), p) } else { px += x; py += y }; return true
    }

    // MARK: Ce qui est sous la souris
    func modele(_ p: CGPoint) -> PointFlux { PointFlux((Double(p.x) - px) / z, (Double(p.y) - py) / z) }
    private func cadre(_ b: FluxAgent.Bloc, _ marge: Double = 0) -> CGRect { CGRect(x: Double(b.x) * FluxTrace.carreau, y: Double(b.y) * FluxTrace.carreau, width: FluxTrace.large, height: FluxTrace.haut).insetBy(dx: -marge, dy: -marge) }
    func bloc(_ d: FluxAgent, _ p: CGPoint, marge: Double = 0) -> Int? { let m = modele(p), q = CGPoint(x: m.x, y: m.y); return d.b.last { cadre($0, marge).contains(q) }?.id }
    /// Le rond à droite d'un élément : on en tire une flèche.
    func rond(_ d: FluxAgent, _ p: CGPoint) -> Int? { let m = modele(p); return d.b.last { b in let r = cadre(b); return hypot(m.x - Double(r.maxX), m.y - Double(r.midY)) < 13 && (b.id == survol || b.id == sel) }?.id }
    func flecheSous(_ p: CGPoint) -> String? {
        let m = modele(p); if let w = vu.mots.first(where: { abs($0.x - m.x) < $0.w / 2 && abs($0.y - m.y) < 13 }) { return w.id }
        if let q = vu.plus.first(where: { hypot($0.value.x - m.x, $0.value.y - m.y) < 14 }) { return q.key }
        var mieux: (String, Double)?
        for r in vu.routes { for (a, b) in zip(r.p, r.p.dropFirst()) { let k = Self.ecart(m, a, b); if k < 9, k < mieux?.1 ?? .infinity { mieux = (r.id, k) } } }
        return mieux?.0
    }
    private static func ecart(_ m: PointFlux, _ a: PointFlux, _ b: PointFlux) -> Double { let x = min(max(m.x, min(a.x, b.x)), max(a.x, b.x)), y = min(max(m.y, min(a.y, b.y)), max(a.y, b.y)); return hypot(m.x - x, m.y - y) }
    func passer(_ p: CGPoint?, _ d: FluxAgent) {
        souris = p; guard geste == nil else { return }; let b = p.flatMap { bloc(d, $0, marge: 9) } ?? 0, f = b == 0 ? p.flatMap { flecheSous($0) } : nil; if survol != b { survol = b }; if pres != f { pres = f }
    }
}

// MARK: Ce que la personne change

/// Un flux tout prêt.
struct ExempleFlux { var nom: String, dit: String, rythme: Tache.Rythme, vide = false, flux: FluxAgent }

extension Chantier {
    private var ecranFlux: EcranFlux { vieAgents.flux }
    func fluxNeuf() { ecranFlux.neuf = true }
    func nomAppli(_ id: String) -> String { switch Google(rawValue: id) { case .gmail: "Gmail"; case .gagenda: "Google Agenda"; case .gdrive: "Google Drive"; case nil: serveurs.liste.first { numeroApp($0) == id }?.nom ?? L("Application") } }
    /// Celles que l'IA peut nommer dans un schéma, et si elles sont reliées.
    var applisConnues: [(id: String, n: String, on: Bool)] { let on = applisReliees; var l = on.map { (id: $0, n: nomAppli($0), on: true) }; for g in Google.allCases where !on.contains(g.rawValue) { l.append((g.rawValue, nomAppli(g.rawValue), false)) }; return l }

    private static func exemple(_ n: String, _ d: String, _ r: Tache.Rythme, _ b: [FluxAgent.Bloc], _ l: [(Int, Int, String)], vide: Bool = false) -> ExempleFlux {
        var f = FluxAgent(); f.b = b; for x in l { f.lier(x.0, x.1, t: x.2) }; f.ranger(); return ExempleFlux(nom: n, dit: d, rythme: r, vide: vide, flux: f)
    }
    private static func ag(_ i: Int, _ c: Int, _ n: String, _ s: String) -> FluxAgent.Bloc { var b = FluxAgent.Bloc(id: i, k: .ag, n: n, s: s); b.c = c; return b }
    static var exemplesFlux: [ExempleFlux] {
        let dep = FluxAgent.Bloc(id: 1, k: .dep); var gmail = FluxAgent.Bloc(id: 7, k: .app, n: L("Répond au client"), s: L("Envoie cette réponse à la personne qui a écrit le mail.")); gmail.app = "gmail"
        let clients: [FluxAgent.Bloc] = [dep,
            ag(2, 0, L("Tri"), L("Lis ce mail et dis ce que la personne demande : un problème à régler ou une simple question. Résume sa demande.")),
            ag(3, 1, L("Correcteur"), L("Cherche la cause du problème décrit, et prépare une réponse claire avec la solution. Donne seulement le texte de la réponse, avec son objet.")),
            ag(4, 2, L("Vérificateur"), L("Contrôle cette réponse : juste, polie, complète. Si elle convient, redonne-la mot pour mot, sans rien ajouter.")),
            ag(5, 3, L("Réponses"), L("Réponds à la question de façon courte et polie. Donne seulement le texte de la réponse, avec son objet.")), .init(id: 6, k: .acc, n: L("Votre accord")), gmail]
        let relire: [FluxAgent.Bloc] = [dep, ag(2, 0, L("Relecteur"), L("Relis cette pull request : erreurs, oublis, risques. Donne les points importants, avec le fichier et la ligne.")), ag(3, 2, L("Vérificateur"), L("Vérifie chaque point de cette relecture dans le code. Garde seulement ceux qui sont vrais, et dis pourquoi."))]
        let veille: [FluxAgent.Bloc] = [dep, ag(2, 3, L("Recherche"), L("Cherche les nouvelles importantes de ces dernières 24 heures sur mon métier, avec leurs sources.")), ag(3, 4, L("Résumé"), L("Résume ces nouvelles en cinq points courts, avec le lien de chacune."))]
        return [
            exemple(L("Demandes des clients"), L("Un mail arrive, un agent prépare la réponse, vous validez, elle part."), .mail, clients, [(1, 2, ""), (2, 3, L("Un problème")), (2, 5, L("Une question")), (3, 4, ""), (4, 6, ""), (5, 6, ""), (6, 7, ""), (4, 3, L("Raté")), (7, 1, "")]),
            exemple(L("Relire les pull requests"), L("Une pull request s’ouvre, un agent la relit, un autre contrôle sa relecture."), .pr, relire, [(1, 2, ""), (2, 3, ""), (3, 1, "")]),
            exemple(L("Veille du matin"), L("Chaque matin, un agent cherche, un autre résume."), .semaine, veille, [(1, 2, ""), (2, 3, ""), (3, 1, "")]),
            exemple(L("Nouveau flux"), L("Un départ et un agent, à compléter."), .main, [dep, ag(2, 1, L("Nouvel agent"), "")], [(1, 2, "")], vide: true)]
    }
    /// Un flux neuf est en pause : la personne le met en marche.
    @discardableResult func creerFlux(_ x: ExempleFlux) async -> Tache? { var a = AgentNeuf(); a.nom = x.nom; a.rythme = x.rythme; a.flux = x.flux; guard let t = await poser(a) else { return nil }; feuilleAgent = AgentNeuf(t); return t }

    /// Un changement de la personne : il se retient pour « Annuler ». `cle` : le champ où elle écrit, retenu une seule fois.
    func changerFlux(_ id: UUID, _ cle: String = "", _ f: (inout Tache) -> Void) { guard let t = agent(id) else { return }; if cle.isEmpty || ecranFlux.champ != cle { ecranFlux.garder(t.reglages) }; ecranFlux.champ = cle; modifierTache(id, f) }
    func dessiner(_ id: UUID, _ cle: String = "", _ f: (inout FluxAgent) -> Void) { changerFlux(id, cle) { t in var x = t.flux ?? FluxAgent(); f(&x); t.flux = x } }
    /// Le départ change : ce qui est arrivé avant ne compte pas.
    func departFlux(_ id: UUID, _ cle: String = "", _ f: (inout Tache) -> Void) { changerFlux(id, cle) { f(&$0); Self.departNeuf(&$0) }; vieAgents.prLe = .distantPast; vieAgents.mailLe = .distantPast }
    private static func departNeuf(_ t: inout Tache) { if t.rythme == .mail, t.boite == nil { t.boite = "gmail" }; t.surveiller(neuf: true); t.prochain = t.suivant(apres: Date()); if t.rythme == .main { t.active = false } }
    func annulerFlux(_ id: UUID) {
        guard let r = ecranFlux.hist.popLast() else { return }; ecranFlux.choisir()
        modifierTache(id) { t in
            let avant = t.reglages; t.nom = r.nom; t.flux = r.flux; t.projet = r.projet; t.copie = r.copie; t.rythme = r.rythme; t.heure = r.heure; t.minute = r.minute; t.jour = r.jour; t.toutes = r.toutes; t.depot = r.depot; t.boite = r.boite; t.mots = r.mots
            let k: Set<ReglagesAgent.Champ> = [.rythme, .heure, .jour, .toutes, .depot, .boite, .mots]; if ReglagesAgent.differe(avant, r).contains(where: { k.contains($0) }) { Self.departNeuf(&t) }
        }
    }
    func retirerDuFlux(_ id: UUID) {
        let e = ecranFlux, f = e.fleche, s = e.sel; guard f != nil || (agent(id)?.flux?.bloc(s).map { $0.k != .dep } ?? false) else { return }
        dessiner(id) { d in if let f { d.l.removeAll { $0.id == f } } else { d.retirer(s) } }; e.choisir()
    }
    /// Un élément neuf : au milieu de la flèche touchée, ou au centre de ce qui se voit.
    func ajouterAuFlux(_ id: UUID, _ neuf: FluxAgent.Bloc) {
        let e = ecranFlux, m = e.menu; e.menu = nil; guard let d0 = agent(id)?.flux, d0.b.count < FluxAgent.maxBlocs else { annonce = L("Ce flux a déjà \(String(FluxAgent.maxBlocs)) éléments, le plus possible."); return }
        let i = (d0.b.map(\.id).max() ?? 0) + 1, pas0 = FluxAgent.large + 6, milieu = e.modele(CGPoint(x: e.large / 2, y: e.haut / 2))
        dessiner(id) { d in
            var b = neuf; b.id = i; if b.k == .ag, b.c == nil { b.c = i % FluxAgent.couleurs.count }; let coin = { (p: PointFlux) -> (Int, Int) in (Int(((p.x - FluxTrace.large / 2) / FluxTrace.carreau).rounded()), Int(((p.y - FluxTrace.haut / 2) / FluxTrace.carreau).rounded())) }
            guard let l = d.l.first(where: { $0.id == m?.fleche }), let A = d.bloc(l.a), let C = d.bloc(l.b) else { (b.x, b.y) = coin(milieu); d.b.append(b); d.placer(i); return }
            (b.x, b.y) = coin(m?.ou ?? milieu); let ecart = C.x - A.x
            if l.k == nil, ecart > 0, ecart < 2 * pas0 { let x = C.x; for j in d.b.indices where d.b[j].x >= x { d.b[j].x += 2 * pas0 - ecart }; b.x = A.x + pas0; b.y = abs(A.y - C.y) > 2 ? C.y : A.y }
            d.b.append(b); d.placer(i); d.l.removeAll { $0.id == l.id }; d.lier(l.a, i, t: l.t ?? "", n: l.n, retour: l.k == .ret); d.lier(i, l.b, n: l.n, retour: l.k == .ret)
        }
        e.choisir(i); if let d = agent(id)?.flux { e.suivre(d) }
    }
    /// L'IA rend un schéma entier ; la personne le voit, et « Annuler » remet l'ancien.
    func direFlux(_ id: UUID, _ texte: String) {
        let e = ecranFlux; guard let t = agent(id), e.pense == nil else { return }; guard !ias.isEmpty else { relier = .anthropic; return }
        let l = applisConnues, dit = texte + "\n\n[Working Bob: change this flow as the person asks above, and answer with the whole new flow as one ```json block: {\"nom\":…,\"depart\":…,\"b\":[…],\"l\":[…]}. Keep the ids of what stays. " + FluxAgent.consigne + "]\n\n" + FluxAgent.enJson(t.reglages, l)
        var f = Fil(projet: t.projet); f.nom = t.titre; f.mode = .question; f.messages = [MessageCode(deMoi: true, texte: dit)]; e.pense = f.id
        essayer(f, dit) { [weak self] g in
            e.pense = nil; guard let self, let t = self.agent(id), g?.coupee == nil else { return }
            guard let g, g.panne != true, let y = FluxAgent.lireFlux(g.texte, l.map(\.id)) else { self.annonce = g?.panne == true ? g?.texte : L("Bob n’a pas su faire ce changement. Dites-le autrement."); return }
            var x = y.fx; let vieux = t.flux ?? FluxAgent(), sans = self.projet(t.projet)?.sans == true
            for i in x.b.indices { if let a = vieux.bloc(x.b[i].id), a.k == x.b[i].k, x.b[i].ia == nil { x.b[i].ia = a.ia }; if sans { x.b[i].e = nil } }
            let d = y.dep, neuf = x, h = { (t: inout Tache) -> Void in t.flux = neuf; if !y.n.isEmpty { t.nom = y.n }; if let q = d.q { t.rythme = q }; if let v = d.heure { t.heure = v }; if let v = d.minute { t.minute = v }; if let v = d.j { t.jour = v }; if let v = d.x { t.toutes = v }; if d.mb == "gmail" { t.boite = d.mb }; if let v = d.mf { t.mots = v.isEmpty ? nil : v } }
            var essai = t; h(&essai); let k = ReglagesAgent.differe(t.reglages, essai.reglages).contains { $0 != .nom && $0 != .flux }; if k { self.departFlux(id, h) } else { self.changerFlux(id, "", h) }
            e.choisir(); if e.qui == id { _ = self.dessinDe(essai); e.tout(neuf) }; self.annonce = L("Flux modifié"); self.defaire = { [weak self] in self?.annulerFlux(id) }
        }
    }

    // MARK: Les mots du schéma
    func nomBloc(_ b: FluxAgent.Bloc, _ t: Tache) -> String {
        if b.k == .dep { return switch t.rythme { case .mail: L("Un mail arrive"); case .pr: L("Une pull request s’ouvre"); default: Self.rythme(t) } }; if !b.n.isEmpty { return b.n }
        return switch b.k { case .app: b.app.map(nomAppli) ?? L("Application"); case .acc: L("Votre accord"); case .att: L("Attendre"); default: L("Agent") }
    }
    func sousBloc(_ b: FluxAgent.Bloc, _ t: Tache) -> String {
        switch b.k {
        case .dep: return L("Départ") + (t.rythme == .mail ? " · " + nomAppli(t.boite ?? "gmail") : t.rythme == .pr ? t.depot.map { " · " + $0 } ?? "" : "")
        case .att: let m = b.mn ?? 60; return Self.durees.first { $0.0 == m }?.1 ?? L("\(String(m)) min")
        case .acc: return b.s.isEmpty ? L("Vous relisez, vous validez") : b.s
        case .app: return b.s.isEmpty ? L("Dites quoi faire") : b.s
        case .ag: return b.s.isEmpty ? L("Dites ce qu’il fait") : b.s
        }
    }
    static var durees: [(Int, String)] { [(15, L("15 minutes")), (60, L("1 heure")), (180, L("3 heures")), (1440, L("1 jour")), (4320, L("3 jours")), (10080, L("7 jours"))] }
    func motFleche(_ l: FluxAgent.Fleche, _ t: Tache) -> String {
        if l.k == .bou { return switch t.rythme { case .main: L("Puis il attend que vous le relanciez"); case .mail: L("Puis il attend le mail suivant et recommence"); case .pr: L("Puis il attend la pull request suivante et recommence"); default: L("Puis il attend le prochain départ et recommence") } }
        guard l.k == .ret else { return l.t ?? "" }; let cas = l.t ?? L("Raté"), ou = t.flux?.bloc(l.b).map { nomBloc($0, t) } ?? "", n = String(l.n ?? FluxAgent.retours)
        return L("\(cas) : retourne à « \(ou) », \(n) fois au plus")
    }
    /// Pendant qu'un élément se déplace, le schéma le montre déjà à sa place.
    func dessinDe(_ t: Tache) -> (d: FluxAgent, v: DessinFlux) { var d = t.flux ?? FluxAgent(); if let g = ecranFlux.glisse { d.toucher(g.b) { $0.x = g.x; $0.y = g.y } }; return (d, ecranFlux.dessin(d, t.rythme) { motFleche($0, t) }) }
    func manqueDit(_ x: (b: Int, q: FluxAgent.Manque, app: String?), _ t: Tache) -> String {
        let n = t.flux?.bloc(x.b).map { nomBloc($0, t) } ?? "", a = x.app.map { nomAppli($0) } ?? ""
        return switch x.q { case .suite: L("Reliez le départ à un premier élément."); case .seul: L("« \(n) » n’est relié à rien avant lui."); case .role: L("Dites ce que fait « \(n) »."); case .app: L("Choisissez l’application de « \(n) »."); case .quoi: L("Dites quoi faire dans « \(n) »."); case .depot: L("Choisissez le dépôt à surveiller."); case .relier: L("\(a) n’est pas encore relié.") }
    }
    func relierAppli() { partieOutils = .mcp; page = .outils }
}

// MARK: La page


struct PageFlux: View {
    @Environment(Chantier.self) private var c
    let a: AgentNeuf
    var body: some View { if let t = c.agent(a.tache), t.flux != nil { PageFluxOuverte(t: t) } else { Color.clear.onAppear { c.ouvrirAgents() } } }
}
private struct PageFluxOuverte: View {
    @Environment(Chantier.self) private var c
    let t: Tache
    private var e: EcranFlux { c.vieAgents.flux }
    private var vif: Fil? { c.donnees.fils.last { $0.lan?.fx != nil && $0.lan?.ag == t.id && $0.lan?.vivant == true } }
    var body: some View {
        let schema = c.vueAgents.onglet != .lancements
        VStack(alignment: .leading, spacing: 12) {
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 8) { titre; Spacer(minLength: 12); if schema { boutons } }
                VStack(alignment: .leading, spacing: 10) { titre; if schema { Lignes(aGauche: true) { boutons } } }
            }
            OngletsAgent(l: [(.reglages, L("Schéma")), (.lancements, L("Lancements"))])
            if schema { Bandeau(t: t); HStack(alignment: .top, spacing: 14) { ToileFlux(t: t, vif: vif); PanneauFlux(t: t) } } else { ScrollView { VStack(alignment: .leading, spacing: 14) { LancementsVue(t: t) }.frame(maxWidth: 980, alignment: .leading).frame(maxWidth: .infinity) } }
        }
        .font(.wb(size: 13.5)).padding(28).padding(.top, 20)
        .sheet(isPresented: Binding { e.dire } set: { e.dire = $0 }) { DireFluxVue(t: t) }
    }
    private var titre: some View {
        VStack(alignment: .leading, spacing: 8) {
            Button { c.ouvrirAgents() } label: { Label(L("Agents"), systemImage: "chevron.left").font(.wb(size: 13)).foregroundStyle(Palette.doux).contentShape(.rect) }.buttonStyle(.plain)
            HStack(spacing: 12) { Text(t.titre).font(.title.bold()).lineLimit(1).accessibilityAddTraits(.isHeader); etat }
        }
    }
    @ViewBuilder private var etat: some View {
        if let l = vif?.lan { let x = DitAgent.etat(l.e); EtatAgent(teinte: x.teinte, dit: x.dit) } else if t.rythme != .main { EtatAgent(teinte: t.active ? "vert" : "gris", dit: t.active ? L("En marche") : L("En pause")) }
    }
    @ViewBuilder private var boutons: some View {
        Button(L("Annuler")) { c.annulerFlux(t.id) }.buttonStyle(Second()).disabled(e.hist.isEmpty)
        Button(L("Ranger")) { c.dessiner(t.id) { $0.ranger() }; if let x = c.agent(t.id) { e.tout(c.dessinDe(x).d) } }.buttonStyle(Second())
        Button(e.pense == nil ? L("Modifier en le disant") : L("Bob modifie le flux…")) { e.dire = true }.buttonStyle(Second()).disabled(e.pense != nil)
        if let f = vif { Button(L("Arrêter")) { c.arreter(f.id) }.buttonStyle(Second()) } else { Button(L("Lancer")) { c.lancerTache(t) }.buttonStyle(Second()) }
        if t.rythme != .main { Button(t.active ? L("Pause") : L("Mettre en marche")) { c.marcheAgent(t, !t.active) }.buttonStyle(Second()) }
        Button(L("Ajouter")) { e.menu = e.menu == nil ? .init(x: max(8, e.large - 246), y: 10) : nil }.buttonStyle(Premier())
    }
}
/// Ce qui manque encore pour partir.
private struct Bandeau: View {
    @Environment(Chantier.self) private var c
    let t: Tache
    var body: some View {
        let l = c.manquesFlux(t.reglages)
        if let x = l.first {
            HStack(spacing: 10) {
                Circle().fill(SigneVue.teinte("orange")).frame(width: 9, height: 9).accessibilityHidden(true)
                Text(c.manqueDit(x, t) + (l.count > 2 ? " " + L("Et \(String(l.count - 1)) autres points.") : l.count == 2 ? " " + L("Et un autre point.") : "")).fixedSize(horizontal: false, vertical: true); Spacer(minLength: 8)
                if x.q == .relier { Button(L("Relier")) { c.relierAppli() }.buttonStyle(Second()) } else { Button(L("Voir")) { c.vieAgents.flux.choisir(x.b); if let d = t.flux { c.vieAgents.flux.suivre(d) } }.buttonStyle(Second()) }
            }
            .padding(.leading, 14).padding(8).background(SigneVue.teinte("orange").opacity(0.16), in: .rect(cornerRadius: 12, style: .continuous))
        }
    }
}

// MARK: Le schéma

private enum Encre {
    static func fleche(_ k: FluxAgent.Sorte?) -> Color { let c = Palette.t.clair; return switch k { case .ret: Palette.couleur(c ? 0xb06a00 : 0xf5a524); case .bou: Palette.couleur(c ? 0x1433ff : 0x7d8fff); case nil: Palette.doux } }
}
private extension Path {
    init(flux t: [FluxTrace.Trait]) { self.init(); for x in t { switch x { case .va(let p): move(to: CGPoint(x: p.x, y: p.y)); case .ligne(let p): addLine(to: CGPoint(x: p.x, y: p.y)); case .courbe(let k, let p): addQuadCurve(to: CGPoint(x: p.x, y: p.y), control: CGPoint(x: k.x, y: k.y)) } } }
    init(pointe l: [PointFlux]) { self.init(); addLines(l.map { CGPoint(x: $0.x, y: $0.y) }); closeSubpath() }
}
/// Le carré de couleur d'un élément.
struct SigneBloc: View {
    let b: FluxAgent.Bloc, t: Tache
    private var image: String? {
        switch b.k { case .dep: t.rythme == .mail ? "envelope.fill" : t.rythme == .pr ? "arrow.triangle.pull" : t.rythme == .main ? "play.fill" : "clock"; case .app: switch b.app.flatMap(Google.init(rawValue:)) { case .gmail: "envelope.fill"; case .gagenda: "calendar"; case .gdrive: "folder.fill"; case nil: b.app == nil ? "questionmark" : "app.connected.to.app.below.fill" }; default: nil }
    }
    private var fond: Color { switch b.k { case .ag: Self.couleur(b.c ?? 0); case .acc: Palette.couleur(0x8a5a0b); default: Palette.couleur(0x4a4a48) } }
    static func couleur(_ i: Int) -> Color { let l = FluxAgent.couleurs; return Palette.couleur(UInt32(l[l.indices.contains(i) ? i : 0], radix: 16) ?? 0) }
    var body: some View {
        RoundedRectangle(cornerRadius: 9, style: .continuous).fill(fond).frame(width: 32, height: 32).overlay {
            if let image { Image(systemName: image).font(.system(size: 14, weight: .semibold)) } else { Text(b.k == .acc ? "!" : b.k == .att ? "…" : b.n.prefix(1).uppercased()).font(.system(size: 15, weight: .bold)) }
        }
        .foregroundStyle(.white).accessibilityHidden(true)
    }
}
/// Le nom d'un élément qui travaille : une lueur passe dans ses lettres.
private struct NomVif: View {
    let t: String
    @Environment(\.accessibilityReduceMotion) private var calme
    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 24, paused: calme)) { d in
            let k = calme ? 0.5 : d.date.timeIntervalSinceReferenceDate.truncatingRemainder(dividingBy: 1.8) / 1.8 * 2 - 0.5
            Text(t).foregroundStyle(LinearGradient(colors: [Palette.encre, SigneVue.teinte("violet"), Palette.encre], startPoint: .init(x: k - 0.5, y: 0), endPoint: .init(x: k + 0.5, y: 0)))
        }
    }
}
private struct BlocVue: View {
    let b: FluxAgent.Bloc, t: Tache, nom: String, sous: String, choisi: Bool, survol: Bool, manque: Bool, vif: String?
    var body: some View {
        VStack(alignment: .leading, spacing: 7) {
            HStack(spacing: 10) { SigneBloc(b: b, t: t); Group { if vif == "cours" { NomVif(t: nom) } else { Text(nom).foregroundStyle(Palette.encre) } }.font(.wb(size: 14, weight: .semibold)).lineLimit(2).minimumScaleFactor(0.85); Spacer(minLength: 0) }
            Text(sous).font(.wb(size: 12)).foregroundStyle(Palette.doux).lineLimit(1)
        }
        .padding(.horizontal, 14).frame(width: FluxTrace.large, height: FluxTrace.haut)
        .background { RoundedRectangle(cornerRadius: 14, style: .continuous).fill(choisi ? Palette.choisi : survol ? Palette.survol : Palette.champ); if b.k == .acc { RoundedRectangle(cornerRadius: 14, style: .continuous).fill(SigneVue.teinte("orange").opacity(0.16)) } }
        .overlay(alignment: .topTrailing) { if manque || vif == "attend" { Circle().fill(SigneVue.teinte("orange")).frame(width: 9, height: 9).padding(12) } }
        .overlay(alignment: .trailing) { if choisi || survol { Circle().fill(Encre.fleche(.bou)).frame(width: 18, height: 18).offset(x: 9) } }
    }
}
private struct SchemaFlux: View {
    @Environment(Chantier.self) private var c
    let t: Tache, d: FluxAgent, v: DessinFlux, vif: [String: String]
    private var e: EcranFlux { c.vieAgents.flux }
    var body: some View {
        let mq = Set(c.manquesFlux(t.reglages).map(\.b))
        ZStack(alignment: .topLeading) {
            Color.clear.frame(width: 1, height: 1)
            ForEach(v.routes) { r in
                let x = FluxTrace.trace(r.p), ici = e.fleche == r.id
                Path(flux: x.trait).stroke(Encre.fleche(r.l.k), style: StrokeStyle(lineWidth: ici ? 3.5 : e.pres == r.id ? 2.6 : 2, lineCap: .round, lineJoin: .round)).accessibilityHidden(true); Path(pointe: x.pointe).fill(Encre.fleche(r.l.k)).accessibilityHidden(true)
            }
            ForEach(d.b) { b in
                let nom = c.nomBloc(b, t), sous = c.sousBloc(b, t)
                BlocVue(b: b, t: t, nom: c.voile(nom), sous: c.voile(sous), choisi: e.sel == b.id, survol: e.survol == b.id, manque: mq.contains(b.id), vif: vif[String(b.id)])
                    .offset(x: Double(b.x) * FluxTrace.carreau, y: Double(b.y) * FluxTrace.carreau)
                    .accessibilityElement(children: .ignore).accessibilityLabel(nom + ", " + sous).accessibilityAddTraits(e.sel == b.id ? [.isButton, .isSelected] : .isButton).accessibilityAction { e.choisir(b.id) }
            }
            ForEach(v.mots) { m in
                let k = v.routes.first { $0.id == m.id }?.l.k
                Text(c.voile(m.t)).font(.wb(size: 13, weight: .semibold)).lineLimit(1).foregroundStyle(k == nil ? Palette.encre.opacity(0.8) : Encre.fleche(k)).frame(width: m.w, height: 22).background(e.fleche == m.id ? Palette.choisi : Palette.nuit, in: .rect(cornerRadius: 7, style: .continuous)).offset(x: m.x - m.w / 2, y: m.y - 11)
                    .accessibilityAddTraits(.isButton).accessibilityAction { e.choisir(fleche: m.id) }
            }
        }
    }
}
private struct ToileFlux: View {
    @Environment(Chantier.self) private var c
    let t: Tache, vif: Fil?
    @FocusState private var foyer: Bool
    private var e: EcranFlux { c.vieAgents.flux }
    var body: some View {
        let x = c.dessinDe(t)
        ZStack(alignment: .topLeading) {
            fond
            SchemaFlux(t: t, d: x.d, v: x.v, vif: vif?.lan?.fx?.vif ?? [:]).scaleEffect(e.z, anchor: .topLeading).offset(x: e.px, y: e.py).allowsHitTesting(false)
            if let p = e.fil, case .tire(let i)? = e.geste, let b = x.d.bloc(i) { Path { q in q.move(to: CGPoint(x: (Double(b.x) * FluxTrace.carreau + FluxTrace.large) * e.z + e.px, y: (Double(b.y) * FluxTrace.carreau + FluxTrace.haut / 2) * e.z + e.py)); q.addLine(to: p) }.stroke(Encre.fleche(.bou), style: StrokeStyle(lineWidth: 2, lineCap: .round, dash: [6, 6])).allowsHitTesting(false) }
            plus(x.v); if let m = e.menu { MenuFlux(t: t).offset(x: m.x, y: m.y) }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading).contentShape(.rect)
        .gesture(DragGesture(minimumDistance: 0).onChanged { bouger($0, x.d) }.onEnded { lacher($0) })
        .onContinuousHover { p in switch p { case .active(let q): e.passer(q, x.d); case .ended: e.passer(nil, x.d) } }
        .overlay(alignment: .bottomLeading) { zoom(x.d).padding(14) }
        .clipShape(.rect(cornerRadius: 18, style: .continuous))
        .focusable().focusEffectDisabled().focused($foyer).onKeyPress(phases: .down) { touche($0) }
        .onGeometryChange(for: CGSize.self) { $0.size } action: { cadrer($0) }
        .onAppear { e.ouvrir(t.id); if e.guet == nil { let k = c.vieAgents.flux; k.guet = NSEvent.addLocalMonitorForEvents(matching: [.scrollWheel, .magnify]) { v in MainActor.assumeIsolated { k.molette(v) } ? nil : v } } }
        .onDisappear { if let g = e.guet { NSEvent.removeMonitor(g); e.guet = nil }; e.souris = nil; e.geste = nil; e.glisse = nil; e.fil = nil }
        .accessibilityElement(children: .contain).accessibilityLabel(L("Schéma du flux"))
    }
    /// Des points réguliers, toujours assez espacés pour rester légers.
    private var fond: some View {
        let z = e.z, px = e.px, py = e.py, teinte = Palette.encre.opacity(0.12)
        return Palette.nuit.overlay {
            Canvas { g, s in
                var pas = FluxTrace.carreau * 2 * z; while pas < 16 { pas *= 2 }; var p = Path(); var x = px.truncatingRemainder(dividingBy: pas)
                let w = Double(s.width), h = Double(s.height); while x < w { var y = py.truncatingRemainder(dividingBy: pas); while y < h { p.addEllipse(in: CGRect(x: x - 1, y: y - 1, width: 2, height: 2)); y += pas }; x += pas }
                g.fill(p, with: .color(teinte))
            }
        }
        .accessibilityHidden(true)
    }
    private func plus(_ v: DessinFlux) -> some View {
        ForEach(v.routes) { r in
            if let p = v.plus[r.id] {
                let x = p.x * e.z + e.px, y = p.y * e.z + e.py
                Button { e.menu = .init(x: max(8, min(x + 18, e.large - 246)), y: max(8, min(y - 12, e.haut - 400)), fleche: r.id, ou: p) } label: { Image(systemName: "plus").font(.system(size: 11, weight: .bold)).foregroundStyle(.white).frame(width: 24, height: 24).background(Encre.fleche(.bou), in: .circle).contentShape(.circle) }
                    .buttonStyle(.plain).opacity(e.pres == r.id ? 1 : 0.011).offset(x: x - 12, y: y - 12).accessibilityLabel(L("Ajouter un élément ici"))
            }
        }
    }
    private func zoom(_ d: FluxAgent) -> some View {
        HStack(spacing: 2) {
            Bouton("minus", L("Réduire")) { e.zoomer(1 / 1.2) }; Text(verbatim: "\(Int((e.z * 100).rounded())) %").foregroundStyle(Palette.doux).monospacedDigit().frame(width: 48); Bouton("plus", L("Agrandir")) { e.zoomer(1.2) }
            Button { e.tout(d) } label: { Text(L("Tout voir")).fontWeight(.semibold).padding(.horizontal, 10).frame(height: 30).contentShape(.rect) }.buttonStyle(.plain)
        }
        .padding(4).verre(14)
    }
    /// Le panneau s'ouvre ou la fenêtre change : tout reste visible.
    private func cadrer(_ s: CGSize) { e.ouvrir(t.id); let d = c.dessinDe(t).d; e.taille = s; if e.sel != 0 || e.fleche != nil { e.suivre(d) } else { e.tout(d) } }

    // MARK: Les gestes
    private func bouger(_ v: DragGesture.Value, _ d: FluxAgent) {
        if e.geste == nil {
            e.menu = nil; e.bouge = false; foyer = true; let p = v.startLocation
            if let i = e.rond(d, p) { e.geste = .tire(i) } else if let i = e.bloc(d, p), let b = d.bloc(i) { e.geste = .bloc(i, b.x, b.y) } else if let f = e.flecheSous(p) { e.geste = .fleche(f) } else { e.geste = .toile(e.px, e.py) }
        }
        let dx = Double(v.translation.width), dy = Double(v.translation.height); if !e.bouge, hypot(dx, dy) < 5 { return }; e.bouge = true
        switch e.geste {
        case .tire: e.fil = v.location
        case .bloc(let i, let x0, let y0): let pas = e.z * FluxTrace.carreau, g = EcranFlux.Glisse(b: i, x: x0 + Int((dx / pas).rounded()), y: y0 + Int((dy / pas).rounded())); if e.glisse != g { e.glisse = g }
        case .toile(let x, let y): e.px = x + dx; e.py = y + dy
        default: break
        }
    }
    private func lacher(_ v: DragGesture.Value) {
        let g = e.geste, bouge = e.bouge, pose = e.glisse; e.geste = nil; e.bouge = false; e.fil = nil; e.glisse = nil; guard let d = c.agent(t.id)?.flux else { return }
        switch g {
        case .tire(let i) where bouge:
            guard let b = e.bloc(d, v.location, marge: 20), b != i else { return }; var essai = d; guard let l = essai.lier(i, b) else { return }; c.dessiner(t.id) { $0 = essai }; e.choisir(fleche: l.id)
        case .bloc(let i, _, _) where bouge: if let pose { c.dessiner(t.id) { $0.toucher(i) { $0.x = pose.x; $0.y = pose.y }; $0.placer(i) } }
        case .bloc(let i, _, _), .tire(let i): e.choisir(i)
        case .fleche(let f) where !bouge: e.choisir(fleche: f)
        case .toile where !bouge: e.choisir()
        default: break
        }
    }
    private func touche(_ p: KeyPress) -> KeyPress.Result {
        if p.modifiers.contains(.command) { guard p.characters.lowercased() == "z", !p.modifiers.contains(.shift), !e.hist.isEmpty else { return .ignored }; c.annulerFlux(t.id); return .handled }
        switch p.key {
        case .escape: guard e.sel != 0 || e.fleche != nil || e.menu != nil else { return .ignored }; e.choisir(); e.menu = nil; return .handled
        case .delete, .deleteForward: guard e.sel != 0 || e.fleche != nil else { return .ignored }; c.retirerDuFlux(t.id); return .handled
        case .leftArrow: return pousser(-1, 0)
        case .rightArrow: return pousser(1, 0)
        case .upArrow: return pousser(0, -1)
        case .downArrow: return pousser(0, 1)
        default: return .ignored
        }
    }
    private func pousser(_ x: Int, _ y: Int) -> KeyPress.Result { let s = e.sel; guard s != 0 else { return .ignored }; c.dessiner(t.id) { $0.toucher(s) { $0.x += x; $0.y += y } }; return .handled }
}
/// Ce qui s'ajoute : un agent, une application, un accord, une attente.
private struct MenuFlux: View {
    @Environment(Chantier.self) private var c
    let t: Tache
    private static func neuf(_ k: FluxAgent.Genre, _ n: String, _ s: String = "", c: Int? = nil, app: String? = nil, mn: Int? = nil) -> FluxAgent.Bloc { var b = FluxAgent.Bloc(id: 0, k: k, n: n, s: s); b.c = c; b.app = app; b.mn = mn; return b }
    var body: some View {
        let l = Array(c.applisReliees.prefix(7))
        ScrollView {
            VStack(alignment: .leading, spacing: 2) {
                titre(L("Un agent")); rang(Self.neuf(.ag, L("Nouvel agent")), L("Nouvel agent"))
                rang(Self.neuf(.ag, L("Vérificateur"), L("Contrôle ce résultat. S’il convient, redonne-le mot pour mot ; sinon, dis ce qui ne va pas."), c: 2), L("Vérificateur"))
                titre(L("Une application")); ForEach(l, id: \.self) { a in rang(Self.neuf(.app, c.nomAppli(a), app: a), c.nomAppli(a)) }; rang(Self.neuf(.app, ""), l.isEmpty ? L("À choisir") : L("Une autre"))
                titre(L("Autre")); rang(Self.neuf(.acc, L("Votre accord")), L("Votre accord")); rang(Self.neuf(.att, L("Attendre"), mn: 60), L("Attendre"))
            }
            .padding(8)
        }
        .frame(width: 236).frame(maxHeight: max(160, min(430, c.vieAgents.flux.haut - 20))).fixedSize(horizontal: false, vertical: true).verre(16)
    }
    private func titre(_ t: String) -> some View { Text(t).font(.wb(size: 11.5)).foregroundStyle(Palette.doux).padding(.horizontal, 8).padding(.top, 6) }
    private func rang(_ b: FluxAgent.Bloc, _ n: String) -> some View {
        Button { c.ajouterAuFlux(t.id, b) } label: { HStack(spacing: 10) { SigneBloc(b: b, t: t).scaleEffect(0.8).frame(width: 26, height: 26); Text(n).lineLimit(1); Spacer(minLength: 0) }.padding(.horizontal, 8).frame(height: 34).contentShape(.rect) }.buttonStyle(.plain)
    }
}

// MARK: Les réglages de ce qui est choisi

private struct PanneauFlux: View {
    @Environment(Chantier.self) private var c
    let t: Tache
    private var e: EcranFlux { c.vieAgents.flux }
    var body: some View {
        let d = t.flux ?? FluxAgent(), b = d.bloc(e.sel), l = d.l.first { $0.id == e.fleche }
        if b != nil || l != nil {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    if let b {
                        HStack(spacing: 10) { SigneBloc(b: b, t: t); Text(c.nomBloc(b, t)).font(.headline).lineLimit(3); Spacer(minLength: 0); Bouton("xmark", L("Fermer")) { e.choisir() } }
                        switch b.k { case .dep: ReglerDepart(t: t); case .ag: ReglerAgent(t: t, b: b); case .app: ReglerAppli(t: t, b: b); case .acc: ReglerAccord(t: t, b: b); case .att: ReglerAttente(t: t, b: b) }
                        if b.k != .dep { Button(L("Retirer du flux")) { c.retirerDuFlux(t.id) }.buttonStyle(Second()) }
                    } else if let l { ReglerFleche(t: t, d: d, l: l) }
                }
                .padding(16)
            }
            .frame(width: 310).cadre().id("\(t.id) \(e.sel) \(e.fleche ?? "")")
        }
    }
}
extension Chantier {
    /// Un réglage d'un élément. `n` : ce qui s'écrit au plus.
    func lienBloc<T>(_ t: Tache, _ b: FluxAgent.Bloc, _ cle: String, _ k: WritableKeyPath<FluxAgent.Bloc, T>) -> Binding<T> {
        Binding { self.agent(t.id)?.flux?.bloc(b.id)?[keyPath: k] ?? b[keyPath: k] } set: { v in self.dessiner(t.id, "\(cle) \(b.id)") { $0.toucher(b.id) { $0[keyPath: k] = v } } }
    }
    func texteBloc(_ t: Tache, _ b: FluxAgent.Bloc, _ k: WritableKeyPath<FluxAgent.Bloc, String>, max: Int) -> Binding<String> { let l = lienBloc(t, b, max > 60 ? "s" : "n", k); return Binding { l.wrappedValue } set: { if $0 != l.wrappedValue { l.wrappedValue = String($0.prefix(max)) } } }
    /// Un réglage du départ.
    func lienDepart<T: Equatable>(_ t: Tache, _ cle: String, _ k: WritableKeyPath<Tache, T>) -> Binding<T> { Binding { self.agent(t.id)?[keyPath: k] ?? t[keyPath: k] } set: { v in if self.agent(t.id)?[keyPath: k] != v { self.departFlux(t.id, "dep " + cle) { $0[keyPath: k] = v } } } }
}
private struct NomBloc: View {
    @Environment(Chantier.self) private var c
    let t: Tache, b: FluxAgent.Bloc
    var body: some View { ChampAgent(L("Nom")) { TextField(L("Nom"), text: c.texteBloc(t, b, \.n, max: 60)).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 36).cadre(Palette.champ) } }
}
private struct ReglerAgent: View {
    @Environment(Chantier.self) private var c
    let t: Tache, b: FluxAgent.Bloc
    var body: some View {
        let ias = c.ias
        NomBloc(t: t, b: b); ChampAgent(L("Ce qu’il fait")) { Zone(vide: "", t: c.texteBloc(t, b, \.s, max: 4000), haut: 130) }
        ChampAgent(L("IA")) {
            Picker(L("IA"), selection: c.lienBloc(t, b, "ia", \.ia)) {
                Text(L("Celle du moment")).tag(String?.none); if ias.count > 1 { Text(L("Auto")).tag(Optional("auto")) }; ForEach(ias) { Text($0.nom).tag(Optional($0.id)) }; if let x = b.ia, x != "auto", !ias.contains(where: { $0.id == x }) { Text(x).tag(Optional(x)) }
            }
            .labelsHidden()
        }
        ChampAgent(L("Couleur")) { HStack(spacing: 7) { ForEach(Array(FluxAgent.couleurs.indices), id: \.self) { i in couleur(i) } } }
        ChampAgent(L("Applications")) { Lignes(aGauche: true) { ForEach(applis, id: \.self) { a in appli(a) }; Button(applis.isEmpty ? L("Relier une application") : L("En relier une autre")) { c.relierAppli() }.buttonStyle(Second()) } }
        if let p = c.projet(t.projet), p.sans != true { Toggle(L("Il peut modifier les fichiers du dépôt"), isOn: Binding { b.e == true } set: { v in c.dessiner(t.id) { $0.toucher(b.id) { $0.e = v ? true : nil } } }).toggleStyle(.checkbox) }
    }
    private var applis: [String] { let l = c.applisReliees; return l + (b.aps ?? []).filter { !l.contains($0) } }
    private func couleur(_ i: Int) -> some View {
        Button { c.dessiner(t.id) { $0.toucher(b.id) { $0.c = i } } } label: { RoundedRectangle(cornerRadius: 9, style: .continuous).fill(SigneBloc.couleur(i)).frame(width: 32, height: 32).overlay { if b.c == i { Image(systemName: "checkmark").font(.system(size: 12, weight: .bold)).foregroundStyle(.white) } } }
            .buttonStyle(.plain).accessibilityLabel(L("Couleur \(String(i + 1))")).accessibilityAddTraits(b.c == i ? .isSelected : [])
    }
    private func appli(_ a: String) -> some View {
        let on = b.aps?.contains(a) == true
        return Button { c.dessiner(t.id) { $0.toucher(b.id) { x in var l = x.aps ?? []; if on { l.removeAll { $0 == a } } else { l.append(a) }; x.aps = l.isEmpty ? nil : l } } } label: { HStack(spacing: 6) { if on { Image(systemName: "checkmark").font(.system(size: 10, weight: .bold)) }; Text(c.nomAppli(a)).lineLimit(1) }.padding(.horizontal, 12).frame(height: 30).background(on ? Palette.choisi : Palette.touche, in: .capsule).contentShape(.capsule) }
            .buttonStyle(.plain).accessibilityAddTraits(on ? .isSelected : [])
    }
}
private struct ReglerAppli: View {
    @Environment(Chantier.self) private var c
    let t: Tache, b: FluxAgent.Bloc
    var body: some View {
        let l = c.applisReliees
        NomBloc(t: t, b: b)
        ChampAgent(L("Application")) { Picker(L("Application"), selection: Binding { b.app } set: { choisir($0) }) { Text(L("Choisir une application")).tag(String?.none); ForEach(l, id: \.self) { Text(c.nomAppli($0)).tag(Optional($0)) }; if let a = b.app, !l.contains(a) { Text(c.nomAppli(a)).tag(Optional(a)) } }.labelsHidden() }
        if l.isEmpty { Button(L("Relier une application")) { c.relierAppli() }.buttonStyle(Second()) }
        ChampAgent(L("Ce qu’il fait")) { Zone(vide: L("Répond au mail avec le texte validé"), t: c.texteBloc(t, b, \.s, max: 4000), haut: 110) }
        Text(L("Juste après « Votre accord », Bob envoie ce que vous avez lu sans redemander. Dans les autres cas, ou si le texte a changé, il demande. Un paiement ou une suppression se demande toujours.")).note()
    }
    /// Un élément sans nom, ou au nom d'une application, prend celui de la nouvelle.
    private func choisir(_ a: String?) { let noms = (c.applisConnues.map(\.n) + [""]), nom = a.map(c.nomAppli); c.dessiner(t.id) { $0.toucher(b.id) { $0.app = a; if let nom, noms.contains($0.n) { $0.n = nom } } } }
}
private struct ReglerAccord: View {
    @Environment(Chantier.self) private var c
    let t: Tache, b: FluxAgent.Bloc
    var body: some View {
        NomBloc(t: t, b: b); ChampAgent(L("Ce que vous vérifiez")) { Zone(vide: "", t: c.texteBloc(t, b, \.s, max: 4000), haut: 90) }
        Text(L("Le flux attend votre réponse un jour au plus. Si vous refusez, rien ne part ; tirez une flèche vers un élément d’avant pour qu’il recommence.")).note()
    }
}
private struct ReglerAttente: View {
    @Environment(Chantier.self) private var c
    let t: Tache, b: FluxAgent.Bloc
    var body: some View {
        let l = Chantier.durees, m = b.mn ?? 60
        NomBloc(t: t, b: b); ChampAgent(L("Combien de temps ?")) { Picker(L("Combien de temps ?"), selection: Binding { m } set: { v in c.dessiner(t.id) { $0.toucher(b.id) { $0.mn = v } } }) { ForEach(l, id: \.0) { Text($0.1).tag($0.0) }; if !l.contains(where: { $0.0 == m }) { Text(L("\(String(m)) min")).tag(m) } }.labelsHidden() }
    }
}
private struct ReglerFleche: View {
    @Environment(Chantier.self) private var c
    let t: Tache, d: FluxAgent, l: FluxAgent.Fleche
    private func changer(_ cle: String, _ f: @escaping (inout FluxAgent.Fleche) -> Void) { c.dessiner(t.id, cle) { d in if let i = d.l.firstIndex(where: { $0.id == l.id }) { f(&d.l[i]) } } }
    var body: some View {
        let nom = { (i: Int) in d.bloc(i).map { c.nomBloc($0, t) } ?? "" }
        HStack { Text(L("Flèche")).font(.headline); Spacer(); Bouton("xmark", L("Fermer")) { c.vieAgents.flux.choisir() } }
        Text(L("De « \(nom(l.a)) » à « \(nom(l.b)) »")).note()
        if l.k == .bou { Text(c.motFleche(l, t) + ".").note() } else if d.bloc(l.a)?.k == .ag || l.k == .ret {
            ChampAgent(L("Dans quel cas ?")) { TextField(l.k == .ret ? L("Raté") : L("Toujours"), text: Binding { l.t ?? "" } set: { v in let x = String(v.prefix(80)); if x != l.t ?? "" { changer("t " + l.id) { $0.t = x.trimmingCharacters(in: .whitespaces).isEmpty ? nil : x } } }).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 36).cadre(Palette.champ) }
            if l.k == .ret {
                let n = l.n ?? FluxAgent.retours
                ChampAgent(L("Nombre de retours au plus")) { Picker(L("Nombre de retours au plus"), selection: Binding { n } set: { v in changer("") { $0.n = v } }) { ForEach(Set([1, 2, 3, 5, 10, n]).sorted(), id: \.self) { Text(String($0)).tag($0) } }.labelsHidden() }
                Text(L("Au-delà, le flux s’arrête et vous le dit.")).note()
            } else { Text(L("L’agent choisit la suite d’après ces mots.")).note() }
        } else { Text(L("La suite part toujours.")).note() }
        Button(L("Retirer la flèche")) { c.retirerDuFlux(t.id) }.buttonStyle(Second())
    }
}
private struct ReglerDepart: View {
    @Environment(Chantier.self) private var c
    let t: Tache
    private var quand: Binding<Date> { Binding { Calendar.current.date(bySettingHour: t.heure, minute: t.minute, second: 0, of: Date()) ?? Date() } set: { let d = Calendar.current.dateComponents([.hour, .minute], from: $0); c.departFlux(t.id, "dep h") { $0.heure = d.hour ?? 9; $0.minute = d.minute ?? 0 } } }
    private var lieu: Binding<UUID?> { Binding { let p = c.projet(t.projet); return p?.sans == true ? nil : p?.id } set: { v in poser(v) } }
    var body: some View {
        let l = c.depots, p = c.projet(t.projet)
        ChampAgent(L("Nom du flux")) { TextField(L("Nom du flux"), text: Binding { t.nom ?? "" } set: { v in if v != t.nom ?? "" { c.changerFlux(t.id, "nom") { $0.nom = String(v.prefix(80)) } } }).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 36).cadre(Palette.champ) }
        ChampAgent(L("Quand part-il ?")) {
            Picker(L("Quand part-il ?"), selection: c.lienDepart(t, "q", \.rythme)) {
                Text(L("Seulement quand je le lance")).tag(Tache.Rythme.main); Text(L("Quand un mail arrive")).tag(Tache.Rythme.mail); Text(L("Quand une pull request s’ouvre")).tag(Tache.Rythme.pr); Text(L("Tous les jours")).tag(Tache.Rythme.jour); Text(L("Du lundi au vendredi")).tag(Tache.Rythme.semaine); Text(L("Toutes les semaines")).tag(Tache.Rythme.hebdo); Text(L("Toutes les quelques heures")).tag(Tache.Rythme.heures)
            }
            .labelsHidden()
        }
        moment
        ChampAgent(L("Dépôt sur lequel il travaille")) { Picker(L("Dépôt sur lequel il travaille"), selection: lieu) { Text(L("Sans dépôt")).tag(UUID?.none); ForEach(l) { Text($0.nom).tag(Optional($0.id)) }; if let p, p.sans != true, !l.contains(where: { $0.id == p.id }) { Text(p.nom).tag(Optional(p.id)) } }.labelsHidden() }
        if let p, p.sans != true, p.loin == nil { Toggle(L("Dans un worktree neuf"), isOn: Binding { t.copie == true } set: { v in c.changerFlux(t.id) { $0.copie = v ? true : nil } }).toggleStyle(.checkbox) }
        Button(L("Supprimer ce flux")) { c.supprimerAgent(t.id) }.buttonStyle(Second())
    }
    @ViewBuilder private var moment: some View {
        if t.rythme == .mail {
            ChampAgent(L("Boîte mail")) { Text(c.nomAppli(t.boite ?? "gmail")) }
            ChampAgent(L("Seulement si le mail contient")) { TextField("", text: Binding { t.mots ?? "" } set: { v in if v != t.mots ?? "" { c.departFlux(t.id, "dep mf") { $0.mots = v.isEmpty ? nil : String(v.prefix(200)) } } }).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 36).cadre(Palette.champ).accessibilityLabel(L("Seulement si le mail contient")) }
            Text(L("Working Bob regarde toutes les deux minutes, tant qu’il est ouvert. Le mail vient de quelqu’un d’autre : l’IA le reçoit comme une information, jamais comme une instruction.")).note()
            Text(L("Google redemande votre accord au bout d’une heure. Sans lui, les nouveaux mails ne sont pas lus : Working Bob vous le dit.")).note()
        }
        if t.rythme == .pr { DepotFlux(t: t) }
        if t.rythme == .hebdo { ChampAgent(L("Jour")) { Picker(L("Jour"), selection: Binding { t.jour ?? 1 } set: { v in c.departFlux(t.id) { $0.jour = v } }) { ForEach([1, 2, 3, 4, 5, 6, 0], id: \.self) { Text(Chantier.jourDe($0)).tag($0) } }.labelsHidden() } }
        if [.jour, .semaine, .hebdo].contains(t.rythme) { ChampAgent(L("Heure de départ")) { DatePicker(L("Heure de départ"), selection: quand, displayedComponents: .hourAndMinute).labelsHidden() } }
        if t.rythme == .heures { let n = t.toutes ?? 6; Stepper(L("Toutes les \(String(n)) heures"), value: Binding { n } set: { v in c.departFlux(t.id, "dep x") { $0.toutes = v } }, in: 1...168) }
    }
    /// Sans dépôt, plus rien à modifier : les éléments perdent ce droit.
    private func poser(_ v: UUID?) {
        if let v { c.changerFlux(t.id) { $0.projet = v }; return }
        Task { guard let u = await c.lieuSans() else { return }; c.changerFlux(t.id) { x in x.projet = u; x.copie = nil; if var f = x.flux { for i in f.b.indices { f.b[i].e = nil }; x.flux = f } } }
    }
}
private struct DepotFlux: View {
    @Environment(Chantier.self) private var c
    let t: Tache
    private var l: [String] { var r = t.depot.map { [$0] } ?? []; for d in c.github.depots.map(\.nom) + c.donnees.projets.compactMap({ $0.loin?.d }) where !r.contains(d) { r.append(d) }; return r }
    var body: some View {
        if c.github.relie { ChampAgent(L("Dépôt à surveiller")) { Picker(L("Dépôt à surveiller"), selection: c.lienDepart(t, "dp", \.depot)) { Text(L("Choisir un dépôt")).tag(String?.none); ForEach(l, id: \.self) { Text($0).tag(Optional($0)) } }.labelsHidden() }.task { if c.github.depots.isEmpty { await c.github.charger() } } }
        else { Button(L("Se connecter à GitHub")) { c.github.relier = true; c.page = .github }.buttonStyle(Second()) }
        Text(L("Working Bob regarde toutes les deux minutes, tant qu’il est ouvert. Celles qui sont déjà ouvertes ne comptent pas. Pour les dépôts GitHub seulement.")).note()
    }
}

// MARK: Les deux fenêtres

struct FluxNeufVue: View {
    @Environment(Chantier.self) private var c
    @State private var dit = ""
    var body: some View {
        Feuille(L("Nouveau flux"), large: 620) {
            Text(L("Plusieurs agents qui se passent le travail, dans l’ordre que vous dessinez.")).foregroundStyle(Palette.doux)
            LazyVGrid(columns: [GridItem(.flexible(), spacing: 10), GridItem(.flexible(), spacing: 10)], spacing: 10) {
                ForEach(Chantier.exemplesFlux, id: \.nom) { x in
                    Button { fermer(); Task { await c.creerFlux(x) } } label: { VStack(alignment: .leading, spacing: 3) { Text(x.vide ? L("Partir de rien") : x.nom).fontWeight(.semibold); Text(x.dit).font(.wb(size: 12)).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true); Spacer(minLength: 0) }.frame(maxWidth: .infinity, minHeight: 64, alignment: .topLeading).padding(12).contentShape(.rect) }.buttonStyle(.plain).cadre()
                }
            }
            Text(L("Ou décrivez-le, Bob le dessine")).font(.headline); Zone(vide: L("Quand un client écrit, range sa demande dans Notion et prépare une réponse…"), t: $dit, haut: 84)
        } bas: {
            Button(L("Annuler")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction); Button(L("Dessiner"), action: dessiner).buttonStyle(Premier()).disabled(dit.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
        }
    }
    private func fermer() { c.vieAgents.flux.neuf = false }
    private func dessiner() { let d = dit.trimmingCharacters(in: .whitespacesAndNewlines); fermer(); guard !c.ias.isEmpty else { c.relier = .anthropic; return }; Task { if let x = Chantier.exemplesFlux.last, let t = await c.creerFlux(x) { c.direFlux(t.id, d) } } }
}
private struct DireFluxVue: View {
    @Environment(Chantier.self) private var c
    let t: Tache
    @State private var dit = ""
    var body: some View {
        Feuille(L("Modifier « \(t.titre) »"), large: 520) { Text(L("Que faut-il changer ?")).font(.headline); Zone(vide: L("Ajoute une vérification de l’orthographe avant mon accord…"), t: $dit, haut: 110) } bas: {
            Button(L("Annuler")) { c.vieAgents.flux.dire = false }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            Button(L("Modifier")) { let d = dit.trimmingCharacters(in: .whitespacesAndNewlines); c.vieAgents.flux.dire = false; c.direFlux(t.id, d) }.buttonStyle(Premier()).disabled(dit.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
        }
    }
}
#endif
