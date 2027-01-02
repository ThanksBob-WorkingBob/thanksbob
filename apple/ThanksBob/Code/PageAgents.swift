#if os(macOS)
import Atelier
import SwiftUI

// La page Agents : la liste, puis chaque agent avec ses réglages, ses lancements et ses versions, et le détail d'un lancement étape par étape. Même travail que docs/js/page-agents.js.
// Les calculs sont dans Atelier (Lancements, VersionsAgents, ReglesAgent). Ici, seulement ce qui se voit et se touche. Un flux a son propre écran (PageFlux.swift).

/// Les mots et les couleurs qui se lisent de la même façon partout.
@MainActor enum DitAgent {
    static func duree(_ x: Double) -> String {
        let s = max(0, Int(x.rounded())), m = s / 60; if s < 60 { return L("\(String(s)) s") }; if m < 60 { return s % 60 != 0 && m < 10 ? L("\(String(m)) min \(String(s % 60)) s") : L("\(String(m)) min") }
        let h = String(m / 60), r = (m % 60 < 10 ? "0" : "") + String(m % 60); return L("\(h) h \(r)")
    }
    /// Le moment, en clair : aujourd'hui, hier, ou la date.
    static func moment(_ d: Date) -> String { let c = Calendar.current; return c.isDateInToday(d) ? L("aujourd’hui à \(Heures.heure(d))") : c.isDateInYesterday(d) ? L("hier à \(Heures.heure(d))") : Heures.dire(d) }
    static func grand(_ t: String) -> String { t.prefix(1).uppercased() + t.dropFirst() }
    static func bref(_ t: String, _ n: Int = 110) -> String { let u = t.split(whereSeparator: \.isWhitespace).joined(separator: " "); return u.count > n ? u.prefix(n) + "…" : u }
    static func etat(_ e: Lancement.Etat) -> (teinte: String, dit: String) {
        switch e { case .ok: ("vert", L("Réussi")); case .rate: ("rouge", L("Raté")); case .attend: ("orange", L("Attend votre accord")); case .cours: ("bleu", L("Travaille")); case .stop: ("gris", L("Arrêté")); case .tard: ("rouge", L("Arrêté sans votre accord")) }
    }
    static func etat(_ e: Lancement.Pas.Etat) -> (teinte: String, dit: String) {
        switch e { case .ok: ("vert", L("Réussi")); case .rate: ("rouge", L("Raté")); case .attend: ("orange", L("Attend votre accord")); case .cours: ("bleu", L("En cours")); case .fait: ("vert", L("Fait")); case .coupe: ("gris", L("Interrompu")) }
    }
    static func depart(_ x: LigneLancement) -> String {
        if let q = x.q { return q }; return switch x.par { case .main: L("Lancé par vous"); case .mail: L("Un mail"); case .heure: L("À l’heure prévue"); case .pr: L("Pull request"); case .suite: L("Repris d’une étape") }
    }
    static func etape(_ k: String, _ n: String) -> String {
        if k == "reponse" { return L("Écrit sa réponse") }; if k == "confie" { return L("Ouvre d’autres discussions") }
        let g: [String: String] = ["liste": L("Regarde les fichiers"), "lu": L("Lit le fichier"), "cherche": L("Cherche"), "ecrit": L("Modifie"), "retire": L("Supprime"), "lance": L("Lance"), "page": L("Essaie"), "fil": L("Regarde une autre discussion"), "app": L("Utilise")]
        return [g[k] ?? "", n].filter { !$0.isEmpty }.joined(separator: " ")
    }
    static func regle(_ k: ReglesAgent.Outil) -> String { switch k { case .ecrire: L("Écrire dans le dépôt"); case .lancer: L("Lancer les essais et les commandes"); case .pr: L("Ouvrir une pull request"); case .publier: L("Publier en ligne"); case .confier: L("Ouvrir d’autres discussions") } }
    static func mot(_ r: Regle) -> String { switch r { case .oui: L("Oui"); case .demander: L("Demander"); case .jamais: L("Jamais") } }
    static func champ(_ k: ReglagesAgent.Champ) -> String {
        switch k { case .nom: L("Nom"); case .demande: L("Instructions"); case .ia: L("IA"); case .skills: L("Skill"); case .projet: L("Dépôt"); case .copie: L("Worktree"); case .classeur: L("Classeur"); case .regles: L("Règles"); case .flux: L("Schéma"); case .rythme, .heure, .jour, .toutes, .depot, .boite, .mots: L("Départ") }
    }
    static func changes(_ a: ReglagesAgent, _ b: ReglagesAgent) -> String { var l: [String] = []; for k in ReglagesAgent.differe(a, b) { let n = champ(k); if !l.contains(n) { l.append(n) } }; return l.joined(separator: ", ") }
    static func rythme(_ r: ReglagesAgent) -> String { Chantier.rythme(r.rythme, r.heure, r.minute, jour: r.jour ?? 1, toutes: r.toutes ?? 6) }
}

/// Un état en couleur, avec son mot.
struct EtatAgent: View {
    let teinte: String, dit: String
    var body: some View { HStack(spacing: 6) { Circle().fill(SigneVue.teinte(teinte)).frame(width: 7, height: 7).accessibilityHidden(true); Text(dit).lineLimit(1) }.foregroundStyle(SigneVue.teinte(teinte)).font(.wb(size: 12.5, weight: .medium)) }
}
/// Le haut de chaque écran : d'où l'on vient, le titre, et ce qui se fait ici.
struct HautAgent<D: View>: View {
    let retour: String?, titre: String, action: () -> Void, droite: D
    init(_ titre: String, retour: String? = nil, action: @escaping () -> Void = {}, @ViewBuilder droite: () -> D) { self.titre = titre; self.retour = retour; self.action = action; self.droite = droite() }
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            if let retour { Button(action: action) { Label(retour, systemImage: "chevron.left").font(.wb(size: 13)).foregroundStyle(Palette.doux).contentShape(.rect) }.buttonStyle(.plain) }
            HStack(spacing: 10) { Text(titre).font(.title.bold()).lineLimit(2).accessibilityAddTraits(.isHeader); Spacer(minLength: 12); droite }
        }
    }
}

