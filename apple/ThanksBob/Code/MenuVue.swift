#if os(macOS)
import Atelier
import SwiftUI

// Le menu de gauche : les classeurs, ce qui attend la personne, et la liste des discussions. Mêmes règles que docs/js/actions-classeurs.js.

extension Classeur {
    static let imagesMac = ["valise": "briefcase", "code": "chevron.left.forwardslash.chevron.right", "globe": "globe", "tel": "iphone", "srv": "server.rack", "etoiles": "sparkles", "coeur": "heart", "cube": "cube", "palette": "paintpalette", "chat": "bubble.left"]
    var image: String { Self.imagesMac[icone] ?? "briefcase" }
    var teinte: Color { Self.teinte(couleur) }
    static func teinte(_ c: String) -> Color { switch c { case "bleu": .blue; case "vert": .green; case "orange": .orange; case "rouge": .red; case "violet": .purple; case "rose": .pink; case "jaune": .yellow; default: .gray } }
    static func nom(_ c: String) -> String { switch c { case "bleu": L("Bleu"); case "vert": L("Vert"); case "orange": L("Orange"); case "rouge": L("Rouge"); case "violet": L("Violet"); case "rose": L("Rose"); case "jaune": L("Jaune"); default: L("Gris") } }
}
/// L'icône d'un classeur, dans sa couleur.
struct LogoClasseur: View {
    let k: Classeur; var cote: CGFloat = 20
    var body: some View { Image(systemName: k.image).font(.system(size: cote * 0.52, weight: .semibold)).foregroundStyle(k.teinte).frame(width: cote, height: cote).background(k.teinte.opacity(0.18), in: .rect(cornerRadius: cote * 0.3, style: .continuous)).accessibilityHidden(true) }
}

/// Un bloc du menu : un classeur, un dépôt, ou toutes les discussions.
struct BlocMenu: Identifiable {
    var cle: String, nom: String, l: [Fil], classeur: Classeur? = nil, depot: Projet? = nil
    var id: String { cle }
}

