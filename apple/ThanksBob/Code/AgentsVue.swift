#if os(macOS)
import Atelier
import SwiftUI

// Les agents : une demande qui repart seule, ou quand la personne la lance, depuis n'importe où (discussion, menu « / », palette, voix, menus). Même travail que docs/js/agents-wb.js.
// L'IA propose, la personne crée : rien n'est enregistré ni lancé sans un clic.

/// L'agent en cours d'écriture : neuf, repris d'un exemple ou d'une discussion, ou déjà là (`tache`).
struct AgentNeuf: Identifiable, Equatable {
    var id = UUID(), tache: UUID?, nom = "", message = "", rythme = Tache.Rythme.jour, heure = 9, minute = 0, jour = 1, toutes = 6, projet: UUID?, classeur: UUID?, copie = false
    /// Son IA, sa skill, le dépôt GitHub qu'il surveille, ses règles ; pour un flux, son schéma et les mails attendus.
    var ia: String? = nil, skill: String? = nil, depot = "", regles = ReglesAgent.depart, boite: String? = nil, mots = "", flux: FluxAgent? = nil
    /// La version reprise, quand il revient à une ancienne.
    var deVersion: Int?
    /// La carte d'où il vient : elle retient l'agent créé.
    var carte: Carte?; struct Carte: Equatable { var fil: UUID, message: UUID, i: Int }
    init() {}
    init(_ t: Tache) { tache = t.id; nom = t.nom ?? ""; message = t.demande; rythme = t.rythme; heure = t.heure; minute = t.minute; jour = t.jour ?? 1; toutes = t.toutes ?? 6; projet = t.projet; classeur = t.classeur; copie = t.copie == true; poser(t.reglages) }
    /// Reprend tous les réglages d'une version. Un agent d'avant les règles n'en a pas : il suit l'accès de la personne.
    mutating func poser(_ r: ReglagesAgent) {
        nom = r.nom; message = r.demande; rythme = r.rythme; heure = r.heure; minute = r.minute; jour = r.jour ?? 1; toutes = r.toutes ?? 6; projet = r.projet; classeur = r.classeur; copie = r.copie == true
        ia = r.ia; skill = r.skills?.first; depot = r.depot ?? ""; regles = r.regles ?? ReglesAgent(); boite = r.boite; mots = r.mots ?? ""; flux = r.flux
    }
    /// Ce qui s'enregistre. Le jour et le nombre d'heures ne restent que pour le rythme qui s'en sert.
    func reglages(_ ou: UUID) -> ReglagesAgent {
        var r = ReglagesAgent(projet: ou); r.nom = String(nom.trimmingCharacters(in: .whitespacesAndNewlines).prefix(80)); r.demande = message.trimmingCharacters(in: .whitespacesAndNewlines); r.ia = ia; r.skills = skill.map { [$0] }; r.copie = copie ? true : nil; r.classeur = classeur
        r.rythme = rythme; r.heure = heure; r.minute = minute; r.jour = rythme == .hebdo ? jour : nil; r.toutes = rythme == .heures ? toutes : nil
        r.depot = rythme == .pr && !depot.isEmpty ? depot : nil; r.regles = regles.propres; r.boite = rythme == .mail ? boite ?? "gmail" : nil; let q = mots.trimmingCharacters(in: .whitespacesAndNewlines); r.mots = rythme == .mail && !q.isEmpty ? q : nil; r.flux = flux; return r
    }
    init(_ p: Agents.Propose) { proposer(p) }
    mutating func proposer(_ p: Agents.Propose) { nom = p.nom; message = p.message; rythme = p.rythme; heure = p.heure; minute = p.minute; jour = p.jour; toutes = p.toutes }
}