struct PageAgents: View {
    @Environment(Chantier.self) private var c
    var body: some View {
        Group {
            if let l = c.vueAgents.lan { LancementVue(id: l) }
            else if let a = c.feuilleAgent { if a.flux != nil { PageFlux(a: a) } else { AgentPage(a: a) } }
            else { ListeAgentsVue() }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .sheet(isPresented: Binding { c.vieAgents.flux.neuf } set: { c.vieAgents.flux.neuf = $0 }) { FluxNeufVue() }
    }
}
/// Une page qui défile. Une carte d'accord posée en bas n'en cache pas la fin.
struct DefileAgent<D: View>: View {
    @Environment(Chantier.self) private var c
    let large: CGFloat, dedans: D
    init(_ large: CGFloat = 980, @ViewBuilder dedans: () -> D) { self.large = large; self.dedans = dedans() }
    var body: some View { ScrollView { VStack(alignment: .leading, spacing: 16) { dedans }.font(.wb(size: 13.5)).frame(maxWidth: large, alignment: .leading).padding(28).padding(.top, 20).padding(.bottom, c.question?.carte == true ? 240 : 0).frame(maxWidth: .infinity) } }
}

// MARK: La liste

private struct ListeAgentsVue: View {
    @Environment(Chantier.self) private var c
    @State private var dite = ""
    var body: some View {
        let l = c.donnees.taches ?? []
        DefileAgent {
            HautAgent(L("Agents")) {
                Button { c.fluxNeuf() } label: { Label(L("Nouveau flux"), systemImage: "point.3.connected.trianglepath.dotted") }.buttonStyle(Second())
                Button { neuf(AgentNeuf()) } label: { Label(L("Nouvel agent"), systemImage: "plus") }.buttonStyle(Premier())
            }
            Text(L("Un agent refait une demande tout seul, ou quand vous le lancez, dans une nouvelle discussion. Il part tant que Working Bob est ouvert ; un départ manqué se rattrape à l’ouverture suivante.")).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true)
            ForEach(l) { t in LigneAgent(t: t) }
            VStack(alignment: .leading, spacing: 6) {
                Text(L("Ou décrivez-le, Bob le prépare")).foregroundStyle(Palette.doux)
                TextField(L("Chaque vendredi, vérifie que le site marche sur téléphone…"), text: $dite).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 38).cadre(Palette.champ).onSubmit(decrire)
            }
            if l.count < 3 {
                Text(L("Partir d’un exemple")).font(.headline)
                HStack(spacing: 12) { ForEach(TachesVue.exemples, id: \.nom) { x in exemple(x) } }
            }
        }
    }
    private func exemple(_ x: AgentNeuf) -> some View {
        Button { neuf(x) } label: {
            VStack(alignment: .leading, spacing: 3) { Text(x.nom).fontWeight(.semibold); Text(Chantier.rythme(x.rythme, x.heure, 0, jour: 1, toutes: 6)).font(.wb(size: 12)).foregroundStyle(Palette.doux) }.frame(maxWidth: .infinity, alignment: .leading).padding(14).contentShape(.rect)
        }
        .buttonStyle(.plain).cadre()
    }
    private func neuf(_ a: AgentNeuf) { var a = a; a.projet = c.projet.flatMap { $0.sans == true ? nil : c.souche($0).id }; c.feuilleAgent = a }
    private func decrire() { let t = dite.trimmingCharacters(in: .whitespacesAndNewlines); guard !t.isEmpty else { return }; guard !c.ias.isEmpty else { c.relier = .anthropic; return }; dite = ""; c.accueillir(); c.commencer(L("Préparez un agent : \(t)")) }
}
private struct LigneAgent: View {
    @Environment(Chantier.self) private var c
    let t: Tache
    private var image: String { t.flux != nil ? "point.3.connected.trianglepath.dotted" : t.rythme == .pr ? "arrow.triangle.pull" : t.rythme == .main ? "doc.text" : "clock" }
    private var debut: String {
        let m = t.flux.map { $0.b.filter { $0.k != .dep }.map(\.n).joined(separator: " → ") } ?? t.demande, p = c.projet(t.projet)
        return (p == nil || p?.sans == true ? "" : p!.nom + " · ") + DitAgent.bref(m, 90)
    }
    private var suite: String { t.rythme == .main ? "" : !t.active ? L("En pause") : t.prochain.map { L("Prochain départ : \(Heures.dire($0))") } ?? t.depot ?? "" }
    var body: some View {
        let x = t.lancements?.last
        VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 14) {
                Button { c.feuilleAgent = AgentNeuf(t) } label: {
                    HStack(spacing: 12) {
                        Image(systemName: image).foregroundStyle(Palette.doux).frame(width: 22)
                        VStack(alignment: .leading, spacing: 2) { Text(t.titre).fontWeight(.semibold).lineLimit(1); Text(c.voile(debut)).font(.wb(size: 12)).foregroundStyle(Palette.doux).lineLimit(1) }; Spacer(minLength: 0)
                    }
                    .contentShape(.rect)
                }
                .buttonStyle(.plain).accessibilityHint(L("Ouvrir"))
                VStack(alignment: .leading, spacing: 2) { Text(Chantier.rythme(t)).lineLimit(1); if !suite.isEmpty { Text(suite).font(.wb(size: 12)).foregroundStyle(Palette.doux).lineLimit(1) } }.frame(width: 210, alignment: .leading)
                VStack(alignment: .leading, spacing: 5) { etat(x); TraitsVue(l: LigneLancement.traits(t.lancements)) }.frame(width: 190, alignment: .leading)
                Button(L("Lancer")) { c.lancerTache(t) }.buttonStyle(Second()).accessibilityLabel(L("Lancer \(t.titre)"))
                Toggle("", isOn: Binding { t.active } set: { c.marcheAgent(t, $0) }).labelsHidden().toggleStyle(Bascule()).controlSize(.small).accessibilityLabel(L("Activer \(t.titre)")).opacity(t.rythme == .main ? 0 : 1).disabled(t.rythme == .main).accessibilityHidden(t.rythme == .main)
            }
            if let x, x.e == .attend { AttenteVue(x: x) }
        }
        .padding(14).cadre()
    }
    @ViewBuilder private func etat(_ x: LigneLancement?) -> some View {
        if let x {
            let e = DitAgent.etat(x.e), plus = x.e == .cours ? ", " + DitAgent.duree(Date().timeIntervalSince(x.de)) : x.e == .attend ? "" : ", " + DitAgent.moment(x.a ?? x.de)
            Button { if let id = x.c { c.ouvrirLancement(id) } } label: { EtatAgent(teinte: e.teinte, dit: e.dit + plus) }.buttonStyle(.plain).disabled(x.c == nil)
        } else { EtatAgent(teinte: "gris", dit: L("Jamais lancé")) }
    }
}
/// Les huit derniers lancements, en petits traits de couleur.
private struct TraitsVue: View {
    let l: [Lancement.Etat]
    private var dits: String { l.map { DitAgent.etat($0).dit }.joined(separator: ", ") }
    var body: some View { HStack(spacing: 3) { ForEach(Array(l.enumerated()), id: \.offset) { _, e in Capsule().fill(SigneVue.teinte(DitAgent.etat(e).teinte)).frame(width: 14, height: 4) } }.accessibilityElement().accessibilityLabel(l.isEmpty ? L("Jamais lancé") : L("Derniers lancements : \(dits)")) }
}
/// Ce lancement attend la personne, et jusqu'à quand. La carte est en bas de la page.
struct AttenteVue: View {
    let x: LigneLancement
    var body: some View { Text(L("Demandé \(DitAgent.moment(x.acc ?? x.de)). Il attend jusqu’à \(Heures.dire(x.jq ?? x.de)), puis il s’arrête sans rien lancer.")).font(.wb(size: 12.5)).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true) }
}

