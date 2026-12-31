#if os(macOS)
import AppKit
import SwiftUI

// La visite guidée de Working Bob, en chapitres : l'écran s'assombrit, sauf l'endroit dont Bob parle, et une carte l'explique à côté.
// Elle va d'elle-même d'un écran à l'autre, puis revient à l'accueil. La même que docs/js/visite.js, avec ce que l'application Mac sait faire. Thanks Bob n'en a pas (demande du propriétaire).

/// Un endroit que la visite peut éclairer.
enum Repere: Int { case projet, accord, saisie, ajouter, ia, recherche, classeurs, panneau, terminal, usage, couleurs, prive, revoir, micro, github, rubrique, ecrire }

/// Où sont ces endroits, à l'instant même : une vue invisible posée derrière chacun donne sa place, même si la page défile.
@MainActor
enum Reperes {
    fileprivate final class Marque: NSView { var r = Repere.projet; override func hitTest(_ p: NSPoint) -> NSView? { nil } }
    /// Un même endroit peut avoir deux marques un court instant, quand l'écran se refait : seule celle qui est affichée compte.
    private static let vues = NSHashTable<Marque>.weakObjects()
    /// L'endroit que la visite éclaire en ce moment, pour les essais.
    fileprivate(set) static var eclaire: CGRect?
    fileprivate static func noter(_ r: Repere, _ v: Marque) { v.r = r; vues.add(v) }
    private static func vue(_ r: Repere) -> Marque? { vues.allObjects.first { $0.r == r && $0.window != nil && !$0.isHiddenOrHasHiddenAncestor && $0.bounds.width > 0 && !$0.visibleRect.isEmpty } ?? vues.allObjects.first { $0.r == r && $0.window != nil && $0.bounds.width > 0 } }
    /// Sa place dans la fenêtre, sans ce qui dépasse de la partie qui défile. Le haut est à 0. Sur macOS, la partie visible peut dépasser la vue elle-même.
    static func cadre(_ r: Repere) -> CGRect? {
        guard let v = vue(r), let h = v.window?.contentView?.bounds.height else { return nil }
        let q = v.convert(v.visibleRect.intersection(v.bounds), to: nil); return q.width > 4 && q.height > 4 ? CGRect(x: q.minX, y: h - q.maxY, width: q.width, height: q.height) : nil
    }
    /// De combien cet endroit dépasse du bord droit de la fenêtre.
    static func depasse(_ r: Repere) -> CGFloat? { guard let v = vue(r), let l = v.window?.contentView?.bounds.width else { return nil }; return max(0, v.convert(v.bounds, to: nil).maxX - l) }
    static func montrer(_ r: Repere) { if let v = vue(r) { v.scrollToVisible(v.bounds.insetBy(dx: 0, dy: -20)) } }
}
private struct MarqueVue: NSViewRepresentable {
    let r: Repere
    func makeNSView(context: Context) -> Reperes.Marque { let v = Reperes.Marque(); Reperes.noter(r, v); return v }
    func updateNSView(_ v: Reperes.Marque, context: Context) { Reperes.noter(r, v) }
}
extension View { func repere(_ r: Repere?) -> some View { background { if let r { MarqueVue(r: r).accessibilityHidden(true) } } } }

struct EtapeVisite {
    enum Ecran: Equatable { case accueil, panneau, usage, reglages, rubrique(Rubrique) }
    let chapitre: String, ecran: Ecran, repere: Repere?, titre: String, texte: String, pose: BobQuiMontre.Pose