extension Chantier {
    /// L'IA n'apprend que Working Bob a des agents que si la discussion en parle. Jamais quand un agent vient de partir.
    func parleAgents(_ f: Fil) -> Bool { if prepas[f.id] != nil { return false }; let l = f.messages.filter(\.deMoi); return !(f.tache != nil && l.count < 2) && l.suffix(3).contains { Agents.concerne($0.texte) } }
    /// « Toutes les 6 heures », « Chaque lundi à 9:00 ».
    static func rythme(_ r: Tache.Rythme, _ h: Int, _ m: Int, jour: Int, toutes: Int) -> String {
        let quand = Heures.heure(Calendar.current.date(bySettingHour: h, minute: m, second: 0, of: Date()) ?? Date())
        return switch r { case .main: L("Quand vous le lancez"); case .hebdo: L("Chaque \(jourDe(jour)) à \(quand)"); case .heures: L("Toutes les \(String(toutes)) heures"); case .semaine: L("En semaine à \(quand)"); case .jour: L("Tous les jours à \(quand)"); case .une: L("Une fois à \(quand)"); case .pr: L("Quand une pull request s’ouvre"); case .mail: L("Quand un mail arrive") }
    }
    static func rythme(_ t: Tache) -> String { rythme(t.rythme, t.heure, t.minute, jour: t.jour ?? 1, toutes: t.toutes ?? 6) }
    /// Le nom d'un jour, 0 pour dimanche.
    static func jourDe(_ j: Int) -> String { let l = Calendar.current.weekdaySymbols; return l.indices.contains(j) ? l[j] : "" }
    /// Range un agent, neuf ou modifié.
    @discardableResult func poser(_ a: AgentNeuf) async -> Tache? {
        var ou = a.projet; if projet(ou) == nil { ou = await lieuSans() }; guard let ou else { return nil }
        let i = donnees.taches?.firstIndex { $0.id == a.tache }, avant = i.map { donnees.taches![$0] }, suivi = avant.map { [$0.rythme.rawValue, $0.depot ?? "", $0.boite ?? "", $0.mots ?? ""] }
        var t = Tache.enregistrer(avant, a.reglages(ou), de: a.deVersion); t.prochain = t.suivant(apres: Date()); if avant == nil, t.flux != nil { t.active = false }
        // Un départ neuf, ou qui suit autre chose : ce qui est déjà ouvert ou déjà arrivé ne compte pas.
        t.surveiller(neuf: suivi != [t.rythme.rawValue, t.depot ?? "", t.boite ?? "", t.mots ?? ""])
        if let i { donnees.taches![i] = t } else { donnees.taches = (donnees.taches ?? []) + [t] }
        vieAgents.prLe = .distantPast; vieAgents.mailLe = .distantPast
        if let k = a.carte { changer(k.fil) { f in if let i = f.messages.firstIndex(where: { $0.id == k.message }), f.messages[i].agents?.indices.contains(k.i) == true { f.messages[i].agents![k.i].cree = t.id } } }
        return t
    }
    /// Un agent proposé dans une discussion : même dépôt, même classeur. Un agent du même nom se met à jour.
    func agentPropose(_ f: Fil, _ m: MessageCode, _ i: Int) -> AgentNeuf? {
        guard let p = m.agents, p.indices.contains(i), p[i].lance != true else { return nil }; let deja = Agents.nomme(donnees.taches ?? [], p[i].nom); var a = deja.map { AgentNeuf($0) } ?? AgentNeuf(); a.proposer(p[i]); a.projet = projet(f.projet).map { souche($0).id }; a.classeur = f.classeur; a.carte = .init(fil: f.id, message: m.id, i: i); return a
    }
    /// Un message qui ne fait que lancer un agent n'a pas besoin d'une IA pour être compris.
    func agentDirect(_ t: String) -> Bool { if ["/agent", "/agents"].contains(t.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()) { listeAgents = true; return true }; guard let x = Agents.aLancer(t, donnees.taches ?? []) else { return false }; lancerTache(x); return true }
}

/// La carte sous une réponse : l'agent proposé, à créer d'un clic.
struct AgentsCarte: View {
    @Environment(Chantier.self) private var c
    let f: Fil, m: MessageCode
    var body: some View {
        ForEach(Array((m.agents ?? []).enumerated()), id: \.offset) { i, p in
            let la = c.donnees.taches ?? [], fait = la.first { $0.id == p.cree }, deja = Agents.nomme(la, p.nom), t = fait ?? (p.lance == true ? deja : nil)
            VStack(alignment: .leading, spacing: 10) {
                if p.lance == true, t == nil { Text(L("L’agent « \(p.nom) » n’existe pas ou plus.")).foregroundStyle(Palette.doux) } else {
                    HStack(spacing: 10) {
                        Image(systemName: "clock").foregroundStyle(Palette.accent)
                        VStack(alignment: .leading, spacing: 1) { Text(t?.titre ?? p.nom).bold(); Text(lignes(t, p)).font(.callout).foregroundStyle(Palette.doux) }; Spacer()
                        if fait != nil { Label(L("Créé"), systemImage: "checkmark").foregroundStyle(Palette.vert) }
                    }
                    if fait == nil { Text(t?.demande ?? p.message).fixedSize(horizontal: false, vertical: true) }
                    Souple {
                        if let t { Button(L("Lancer maintenant")) { c.lancerTache(t) }.buttonStyle(Premier()); Button(L("Modifier")) { c.feuilleAgent = AgentNeuf(t) }.buttonStyle(Second()) } else {
                            Button(deja == nil ? L("Créer et lancer") : L("Mettre à jour et lancer")) { poser(i, lancer: true) }.buttonStyle(Premier()); Button(deja == nil ? L("Créer") : L("Mettre à jour")) { poser(i, lancer: false) }.buttonStyle(Second()); Button(L("Modifier")) { c.feuilleAgent = c.agentPropose(f, m, i) }.buttonStyle(Second())
                        }
                    }
                    if t == nil, p.rythme != .main { Text(L("Il part tout seul tant que Working Bob est ouvert ; un départ manqué se rattrape à l’ouverture suivante.")).font(.callout).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true) }
                }
            }
            .padding(14).frame(maxWidth: .infinity, alignment: .leading).cadre()
        }
    }
    private func lignes(_ t: Tache?, _ p: Agents.Propose) -> String {
        let r = t.map(Chantier.rythme) ?? Chantier.rythme(p.rythme, p.heure, p.minute, jour: p.jour, toutes: p.toutes), d = c.projet(t?.projet ?? f.projet).map { c.souche($0).nom } ?? ""
        return ([r, d] + (t?.active == true ? t?.prochain.map { [L("Prochain départ : \(Heures.dire($0))")] } ?? [] : [])).filter { !$0.isEmpty }.joined(separator: " · ")
    }
    private func poser(_ i: Int, lancer: Bool) { guard let a = c.agentPropose(f, m, i) else { return }; Task { if let t = await c.poser(a) { if lancer { c.lancerTache(t) } else { c.annonce = L("Agent créé : \(t.titre)") } } } }
}