extension Chantier {
    /// Ce que le menu montre : tout, « non » (sans classeur), une collection, ou un seul classeur.
    var portee: Classeur? { aise.clf.flatMap(UUID.init(uuidString:)).flatMap { classeur($0) }.flatMap { $0.archive == true ? nil : $0 } }
    func dansPortee(_ f: Fil) -> Bool {
        if let k = portee { return f.classeur == k.id }; if aise.clf == "non" { return classeur(f.classeur) == nil }
        if let c = colPortee { return collection(f) == c }; return true
    }
    /// La collection montrée seule dans le menu.
    var colPortee: String? { portee == nil && aise.clf != "non" ? aise.col.flatMap { collections.contains($0) ? $0 : nil } : nil }
    var nomPortee: String { portee?.nom ?? (aise.clf == "non" ? L("Sans classeur") : aise.col.flatMap { collections.contains($0) ? $0 : nil } ?? (actifs.isEmpty || aise.sanscl == true ? L("Discussions") : L("Classeurs"))) }
    func montrer(classeur k: UUID?) { aise.clf = k?.uuidString; aise.col = nil }
    func montrer(collection c: String) { aise.clf = nil; aise.col = c }
    /// Les filtres de l'affichage du menu : l'état et le dernier message.
    func filtree(_ f: Fil) -> Bool {
        if let n = aise.fde, Date().timeIntervalSince(f.dernierAppel ?? f.cree ?? .distantPast) > Double(n) * 86400 { return false }
        switch aise.fet { case "attend": return etat(f)?.attend == true; case "run": return etat(f) == .run; case "lire": return f.neuf == true; case "pr": return [.brouillon, .ouverte, .verif, .prete, .conflit].contains(f.prEtat); default: return true }
    }
    func quand(_ f: Fil) -> Date { max(f.ouverte ?? .distantPast, f.dernierAppel ?? f.cree ?? .distantPast) }
    /// `l` va de la plus ancienne à la plus récente.
    func enOrdre(_ l: [Fil]) -> [Fil] {
        switch aise.ordrefil { case "nom": l.sorted { $0.titre.localizedStandardCompare($1.titre) == .orderedAscending }; case "cree": l.reversed(); default: l.reversed().enumerated().sorted { a, b in let x = quand(a.element), y = quand(b.element); return x == y ? a.offset < b.offset : x > y }.map(\.element) }
    }
    /// Les discussions qui vont dans la liste : dans la portée, sans les filtres.
    var dansMenu: [Fil] { donnees.fils.filter { visible($0) && dansPortee($0) } }
    func blocs(_ l: [Fil]) -> [BlocMenu] {
        if aise.aplat == true { return l.isEmpty ? [] : [BlocMenu(cle: "tout", nom: L("Discussions"), l: enOrdre(l))] }
        var r: [BlocMenu] = [], reste = l
        if aise.sanscl != true {
            for k in actifs where portee.map({ $0.id == k.id }) ?? (aise.clf != "non" && (aise.col == nil || !collections.contains(aise.col!) || k.collection == aise.col)) { r.append(BlocMenu(cle: "c:" + k.id.uuidString, nom: k.nom, l: enOrdre(l.filter { $0.classeur == k.id }), classeur: k)) }
            let la = Set(r.compactMap(\.classeur?.id)); reste = l.filter { $0.classeur.map { !la.contains($0) } ?? true }
        }
        if portee == nil || aise.sanscl == true {
            // Une copie de travail se range sous le dépôt d'où elle vient.
            let g = Dictionary(grouping: reste) { f in projet(f.projet).map { souche($0).id } }
            for p in donnees.projets.reversed() where p.copieDe == nil || projet(p.copieDe) == nil { if let y = g[p.id], !y.isEmpty { r.append(BlocMenu(cle: "d:" + p.id.uuidString, nom: p.nom, l: enOrdre(y), depot: p)) } }
        }
        let par = Dictionary(uniqueKeysWithValues: r.map { ($0.cle, $0) }), le = { (b: BlocMenu) in b.l.map { $0.dernierAppel ?? $0.cree ?? .distantPast }.max() ?? b.classeur?.cree ?? .distantPast }
        let o = Classeur.ordonner(r.map { .init(cle: $0.cle, nom: $0.nom, le: le($0), epingle: $0.classeur?.epingle == true) }, aise.ordre ?? "", main: aise.main ?? []).compactMap { par[$0.cle] }
        return o.filter { $0.classeur != nil } + o.filter { $0.classeur == nil }
    }
    /// Pose un classeur avant un autre dans le menu : l'ordre devient celui de la personne.
    func placerBloc(_ cle: String, avant: String?) { aise.main = Classeur.placer(blocs(dansMenu).map(\.cle), cle, avant: avant); aise.ordre = "main" }
    func bouger(_ cle: String, _ pas: Int) {
        let l = blocs(dansMenu).map(\.cle); guard let i = l.firstIndex(of: cle), l.indices.contains(i + pas) else { return }
        placerBloc(cle, avant: pas < 0 ? l[i - 1] : l.indices.contains(i + 2) ? l[i + 2] : nil)
    }
    func plie(_ cle: String, defaut: Bool = false) -> Bool { aise.plis?[cle] ?? defaut }
    func plier(_ cle: String, defaut: Bool = false) { let v = !plie(cle, defaut: defaut); var d = aise.plis ?? [:]; d[cle] = v == defaut ? nil : v; aise.plis = d.isEmpty ? nil : d }
    /// L'affichage de départ : ni filtre, ni ordre choisi.
    func affichageDeDepart() { aise.sanscl = nil; aise.aplat = nil; aise.ordre = nil; aise.main = nil; aise.ordrefil = nil; aise.lignes = nil; aise.fet = nil; aise.fde = nil }
    /// Le passage d'un agent, resté tel quel : il ne remplit pas le menu. On le retrouve dans son classeur, ou ici s'il a besoin de la personne.
    func duAgent(_ f: Fil) -> Bool { f.tache != nil && f.epingle != true && f.groupe == nil && f.messages.count { $0.deMoi } < 2 }
    func aVoir(_ f: Fil) -> Bool { MenuCourt.aVoir(etat(f), neuf: f.neuf == true, agent: duAgent(f)) }
    func presse(_ f: Fil) -> Int { page == .fil(f.id) ? 9 : etat(f)?.presse ?? 0 }
    /// « À vous », tous classeurs confondus, le plus pressant d'abord. Une discussion y vient, puis reprend sa place une fois vue.
    var aVous: [Fil] {
        if aise.fet != nil || aise.fde != nil { return [] }
        let l = donnees.fils.reversed().filter { visible($0) && page != .fil($0.id) && aVoir($0) }.map { ($0, etat($0)) }
        return (Signe.attendent + [.ok]).flatMap { s in l.filter { $0.1 == s }.map(\.0) }
    }
    /// Un morceau du message qui contient ce qui est cherché.
    static func extrait(_ f: Fil, _ q: String) -> String? {
        for m in f.messages.reversed() { if let r = m.texte.range(of: q, options: [.caseInsensitive, .diacriticInsensitive]) {
            let a = m.texte.index(r.lowerBound, offsetBy: -30, limitedBy: m.texte.startIndex) ?? m.texte.startIndex, b = m.texte.index(r.upperBound, offsetBy: 60, limitedBy: m.texte.endIndex) ?? m.texte.endIndex
            return (a > m.texte.startIndex ? "…" : "") + m.texte[a..<b].replacingOccurrences(of: "\n", with: " ") + (b < m.texte.endIndex ? "…" : "")
        } }
        return nil
    }
}