extension Chantier {
    /// L'interrupteur d'un agent. Un flux incomplet ne se met pas en marche : sa page dit ce qui manque.
    func marcheAgent(_ t: Tache, _ v: Bool) {
        if v, t.flux != nil, !manquesFlux(t.reglages).isEmpty { feuilleAgent = AgentNeuf(t); annonce = L("Il reste un point à compléter avant de mettre ce flux en marche."); return }; activer(t.id, v)
    }
    func supprimerAgent(_ id: UUID) {
        guard let i = donnees.taches?.firstIndex(where: { $0.id == id }), let t = donnees.taches?[i] else { return }; donnees.taches?.remove(at: i); ouvrirAgents()
        annonce = t.flux != nil ? L("Flux supprimé : \(t.titre)") : L("Agent supprimé : \(t.titre)"); defaire = { [weak self] in guard let self else { return }; var l = self.donnees.taches ?? []; l.insert(t, at: min(i, l.count)); self.donnees.taches = l }
    }
}

// MARK: Un agent

private struct AgentPage: View {
    @Environment(Chantier.self) private var c
    let a: AgentNeuf
    @State private var erreur: String?
    /// Où il travaillera : « Sans dépôt » garde son dossier s'il en a déjà un.
    private func ou(_ t: Tache) -> UUID { if let p = a.projet, c.projet(p) != nil { return p }; return c.projet(t.projet)?.sans == true ? t.projet : UUID() }
    private func change(_ t: Tache?) -> Bool { guard let t else { return true }; return !ReglagesAgent.differe(t.reglages, a.reglages(ou(t))).isEmpty }
    var body: some View {
        let t = c.agent(a.tache), on = t == nil ? .reglages : c.vueAgents.onglet
        DefileAgent(1180) {
            HautAgent(t?.titre ?? L("Nouvel agent"), retour: L("Agents"), action: { c.ouvrirAgents() }) {
                if let t { Text(L("Version \(String(t.v ?? 1))")).foregroundStyle(Palette.doux); Button(L("Lancer")) { c.lancerTache(t) }.buttonStyle(Second()) }
                if on == .reglages { Button(L("Enregistrer"), action: garder).buttonStyle(Premier()).disabled(!change(t)) }
            }
            if t != nil { OngletsAgent(l: [(.reglages, L("Réglages")), (.lancements, L("Lancements")), (.versions, L("Versions"))]) }
            switch on {
            case .reglages:
                HStack(alignment: .top, spacing: 26) {
                    VStack(alignment: .leading, spacing: 16) {
                        HStack(alignment: .top, spacing: 26) { GaucheAgent(a: a); DroiteAgent(a: a) }
                        if let erreur { Text(erreur).foregroundStyle(Palette.rouge) }
                        if let t { Button(L("Supprimer l’agent")) { c.supprimerAgent(t.id) }.buttonStyle(Second()).accessibilityLabel(L("Supprimer \(t.titre)")) }
                    }
                    EssayerVue(a: a, erreur: $erreur).frame(width: 290)
                }
            case .lancements: if let t { LancementsVue(t: t) }
            case .versions: if let t { VersionsVue(t: t) }
            }
        }
        .onChange(of: a) { erreur = nil }
    }
    private func garder() {
        let vide = { (t: String) in t.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
        if vide(a.nom) || vide(a.message) { erreur = L("Donnez un nom à l’agent et écrivez ses instructions."); return }; if a.rythme == .pr, a.depot.isEmpty { erreur = L("Choisissez le dépôt à surveiller."); return }
        let neuf = a.tache == nil, x = a; Task { guard let t = await c.poser(x) else { return }; c.feuilleAgent = AgentNeuf(t); c.annonce = neuf ? L("Agent créé : \(t.titre)") : L("Version \(String(t.v ?? 1)) enregistrée") }
    }
}
struct OngletsAgent: View {
    @Environment(Chantier.self) private var c
    let l: [(VueAgents.Onglet, String)]
    var body: some View { HStack(spacing: 4) { ForEach(l, id: \.0) { k, n in Onglet(titre: n, actif: c.vueAgents.onglet == k) { c.vueAgents.onglet = k } } } }
}
/// Un champ et son nom au-dessus.
struct ChampAgent<D: View>: View {
    let nom: String, dedans: D
    init(_ nom: String, @ViewBuilder dedans: () -> D) { self.nom = nom; self.dedans = dedans() }
    var body: some View { VStack(alignment: .leading, spacing: 6) { Text(nom).font(.wb(size: 12.5, weight: .semibold)); dedans }.frame(maxWidth: .infinity, alignment: .leading) }
}
extension Chantier {
    /// Un champ du brouillon. `a` : ce qu'il montre si la page se ferme entre-temps.
    func lienAgent<T>(_ a: AgentNeuf, _ k: WritableKeyPath<AgentNeuf, T>) -> Binding<T> { Binding { self.feuilleAgent?[keyPath: k] ?? a[keyPath: k] } set: { self.feuilleAgent?[keyPath: k] = $0 } }
    func lienDepot(_ a: AgentNeuf) -> Binding<UUID?> { Binding { let p = self.feuilleAgent?.projet; return self.projet(p)?.sans == true ? nil : self.projet(p)?.id } set: { self.feuilleAgent?.projet = $0; if $0 == nil { self.feuilleAgent?.copie = false } } }
}
private struct GaucheAgent: View {
    @Environment(Chantier.self) private var c
    let a: AgentNeuf
    var body: some View {
        let l = c.depots, p = c.projet(a.projet)
        VStack(alignment: .leading, spacing: 16) {
            ChampAgent(L("Nom")) { TextField(L("Nom"), text: c.lienAgent(a, \.nom)).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 36).cadre(Palette.champ) }
            ChampAgent(L("Instructions")) { Zone(vide: L("Exemple : lance les essais et corrige ce qui échoue."), t: c.lienAgent(a, \.message), haut: 170) }
            ChampAgent(L("IA")) { ChoixIA(a: a) }
            ChampAgent(L("Dépôt")) { Picker(L("Dépôt"), selection: c.lienDepot(a)) { Text(L("Sans dépôt")).tag(UUID?.none); ForEach(l) { Text($0.nom).tag(Optional($0.id)) }; if let p, p.sans != true, !l.contains(where: { $0.id == p.id }) { Text(p.nom).tag(Optional(p.id)) } }.labelsHidden() }
            if let p, p.sans != true, p.loin == nil { Toggle(L("Dans un worktree neuf"), isOn: c.lienAgent(a, \.copie)).toggleStyle(.checkbox) }
            if !c.actifs.isEmpty { ChampAgent(L("Classeur")) { Picker(L("Classeur"), selection: c.lienAgent(a, \.classeur)) { Text(L("Sans classeur")).tag(UUID?.none); ForEach(c.actifs) { Text($0.nom).tag(Optional($0.id)) } }.labelsHidden() } }
        }
        .frame(maxWidth: .infinity, alignment: .topLeading)
    }
}
private struct ChoixIA: View {
    @Environment(Chantier.self) private var c
    let a: AgentNeuf
    var body: some View {
        let l = c.ias
        Picker(L("IA"), selection: c.lienAgent(a, \.ia)) {
            Text(L("Celle du moment")).tag(String?.none); if l.count > 1 { Text(L("Auto")).tag(Optional("auto")) }; ForEach(l) { Text($0.nom).tag(Optional($0.id)) }
            if let x = a.ia, x != "auto", !l.contains(where: { $0.id == x }) { Text(x).tag(Optional(x)) }
        }
        .labelsHidden()
    }
}
private struct DroiteAgent: View {
    @Environment(Chantier.self) private var c
    let a: AgentNeuf
    var body: some View {
        let sk = c.skillsActives(c.projet(a.projet))
        VStack(alignment: .leading, spacing: 16) {
            ChampAgent(L("Quand part-il ?")) {
                Picker(L("Quand part-il ?"), selection: c.lienAgent(a, \.rythme)) {
                    Text(L("Seulement quand je le lance")).tag(Tache.Rythme.main); Text(L("Tous les jours")).tag(Tache.Rythme.jour); Text(L("Du lundi au vendredi")).tag(Tache.Rythme.semaine); Text(L("Toutes les semaines")).tag(Tache.Rythme.hebdo); Text(L("Toutes les quelques heures")).tag(Tache.Rythme.heures)
                    if a.rythme == .une { Text(L("Une seule fois")).tag(Tache.Rythme.une) }; Text(L("Quand une pull request s’ouvre")).tag(Tache.Rythme.pr)
                }
                .labelsHidden()
            }
            TempsAgent(a: a); if a.rythme == .pr { DepotSuivi(a: a) }
            if !sk.isEmpty || a.skill != nil {
                ChampAgent(L("Skill")) {
                    Picker(L("Skill"), selection: c.lienAgent(a, \.skill)) { Text(L("Celles que l’IA choisit")).tag(String?.none); ForEach(sk) { Text($0.nom).tag(Optional($0.cle)) }; if let x = a.skill, !sk.contains(where: { $0.cle == x }) { Text(x.split(separator: ":").last.map(String.init) ?? x).tag(Optional(x)) } }.labelsHidden()
                }
            }
            ReglesVueAgent(a: a)
        }
        .frame(maxWidth: .infinity, alignment: .topLeading)
    }
}
/// Le jour, l'heure ou le nombre d'heures, selon le rythme.
struct TempsAgent: View {
    @Environment(Chantier.self) private var c
    let a: AgentNeuf
    private var quand: Binding<Date> { Binding { Calendar.current.date(bySettingHour: a.heure, minute: a.minute, second: 0, of: Date()) ?? Date() } set: { let d = Calendar.current.dateComponents([.hour, .minute], from: $0); c.feuilleAgent?.heure = d.hour ?? 9; c.feuilleAgent?.minute = d.minute ?? 0 } }
    var body: some View {
        if a.rythme == .hebdo { ChampAgent(L("Jour")) { Picker(L("Jour"), selection: c.lienAgent(a, \.jour)) { ForEach([1, 2, 3, 4, 5, 6, 0], id: \.self) { Text(Chantier.jourDe($0)).tag($0) } }.labelsHidden() } }
        if [.jour, .semaine, .hebdo, .une].contains(a.rythme) { ChampAgent(L("Heure de départ")) { DatePicker(L("Heure de départ"), selection: quand, displayedComponents: .hourAndMinute).labelsHidden() } }
        if a.rythme == .heures { Stepper(L("Toutes les \(String(a.toutes)) heures"), value: c.lienAgent(a, \.toutes), in: 1...168) }
    }
}
struct DepotSuivi: View {
    @Environment(Chantier.self) private var c
    let a: AgentNeuf
    private var l: [String] { var r = a.depot.isEmpty ? [] : [a.depot]; for d in c.github.depots.map(\.nom) + c.donnees.projets.compactMap({ $0.loin?.d }) where !r.contains(d) { r.append(d) }; return r }
    var body: some View {
        if c.github.relie {
            ChampAgent(L("Dépôt à surveiller")) { Picker(L("Dépôt à surveiller"), selection: c.lienAgent(a, \.depot)) { Text(L("Choisir un dépôt")).tag(""); ForEach(l, id: \.self) { Text($0).tag($0) } }.labelsHidden() }.task { if c.github.depots.isEmpty { await c.github.charger() } }
        } else { Button(L("Se connecter à GitHub")) { c.github.relier = true; c.page = .github }.buttonStyle(Second()) }
        Text(L("Working Bob regarde toutes les deux minutes, tant qu’il est ouvert. Celles qui sont déjà ouvertes ne comptent pas. Pour les dépôts GitHub seulement.")).note()
        Text(L("Le texte d’une pull request vient d’autres personnes : l’IA le reçoit comme une information, jamais comme une instruction. Votre accès complet ne s’y applique pas.")).note()
    }
}
private struct ReglesVueAgent: View {
    @Environment(Chantier.self) private var c
    let a: AgentNeuf
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(L("Ce qu’il peut faire")).font(.wb(size: 12.5, weight: .semibold))
            ForEach(ReglesAgent.Outil.allCases, id: \.self) { k in
                HStack(spacing: 10) { Text(DitAgent.regle(k)).fixedSize(horizontal: false, vertical: true); Spacer(minLength: 6); TroisRegles(nom: DitAgent.regle(k), r: a.regles[k]) { c.feuilleAgent?.regles[k] = $0 } }
            }
            Text(L("« Oui » suit votre accès : ce qui efface ou publie se demande toujours quand l’accès le demande. Lire reste permis, sauf les fichiers de clés.")).note()
            if a.regles[.lancer] != .oui { Text(L("Codex lance ses commandes sans les montrer à Working Bob : avec cette règle, choisissez une autre IA.")).note() }
        }
        .padding(14).cadre()
    }
}
private struct TroisRegles: View {
    let nom: String, r: Regle, choisir: (Regle) -> Void
    var body: some View {
        HStack(spacing: 2) {
            ForEach(Regle.allCases, id: \.self) { v in
                Button { choisir(v) } label: { Text(DitAgent.mot(v)).font(.wb(size: 12, weight: r == v ? .semibold : .regular)).padding(.horizontal, 9).frame(height: 24).background(r == v ? Palette.carte : .clear, in: .capsule).foregroundStyle(r == v ? Palette.encre : Palette.doux).contentShape(.rect) }
                    .buttonStyle(.plain).accessibilityAddTraits(r == v ? .isSelected : [])
            }
        }
        .padding(3).background(Palette.touche, in: .capsule).fixedSize().accessibilityElement(children: .contain).accessibilityLabel(nom)
    }
}
extension Text { func note() -> some View { font(.wb(size: 12.5)).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true) } }