    static var toutes: [EtapeVisite] {
        let l: [(String, [(Ecran, Repere?, String, String, BobQuiMontre.Pose)])] = [
            (L("Pour commencer"), [
                (.accueil, nil, L("Bienvenue chez Working Bob"), L("Je suis Bob. Je vous montre l’essentiel, écran par écran."), .salut),
                (.accueil, .projet, L("Choisissez votre dépôt"), L("C’est le dossier de votre Mac où se trouve votre code. Bob travaille dans ce dossier."), .cherche),
                (.accueil, .accord, L("Gardez la main"), L("Bob demande votre accord avant d’écrire dans vos fichiers. Vous pouvez aussi le laisser écrire directement."), .calme),
                (.accueil, .saisie, L("Dites ce que vous voulez"), L("Écrivez-le avec vos mots : une idée, une panne à réparer, une question. Inutile de parler comme un développeur."), .tape),
                (.accueil, .ajouter, L("Montrez au lieu d’expliquer"), L("Une photo d’écran, un fichier, une application reliée : ajoutez-les à votre message."), .surprise),
                (.accueil, .micro, L("Parlez, Bob écoute"), L("Dictez votre message. Vous le relisez avant de l’envoyer."), .ecoute),
                (.accueil, .ia, L("Choisissez l’IA"), L("Celle de ce Mac est gratuite. Reliez Claude ou GPT pour les gros travaux. Avec Auto, Bob prend la moins chère qui suffit."), .pense),
            ]),
            (L("Travailler avec Bob"), [
                (.accueil, .recherche, L("Retrouvez vos discussions"), L("Elles se rangent toutes seules par classeur et par dépôt, juste en dessous. Cherchez un mot pour en retrouver une."), .ecoute),
                (.panneau, .panneau, L("Regardez ce que Bob change"), L("Ce panneau montre les fichiers, chaque modification et votre site en direct. Vous pouvez toujours revenir en arrière."), .calme),
                (.accueil, .terminal, L("Ouvrez le terminal"), L("Vos commandes, sans quitter Bob. Si l’une échoue, il peut la corriger."), .sabre),
                (.accueil, .github, L("Suivez vos pull requests"), L("Relisez-les et fusionnez-les ici, une fois GitHub relié. Les tickets sont juste à côté."), .court),
                (.usage, .usage, L("Surveillez vos dépenses"), L("Le coût estimé de chaque IA, jour par jour, et les limites de vos abonnements."), .calme),
            ]),
            (L("À votre façon"), [
                (.reglages, .couleurs, L("Changez de décor"), L("Clair, sombre, et plusieurs thèmes. Le changement se voit tout de suite."), .tourne),
                (.rubrique(.clavier), .rubrique, L("Allez plus vite au clavier"), L("Cherchez une action, cliquez sur son raccourci et choisissez vos touches."), .tape),
                (.rubrique(.mcp), .rubrique, L("Donnez-lui des outils"), L("Avec les serveurs MCP, Bob se sert de vos autres applications. Vous choisissez lesquelles."), .calme),
                (.rubrique(.taches), .rubrique, L("Planifiez ses tâches"), L("Un résumé le matin, des essais chaque soir : Bob s’en charge à l’heure dite, tant que l’application est ouverte."), .clin),
                (.rubrique(.nuit), .rubrique, L("Dormez, Bob travaille"), L("Confiez un travail à une machine en ligne et fermez l’ordinateur. Le résultat vous attend au matin."), .dodo),
                (.rubrique(.appareils), .rubrique, L("Voyez plus grand"), L("Téléphones simulés, machines à distance, partage de votre site : tout est dans ce groupe."), .joie),
                (.reglages, .prive, L("Sachez où vont vos données"), L("Vos discussions restent sur ce Mac. Si vous reliez Claude ou GPT, vos messages et les fichiers utiles leur sont envoyés."), .calme),
                (.reglages, .revoir, L("Un trou de mémoire ?"), L("La visite vous attend ici, dans les réglages."), .clin),
                (.accueil, nil, L("À vous de jouer"), L("Ouvrez un dépôt et posez votre première question. Bob s’occupe du reste."), .joie),
            ]),
        ]
        return l.flatMap { c, e in e.map { EtapeVisite(chapitre: c, ecran: $0.0, repere: $0.1, titre: $0.2, texte: $0.3, pose: $0.4) } }
    }
}

extension Chantier {
    /// Montre une étape : va sur son écran. Après la dernière, ou avec Passer, la visite se ferme et l'accueil revient.
    func visiter(_ n: Int?) {
        let l = EtapeVisite.toutes
        guard let n, l.indices.contains(n) else { visite = nil; visitePanneau = false; donnees.visiteVue = true; page = .accueil; return }
        let e = l[n]; visitePanneau = e.ecran == .panneau
        if case .rubrique(let r) = e.ecran { rubrique = r } else if e.ecran == .reglages { rubrique = e.repere == .prive ? .prive : e.repere == .revoir ? .propos : .apparence }
        page = switch e.ecran { case .accueil, .panneau: .accueil; case .usage: .usage; case .reglages, .rubrique: .reglages }
        visite = n
        if let r = e.repere { Task { try? await Task.sleep(for: .milliseconds(120)); Reperes.montrer(r) } }
        AccessibilityNotification.Announcement(e.titre + ". " + e.texte).post()
    }
}

struct VisiteVue: View {
    @Environment(Chantier.self) private var c
    @Environment(\.accessibilityReduceMotion) private var reduire
    let n: Int
    @State private var trou: CGRect?
    @State private var carte = CGSize(width: 370, height: 260)
    @State private var ecoute: Any?
    private let etapes = EtapeVisite.toutes