/// Le titre de la liste : il dit ce que le menu montre, et le change. Ses boutons viennent au survol ; celui de l'affichage reste là quand un filtre est choisi.
struct TeteMenu: View {
    @Environment(Chantier.self) private var c
    @State private var choix = false
    @State private var dessus = false
    var body: some View {
        let col = c.colPortee, seul = c.portee != nil || col != nil || c.aise.clf == "non", filtre = c.aise.fet != nil || c.aise.fde != nil
        HStack(spacing: 2) {
            Button { choix = true } label: {
                HStack(spacing: 6) { if let k = c.portee { LogoClasseur(k: k) }; Text(c.nomPortee).lineLimit(1); Image(systemName: "chevron.right").font(.wb(size: 8, weight: .bold)) }
                    .font(.wb(size: 12, weight: .medium)).foregroundStyle(seul || dessus || choix ? Palette.encre : Palette.doux).padding(.horizontal, 10).frame(height: 28).contentShape(.rect)
            }
            .buttonStyle(.plain).help(L("Choisir ce que le menu montre")).popover(isPresented: $choix, arrowEdge: .trailing) { ChoixPortee { choix = false } }.repere(.classeurs)
            Spacer(minLength: 0)
            // Presque invisibles, pas retirés : VoiceOver et le clavier les trouvent toujours.
            HStack(spacing: 0) {
                if let k = c.portee { Menu { GestesClasseur(k: k) } label: { points }.menuStyle(.button).buttonStyle(.plain).menuIndicator(.hidden).fixedSize().accessibilityLabel(L("Options du classeur \(k.nom)")) } else if let x = col { Menu { GestesCollection(nom: x) } label: { points }.menuStyle(.button).buttonStyle(.plain).menuIndicator(.hidden).fixedSize().accessibilityLabel(L("Options de la collection \(x)")) }
                AffichageMenu()
                if !seul { Bouton("plus", L("Nouveau classeur")) { c.feuilleClasseur = .identite(nil, depot: nil, fil: nil) } }
            }
            .opacity(dessus || choix || filtre ? 1 : 0.02)
        }
        .contentShape(.rect).onHover { dessus = $0 }.contextMenu { if let k = c.portee { GestesClasseur(k: k) } else if let x = col { GestesCollection(nom: x) } }.repere(.vous)
    }
    private var points: some View { Image(systemName: "ellipsis").foregroundStyle(Palette.doux).frame(width: 28, height: 28).contentShape(.rect) }
}
/// Le bas du menu : une seule ligne de petits logos (le choix du propriétaire). Une de ces pages est ouverte : « Retour » prend leur place.
struct BasMenu: View {
    @Environment(Chantier.self) private var c
    var body: some View {
        let non = c.aise.sansnav ?? []
        if c.page.enBas { LigneMenu("chevron.left", L("Retour")) { c.revenir() } } else {
            HStack(spacing: 4) {
                if !non.contains("cx") { logo(L("Applications")) { c.page = .applications } dessin: { Image(systemName: "powerplug") }.repere(.applications) }
                if !non.contains("prs") { logo(L("Pull requests")) { c.github.onglet = .demandes; c.page = .github } dessin: { Image(systemName: "arrow.triangle.pull") }.repere(.github) }
                if !non.contains("tickets") { logo(L("Tickets")) { c.github.onglet = .tickets; c.page = .github } dessin: { Image(systemName: "ticket") } }
                if !non.contains("usage") { logo(AnneauxVue.dit(c)) { c.page = .usage } dessin: { AnneauxVue() } }
                logo(L("Paramètres")) { c.page = .reglages } dessin: { Image(systemName: "gearshape") }
            }
        }
    }
    private func logo<D: View>(_ nom: String, _ faire: @escaping () -> Void, @ViewBuilder dessin: () -> D) -> some View { LogoBas(nom: nom, faire: faire, dessin: dessin()) }
}
private struct LogoBas<D: View>: View {
    let nom: String, faire: () -> Void, dessin: D
    @State private var dessus = false
    var body: some View {
        Button(action: faire) { dessin.font(.wb(size: 15)).frame(maxWidth: .infinity).frame(height: 38).background(dessus ? Palette.touche.opacity(0.6) : .clear, in: .rect(cornerRadius: 10, style: .continuous)).contentShape(.rect) }
            .buttonStyle(.plain).foregroundStyle(dessus ? Palette.encre : Palette.doux).onHover { dessus = $0 }.help(nom).accessibilityLabel(nom)
    }
}
/// Autant d'anneaux que d'abonnements reliés (le dessin du propriétaire) : Claude dehors, en orange ; ChatGPT dedans, en blanc sur fond sombre et en noir sur fond clair. Chacun part du haut et avance avec la limite la plus entamée du sien.
struct AnneauxVue: View {
    @Environment(Chantier.self) private var c
    @Environment(\.accessibilityReduceMotion) private var calme
    static func lus(_ c: Chantier) -> [Anneau] { c.relies.compactMap { o in Anneau.pris(c.dehors.limites[o]).map { Anneau(outil: o, pc: $0) } } }
    static func dit(_ c: Chantier) -> String {
        let l = lus(c).sorted { $0.pc > $1.pc }; guard let x = l.first else { return L("Utilisation") }
        let p = "\(x.pc) %"
        return L("Utilisation : \(p) de la limite de \(x.outil.nom)") + l.dropFirst().map { " · \($0.outil.nom) \($0.pc) %" }.joined()
    }
    var body: some View {
        let l = Self.lus(c), o = c.relies
        ZStack {
            if l.isEmpty { Image(systemName: "gauge.with.dots.needle.33percent") } else {
                ForEach(Array(o.enumerated()), id: \.element) { i, x in
                    let r: Double = o.count < 2 ? 8.5 : i == 0 ? 10 : 6.8, t = x == .claude ? Palette.couleur(0xd97757) : Palette.encre, pc = l.first { $0.outil == x }?.pc ?? 0
                    Circle().stroke(t.opacity(0.16), lineWidth: 2.8).frame(width: r * 2, height: r * 2)
                    Circle().trim(from: 0, to: Anneau.arc(pc, bout: 0.44 / r)).stroke(t, style: .init(lineWidth: 2.8, lineCap: .round)).rotationEffect(.degrees(-90)).frame(width: r * 2, height: r * 2).opacity(pc > 0 ? 1 : 0).animation(calme ? nil : .easeOut(duration: 0.4), value: pc)
                }
            }
        }
        .frame(width: 24, height: 24).task(id: o) { await c.releverDehors() }
    }
}
/// Le classeur, la collection ou tout ce que le menu montre.
struct ChoixPortee: View {
    @Environment(Chantier.self) private var c
    let fermer: () -> Void
    @State private var q = ""
    var body: some View {
        let l = c.actifs.filter { q.isEmpty || $0.nom.localizedStandardContains(q) }
        VStack(alignment: .leading, spacing: 2) {
            if c.actifs.count > 6 { TextField(L("Rechercher un classeur"), text: $q).textFieldStyle(.plain).padding(.horizontal, 10).frame(height: 32).cadre(Palette.champ, coins: 16).padding(.bottom, 4) }
            ScrollView {
                VStack(alignment: .leading, spacing: 2) {
                    if q.isEmpty {
                        LigneMenu("tray.full", c.actifs.isEmpty ? L("Toutes les discussions") : L("Tous les classeurs"), choisie: c.portee == nil && c.aise.clf != "non" && c.aise.col == nil) { c.montrer(classeur: nil); fermer() }
                        if !c.actifs.isEmpty { LigneMenu("tray", L("Sans classeur"), choisie: c.aise.clf == "non") { c.aise.clf = "non"; c.aise.col = nil; fermer() } }
                    }
                    ForEach(q.isEmpty ? c.collections : [], id: \.self) { x in LigneMenu("square.stack", x, choisie: c.aise.col == x, action: { c.montrer(collection: x); fermer() }) { compte(c.donnees.fils.filter { c.visible($0) && c.collection($0) == x }) }.contextMenu { GestesCollection(nom: x) } }
                    ForEach(l) { k in LigneClasseur(k: k, choisie: c.portee?.id == k.id) { c.montrer(classeur: k.id); fermer() } }
                    if l.isEmpty, !q.isEmpty { Text(L("Aucun résultat.")).foregroundStyle(Palette.doux).padding(10) }
                }
            }
            .frame(maxHeight: 340).fixedSize(horizontal: false, vertical: true)
            Trait().padding(.vertical, 4)
            LigneMenu("plus", L("Nouveau classeur")) { fermer(); c.feuilleClasseur = .identite(nil, depot: nil, fil: nil) }
            LigneMenu("square.stack", L("Nouvelle collection")) { fermer(); c.feuilleClasseur = .collection(nil) }
            LigneMenu("folder.badge.plus", L("Ouvrir un dossier")) { fermer(); c.ouvrirDossier() }
            LigneMenu("arrow.triangle.pull", L("Dépôt GitHub")) { fermer(); c.github.onglet = .depots; c.page = .github }
            LigneMenu("shippingbox", L("Dépôts"), choisie: c.page == .projets) { fermer(); c.page = .projets }
        }
        .padding(8).frame(width: 280).environment(\.surVerre, true).foregroundStyle(Palette.encre).preferredColorScheme(Palette.schema)
    }
    @ViewBuilder private func compte(_ l: [Fil]) -> some View { let n = c.attendent(l); if n > 0 { Text(String(n)).foregroundStyle(Palette.sens(.orange)).monospacedDigit().accessibilityLabel(L("Vous attendent : \(String(n))")) } }
}
struct LigneClasseur: View {
    @Environment(Chantier.self) private var c
    let k: Classeur; var choisie = false; let action: () -> Void
    @State private var dessus = false
    var body: some View {
        let n = c.attendent(c.discussions(k).filter { c.visible($0) })
        Button(action: action) {
            HStack(spacing: 9) { LogoClasseur(k: k, cote: 22); Text(k.nom).lineLimit(1); if k.partage != nil { Image(systemName: "person.2").font(.wb(size: 11)).foregroundStyle(Palette.doux).accessibilityLabel(L("Classeur partagé")) }; Spacer(minLength: 0); if n > 0 { Text(String(n)).foregroundStyle(Palette.sens(.orange)).monospacedDigit().accessibilityLabel(L("Vous attendent : \(String(n))")) } }
                .font(.wb(size: 13.5)).padding(.horizontal, 8).frame(height: 34).background(choisie ? Palette.touche : dessus ? Palette.touche.opacity(0.5) : .clear, in: .rect(cornerRadius: 11, style: .continuous)).contentShape(.rect)
        }
        .buttonStyle(.plain).onHover { dessus = $0 }.contextMenu { GestesClasseur(k: k) }.accessibilityAddTraits(choisie ? .isSelected : [])
    }
}
/// Les gestes d'un classeur, au clic droit.
struct GestesClasseur: View {
    @Environment(Chantier.self) private var c
    let k: Classeur
    var body: some View {
        let lit = k.partage?.lit == true
        Button(L("Ouvrir le classeur")) { c.ouvrirClasseur(k.id) }
        if k.archive == true { Button(L("Remettre dans le menu")) { c.archiver(k) } } else { gestes(lit) }
        Divider()
        Button(L("Supprimer"), role: .destructive) { c.supprimerClasseur(k.id) }
    }
    @ViewBuilder private func gestes(_ lit: Bool) -> some View {
        Button(L("Nouvelle discussion")) { Task { await c.nouvelleDans(k.id) } }
        if k.repartiteur == true { Button(L("Répartiteur")) { Task { await c.ouvrirRepartiteur(k.id) } } }
        Divider()
        Button(L("Nom, icône et couleur")) { c.feuilleClasseur = .identite(k.id, depot: nil, fil: nil) }.disabled(lit)
        Button(k.epingle == true ? L("Désépingler") : L("Épingler")) { c.changerClasseur(k.id) { $0.epingle = k.epingle == true ? nil : true } }
        Button(L("Monter")) { c.bouger("c:" + k.id.uuidString, -1) }
        Button(L("Descendre")) { c.bouger("c:" + k.id.uuidString, 1) }
        Menu(L("Collection")) { ChoixCollection(k: k) }
        Button(L("Réglages")) { c.ouvrirClasseur(k.id, .reglages) }
        Button(L("Archiver le classeur")) { c.archiver(k) }
    }
}
struct GestesCollection: View {
    @Environment(Chantier.self) private var c
    let nom: String
    var body: some View { Button(L("Nouvelle discussion")) { c.montrer(collection: nom); c.classeurNeuf = nil; c.page = .accueil }; Button(L("Nouveau classeur")) { c.feuilleClasseur = .identite(nil, depot: nil, fil: nil, collection: nom) }; Divider(); Button(L("Renommer")) { c.feuilleClasseur = .nomCollection(nom) }; Button(L("Supprimer la collection"), role: .destructive) { c.feuilleClasseur = .oterCollection(nom) } }
}
/// Les gestes d'un dépôt du menu, hors des classeurs. Aucun ne touche aux fichiers.
struct GestesDepot: View {
    @Environment(Chantier.self) private var c
    let p: Projet
    var body: some View {
        Button(L("Nouvelle discussion")) { c.nouveau(p.id) }
        if p.sans != true {
            Divider(); Button(L("En faire un classeur")) { c.feuilleClasseur = .identite(nil, depot: p.id, fil: nil) }
            if !c.actifs.isEmpty { Button(L("Ranger dans un classeur")) { c.feuilleClasseur = .versClasseur(p.id) } }
            Button(L("Réglages")) { c.regle = p }; Divider(); Button(L("Retirer du menu"), role: .destructive) { c.feuilleClasseur = .retirerDepot(p.id) }
        }
    }
}
struct ChoixCollection: View {
    @Environment(Chantier.self) private var c
    let k: Classeur
    var body: some View {
        ForEach(c.collections, id: \.self) { x in Button { c.ranger(k, collection: x) } label: { if k.collection == x { Label(x, systemImage: "checkmark") } else { Text(x) } } }
        if k.collection.map({ c.collections.contains($0) }) == true { Button(L("Aucune")) { c.changerClasseur(k.id) { $0.collection = nil } } }
        Divider(); Button(L("Nouvelle collection")) { c.feuilleClasseur = .collection(k.id) }
    }
}
/// Comment le menu range et ce qu'il cache.
struct AffichageMenu: View {
    @Environment(Chantier.self) private var c
    private func de(_ k: WritableKeyPath<Confort, String?>) -> Binding<String> { Binding { c.aise[keyPath: k] ?? "" } set: { c.aise[keyPath: k] = $0.isEmpty ? nil : $0 } }
    var body: some View {
        Menu {
            Picker(L("Grouper par"), selection: Binding { c.aise.aplat == true ? 2 : c.aise.sanscl == true ? 1 : 0 } set: { c.aise.aplat = $0 == 2 ? true : nil; c.aise.sanscl = $0 == 1 ? true : nil }) { Text(L("Classeur")).tag(0); Text(L("Dépôt")).tag(1); Text(L("Aucun groupe")).tag(2) }.pickerStyle(.menu)
            Picker(L("Ordre des blocs"), selection: de(\.ordre)) { Text(L("Dernier message")).tag(""); Text(L("Nom")).tag("nom"); Text(L("À la main")).tag("main") }.pickerStyle(.menu)
            Picker(L("Ordre des discussions"), selection: de(\.ordrefil)) { Text(L("Dernière ouverte")).tag(""); Text(L("Date de création")).tag("cree"); Text(L("Nom")).tag("nom") }.pickerStyle(.menu)
            Picker(L("Lignes"), selection: de(\.lignes)) { Text(L("Compactes")).tag(""); Text(L("Détaillées")).tag("d") }.pickerStyle(.menu)
            Section(L("Montrer")) {
                Picker(L("État"), selection: de(\.fet)) { Text(L("Tous")).tag(""); Text(L("Vous attendent")).tag("attend"); Text(L("Au travail")).tag("run"); Text(L("Pas encore lues")).tag("lire"); Text(L("Avec une pull request ouverte")).tag("pr") }.pickerStyle(.menu)
                Picker(L("Dernier message"), selection: Binding { c.aise.fde ?? 0 } set: { c.aise.fde = $0 == 0 ? nil : $0 }) { Text(L("Depuis toujours")).tag(0); Text(L("24 heures")).tag(1); Text(L("7 jours")).tag(7); Text(L("30 jours")).tag(30) }.pickerStyle(.menu)
            }
            if c.aise.fet != nil || c.aise.fde != nil { Button(L("Tout montrer")) { c.aise.fet = nil; c.aise.fde = nil } }
            Button(L("Revenir à l’affichage de départ")) { c.affichageDeDepart() }
        } label: { Image(systemName: "line.3.horizontal.decrease").font(.wb(size: 13, weight: .medium)).foregroundStyle(c.aise.fet != nil || c.aise.fde != nil ? Palette.accent : Palette.doux).frame(width: 30, height: 30).contentShape(.rect) }
            .menuStyle(.button).buttonStyle(.plain).menuIndicator(.hidden).fixedSize().help(L("Affichage du menu")).accessibilityLabel(L("Affichage du menu"))
    }
}