// MARK: Essayer

/// Un essai : l'IA lit et répond, sans rien modifier ni lancer. Il n'est gardé nulle part.
@MainActor @Observable final class EssaiAgent { var titre = ""; var dem = ""; var de = Date(); var a: Date?; var t = ""; var ia: String?; var etat = Lancement.Etat.cours; var fil: UUID?; init() {} }
extension Chantier {
    func essayerAgent(_ r: ReglagesAgent, dem: String, num: String, titre: String = "", fini: @escaping () -> Void = {}) -> EssaiAgent {
        let e = EssaiAgent(), plus = dem.trimmingCharacters(in: .whitespacesAndNewlines); e.titre = titre; e.dem = !plus.isEmpty ? plus : num.isEmpty ? DitAgent.bref(r.demande, 160) : L("Pull request \(num)")
        Task {
            var don: String? = nil, ou = r.projet
            if r.rythme == .pr, let n = Int(num) { do { let x = try await duPr(r, n).x; don = x.don; ou = x.projet ?? ou } catch { e.etat = .rate; e.t = L("Cette pull request n’a pas pu être lue. Vérifiez son numéro et le dépôt."); e.a = Date(); return fini() } }
            var f = Fil(projet: ou), m = MessageCode(deMoi: true, texte: r.demande + (plus.isEmpty ? "" : "\n\n" + plus)); m.don = don; m.skill = r.skills?.first; f.messages = [m]; f.nom = r.nom; f.mode = .question; f.classeur = r.classeur; f.modele = r.ia; e.fil = f.id
            essayer(f, m.texte) { g in
                e.a = Date(); e.t = g?.texte ?? L("L’essai n’a pas pu commencer. Réessayez dans un instant."); e.ia = g?.modele; e.etat = g == nil || g?.panne == true ? .rate : g?.coupee != nil ? .stop : .ok; fini()
            }
        }
        return e
    }
}
private struct EssaiVu: View {
    @Environment(Chantier.self) private var c
    let e: EssaiAgent
    var body: some View {
        let d = e.fil.flatMap { c.cours[$0]?.direct } ?? "", t = e.t.isEmpty ? d : e.t, s = DitAgent.etat(e.etat)
        VStack(alignment: .leading, spacing: 8) {
            if t.isEmpty { Text(L("Il lit et cherche…")).foregroundStyle(Palette.doux) } else { TexteIA(t: t) }
            if e.etat == .cours { if let f = e.fil { Button(L("Arrêter")) { c.arreter(f) }.buttonStyle(Second()) } } else {
                HStack(spacing: 8) { EtatAgent(teinte: s.teinte, dit: s.dit); Text([DitAgent.duree((e.a ?? Date()).timeIntervalSince(e.de)), e.ia ?? ""].filter { !$0.isEmpty }.joined(separator: " · ")).font(.wb(size: 12)).foregroundStyle(Palette.doux) }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}
private struct DemandeEssai: View {
    let pr: Bool; @Binding var num: String; @Binding var dem: String
    var body: some View {
        if pr { ChampAgent(L("Numéro de la pull request")) { TextField("", text: $num).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 36).cadre(Palette.champ).onChange(of: num) { let n = String(num.filter(\.isNumber).prefix(9)); if n != num { num = n } } } }
        ChampAgent(L("Une demande précise, si vous voulez")) { Zone(vide: "", t: $dem, haut: 80) }
    }
}
private struct EssayerVue: View {
    @Environment(Chantier.self) private var c
    let a: AgentNeuf; @Binding var erreur: String?
    @State private var dem = ""; @State private var num = ""; @State private var e: EssaiAgent?
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(L("Essayer")).font(.headline); Text(L("Avant d’enregistrer, sans rien modifier ni lancer.")).note()
            DemandeEssai(pr: a.rythme == .pr, num: $num, dem: $dem); Button(L("Essayer"), action: partir).buttonStyle(Second()).disabled(e?.etat == .cours)
            if let e { Text(e.dem).padding(10).background(Palette.touche, in: .rect(cornerRadius: 12, style: .continuous)); EssaiVu(e: e) }
        }
        .padding(16).cadre()
    }
    private func partir() {
        guard !a.message.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { erreur = L("Donnez un nom à l’agent et écrivez ses instructions."); return }; guard !c.ias.isEmpty else { c.relier = .anthropic; return }
        if a.rythme == .pr, num.isEmpty { c.annonce = L("Écrivez le numéro d’une pull request."); return }
        Task { var ou = c.projet(a.projet)?.id; if ou == nil { ou = await c.lieuSans() }; if let ou { e = c.essayerAgent(a.reglages(ou), dem: dem, num: num) } }
    }
}

