#if os(macOS)
import Atelier
import SwiftUI

/// La page des skills, dans les réglages.
struct SkillsVue: View {
    @Environment(Chantier.self) private var c
    @State private var q = ""
    private func garde(_ x: Skill) -> Bool { q.isEmpty || (x.nom + " " + x.dit).localizedStandardContains(q) }
    var body: some View {
        let mac = c.skillsMac ?? [], miennes = mac.filter { $0.src == .bob }, autres = mac.filter { $0.src != .bob }, p = c.projet?.sans == true ? nil : c.projet, dep = c.skillsDe(p), sures = autres.filter { c.etat($0) == .relire && $0.al.isEmpty }
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                Text(verbatim: "Skills").font(.title.bold())
                Text(L("Une skill dit à l’IA comment faire une tâche : vos étapes, votre style, vos règles. Elle sert avec toutes les IA. Tapez / ou $ dans un message pour en appeler une, ou : pour coller son texte.")).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true)
                Souple {
                    Button { c.feuilleSkill = .editer(nil, BrouillonSkill()) } label: { Label(L("Créer"), systemImage: "plus") }.buttonStyle(Premier())
                    Button { c.importerSkills(zip: false) } label: { Label(L("Importer un dossier"), systemImage: "folder") }.buttonStyle(Second())
                    Button { c.importerSkills(zip: true) } label: { Label(L("Importer un ZIP"), systemImage: "arrow.down.doc") }.buttonStyle(Second())
                    Button { c.montrerSkills() } label: { Label(L("Ouvrir le dossier"), systemImage: "arrow.up.forward.square") }.buttonStyle(Second())
                }
                if mac.count + dep.count > 5 { HStack { Image(systemName: "magnifyingglass").foregroundStyle(Palette.doux); TextField(L("Chercher une skill"), text: $q).textFieldStyle(.plain) }.padding(.horizontal, 12).frame(height: 36).cadre(Palette.champ) }
                if c.skillsMac == nil { ProgressView().controlSize(.small) }
                Text(L("Vos skills")).font(.headline)
                if miennes.isEmpty { Text(L("Aucune pour l’instant. Créez-en une, importez-en, ou touchez « En faire une skill » sous une réponse.")).foregroundStyle(Palette.doux) } else { liste(miennes) }
                if let p, !dep.isEmpty { Text(L("Dans ce dépôt : \(p.nom)")).font(.headline); liste(dep) }
                if !autres.isEmpty {
                    Text(L("Déjà sur cet ordinateur")).font(.headline)
                    Text(L("Celles de Claude Code et de Codex. Allumées ici, elles servent aussi avec les autres IA. Éteintes ici, Claude Code et Codex gardent les leurs.")).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true)
                    if sures.count > 1 { Button(L("Allumer les \(String(sures.count)) où rien n’est à signaler")) { for x in sures { c.accepter(x) } }.buttonStyle(Second()) }
                    liste(autres)
                }
                Text(L("Utilisation")).font(.headline)
                VStack(alignment: .leading, spacing: 12) {
                    Toggle(isOn: Binding { c.aise.sansskauto != true } set: { c.aise.sansskauto = $0 ? nil : true }) { Text(L("Bob choisit la skill")); Text(L("Bob compare votre demande à la description de chaque skill, sur cet ordinateur, sans attendre. Le nom de celle qui a servi s’affiche sous la réponse.")) }.toggleStyle(Bascule())
                    if c.aise.skapp?.isEmpty == false { Trait(); HStack { VStack(alignment: .leading, spacing: 2) { Text(L("Oublier mes corrections")); Text(L("Ce que Bob a appris quand vous avez choisi une autre skill")).font(.callout).foregroundStyle(Palette.doux) }; Spacer(); Button(L("Oublier")) { c.aise.skapp = nil; c.annonce = L("Corrections oubliées") }.buttonStyle(Second()) } }
                }
                .padding(14).frame(maxWidth: .infinity, alignment: .leading).cadre()
            }
            .frame(maxWidth: 760, alignment: .leading).padding(28).frame(maxWidth: .infinity)
        }
        .task(id: p?.id) { if let p { await c.lireSkills(p) }; while !Task.isCancelled { await c.relireSkills(); try? await Task.sleep(for: .seconds(3)) } }
    }
    @ViewBuilder private func liste(_ l: [Skill]) -> some View {
        let v = l.filter(garde); if !v.isEmpty { VStack(spacing: 0) { ForEach(v) { x in rang(x); if x.cle != v.last?.cle { Trait() } } }.cadre() }
    }
    private func rang(_ x: Skill) -> some View {
        let e = c.etat(x)
        return HStack(spacing: 10) {
            Button { c.feuilleSkill = .voir(x.cle) } label: { VStack(alignment: .leading, spacing: 2) { Text(x.nom.isEmpty ? x.dossier : x.nom).bold(); if let d = Self.ditDe(x) { Text(d).font(.callout).foregroundStyle(Palette.doux).lineLimit(2) } }.frame(maxWidth: .infinity, alignment: .leading).contentShape(.rect) }.buttonStyle(.plain)
            if e == .allumee, c.surAppel(x) { Text(L("Sur appel")).font(.callout).foregroundStyle(Palette.doux) }
            if let d = Self.dit(e) { Text(d).font(.callout).foregroundStyle(x.grave ? Palette.rouge : Palette.doux) }
            if e != .grosse { Toggle("", isOn: Binding { e == .allumee } set: { _ in c.basculerSkill(x) }).labelsHidden().toggleStyle(Bascule()).controlSize(.small).accessibilityLabel(x.nom) }
        }
        .padding(12)
    }
    static func source(_ s: Skill.Source) -> String { switch s { case .claude: "Claude Code"; case .codex: "Codex"; case .agents: "~/.agents"; default: "Working Bob" } }
    private static func ditDe(_ x: Skill) -> String? { let l = ([.claude, .codex, .agents].contains(x.src) ? [source(x.src)] : []) + (x.dit.isEmpty ? [] : [String(x.dit.prefix(180))]); return l.isEmpty ? nil : l.joined(separator: " · ") }
    static func dit(_ e: EtatSkill) -> String? { switch e { case .relire: L("À relire"); case .change: L("A changé : à relire"); case .grosse: L("Trop lourde"); default: nil } }
}

