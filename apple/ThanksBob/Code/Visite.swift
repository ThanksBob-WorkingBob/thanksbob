#if os(macOS)
import AppKit
import SwiftUI

// La visite guidée de Working Bob, en chapitres : l'écran s'assombrit, sauf l'endroit dont Bob parle, et une carte l'explique à côté.
// Elle va d'elle-même d'un écran à l'autre, puis revient à l'accueil. La même que docs/js/visite.js, avec ce que l'application Mac sait faire. Thanks Bob n'en a pas (demande du propriétaire).

/// Un endroit que la visite peut éclairer.
enum Repere: Int { case projet, saisie, ajouter, ia, recherche, classeurs, vous, agents, acces, panneau, terminal, usage, couleurs, prive, revoir, micro, github, rubrique, ecrire, applications, onglets, cles }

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
    static func entier(_ r: Repere) -> Bool { guard let v = vue(r), let q = cadre(r) else { return false }; return q.height >= min(v.bounds.height, 200) - 1 }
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
    let chapitre: String, ecran: Ecran, repere: Repere?, titre: String, texte: String, pose: BobQuiMontre.Pose, neuf: Bool
    /// Le guide change avec l'application : qui l'a vu avant cette version se voit proposer les nouveautés, et elles seules. Le même chiffre que GUIDE dans docs/js/config.js.
    static let guide = 7.3

    /// Toutes les étapes, ou les nouveautés seules, entre un bonjour et une fin. « true » à la fin d'une étape : une nouveauté.
    static func liste(neuves: Bool) -> [EtapeVisite] {
        let l: [(String, [(Ecran, Repere?, String, String, BobQuiMontre.Pose, Bool)])] = [
            (L("Pour commencer"), [
                (.accueil, nil, L("Bienvenue chez Working Bob"), L("Je suis Bob. Je vous montre l’essentiel, écran par écran."), .salut, false),
                (.accueil, .projet, L("Choisissez votre dépôt"), L("Un dossier de votre ordinateur ou un dépôt GitHub. Sans dépôt, vous posez simplement une question."), .cherche, false),
                (.accueil, .ia, L("Choisissez l’IA"), L("Celle de cet appareil est gratuite. Reliez Claude, GPT ou une autre pour les gros travaux. Avec Auto, Bob prend la moins chère qui suffit."), .pense, false),
                (.accueil, .saisie, L("Dites ce que vous voulez"), L("Une fonction à écrire, un bug à corriger, une question sur le code."), .calme, false),
                (.accueil, .ajouter, L("Montrez au lieu d’expliquer"), L("Une photo d’écran, un fichier, une application reliée : ajoutez-les à votre message."), .surprise, false),
                (.accueil, .micro, L("Parlez, Bob écoute"), L("Dictez votre message. Vous le relisez avant de l’envoyer."), .ecoute, false),
            ]),
            (L("Rangez votre travail"), [
                (.accueil, .classeurs, L("Créez un classeur"), L("Il réunit des dépôts, des discussions et ce que l’IA doit savoir. Une collection réunit plusieurs classeurs, par client par exemple."), .gonfle, false),
                (.accueil, .vous, L("Voyez ce qui vous attend"), L("Une réponse prête ou une question de Bob se range dans « À vous », en haut de la liste, puis s’en va une fois vue."), .calme, true),
                (.accueil, .recherche, L("Retrouvez vos discussions"), L("Elles sont juste en dessous, par classeur et par dépôt. Glissez-les où vous voulez, renommez-les ou supprimez-les : vos fichiers ne bougent pas."), .calme, false),
                (.accueil, .agents, L("Confiez ce qui revient"), L("Un agent refait une demande à l’heure dite, ou quand vous le lancez : un résumé le matin, des essais chaque soir, tant que l’application est ouverte."), .clin, false),
                (.accueil, .agents, L("Enchaînez vos agents"), L("Dans un flux, des agents se passent le travail sur un schéma que vous dessinez. Il part à l’arrivée d’un mail, d’une pull request ou à une heure, et vous demande avant d’envoyer."), .calme, true),
                (.accueil, .applications, L("Reliez vos applications"), L("Notion, Canva, Stripe et des dizaines d’autres, rangées par sujet. Bob demande avant d’envoyer ou de modifier, et à chaque fois pour l’argent."), .calme, true),
            ]),
            (L("Travailler avec Bob"), [
                (.accueil, .saisie, L("Écrivez sans attendre"), L("Un message envoyé pendant que Bob répond attend son tour. Une autre IA le prépare déjà, sans rien modifier."), .tape, false),
                (.accueil, .saisie, L("Répondez d’une touche"), L("Quand Bob devine votre réponse, elle s’écrit en gris dans la saisie. Tab la prend, et vous l’envoyez si elle vous va."), .calme, true),
                (.accueil, .saisie, L("Bob partage le travail"), L("Pour une grosse demande, il ouvre d’autres discussions, suit leur travail et réunit les résultats dans la vôtre."), .calme, true),
                (.accueil, .saisie, L("Suivez le travail, étape par étape"), L("Quand l’IA annonce plusieurs étapes, leur liste s’affiche juste au-dessus : vert pour ce qui est fait, violet pour ce qui est en cours."), .calme, false),
                (.accueil, .cles, L("Mettez vos clés au coffre"), L("Chaque dépôt a ses clés, chiffrées sur cet ordinateur. L’IA ne les lit pas et n’a pas le droit de les lire. Elles se trouvent ici, dans l’environnement."), .calme, true),
                (.panneau, .panneau, L("Regardez ce que Bob change"), L("Ce panneau montre les fichiers, chaque modification et votre site en direct. Vous pouvez toujours revenir en arrière."), .calme, false),
                (.panneau, .onglets, L("Fermez ce que vous voulez"), L("Chaque page et chaque document a son onglet, avec sa croix. « Rouvrir » le remet à sa place."), .calme, true),
                (.accueil, .terminal, L("Ouvrez le terminal"), L("Vos commandes, sans quitter Bob. Si l’une échoue, il peut la corriger."), .sabre, false),
                (.accueil, .github, L("Suivez vos pull requests"), L("Relisez-les et fusionnez-les ici, une fois GitHub relié. Les tickets sont juste à côté."), .court, false),
                (.usage, .usage, L("Surveillez vos dépenses"), L("Le coût estimé de chaque IA, jour par jour, et ce qu’il reste vraiment de vos abonnements Claude et ChatGPT."), .calme, true),
            ]),
            (L("À votre façon"), [
                (.rubrique(.versions), .acces, L("Gardez la main"), L("Bob fait le courant sans demander, et s’arrête avant ce qui ne se rattrape pas. Vous pouvez choisir qu’il demande à chaque fois."), .calme, false),
                (.reglages, .couleurs, L("Changez de décor"), L("Clair, sombre, et plusieurs thèmes. Le changement se voit tout de suite."), .tourne, false),
                (.rubrique(.clavier), .rubrique, L("Allez plus vite au clavier"), L("Cherchez une action, cliquez sur son raccourci et choisissez vos touches."), .calme, false),
                (.rubrique(.mcp), .rubrique, L("Donnez-lui des outils"), L("Avec les serveurs MCP, Bob se sert de vos autres applications. Vous choisissez lesquelles."), .calme, false),
                (.rubrique(.nuit), .rubrique, L("Dormez, Bob travaille"), L("Confiez un travail à une machine en ligne et fermez l’ordinateur. Le résultat vous attend au matin."), .dodo, false),
                (.rubrique(.appareils), .rubrique, L("Voyez plus grand"), L("Téléphones simulés, machines à distance, partage de votre site : tout est dans ce groupe."), .calme, false),
                (.reglages, .prive, L("Sachez où vont vos données"), L("Cette page dit ce qui reste sur votre appareil et ce qui en sort."), .calme, false),
                (.reglages, .revoir, L("Un oubli ?"), L("La visite vous attend ici, dans Paramètres, À propos."), .calme, false),
                (.accueil, nil, L("À vous de jouer"), L("Ouvrez un dépôt, ou posez votre première question. Bob s’occupe du reste."), .joie, false),
            ]),
        ]
        let t = l.flatMap { c, e in e.map { EtapeVisite(chapitre: c, ecran: $0.0, repere: $0.1, titre: $0.2, texte: $0.3, pose: $0.4, neuf: $0.5) } }; guard neuves else { return t }
        let n = L("Les nouveautés"); func seule(_ a: String, _ b: String, _ p: BobQuiMontre.Pose) -> EtapeVisite { EtapeVisite(chapitre: n, ecran: .accueil, repere: nil, titre: a, texte: b, pose: p, neuf: true) }
        return [seule(L("Voici ce qui change"), L("Je vous montre seulement les nouveautés. La visite entière reste dans Paramètres, À propos."), .salut)] + t.filter(\.neuf).map { EtapeVisite(chapitre: n, ecran: $0.ecran, repere: $0.repere, titre: $0.titre, texte: $0.texte, pose: $0.pose, neuf: true) }
            + [seule(L("C’est tout pour les nouveautés"), L("Reprenez où vous en étiez. Bob s’occupe du reste."), .joie)]
    }
}