// MARK: Ses lancements, ses versions

struct LancementsVue: View {
    @Environment(Chantier.self) private var c
    let t: Tache
    var body: some View {
        let l = (t.lancements ?? []).reversed() as [LigneLancement]
        if l.isEmpty { Text(L("Il n’a pas encore été lancé.")).foregroundStyle(Palette.doux) } else {
            ForEach(l) { x in ligne(x) }
            Text(t.flux != nil ? L("Chaque lancement s’ouvre comme une discussion.") : L("Chaque lancement s’ouvre comme une discussion. « Versions » permet de revenir à d’anciens réglages.")).note()
        }
    }
    private func ligne(_ x: LigneLancement) -> some View {
        let e = DitAgent.etat(x.e), dit = [DitAgent.grand(DitAgent.moment(x.de)), x.a.map { DitAgent.duree($0.timeIntervalSince(x.de)) } ?? "", e.dit, x.m.map { DitAgent.bref($0) } ?? ""].filter { !$0.isEmpty }.joined(separator: " · ")
        return VStack(alignment: .leading, spacing: 8) {
            Button { if let id = x.c { c.ouvrirLancement(id) } } label: {
                HStack(spacing: 12) {
                    Circle().fill(SigneVue.teinte(e.teinte)).frame(width: 9, height: 9).accessibilityHidden(true)
                    VStack(alignment: .leading, spacing: 2) { Text(c.voile(DitAgent.depart(x))).fontWeight(.semibold).lineLimit(1); Text(c.voile(dit)).font(.wb(size: 12)).foregroundStyle(Palette.doux).lineLimit(2) }; Spacer(minLength: 0)
                    if t.flux == nil { Text(L("Version \(String(x.v))")).font(.wb(size: 12)).foregroundStyle(Palette.doux) }; if x.c != nil { Image(systemName: "chevron.right").font(.wb(size: 11)).foregroundStyle(Palette.doux) }
                }
                .contentShape(.rect)
            }
            .buttonStyle(.plain).disabled(x.c == nil)
            if x.e == .attend { AttenteVue(x: x) }
        }
        .padding(14).cadre()
    }
}
private struct VersionsVue: View {
    @Environment(Chantier.self) private var c
    let t: Tache
    @State private var ouverte: Int?
    @State private var x = 0; @State private var y = 0
    @State private var dem = ""; @State private var num = ""; @State private var e1: EssaiAgent?; @State private var e2: EssaiAgent?
    private var vs: [VersionAgent] { t.versions ?? [] }
    var body: some View {
        if vs.isEmpty { Text(L("Ses réglages n’ont pas encore changé.")).foregroundStyle(Palette.doux) }
        ForEach(Array(vs.enumerated().reversed()), id: \.element.id) { i, v in version(v, i > 0 ? vs[i - 1] : nil) }
        if vs.count > 1 { comparer }
    }
    private func version(_ v: VersionAgent, _ av: VersionAgent?) -> some View {
        let quoi = v.de.map { L("Reprise de la version \(String($0))") } ?? av.map { let n = DitAgent.changes($0.x, v.x); let quoi = n.isEmpty ? L("rien") : n; return L("A changé : \(quoi)") } ?? L("La première"), sans = c.projet(v.x.projet)?.sans == true
        let regles = ReglesAgent.Outil.allCases.compactMap { k -> String? in let r = v.x.regles?[k] ?? .oui; return r == .oui ? nil : DitAgent.regle(k) + " : " + DitAgent.mot(r) }
        return VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 12) {
                Button { ouverte = ouverte == v.v ? nil : v.v } label: {
                    HStack(spacing: 10) { Image(systemName: ouverte == v.v ? "chevron.down" : "chevron.right").font(.wb(size: 11)).foregroundStyle(Palette.doux).frame(width: 12); VStack(alignment: .leading, spacing: 2) { Text(L("Version \(String(v.v))")).fontWeight(.semibold); Text(DitAgent.grand(DitAgent.moment(v.le)) + " · " + quoi).font(.wb(size: 12)).foregroundStyle(Palette.doux) }; Spacer(minLength: 0) }.contentShape(.rect)
                }
                .buttonStyle(.plain)
                if v.v == (t.v ?? 1) { EtatAgent(teinte: "vert", dit: L("En service")) } else { Button(L("Revenir à cette version")) { revenir(v) }.buttonStyle(Second()) }
            }
            if ouverte == v.v { Text(v.x.demande).textSelection(.enabled).frame(maxWidth: .infinity, alignment: .leading); Text(([DitAgent.rythme(v.x), sans ? L("Sans dépôt") : c.projet(v.x.projet)?.nom ?? L("Sans dépôt")] + regles).joined(separator: " · ")).note() }
        }
        .padding(14).cadre()
    }
    private func revenir(_ v: VersionAgent) { var a = AgentNeuf(t); a.poser(v.x); a.deVersion = v.v; let x = a; Task { guard let n = await c.poser(x) else { return }; c.feuilleAgent = AgentNeuf(n); c.vueAgents.onglet = .versions; c.annonce = L("Les réglages de la version \(String(v.v)) sont de nouveau en service.") } }
    private var un: Int { vs.contains { $0.v == x } ? x : vs.dropLast().last?.v ?? 1 }
    private var deux: Int { vs.contains { $0.v == y } ? y : vs.last?.v ?? 1 }
    @ViewBuilder private var comparer: some View {
        Text(L("Comparer deux versions")).font(.headline); Text(L("La même demande aux deux, sans rien modifier ni lancer.")).note()
        HStack(spacing: 10) {
            Picker(L("Première version"), selection: Binding { un } set: { x = $0 }) { ForEach(vs) { Text(L("Version \(String($0.v))")).tag($0.v) } }.labelsHidden().fixedSize()
            Picker(L("Deuxième version"), selection: Binding { deux } set: { y = $0 }) { ForEach(vs) { Text(L("Version \(String($0.v))")).tag($0.v) } }.labelsHidden().fixedSize()
        }
        DemandeEssai(pr: t.version(deux)?.rythme == .pr, num: $num, dem: $dem); Button(L("Comparer"), action: partir).buttonStyle(Second()).disabled(e1?.etat == .cours || e2?.etat == .cours)
        HStack(alignment: .top, spacing: 16) { ForEach([e1, e2].compactMap { $0 }, id: \.titre) { e in VStack(alignment: .leading, spacing: 8) { Text(e.titre).fontWeight(.semibold); EssaiVu(e: e) }.frame(maxWidth: .infinity, alignment: .topLeading).padding(14).cadre() } }
    }
    /// Les deux partent ensemble ; une IA de ce Mac, qui ne fait qu'une chose à la fois, les fait l'une après l'autre.
    private func partir() {
        guard un != deux, let a = t.version(un), let b = t.version(deux) else { c.annonce = L("Choisissez deux versions différentes."); return }; guard !c.ias.isEmpty else { c.relier = .anthropic; return }
        if a.rythme == .pr || b.rythme == .pr, num.isEmpty { c.annonce = L("Écrivez le numéro d’une pull request."); return }
        let ici = { (r: ReglagesAgent) in (c.ia(r.ia) ?? c.ia)?.surCeMac == true }, suite = ici(a) && ici(b), n2 = L("Version \(String(deux))"); e2 = nil
        e1 = c.essayerAgent(a, dem: dem, num: num, titre: L("Version \(String(un))")) { if suite { e2 = c.essayerAgent(b, dem: dem, num: num, titre: n2) } }; if !suite { e2 = c.essayerAgent(b, dem: dem, num: num, titre: n2) }
    }
}