/// La liste des discussions.
struct ListeFils: View {
    @Environment(Chantier.self) private var c
    let cherche: String
    /// Combien de lignes chaque bloc montre en ce moment.
    @State private var montre: [String: Int] = [:]
    @State private var cible: String?

    var body: some View {
        let q = cherche.trimmingCharacters(in: .whitespacesAndNewlines)
        if !q.isEmpty { resultats(q) } else { liste }
    }

    // MARK: La recherche

    @ViewBuilder private func resultats(_ q: String) -> some View {
        let tous = Array(c.donnees.fils.reversed().filter { $0.essaiDe == nil && !$0.messages.isEmpty }), ici = tous.filter { c.dansPortee($0) }
        let k = c.classeurs.filter { $0.nom.localizedStandardContains(q) }
        if !k.isEmpty { titre(L("Classeurs")); ForEach(k) { x in LigneClasseur(k: x) { c.ouvrirClasseur(x.id) } } }
        let a = partie(ici, q)
        if !a.noms.isEmpty { titre(L("Titres")); ForEach(a.noms.prefix(50)) { LigneFil(f: $0) } }
        if !a.dedans.isEmpty { titre(L("Dans les messages")); ForEach(a.dedans.prefix(50), id: \.0.id) { LigneFil(f: $0.0, extrait: $0.1) } }
        // Le menu ne montre qu'une partie : ce qui est ailleurs se trouve quand même.
        let dehors = ici.count == tous.count ? [] : tous.filter { f in !c.dansPortee(f) && (f.titre.localizedStandardContains(q) || f.messages.contains { $0.texte.localizedStandardContains(q) }) }
        if !dehors.isEmpty { titre(c.portee != nil ? L("Hors de ce classeur") : c.aise.clf == "non" ? L("Dans un classeur") : L("Hors de cette collection")); ForEach(dehors.prefix(30)) { LigneFil(f: $0) } }
        if k.isEmpty, a.noms.isEmpty, a.dedans.isEmpty, dehors.isEmpty { mot(L("Aucun résultat.")) }
    }
    private func partie(_ l: [Fil], _ q: String) -> (noms: [Fil], dedans: [(Fil, String)]) {
        var n: [Fil] = [], d: [(Fil, String)] = []
        for f in l { if f.titre.localizedStandardContains(q) { n.append(f) } else if d.count < 50, let x = Chantier.extrait(f, q) { d.append((f, x)) } }
        return (n, d)
    }