extension Chantier {
    /// Ce que l'accueil propose : la visite entière (faux) la première fois, les nouveautés (vrai) après une mise à jour, puis rien.
    var guideAVoir: Bool? { donnees.visiteVue != true ? false : (donnees.guide ?? 1) < EtapeVisite.guide ? true : nil }
    /// Montre une étape : va sur son écran. Après la dernière, ou avec Passer, la visite se ferme et l'accueil revient.
    func visiter(_ n: Int?, neuves: Bool? = nil) {
        if let neuves { visiteNeuve = neuves }; let l = EtapeVisite.liste(neuves: visiteNeuve)
        guard let n, l.indices.contains(n) else { visite = nil; visitePanneau = false; donnees.visiteVue = true; donnees.guide = EtapeVisite.guide; page = .accueil; return }
        let e = l[n]; visitePanneau = e.ecran == .panneau
        if case .rubrique(let r) = e.ecran { rubrique = r } else if e.ecran == .reglages { rubrique = e.repere == .prive ? .prive : e.repere == .revoir ? .propos : .apparence }
        page = switch e.ecran { case .accueil, .panneau: .accueil; case .usage: .usage; case .reglages, .rubrique: .reglages }
        visite = n
        // Une page longue à dessiner pose sa marque un peu plus tard : on y revient jusqu'à ce qu'elle se voie.
        if let r = e.repere { Task { for _ in 0..<12 { try? await Task.sleep(for: .milliseconds(80)); guard visite == n else { return }; Reperes.montrer(r); if Reperes.entier(r) { return } } } }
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
    private let etapes: [EtapeVisite]
    init(n: Int, neuves: Bool) { self.n = n; etapes = EtapeVisite.liste(neuves: neuves) }

    var body: some View {
        let e = etapes[min(n, etapes.count - 1)]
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
            while !Task.isCancelled { let x = c.visite.flatMap { etapes.indices.contains($0) ? etapes[$0].repere : nil }.flatMap(Reperes.cadre); if x != trou { trou = x; Reperes.eclaire = x }; try? await Task.sleep(for: .milliseconds(33)) }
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