    var body: some View {
        let e = etapes[n]
        GeometryReader { g in
            let t = trou.map { $0.insetBy(dx: -6, dy: -6).intersection(CGRect(origin: .zero, size: g.size).insetBy(dx: 2, dy: 2)) }.flatMap { $0.isNull ? nil : $0 }
            ZStack(alignment: .topLeading) {
                Path { p in p.addRect(CGRect(origin: .zero, size: g.size)); if let t { p.addRoundedRect(in: t, cornerSize: CGSize(width: 18, height: 18)) } }.fill(.black.opacity(0.65), style: FillStyle(eoFill: true))
                Color.clear.contentShape(.rect).onTapGesture {} // rien ne se clique derrière
                contenu(e).onGeometryChange(for: CGSize.self) { $0.size } action: { carte = $0 }.offset(place(t, g.size))
            }
        }
        .ignoresSafeArea()
        .task { // l'endroit montré peut bouger : le cadre le suit
            while !Task.isCancelled { let x = c.visite.flatMap { etapes[$0].repere }.flatMap(Reperes.cadre); if x != trou { trou = x; Reperes.eclaire = x }; try? await Task.sleep(for: .milliseconds(33)) }
        }
        .onAppear { ecoute = NSEvent.addLocalMonitorForEvents(matching: .keyDown) { v in MainActor.assumeIsolated { clavier(v) } } }
        .onDisappear { if let ecoute { NSEvent.removeMonitor(ecoute) }; ecoute = nil }
    }
    /// Les flèches passent d'une étape à l'autre, Échap quitte. Rien n'arrive à l'application derrière, sauf les raccourcis du système.
    private func clavier(_ v: NSEvent) -> NSEvent? {
        guard let i = c.visite, v.modifierFlags.isDisjoint(with: [.command, .control]) else { return v }
        switch v.keyCode { case 53: c.visiter(nil); case 123: if i > 0 { c.visiter(i - 1) }; case 124: if i + 1 < etapes.count { c.visiter(i + 1) }; case 36, 76, 49: c.visiter(i + 1); default: break }
        return nil
    }
    /// En dessous, au-dessus, à gauche, à droite : le premier côté où la carte tient. Sinon, dans le coin du bas.
    private func place(_ t: CGRect?, _ s: CGSize) -> CGSize {
        let g = 14.0, l = carte.width, h = carte.height
        guard let t else { return CGSize(width: (s.width - l) / 2, height: (s.height - h) / 2) }
        let x = min(max(g, t.midX - l / 2), max(g, s.width - g - l)), y = min(max(g, t.midY - h / 2), max(g, s.height - g - h))
        let l4 = [CGPoint(x: x, y: t.maxY + g), CGPoint(x: x, y: t.minY - g - h), CGPoint(x: t.minX - g - l, y: y), CGPoint(x: t.maxX + g, y: y)]
        let p = l4.first { $0.x >= g && $0.y >= g && $0.x + l <= s.width - g && $0.y + h <= s.height - g } ?? CGPoint(x: s.width - g - l, y: s.height - g - h)
        return CGSize(width: p.x, height: p.y)
    }
    private func contenu(_ e: EtapeVisite) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack { BobQuiMontre(pose: e.pose, cote: 104); Spacer(); VStack(alignment: .trailing, spacing: 3) { Text(e.chapitre).bold(); Text(L("\(String(n + 1)) sur \(String(etapes.count))")).monospacedDigit().foregroundStyle(Palette.doux) } }
            GeometryReader { g in ZStack(alignment: .leading) { Capsule().fill(Palette.touche); Capsule().fill(Palette.bleu).frame(width: g.size.width * Double(n + 1) / Double(etapes.count)).animation(reduire ? nil : .easeOut(duration: 0.3), value: n) } }.frame(height: 4).accessibilityHidden(true)
            Text(e.titre).font(.wb(size: 17, weight: .bold)).accessibilityAddTraits(.isHeader)
            Text(e.texte).font(.wb(size: 14)).lineSpacing(2).fixedSize(horizontal: false, vertical: true)
            HStack(spacing: 8) {
                if n + 1 < etapes.count { Button(L("Passer")) { c.visiter(nil) }.buttonStyle(Second()) }
                Spacer()
                if n > 0 { Button { c.visiter(n - 1) } label: { Image(systemName: "chevron.left").accessibilityLabel(L("Précédent")) }.buttonStyle(Second()) }
                Button(n + 1 < etapes.count ? L("Suivant") : L("Commencer")) { c.visiter(n + 1) }.buttonStyle(Premier())
            }
            .padding(.top, 4)
        }
        .foregroundStyle(Palette.encre).padding(18).frame(width: 370).verre(26, teinte: Palette.fond.opacity(0.7)).shadow(color: .black.opacity(0.35), radius: 24, y: 12)
        .accessibilityElement(children: .contain).accessibilityAddTraits(.isModal)
    }
}
#endif