    // MARK: La liste

    private var filtre: Bool { c.aise.fet != nil || c.aise.fde != nil }
    private func ouverte(_ f: Fil) -> Bool { c.page == .fil(f.id) }
    @ViewBuilder private var liste: some View {
        let vous = c.aVous, la = Set(vous.map(\.id)), monde = c.donnees.fils.filter { c.visible($0) && !la.contains($0.id) }
        if !vous.isEmpty { titre(L("À vous")).help(L("Ce qui attend une réponse de vous")); lignes("vous", vous) }
        // Ce que fait un agent ne remplit pas le menu.
        let tout = monde.filter { c.dansPortee($0) && (filtre || !c.duAgent($0) || ouverte($0)) }, l = tout.filter { c.filtree($0) || ouverte($0) }, cachees = tout.count - l.count
        let haut = c.enOrdre(l.filter { $0.epingle == true }), encours = c.aise.encours == true ? c.enOrdre(l.filter { f in f.epingle != true && (f.neuf == true || c.etat(f).map { $0.attend || $0 == .run } == true) }) : [], pris = Set(encours.map(\.id))
        if filtre {
            HStack { Text(cachees == 0 ? L("Filtre : rien n’est caché") : cachees == 1 ? L("Filtre : 1 discussion cachée") : L("Filtre : \(String(cachees)) discussions cachées")).foregroundStyle(Palette.doux).lineLimit(1); Spacer(); Button(L("Tout montrer")) { c.aise.fet = nil; c.aise.fde = nil }.buttonStyle(.plain).foregroundStyle(Palette.accent) }.font(.wb(size: 12)).padding(.horizontal, 10).padding(.top, 6)
        }
        if !haut.isEmpty { bloc("haut", L("Épinglées"), haut, max: 10) }
        if !encours.isEmpty { bloc("encours", L("En cours"), encours, max: 10) }
        let b = c.blocs(l.filter { $0.epingle != true && !pris.contains($0.id) }).filter { !filtre || !$0.l.isEmpty }
        ForEach(b) { x in
            // Un seul classeur montré : son nom est déjà écrit en haut.
            if x.classeur != nil, x.classeur?.id == c.portee?.id { contenu(x, seul: true) } else {
                if x.classeur == nil, x.cle == b.first(where: { $0.classeur == nil })?.cle, b.contains(where: { $0.classeur != nil }) { titre(L("Discussions")) }
                entete(x); if !c.plie(x.cle) { contenu(x) } else { ForEach(x.l.filter(ouverte)) { LigneFil(f: $0) } }
            }
        }
        if tout.isEmpty, b.isEmpty, vous.isEmpty, !filtre { mot(c.colPortee != nil ? L("Cette collection est vide. Ajoutez-y un classeur, ou déplacez-y une discussion.") : L("Vos discussions apparaîtront ici.")) }
        // Ce qui attend la personne ailleurs et la discussion ouverte restent visibles, à part.
        let dehors = monde.reversed().filter { !c.dansPortee($0) && (ouverte($0) || c.etat($0)?.attend == true) }
        if !dehors.isEmpty { titre(c.portee != nil ? L("Hors de ce classeur") : c.aise.clf == "non" ? L("Dans un classeur") : L("Hors de cette collection")); lignes("dehors", Array(dehors)) }
        let tard = c.donnees.fils.filter { ($0.revient ?? .distantPast) > Date() && c.dansPortee($0) }, vieux = c.donnees.fils.reversed().filter { ($0.range == true || c.dort($0)) && $0.essaiDe == nil && c.dansPortee($0) }, dorment = c.classeurs.filter { $0.archive == true }
        if !tard.isEmpty { titre(L("Reportées")); ForEach(tard) { f in LigneFil(f: f).help(f.revient.map(Heures.dire) ?? "") } }
        if !vieux.isEmpty || !dorment.isEmpty {
            Pli(nom: L("Archivées"), l: Array(vieux), ferme: c.plie("archives", defaut: true)) { c.plier("archives", defaut: true) }
            if !c.plie("archives", defaut: true) { ForEach(dorment) { k in LigneClasseur(k: k) { c.ouvrirClasseur(k.id) } }; lignes("archives", vieux.filter { !c.dort($0) }, 25) }
        }
    }
    private func bloc(_ cle: String, _ nom: String, _ l: [Fil], max: Int = 5, groupe: (g: String, k: UUID?)? = nil) -> some View {
        Group { Pli(nom: nom, l: l, ferme: c.plie(cle)) { c.plier(cle) }.contextMenu { if let y = groupe { Button(L("Modifier le groupe \(y.g)")) { c.groupeRegle = y }; Button(L("Défaire le groupe")) { c.renommerGroupe(y.g, y.k, nil) } } }; if !c.plie(cle) { lignes(cle, l, max) } else { ForEach(l.filter(ouverte)) { LigneFil(f: $0) } } }
    }
    @ViewBuilder private func entete(_ x: BlocMenu) -> some View {
        Pli(nom: c.voile(x.nom), l: x.l, ferme: c.plie(x.cle), classeur: x.classeur, image: x.depot?.image, depot: x.depot?.sans == true ? nil : x.depot) { c.plier(x.cle) } neuf: { if let k = x.classeur { Task { await c.nouvelleDans(k.id) } } else if let p = x.depot { c.nouveau(p.id) } }
            .background(cible == x.cle ? Palette.touche : .clear, in: .rect(cornerRadius: 11, style: .continuous))
            .draggable("bloc:" + x.cle)
            .dropDestination(for: String.self) { l, _ in deposer(l.first, sur: x) } isTargeted: { cible = $0 ? x.cle : cible == x.cle ? nil : cible }
            .contextMenu { if let k = x.classeur { GestesClasseur(k: k) } else if let p = x.depot { GestesDepot(p: p) } }
    }
    /// Une discussion posée sur un classeur y entre ; un classeur posé sur un autre prend sa place.
    private func deposer(_ s: String?, sur x: BlocMenu) -> Bool {
        guard let s else { return false }
        if s.hasPrefix("fil:"), let f = UUID(uuidString: String(s.dropFirst(4))), c.aise.sanscl != true {
            // Lâchée hors d'un classeur : elle en sort. Si le menu montre une collection, elle y reste.
            if x.classeur == nil, let n = c.colPortee { c.ranger(f, collection: n) } else { c.ranger(f, dans: x.classeur?.id) }; return true
        }
        if s.hasPrefix("bloc:") { let k = String(s.dropFirst(5)); guard k != x.cle else { return false }; c.placerBloc(k, avant: x.cle); return true }
        return false
    }
    /// Les groupes d'un bloc, puis ses autres discussions. Un classeur vide ne montre que son nom.
    @ViewBuilder private func contenu(_ x: BlocMenu, seul: Bool = false) -> some View {
        let l = x.l, g = Array(Set(l.compactMap(\.groupe))).sorted { $0.localizedStandardCompare($1) == .orderedAscending }
        ForEach(g, id: \.self) { n in let cle = x.cle + "/" + n
            bloc(cle, n, l.filter { $0.groupe == n }, groupe: (n, x.classeur?.id)).dropDestination(for: String.self) { s, _ in
                guard let y = s.first, y.hasPrefix("fil:"), let f = UUID(uuidString: String(y.dropFirst(4))) else { return false }; c.ranger(f, dans: x.classeur?.id ?? c.filDe(f)?.classeur, groupe: n); return true
            }
        }
        let seules = l.filter { $0.groupe == nil }
        if !l.isEmpty { lignes(x.cle, seules, seul ? 25 : x.cle == "tout" ? 80 : x.depot?.sans == true ? 10 : 5) } else if seul { mot(L("Pas encore de discussion.")) }
    }
    /// Quelques lignes, puis « Tout voir » : le menu reste court avec des centaines de discussions. Celles qui pressent se voient d'abord ; s'il en reste une cachée, le point est sur « Tout voir ».
    @ViewBuilder private func lignes(_ cle: String, _ l: [Fil], _ max: Int = 5) -> some View {
        let plus = montre[cle] ?? 0, t = MenuCourt.courte(l, max + plus) { c.presse($0) }
        ForEach(t.vues) { f in LigneFil(f: f).draggable("fil:" + f.id.uuidString) }
        if !t.reste.isEmpty { suite(L("Tout voir (\(String(l.count)))"), t.reste.compactMap { c.etat($0) }.max { $0.presse < $1.presse }) { montre[cle] = plus + 100 } } else if plus > 0, l.count > max { suite(L("Voir moins"), nil) { montre[cle] = nil } }
    }
    private func suite(_ t: String, _ s: Signe?, _ faire: @escaping () -> Void) -> some View {
        Button(action: faire) { HStack(spacing: 8) { PointVue(s: s); Text(t); Spacer(minLength: 0) }.font(.wb(size: 12.5)).foregroundStyle(Palette.doux).padding(.horizontal, 10).frame(height: 30).contentShape(.rect) }.buttonStyle(.plain)
    }
    private func titre(_ t: String) -> some View { Text(t).font(.wb(size: 12, weight: .medium)).foregroundStyle(Palette.doux).lineLimit(1).frame(minHeight: 30).padding(.leading, 10).padding(.top, 10).accessibilityAddTraits(.isHeader) }
    private func mot(_ t: String) -> some View { Text(t).font(.wb(size: 12.5)).foregroundStyle(Palette.doux).padding(10) }
}
/// Le nom d'un bloc, qui se replie. Replié, il dit combien il a de discussions et ce qui presse.
private struct Pli: View {
    @Environment(Chantier.self) private var c
    let nom: String, l: [Fil], ferme: Bool; var classeur: Classeur? = nil, image: String? = nil, depot: Projet? = nil; let plier: () -> Void; var neuf: (() -> Void)? = nil
    @State private var dessus = false
    var body: some View {
        HStack(spacing: 6) {
            Button(action: plier) {
                HStack(spacing: 7) {
                    // Le dessin du bloc devient une flèche au survol.
                    let fleche = Image(systemName: "chevron.right").font(.wb(size: 9, weight: .bold)).rotationEffect(.degrees(ferme ? 0 : 90)).foregroundStyle(Palette.doux)
                    if classeur != nil || image != nil { ZStack { if dessus { fleche } else if let classeur { LogoClasseur(k: classeur) } else if let image { Image(systemName: image).font(.wb(size: 12)).foregroundStyle(Palette.doux) } }.frame(width: 20, height: 20) }
                    Text(nom).font(.wb(size: 12.5, weight: classeur == nil ? .medium : .semibold)).foregroundStyle(classeur == nil && depot == nil ? Palette.doux : Palette.encre).lineLimit(1)
                    if classeur == nil, image == nil, dessus || ferme { fleche }
                    Spacer(minLength: 0)
                    // Replié, il ne garde qu'un point, si quelque chose s'y passe.
                    if ferme, let s = l.compactMap({ c.etat($0) }).max(by: { $0.presse < $1.presse }), s.point != nil { PointVue(s: s) }
                    if dessus, !l.isEmpty { Text(String(l.count)).font(.wb(size: 11)).foregroundStyle(Palette.doux).monospacedDigit() }
                }
                .contentShape(.rect)
            }
            .buttonStyle(.plain).accessibilityLabel(ferme ? L("Déplier \(nom)") : L("Replier \(nom)"))
            if let classeur, dessus { Menu { GestesClasseur(k: classeur) } label: { Image(systemName: "ellipsis").foregroundStyle(Palette.doux) }.menuStyle(.button).buttonStyle(.plain).menuIndicator(.hidden).fixedSize().accessibilityLabel(L("Options du classeur \(nom)")) }
            if let depot, dessus { Menu { GestesDepot(p: depot) } label: { Image(systemName: "ellipsis").foregroundStyle(Palette.doux) }.menuStyle(.button).buttonStyle(.plain).menuIndicator(.hidden).fixedSize().accessibilityLabel(L("Options du dépôt \(nom)")) }
            if let neuf, dessus { Bouton("square.and.pencil", L("Nouvelle discussion dans \(nom)"), neuf) }
        }
        .frame(minHeight: 32).padding(.leading, 8).padding(.trailing, 6).padding(.top, 8).onHover { dessus = $0 }
    }
}
#endif