/// Les agents dans les réglages, ou ceux d'un classeur.
struct TachesVue: View {
    @Environment(Chantier.self) private var c
    /// Le classeur dont on montre les agents. Rien : tous.
    var classeur: UUID? = nil
    var body: some View {
        Text(L("Un agent refait une demande tout seul, à l’heure choisie, ou quand vous le lancez, dans une nouvelle discussion. Il part tant que Working Bob est ouvert ; un départ manqué se rattrape à l’ouverture suivante. Il se crée et se lance aussi depuis une discussion, le menu « / », ⌘ K ou à la voix.")).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true)
        Button { ouvrir(AgentNeuf()) } label: { Label(L("Nouvel agent"), systemImage: "plus") }.buttonStyle(Premier())
        let l = (c.donnees.taches ?? []).filter { classeur == nil || $0.classeur == classeur }
        if l.isEmpty { Text(L("Pas encore d’agent.")).foregroundStyle(Palette.doux) } else {
            VStack(spacing: 0) {
                ForEach(l) { t in
                    HStack {
                        VStack(alignment: .leading, spacing: 2) { Text(t.titre).bold().lineLimit(2); Text([Chantier.rythme(t), classeur == nil ? c.classeur(t.classeur)?.nom ?? "" : "", c.projet(t.projet)?.nom ?? "", t.active ? t.prochain.map { L("Prochain départ : \(Heures.dire($0))") } ?? "" : ""].filter { !$0.isEmpty }.joined(separator: " · ")).font(.callout).foregroundStyle(Palette.doux) }
                        Spacer()
                        if t.prochain != nil || t.rythme == .pr || t.rythme == .mail { Toggle("", isOn: Binding { t.active } set: { c.marcheAgent(t, $0) }).labelsHidden().toggleStyle(Bascule()).controlSize(.small).accessibilityLabel(L("Activer \(t.titre)")) }
                        Bouton("play", L("Lancer \(t.titre)")) { c.lancerTache(t) }; Bouton("pencil", L("Modifier \(t.titre)")) { c.feuilleAgent = AgentNeuf(t) }
                        Bouton("trash", L("Supprimer \(t.titre)")) { c.donnees.taches?.removeAll { $0.id == t.id } }
                    }
                    .padding(12); if t.id != l.last?.id { Trait() }
                }
            }
            .cadre()
        }
        Text(L("Partir d’un exemple")).font(.headline)
        VStack(spacing: 0) {
            ForEach(Array(Self.exemples.enumerated()), id: \.offset) { i, x in
                HStack { VStack(alignment: .leading, spacing: 2) { Text(x.nom).bold(); Text(Chantier.rythme(x.rythme, x.heure, 0, jour: 1, toutes: 6)).font(.callout).foregroundStyle(Palette.doux) }; Spacer(); Button(L("Choisir")) { ouvrir(x) }.buttonStyle(Second()) }.padding(12); if i < 2 { Trait() }
            }
        }
        .cadre()
    }
    private func ouvrir(_ a: AgentNeuf) { var a = a; a.classeur = classeur; a.projet = c.classeur(classeur)?.depots.first ?? c.projet.map { c.souche($0).id }; c.feuilleAgent = a }
    static var exemples: [AgentNeuf] {
        [(L("Résumé du matin"), L("Résumez ce qui a changé dans ce dépôt depuis hier et proposez la suite."), Tache.Rythme.semaine, 9), (L("Vérifier les dépendances"), L("Vérifiez si des dépendances de ce dépôt ont une version plus récente, et dites-moi lesquelles mettre à jour."), .jour, 18), (L("Lancer les essais"), L("Lancez les essais du dépôt et dites-moi ceux qui échouent."), .heures, 9)].map { n, m, r, h in var a = AgentNeuf(); a.nom = n; a.message = m; a.rythme = r; a.heure = h; return a }
    }
}
#endif