struct FeuillesSkill: View {
    @Environment(Chantier.self) private var c
    let f: FeuilleSkill
    var body: some View {
        switch f {
        case .voir(let k): if let x = c.skill(k) { VoirSkill(x: x) } else { Disparue() }
        case .editer(let k, let b): EditeurSkill(x: k.flatMap(c.skill), b: b)
        case .trouvees: Trouvees()
        case .relire(let i): if c.skillsNeuves.indices.contains(i) { RelireSkill(i: i, x: c.skillsNeuves[i].v) } else { Disparue() }
        case .reponse(let id, let m): if let x = c.filDe(id), let y = x.messages.first(where: { $0.id == m }) { ReponseSkill(f: x, m: y) } else { Disparue() }
        }
    }
}
private struct Disparue: View { @Environment(\.dismiss) private var fermer; var body: some View { Feuille(L("Cette skill n’est plus là."), large: 380) {} bas: { Button(L("Fermer")) { fermer() }.buttonStyle(Premier()).keyboardShortcut(.cancelAction) } } }

/// Ce qui est à regarder avant d'allumer une skill.
private struct Controle: View {
    let l: [Skill.Signal]
    private func nom(_ k: Skill.Signal.Genre) -> String {
        switch k { case .ordre: L("Demande d’ignorer d’autres instructions"); case .tait: L("Demande de vous cacher quelque chose"); case .secret: L("Parle de clés ou de mots de passe"); case .lance: L("Télécharge et lance un programme"); case .casse: L("Commande dangereuse"); case .cache: L("Signes invisibles dans le texte"); case .code: L("Texte codé, illisible"); case .note: L("Note cachée dans le texte"); case .script: L("Scripts joints : chacun attendra votre accord"); case .opaque: L("Fichiers joints qui ne se lisent pas ici"); case .adresse: L("Adresses citées") }
    }
    var body: some View {
        Text(L("Contrôle")).font(.headline)
        if l.isEmpty { Label(L("Rien à signaler : ni script, ni adresse, ni ordre caché."), systemImage: "checkmark").foregroundStyle(Palette.doux) } else {
            VStack(alignment: .leading, spacing: 8) { ForEach(l.filter(\.grave) + l.filter { !$0.grave }, id: \.self) { a in VStack(alignment: .leading, spacing: 2) { Text(nom(a.k) + (a.ou.isEmpty || a.ou == "SKILL.md" ? "" : " · " + a.ou)).bold().foregroundStyle(a.grave ? Palette.rouge : Palette.encre); Text(verbatim: a.x).font(.system(size: 12, design: .monospaced)).foregroundStyle(Palette.doux).textSelection(.enabled) } } }.padding(12).frame(maxWidth: .infinity, alignment: .leading).cadre()
        }
    }
}
private struct TexteSkill: View {
    let x: Skill
    var body: some View {
        ScrollView { Text(verbatim: x.brut).font(.system(size: 12, design: .monospaced)).textSelection(.enabled).padding(12).frame(maxWidth: .infinity, alignment: .leading) }.frame(height: 210).cadre(Palette.champ)
        if !x.f.isEmpty { DisclosureGroup(L("Fichiers joints : \(String(x.f.count))")) { ScrollView { VStack(alignment: .leading, spacing: 8) { ForEach(x.f, id: \.self) { f in DisclosureGroup(f.p) { if let t = f.x, !t.isEmpty { Text(verbatim: t).font(.system(size: 12, design: .monospaced)).textSelection(.enabled) } else { Text(L("Ce fichier ne s’affiche pas ici.")).foregroundStyle(Palette.doux) } } } }.frame(maxWidth: .infinity, alignment: .leading) }.frame(maxHeight: 150) } }
    }
}
private struct VoirSkill: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    let x: Skill
    @State private var essai = false
    var body: some View {
        let e = c.etat(x), lire = e == .relire || e == .change, mienne = x.src == .bob || x.src == .depot && !x.cmd
        Feuille(x.nom, large: 620) {
            Text(x.dit).fixedSize(horizontal: false, vertical: true); Text(x.p ?? SkillsVue.source(x.src)).font(.callout).foregroundStyle(Palette.doux)
            if e == .change { Text(L("Cette skill a changé depuis votre relecture. Elle ne sert plus tant que vous ne l’avez pas relue.")).foregroundStyle(Palette.rouge).fixedSize(horizontal: false, vertical: true) }
            if essai { Banc(b: { BrouillonSkill(nom: x.nom, dit: x.dit, t: x.t) }) } else { Controle(l: x.al); TexteSkill(x: x) }
            if !x.cmd { Toggle(isOn: Binding { c.surAppel(x) } set: { v in if x.main { c.annonce = L("C’est écrit dans la skill elle-même : modifiez-la pour le changer.") } else { c.aise.skman = (c.aise.skman ?? [:]).merging([x.cle: v]) { $1 }.filter(\.value) } }) { Text(L("Seulement quand je l’appelle")); Text(L("Bob et l’IA ne la prennent jamais d’eux-mêmes")) }.toggleStyle(Bascule()) }
        } bas: {
            Menu {
                if !lire { Button(essai ? L("Voir la skill") : L("Essayer")) { essai.toggle() } }
                if mienne { Button(L("Modifier")) { c.feuilleSkill = .editer(x.cle, BrouillonSkill(nom: x.nom, dit: x.dit, t: x.t, main: x.main)) } } else if x.src != .depot { Button(L("Copier pour la modifier")) { c.copierSkill(x) } }
                if x.src != .depot { Button(L("Ouvrir le dossier")) { c.montrerSkills(x) } }
                if x.src == .bob { Divider(); Button(L("Supprimer"), role: .destructive) { fermer(); c.oterSkill(x) } }
            } label: { Image(systemName: "ellipsis") }.menuStyle(.button).buttonStyle(Second()).menuIndicator(.hidden).fixedSize().accessibilityLabel(L("Plus"))
            Button(L("Fermer")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            if lire { Button(L("J’ai relu : allumer")) { c.accepter(x); fermer(); c.annonce = L("« \(x.nom) » est allumée.") }.buttonStyle(Premier()) } else { Button(e == .allumee ? L("Éteindre") : L("Allumer")) { c.basculerSkill(x) }.buttonStyle(Premier()) }
        }
    }
}
private struct ChoixIaSkill: View { @Environment(Chantier.self) private var c; @Binding var ia: String; var body: some View { Picker(L("IA"), selection: $ia) { ForEach(c.ias) { Text($0.nom).tag($0.id) } }.labelsHidden().fixedSize().onAppear { if c.ia(ia) == nil { ia = c.ia?.id ?? c.ias.first?.id ?? "" } } } }
/// Une demande, une réponse : voir ce que la skill change avant de s'en servir.
private struct Banc: View {
    @Environment(Chantier.self) private var c
    let b: () -> BrouillonSkill
    @State private var q = ""
    @State private var ia = ""
    @State private var r = ""
    @State private var tache: Task<Void, Never>?
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Zone(vide: L("Une demande comme vous l’écririez"), t: $q, haut: 56)
            HStack { ChoixIaSkill(ia: $ia); Spacer(); Button(tache == nil ? L("Essayer") : L("Arrêter"), action: lancer).buttonStyle(Second()).disabled(tache == nil && q.trimmingCharacters(in: .whitespaces).isEmpty) }
            if tache != nil { Text(L("L’IA répond…")).foregroundStyle(Palette.doux) }; if !r.isEmpty { ScrollView { TexteIA(t: r).padding(12).frame(maxWidth: .infinity, alignment: .leading) }.frame(height: 170).cadre(Palette.champ) }
        }
        .onDisappear { tache?.cancel() }
    }
    private func lancer() {
        if let t = tache { t.cancel(); tache = nil; return }; let x = b(), t = q, id = ia; guard !x.t.isEmpty else { r = L("Écrivez les instructions."); return }; r = ""
        tache = Task { let s = Skill(cle: "essai", src: .neuf, dossier: "skill", brut: Skill.ecrire(nom: x.nom.isEmpty ? "skill" : Savoir.nommer(x.nom), dit: x.dit, t: x.t), h: "").bloc(args: t); do { let y = try await c.demandeAPart(id, s, t, max: 4000); if !Task.isCancelled { r = y } } catch { if !Task.isCancelled { r = L("L’IA n’a pas pu répondre. Réessayez, ou choisissez-en une autre.") } }; if !Task.isCancelled { tache = nil } }
    }
}
private struct EditeurSkill: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    let x: Skill?
    @State var b: BrouillonSkill
    @State private var ia = ""
    @State private var erreur = ""
    @State private var depot = false
    @State private var tache: Task<Void, Never>?
    var body: some View {
        Feuille(x == nil ? L("Nouvelle skill") : L("Modifier la skill"), large: 620) {
            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    if x == nil {
                        Text(L("Rédiger avec une IA")).font(.headline); Text(L("Décrivez la tâche et ce que vous attendez. L’IA remplit la suite, vous corrigez.")).foregroundStyle(Palette.doux)
                        Zone(vide: L("Par exemple : relire une pull request comme on le fait dans l’équipe"), t: $b.tache, haut: 60)
                        HStack { ChoixIaSkill(ia: $ia); Spacer(); if tache != nil { ProgressView().controlSize(.small) }; Button(tache == nil ? L("Rédiger") : L("Arrêter")) { rediger(b.tache) }.buttonStyle(Second()).disabled(tache == nil && b.tache.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty) }
                    }
                    Text(L("Nom")).font(.headline); TextField("", text: $b.nom, prompt: Text(verbatim: "notes-de-version")).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 34).cadre(Palette.champ).accessibilityLabel(L("Nom"))
                    Text(L("Description")).font(.headline); Zone(vide: L("Ce qu’elle fait et quand s’en servir : c’est ce que Bob lit pour la choisir."), t: $b.dit, haut: 60)
                    Text(L("Instructions")).font(.headline); Zone(vide: "", t: $b.t, haut: 200)
                    Toggle(L("Seulement quand je l’appelle"), isOn: $b.main).toggleStyle(.checkbox)
                    if x == nil, c.projet != nil, c.projet?.sans != true { Picker(L("Où la ranger"), selection: $depot) { Text(L("Sur cet ordinateur, pour toutes vos discussions")).tag(false); Text(L("Dans ce dépôt, pour toute l’équipe")).tag(true) }.fixedSize() }
                    DisclosureGroup(L("L’essayer")) { Banc(b: { b }).padding(.top, 8) }
                }
                .padding(2)
            }
            .frame(height: 500)
            if !erreur.isEmpty { Text(erreur).foregroundStyle(Palette.rouge).fixedSize(horizontal: false, vertical: true) }
        } bas: { Button(L("Annuler")) { tache?.cancel(); fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction); Button(L("Enregistrer"), action: garder).buttonStyle(Premier()) }
            .onAppear { if let i = b.ia { ia = i }; if let r = b.redige, tache == nil, b.t.isEmpty { b.redige = nil; if c.ia(ia) == nil { ia = c.ia?.id ?? c.ias.first?.id ?? "" }; rediger(r) } }
    }
    private func rediger(_ t: String) {
        if let y = tache { y.cancel(); tache = nil; return }; erreur = ""; let id = ia
        tache = Task {
            do { guard let r = Skill.brouillon(try await c.demandeAPart(id, Chantier.redige, t, max: 6000)) else { throw Atelier.Panne("brouillon") }; if !Task.isCancelled { b.nom = r.nom; b.dit = r.dit; b.t = r.t } }
            catch { if !Task.isCancelled { erreur = (error as? Atelier.Panne)?.code == "brouillon" ? L("L’IA n’a pas rendu une skill utilisable. Réessayez, ou choisissez-en une autre.") : L("L’IA n’a pas pu répondre. Réessayez, ou choisissez-en une autre.") } }
            if !Task.isCancelled { tache = nil }
        }
    }
    private func garder() {
        let vide = { (t: String) in t.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
        if Savoir.nommer(b.nom).isEmpty { erreur = L("Donnez-lui un nom."); return }; if vide(b.dit) { erreur = L("Dites à quoi elle sert : sans description, Bob ne peut pas la choisir."); return }; if vide(b.t) { erreur = L("Écrivez les instructions."); return }
        Task { do { _ = try await c.garderSkill(b, x, dansDepot: depot); fermer() } catch { erreur = Chantier.motifSkill(error) } }
    }
}
private struct Trouvees: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    var body: some View {
        Feuille(L("Skills trouvées : \(String(c.skillsNeuves.count))"), large: 560) {
            Text(L("Rien n’est encore installé. Relisez celles que vous voulez.")).foregroundStyle(Palette.doux)
            ScrollView { VStack(spacing: 0) { ForEach(Array(c.skillsNeuves.enumerated()), id: \.element.v.cle) { i, x in Button { c.feuilleSkill = .relire(i) } label: { HStack { VStack(alignment: .leading, spacing: 2) { Text(x.v.nom).bold(); Text(x.v.dit).font(.callout).foregroundStyle(Palette.doux).lineLimit(2) }; Spacer(); if x.v.grave { Text(L("Attention")).foregroundStyle(Palette.rouge) } }.padding(12).contentShape(.rect) }.buttonStyle(.plain); if i < c.skillsNeuves.count - 1 { Trait() } } }.cadre() }.frame(maxHeight: 360)
        } bas: { if c.skillsNeuves.contains(where: { !$0.v.grave }) { Button(L("Installer tout, éteint")) { Task { await c.installerToutes() } }.buttonStyle(Second()) }; Button(L("Fermer")) { fermer() }.buttonStyle(Premier()).keyboardShortcut(.cancelAction) }
    }
}
private struct RelireSkill: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    let i: Int, x: Skill
    var body: some View {
        Feuille(x.nom, large: 620) { Text(x.dit).fixedSize(horizontal: false, vertical: true); Controle(l: x.al); TexteSkill(x: x) } bas: {
            Button(c.skillsNeuves.count > 1 ? L("Retour") : L("Annuler")) { if c.skillsNeuves.count > 1 { c.feuilleSkill = .trouvees } else { fermer() } }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            Button(L("Installer, éteinte")) { Task { await c.installerSkill(i, allumee: false) } }.buttonStyle(Second()); Button(L("J’ai relu : installer et allumer")) { Task { await c.installerSkill(i, allumee: true) } }.buttonStyle(Premier())
        }
    }
}
/// Sous une réponse : ce qui a servi, en faire une skill, ou dire laquelle il fallait.
private struct ReponseSkill: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    let f: Fil, m: MessageCode
    private var dit: String {
        guard let l = m.skills, let u = l.first else { return L("Aucune skill n’a servi pour cette réponse.") }
        return u.a == 2 ? L("L’IA a choisi « \(u.n) » pour cette réponse.") : u.a == 1 ? L("Bob a choisi « \(u.n) » pour cette réponse.") : L("Vous avez demandé « \(l.map(\.n).joined(separator: ", ")) » pour cette réponse.")
    }
    var body: some View {
        let i = f.messages.firstIndex { $0.id == m.id } ?? 0, d = f.messages[..<i].last(where: \.deMoi), pris = Set((m.skills ?? []).map(\.k)), l = c.skillsActives(c.projet(f.projet)).filter { !pris.contains($0.cle) }, o = Skill.classer(d?.texte ?? "", l).map(\.x), tri = o + l.filter { x in !o.contains { $0.cle == x.cle } }
        Feuille("Skills", large: 520) {
            Text(dit).fixedSize(horizontal: false, vertical: true)
            VStack(spacing: 0) {
                ForEach(m.skills ?? [], id: \.self) { x in if c.skill(x.k) != nil { LigneMenu("book", L("Voir « \(x.n) »")) { c.feuilleSkill = .voir(x.k) } } }
                LigneMenu("wand.and.sparkles", L("En faire une skill")) { c.enFaireUneSkill(f, m) }
            }
            .padding(4).cadre()
            Text(L("L’IA tire la méthode de cette discussion, vous relisez")).font(.callout).foregroundStyle(Palette.doux)
            if d != nil, !tri.isEmpty || !pris.isEmpty {
                Text(L("Il fallait celle-ci")).font(.headline); Text(i == f.messages.count - 1 ? L("Bob s’en souvient pour les demandes qui se ressemblent, et refait la réponse.") : L("Bob s’en souvient pour les demandes qui se ressemblent.")).font(.callout).foregroundStyle(Palette.doux)
                ScrollView { VStack(spacing: 0) { ForEach(tri) { x in Button { c.ilFallait(f, m, x.cle) } label: { VStack(alignment: .leading, spacing: 1) { Text(x.nom); Text(x.dit).font(.callout).foregroundStyle(Palette.doux).lineLimit(1) }.frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal, 10).padding(.vertical, 7).contentShape(.rect) }.buttonStyle(.plain) }; if !pris.isEmpty { LigneMenu("", L("Aucune skill")) { c.ilFallait(f, m, "-") } } }.padding(4).cadre() }.frame(maxHeight: 220)
            }
        } bas: { Button(L("Fermer")) { fermer() }.buttonStyle(Premier()).keyboardShortcut(.cancelAction) }
    }
}
#endif