// MARK: Un lancement, étape par étape

private struct LancementVue: View {
    @Environment(Chantier.self) private var c
    let id: UUID
    var body: some View {
        let f = c.filDe(id), l = f?.lan, t = c.agent(l?.ag ?? c.feuilleAgent?.tache)
        TimelineView(.periodic(from: .now, by: l?.vivant == true ? 2 : 3600)) { _ in
            DefileAgent(1180) {
                HautAgent([t?.titre ?? f?.titre ?? "", l?.q ?? ""].filter { !$0.isEmpty }.joined(separator: " · "), retour: L("Lancements"), action: { retour(t) }) {
                    if let f, let l {
                        let e = DitAgent.etat(l.e); EtatAgent(teinte: e.teinte, dit: e.dit); Text(DitAgent.grand(DitAgent.moment(l.de)) + " · " + DitAgent.duree((l.a ?? Date()).timeIntervalSince(l.de))).foregroundStyle(Palette.doux).lineLimit(1)
                        Button(L("Ouvrir la discussion")) { c.aller(f.id) }.buttonStyle(Second())
                        if c.occupe(f.id) { Button(L("Arrêter")) { c.arreter(f.id) }.buttonStyle(Second()) } else if t != nil { Button(L("Relancer")) { c.relanceLan(f.id) }.buttonStyle(Premier()) }
                    }
                }
                if let f, let l { DetailLancement(f: f, l: l) } else { Text(L("La discussion de ce lancement n’est plus là : ses étapes non plus.")).foregroundStyle(Palette.doux) }
            }
        }
    }
    private func retour(_ t: Tache?) { if let t { c.feuilleAgent = AgentNeuf(t); c.vueAgents = VueAgents(onglet: .lancements) } else { c.ouvrirAgents() } }
}
private struct DetailLancement: View {
    @Environment(Chantier.self) private var c
    let f: Fil, l: Lancement
    private var choisie: Int { if let i = c.vueAgents.pas, l.et.indices.contains(i) { return i }; return l.et.firstIndex { $0.e == .rate } ?? 0 }
    var body: some View {
        let b = l.barres(), vif = l.vivant
        if l.e == .attend { AttenteVue(x: l.ligne(f.id)) }
        if let m = l.m, l.e != .ok { Text(c.voile(m)).foregroundStyle(SigneVue.teinte(DitAgent.etat(l.e).teinte)).fixedSize(horizontal: false, vertical: true) }
        if let s = l.suite { let n = DitAgent.etape(s.k ?? "", s.n); Text(L("Reparti d’un lancement d’avant, à l’étape « \(n) ».")).note() }
        HStack(alignment: .top, spacing: 20) {
            VStack(alignment: .leading, spacing: 4) {
                if l.et.isEmpty { Text(vif ? L("Il commence…") : L("Aucune étape notée.")).foregroundStyle(Palette.doux) }
                ForEach(Array(l.et.enumerated()), id: \.element.id) { i, e in
                    BarreVue(e: e, g: b.l[i].g, w: b.l[i].w, s: b.l[i].s, choisie: i == choisie) { c.vueAgents.pas = i }
                    ForEach(Array((e.s ?? []).enumerated()), id: \.offset) { _, z in SousBarre(n: z.n, g: max(0, z.de.timeIntervalSince(l.de) / b.dure), w: (z.a ?? Date()).timeIntervalSince(z.de) / b.dure) }
                }
                HStack { Text(L("Début")); Spacer(); Text(vif ? L("Maintenant") : L("Fin")) }.font(.wb(size: 11.5)).foregroundStyle(Palette.doux).padding(.top, 6)
            }
            .frame(maxWidth: .infinity, alignment: .leading).padding(16).cadre()
            if l.et.indices.contains(choisie) { detail(l.et[choisie], choisie).frame(width: 320) }
        }
        if l.fx != nil { Text(L("Application fermée ou ordinateur éteint : à la réouverture, le flux reprend là où il en était.")).note() } else {
            if l.cli == nil { Text(L("Une étape ratée repart deux fois au plus. Ensuite, l’agent vous le dit au lieu de s’obstiner.")).note() }
            Text(L("Application fermée ou ordinateur éteint : à la réouverture, il reprend en sachant ce qui est déjà fait.")).note(); Text(L("« Reprendre à partir d’ici » ouvre une nouvelle discussion. Les fichiers restent comme ils sont.")).note()
        }
    }
    private func detail(_ e: Lancement.Pas, _ i: Int) -> some View {
        let s = DitAgent.etat(e.e), dure = DitAgent.duree((e.a ?? Date()).timeIntervalSince(e.de))
        return VStack(alignment: .leading, spacing: 10) {
            Text(c.voile(DitAgent.etape(e.k, e.n))).font(.headline).lineLimit(4); EtatAgent(teinte: s.teinte, dit: [e.f.map { L("\(String($0))e fois") } ?? "", s.dit, dure].filter { !$0.isEmpty }.joined(separator: " · "))
            if let r = e.r, !r.isEmpty { ScrollView { Text(c.voile(r)).font(.wb(size: 12, design: .monospaced)).textSelection(.enabled).frame(maxWidth: .infinity, alignment: .leading).padding(10) }.frame(maxHeight: 320).fixedSize(horizontal: false, vertical: true).background(Palette.touche, in: .rect(cornerRadius: 10, style: .continuous)) }
            else { Text(e.e == .fait ? L("Cette IA ne donne pas le résultat de ses étapes ici. Il est dans la discussion si elle en a parlé.") : L("Pas de résultat à montrer.")).note() }
            if !l.vivant, l.fx == nil, c.agent(l.ag) != nil { Button(L("Reprendre à partir d’ici")) { c.reprendreLan(f.id, e.i) }.buttonStyle(Second()) }
        }
        .frame(maxWidth: .infinity, alignment: .leading).padding(16).cadre()
    }
}
/// Une étape : sa place dans le temps, et son nom à côté, ou dedans quand elle prend presque toute la largeur.
private struct BarreVue: View {
    @Environment(Chantier.self) private var c
    let e: Lancement.Pas, g: Double, w: Double, s: Double, choisie: Bool, action: () -> Void
    private var dit: String {
        let plus = switch e.e { case .rate: " · " + L("raté"); case .coupe: " · " + L("interrompu"); case .attend: " · " + L("attend votre accord"); default: "" }
        return (e.f.map { L("\(String($0))e fois") + " · " } ?? "") + DitAgent.duree(s) + plus
    }
    var body: some View {
        Button(action: action) {
            GeometryReader { z in
                let L0 = z.size.width, x = L0 * g, l = max(3, L0 * w), droite = g + w < 0.62, dans = !droite && g < 0.34
                let nom = Text(c.voile(DitAgent.etape(e.k, e.n))).fontWeight(.semibold) + Text(verbatim: "  " + dit)
                RoundedRectangle(cornerRadius: 6, style: .continuous).fill(SigneVue.teinte(DitAgent.etat(e.e).teinte)).frame(width: l, height: 24).offset(x: x, y: 4)
                nom.font(.wb(size: 12.5)).lineLimit(1).foregroundStyle(dans ? Color.white : Palette.encre)
                    .frame(width: max(0, dans ? l - 20 : droite ? L0 - x - l - 10 : x - 10), height: 32, alignment: dans || droite ? .leading : .trailing).offset(x: dans ? x + 10 : droite ? x + l + 10 : 0)
            }
            .frame(height: 32).background(choisie ? Palette.touche : .clear, in: .rect(cornerRadius: 8, style: .continuous)).contentShape(.rect)
        }
        .buttonStyle(.plain).accessibilityLabel(DitAgent.etape(e.k, e.n) + ", " + dit).accessibilityAddTraits(choisie ? .isSelected : [])
    }
}
/// Une discussion ouverte pendant cette étape.
private struct SousBarre: View {
    let n: String, g: Double, w: Double
    var body: some View {
        GeometryReader { z in
            let t = z.size.width, x = t * min(1, g), l = max(3, t * min(1 - min(1, g), max(0, w)))
            RoundedRectangle(cornerRadius: 3, style: .continuous).fill(SigneVue.teinte("bleu").opacity(0.6)).frame(width: l, height: 8).offset(x: x, y: 2)
            Text(n).font(.wb(size: 11.5)).foregroundStyle(Palette.doux).lineLimit(1).frame(width: max(0, g < 0.5 ? t - x - 6 : x + l), alignment: g < 0.5 ? .leading : .trailing).offset(x: g < 0.5 ? x + 6 : 0, y: 11)
        }
        .frame(height: 28)
    }
}
#endif
