#if os(macOS)
import Atelier
import SwiftUI

// Relire passage par passage, revenir à un moment de la discussion, demander à plusieurs IA, travailler dans une copie.

/// Les fichiers changés, découpés en passages que la personne garde ou refuse.
struct Relecture: Identifiable {
    struct F: Identifiable {
        var p: String, avant: String?, apres: String?, l: [Depot.Morceau], non: Set<Int> = [], tout = false
        /// Empreinte de ce qui est sur le disque.
        var s = ""
        var id: String { p }
        var entier: Bool { avant == nil || apres == nil || l.isEmpty }
        var refuse: Bool { tout || !l.isEmpty && non.count == l.count }
        /// Le texte que la personne veut.
        var voulu: String? { refuse ? avant : entier ? apres : Depot.assembler(avant ?? "", l, gardes: Set(l.indices).subtracting(non)) }
    }
    let id = UUID(), fil: UUID
    /// La réponse déjà écrite sur le disque, ou rien pour ce qui attend encore.
    let message: UUID?
    var l: [F]
}
/// Ce qui changerait en revenant avant un message.
struct Retour: Identifiable { struct F: Identifiable { var id = UUID(), e: String, p: String }; let id = UUID(), fil: UUID, message: UUID, l: [F] }

extension Mode {
    var nom: String { switch self { case .agent: L("Agent"); case .question: L("Question"); case .plan: L("Plan") } }
    var dit: String { switch self { case .agent: L("Mode agent : Bob lit et modifie."); case .question: L("Mode question : Bob répond, sans rien changer."); case .plan: L("Mode plan : Bob propose un plan d’abord.") } }
    var image: String { switch self { case .agent: "hammer"; case .question: "questionmark.bubble"; case .plan: "list.bullet.clipboard" } }
    var suivant: Mode { switch self { case .agent: .question; case .question: .plan; case .plan: .agent } }
}

extension Chantier {
    // MARK: Passage par passage

    func relirePassages(_ id: UUID, _ m: MessageCode? = nil) async {
        guard let f = donnees.fils.first(where: { $0.id == id }), !occupe(id) else { return }
        var l: [Relecture.F] = []
        let lireLe = { (p: String) async -> Lecture? in
            guard let (d, q) = self.ou(p, f) else { return nil }
            let r: [Lecture]? = try? await Liaison.commune.faire(.lire(d, [q])); return r?.first
        }
        if let m { for e in m.avant ?? [] {
            guard let x = await lireLe(e.p) else { continue }
            guard (x.s ?? "") == e.s else { annonce = L("Changé entre-temps : \(e.p)."); return }
            l.append(.init(p: e.p, avant: e.h, apres: x.h, l: Depot.morceaux(e.h ?? "", x.h ?? ""), s: x.s ?? ""))
        } } else { for (p, a) in f.attente.sorted(by: { $0.key < $1.key }) {
            let x = a.s.isEmpty ? nil : await lireLe(p)
            guard a.s.isEmpty || x?.s == a.s else { annonce = L("Changé entre-temps : \(p)."); return }
            l.append(.init(p: p, avant: x?.h, apres: a.h, l: Depot.morceaux(x?.h ?? "", a.h ?? ""), s: a.s))
        } }
        if !l.isEmpty { relecture = Relecture(fil: id, message: m?.id, l: l) }
    }
    func appliquer(_ r: Relecture) async {
        relecture = nil; guard let f = donnees.fils.first(where: { $0.id == r.fil }), !occupe(r.fil) else { return }
        guard let m = r.message else {
            changer(r.fil) { g in for x in r.l { if x.refuse { g.attente[x.p] = nil } else { g.attente[x.p]?.h = x.voulu } } }
            if donnees.fils.first(where: { $0.id == r.fil })?.attente.isEmpty == true { refuser(r.fil); annonce = L("Modifications annulées") } else { await accepter(r.fil) }
            return
        }
        let l = r.l.filter { $0.voulu != $0.apres }; guard !l.isEmpty else { annonce = L("Tout est gardé"); return }
        do {
            let e = try await ecrire(f, l.map { Ecriture(p: $0.p, h: $0.voulu, s: $0.s) })
            guard e.change.isEmpty else { annonce = L("Changé entre-temps : \(e.change.joined(separator: ", "))."); return }
            changer(r.fil) { g in
                guard let i = g.messages.firstIndex(where: { $0.id == m }) else { return }
                for x in l { if x.refuse { g.messages[i].avant?.removeAll { $0.p == x.p } } else if let k = g.messages[i].avant?.firstIndex(where: { $0.p == x.p }) { g.messages[i].avant?[k].s = x.voulu.map(Machine.empreinte) ?? "" } }
                if g.messages[i].avant?.isEmpty == true { g.messages[i].avant = nil; g.messages[i].suite = .annule }
            }
            await relire(); annonce = L("Votre choix est appliqué")
        } catch { dire(error) }
    }

    // MARK: Points de retour

    func garderPoint(_ f: Fil, _ m: UUID) async {
        var l: [String: String] = [:]
        for (_, p) in lieux(f) { if let n: String = try? await Liaison.commune.faire(.point(p.chemin), String?.self) { l[p.id.uuidString] = n } }
        // Dans un dépôt GitHub sans dossier, seul ce qui attend peut changer : on le garde tel quel, s'il n'est pas énorme.
        let loin = lieux(f).contains { $0.projet.loin != nil } ? filDe(f.id)?.attente.filter { loinDe($0.key, f) != nil } : nil, garde = loin.flatMap { $0.values.reduce(0) { $0 + ($1.h?.count ?? 0) } < 200_000 ? $0 : nil }
        if !l.isEmpty || garde != nil { changer(f.id) { g in if let i = g.messages.firstIndex(where: { $0.id == m }) { g.messages[i].points = l; g.messages[i].pointsGH = garde } } }
    }
    func voirRetour(_ id: UUID, _ m: MessageCode) async {
        guard let f = donnees.fils.first(where: { $0.id == id }), let k = m.points, !occupe(id) else { return }
        var l: [Retour.F] = []
        do { for (pre, p) in lieux(f) { if let n = k[p.id.uuidString] { let r: [EtatGit.F] = try await Liaison.commune.faire(.pointVoir(p.chemin, n)); l += r.map { .init(e: $0.e, p: pre + $0.p) } } } } catch { return dire(error) }
        if let g = m.pointsGH { let a = f.attente.filter { loinDe($0.key, f) != nil }; l += Set(a.keys).union(g.keys).filter { a[$0] != g[$0] }.sorted().map { .init(e: "M", p: $0) } }
        retour = Retour(fil: id, message: m.id, l: l)
    }
    /// Remet les fichiers comme avant un message. `reprendre` : la discussion repart aussi de là.
    func allerA(_ r: Retour, reprendre: Bool) async {
        retour = nil; guard let f = donnees.fils.first(where: { $0.id == r.fil }), let i = f.messages.firstIndex(where: { $0.id == r.message }), let k = f.messages[i].points, !occupe(r.fil) else { return }
        var avant: [(String, String)] = []
        let remettre = { [self] () async in
            for (d, n) in avant { let _: String? = try? await Liaison.commune.faire(.pointVa(d, n)) }
            if let j = donnees.fils.firstIndex(where: { $0.id == r.fil }) { donnees.fils[j] = f }
            await relire()
        }
        do {
            for (_, p) in lieux(f) { if let n = k[p.id.uuidString] { let a: String = try await Liaison.commune.faire(.pointVa(p.chemin, n)); avant.append((p.chemin, a)) } }
        } catch { await remettre(); return dire(error) }
        changer(r.fil) { g in
            g.attente = f.messages[i].pointsGH ?? [:]
            if reprendre { g.messages.removeSubrange(i...); if (g.resumeA ?? 0) > i { g.resume = nil; g.resumeA = nil }; g.contexte = nil } else { for j in g.messages.indices where j > i && g.messages[j].suite != nil { g.messages[j].suite = .annule; g.messages[j].avant = nil } }
        }
        if reprendre { NotificationCenter.default.post(name: .reprendre, object: f.messages[i].texte) }
        await relire(); annonce = L("Vos fichiers sont revenus comme avant"); defaire = { Task { await remettre() } }
    }

    // MARK: Copies de travail

    /// Une copie du dépôt sur une nouvelle branche : Bob y travaille sans toucher au dossier ouvert.
    func copie(de p: Projet, branche b: String) async {
        do {
            let d: String = try await Liaison.commune.faire(.copieNeuve(p.chemin, b, copieDit()))
            let q = Projet(nom: (d as NSString).lastPathComponent, chemin: d, direct: p.direct, copieDe: p.id); donnees.projets.append(q); nouveau(q.id); annonce = L("Le worktree est prêt")
        } catch { dire(error) }
    }
    func retirerCopie(_ p: Projet) async {
        guard let de = donnees.projets.first(where: { $0.id == p.copieDe }) else { return oublier(p) }
        do { try await Liaison.commune.faire(.copieRetire(de.chemin, p.chemin)); oublier(p); annonce = L("Worktree retiré") } catch { dire(error) }
    }

    // MARK: La même demande à plusieurs IA

    /// Chacune travaille dans son worktree, ou à part sans rien écrire quand le dossier n'utilise pas Git. Rien n'arrive dans les fichiers avant le choix de la personne.
    func plusieurs(_ t: String, _ l: [IA]) {
        guard l.count > 1, let p = projet else { return }
        if fil == nil { nouveau(p.id) }; guard let f = fil, !occupe(f.id) else { return }
        var ids: [UUID] = []
        for x in l.prefix(4) { var e = f; e.id = UUID(); e.essaiDe = f.id; e.modele = x.id; e.mode = nil; e.plus = nil; e.sessions = nil; e.vu = nil; e.travaille = true; donnees.fils.append(e); ids.append(e.id) }
        changer(f.id) { g in
            var d = MessageCode(deMoi: true, texte: t); d.quand = Date(); g.messages.append(d)
            var m = MessageCode(deMoi: false, texte: L("Plusieurs IA travaillent sur cette demande.")); m.quand = Date(); m.lot = ids; g.messages.append(m)
        }
        Task { await lancerEssais(p, f, t, ids) }
    }
    private func lancerEssais(_ p: Projet, _ f: Fil, _ t: String, _ ids: [UUID]) async {
        // Ce qui n'est pas encore enregistré avec Git part aussi dans chaque copie : les IA voient les mêmes fichiers que la personne.
        var sales: [(p: String, h: String?)] = f.attente.map { ($0.key, $0.value.h) }
        if p.sans != true, let g: EtatGit = try? await Liaison.commune.faire(.git(p.chemin)) {
            let v = g.fichiers.map(\.p).filter { x in !Depot.secret(x) && f.attente[x] == nil }.prefix(500), l: [Lecture] = (try? await Liaison.commune.faire(.lire(p.chemin, Array(v)))) ?? []
            sales += zip(v, l).filter { $1.e == nil || $1.e == "absent" }.map { ($0, $1.h) }
        }
        for i in ids {
            guard let e = filDe(i), let x = ia(e.modele) else { continue }; let nom = String(Preferences.mot("\(t.prefix(24)) \(x.nom)").prefix(40))
            do {
                guard p.sans != true else { throw Atelier.Panne("sansgit") }
                let d: String = try await Liaison.commune.faire(.copieNeuve(p.chemin, (aise.prefixe ?? "bob/") + nom + "-" + UUID().uuidString.prefix(6).lowercased(), copieDit()))
                let q = Projet(nom: (d as NSString).lastPathComponent, chemin: d, direct: true, copieDe: souche(p).id); donnees.projets.append(q)
                let la: [Lecture] = try await Liaison.commune.faire(.lire(d, sales.map(\.p))), l = zip(sales, la).filter { $0.h != $1.h }.map { Ecriture(p: $0.p, h: $0.h, s: $1.s ?? "") }
                if !l.isEmpty { let _: Ecrits = try await Liaison.commune.faire(.ecrire(d, l)) }
                changer(i) { $0.projet = q.id; $0.attente = [:] }
            } catch {
                // Un abonnement écrit lui-même dans le dossier : sans worktree, il ne part pas.
                if x.abo != nil { annonce = L("\(x.nom) n’a pas pu avoir son worktree."); donnees.fils.removeAll { $0.id == i }; changer(f.id) { g in for k in g.messages.indices { g.messages[k].lot?.removeAll { $0 == i } } }; continue }
            }
            envoyer(t, dans: i)
        }
    }
    /// Cet essai a-t-il son propre dossier ?
    func enCopie(_ e: Fil) -> Bool { e.essaiDe.flatMap(filDe).map { $0.projet != e.projet } ?? false }
    /// La personne garde la réponse de cette IA. Les discussions des essais ont servi : elles passent dans les archives, d'où elles peuvent revenir.
    func garderEssai(_ e: Fil) {
        guard let de = e.essaiDe, let r = e.messages.last, !r.deMoi, !occupe(e.id), !occupe(de) else { return }
        for x in donnees.fils where x.essaiDe == de && x.id != e.id { arreter(x.id) }
        guard enCopie(e) else { return poserEssai(e, de, r, e.attente) }
        Task { do { let (a, m) = try await rapporter(e, de, r); poserEssai(e, de, m, a) } catch { dire(error) } }
    }
    private func poserEssai(_ e: Fil, _ de: UUID, _ r: MessageCode, _ a: [String: Attente]) {
        let nom = ia(e.modele)?.nom ?? r.modele ?? ""
        changer(de) { g in
            g.attente = a; if let i = g.messages.lastIndex(where: { $0.lot?.contains(e.id) == true }) { g.messages[i].choisi = e.id }
            var d = MessageCode(deMoi: true, texte: L("Garder le travail de \(nom)")); d.quand = Date(); d.garde = true
            var m = r; m.id = UUID(); m.garde = true; m.quand = Date(); if m.texte.isEmpty { m.texte = L("C’est fait.") }; g.messages += [d, m]
            g.dernierModele = e.dernierModele; g.dernierAppel = e.dernierAppel; g.contexte = e.contexte
        }
        cotes.removeAll { id in filDe(id)?.essaiDe == de }
        for x in donnees.fils where x.essaiDe == de { let n = ia(x.modele)?.nom ?? ""; changer(x.id) { $0.essaiDe = nil; $0.range = true; $0.nom = String("\(n) · \($0.titre)".prefix(70)) } }
        annonce = L("Le travail de \(nom) attend votre accord"); if let f = filDe(de), direct(f) { Task { await accepter(de) } }
    }
    /// Le travail d'un worktree revient dans la discussion de départ, en attente comme toute modification. Un fichier changé entre-temps par la personne reste le sien.
    private func rapporter(_ e: Fil, _ de: UUID, _ r: MessageCode) async throws -> ([String: Attente], MessageCode) {
        guard let q = projet(e.projet), let f = filDe(de), let p = projet(f.projet), let n = e.messages.last(where: \.deMoi)?.points?[q.id.uuidString] else { throw Atelier.Panne("commande") }
        let vus: [EtatGit.F] = try await Liaison.commune.faire(.pointVoir(q.chemin, n)), l = vus.map(\.p).filter { !Depot.secret($0) }.prefix(200).map(\.self)
        let avant: [String?] = try await Liaison.commune.faire(.pointLire(q.chemin, n, l)), apres: [Lecture] = try await Liaison.commune.faire(.lire(q.chemin, l)), ici: [Lecture] = try await Liaison.commune.faire(.lire(p.chemin, l))
        var a = f.attente, b: [Bilan] = [], rates: [String] = []
        for (i, c) in l.enumerated() where i < avant.count && i < apres.count && i < ici.count {
            let mien = f.attente[c].map(\.h) ?? ici[i].h
            guard apres[i].e == nil || apres[i].e == "absent", ici[i].e == nil || ici[i].e == "absent", mien == avant[i] || mien == apres[i].h else { rates.append(c); continue }
            guard mien != apres[i].h else { continue }; a[c] = Attente(h: apres[i].h, s: f.attente[c]?.s ?? ici[i].s ?? ""); b.append(Bilan(p: c, neuf: avant[i] == nil, d: Depot.differences(avant[i], apres[i].h), retire: apres[i].h == nil ? true : nil))
        }
        var m = r; m.avant = nil; m.points = nil; m.bilan = b.isEmpty ? nil : b; m.suite = b.isEmpty ? nil : .attente
        m.texte = [r.texte, rates.isEmpty ? "" : L("Ces fichiers n’ont pas pu être repris : \(rates.joined(separator: ", "))."), L("Les worktrees des essais se retirent dans Paramètres, Worktrees.")].filter { !$0.isEmpty }.joined(separator: "\n\n"); return (a, m)
    }
    func acote(_ id: UUID) {
        guard page != .fil(id), !cotes.contains(id) else { return }
        guard fil != nil else { return aller(id) }
        guard cotes.count < 3 else { annonce = L("Quatre discussions au plus."); return }; cotes.append(id)
    }
}
extension Notification.Name { static let reprendre = Notification.Name("workingbob.reprendre") }

/// La forme de toutes les feuilles : un titre, un contenu, des boutons.
struct Feuille<Dedans: View, Bas: View>: View {
    let titre: String, large: CGFloat, dedans: Dedans, bas: Bas
    init(_ t: String, large: CGFloat = 520, @ViewBuilder dedans: () -> Dedans, @ViewBuilder bas: () -> Bas) { titre = t; self.large = large; self.dedans = dedans(); self.bas = bas() }
    var body: some View {
        VStack(alignment: .leading, spacing: 14) { Text(titre).font(.title3.bold()); dedans; HStack { Spacer(); bas } }
            .environment(\.surVerre, true).padding(22).frame(width: large).foregroundStyle(Palette.encre).preferredColorScheme(Palette.schema)
    }
}

/// Un fichier qui a changé ailleurs.
struct Ecart: Identifiable { let id: String }

/// Sous un plan : les questions de Bob, puis de quoi le changer ou le lancer.
struct PlanVue: View {
    @Environment(Chantier.self) private var c
    let fil: UUID, m: MessageCode
    @State private var choix: [Int: String] = [:]
    @State private var libre: [Int: String] = [:]
    @State private var texte: String?
    var body: some View {
        let q = m.questions ?? []
        VStack(alignment: .leading, spacing: 12) {
            ForEach(Array(q.enumerated()), id: \.offset) { i, x in
                VStack(alignment: .leading, spacing: 6) {
                    Text(x.q).bold()
                    ForEach(x.o, id: \.self) { o in Button { choix[i] = choix[i] == o ? nil : o } label: { Label(o, systemImage: choix[i] == o ? "largecircle.fill.circle" : "circle").contentShape(.rect) }.buttonStyle(.plain).accessibilityAddTraits(choix[i] == o ? .isSelected : []) }
                    TextField(L("Autre réponse"), text: Binding { libre[i] ?? "" } set: { libre[i] = $0 }).textFieldStyle(.plain).padding(.horizontal, 10).frame(height: 32).cadre(Palette.champ, coins: 8).onSubmit { repondre(q) }
                }
                .padding(12).frame(maxWidth: .infinity, alignment: .leading).cadre()
            }
            Souple {
                if !q.isEmpty { Button(L("Répondre à Bob")) { repondre(q) }.buttonStyle(Premier()) }
                if q.isEmpty { Button(L("Réaliser ce plan"), action: realiser).buttonStyle(Premier()) } else { Button(L("Réaliser ce plan"), action: realiser).buttonStyle(Second()) }
                Button(L("Modifier le plan")) { texte = m.texte }.buttonStyle(Second())
            }
        }
        .sheet(isPresented: Binding { texte != nil } set: { if !$0 { texte = nil } }) {
            Feuille(L("Modifier le plan"), large: 640) {
                Text(L("Bob réalisera ce que vous laissez ici.")).foregroundStyle(Palette.doux)
                TextEditor(text: Binding { texte ?? "" } set: { texte = $0 }).font(.wb(size: 13)).scrollContentBackground(.hidden).padding(8).frame(height: 340).cadre(Palette.champ)
            } bas: { Button(L("Annuler")) { texte = nil }.buttonStyle(Second()).keyboardShortcut(.cancelAction); Button(L("Enregistrer"), action: garder).buttonStyle(Premier()) }
        }
    }
    private func garder() {
        let t = (texte ?? "").trimmingCharacters(in: .whitespacesAndNewlines); texte = nil; guard !t.isEmpty, t != m.texte else { return }
        c.changer(fil) { f in if let i = f.messages.lastIndex(where: { $0.id == m.id }) { f.messages[i].texte = t; f.messages[i].planChange = true } }
    }
    private func realiser() { c.changer(fil) { $0.mode = nil }; c.envoyer(L("Réalisez ce plan.") + (m.planChange == true ? "\n\n" + m.texte : ""), dans: fil) }
    private func repondre(_ q: [QuestionPlan]) {
        let l = q.enumerated().compactMap { i, x -> String? in let t = (libre[i] ?? "").trimmingCharacters(in: .whitespacesAndNewlines), r = t.isEmpty ? choix[i] : t; return r.map { x.q + "\n→ " + $0 } }
        guard !l.isEmpty else { c.annonce = L("Choisissez au moins une réponse."); return }; c.envoyer(l.joined(separator: "\n\n"), dans: fil)
    }
}

struct RelectureVue: View {
    @Environment(Chantier.self) private var c
    @State var r: Relecture

    var body: some View {
        Feuille(L("Relire passage par passage"), large: 820) {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    ForEach($r.l) { $x in
                        VStack(alignment: .leading, spacing: 8) {
                            HStack {
                                Text(x.p).bold().lineLimit(1).truncationMode(.middle)
                                if x.avant == nil { Text(L("nouveau")).foregroundStyle(Palette.vert) } else if x.apres == nil { Text(L("Retiré")).foregroundStyle(Palette.rouge) }
                                Spacer(); choix(!x.refuse) { oui in x.tout = !oui && x.entier; x.non = oui ? [] : Set(x.l.indices) }
                            }
                            if x.entier { bloc(Depot.differences(x.avant, x.apres, max: 200).l, x.refuse) } else {
                                ForEach(x.l.indices, id: \.self) { k in
                                    let m = x.l[k], non = x.non.contains(k)
                                    bloc(autour(x, m), non)
                                    if x.l.count > 1 { HStack { Text(L("Ligne \(String(m.a + 1))")).foregroundStyle(Palette.doux); Spacer(); choix(!non) { oui in if oui { x.non.remove(k) } else { x.non.insert(k) } } } }
                                }
                            }
                        }
                    }
                }
                .font(.wb(size: 13))
            }
            .frame(height: 460)
        } bas: {
            Button(L("Fermer")) { c.relecture = nil }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            Button(L("Appliquer mon choix")) { let x = r; Task { await c.appliquer(x) } }.buttonStyle(Premier())
        }
    }
    private func bloc(_ l: [Depot.Ligne], _ non: Bool) -> some View { DifferencesVue(d: .init(l: l)).padding(.vertical, 6).cadre().opacity(non ? 0.4 : 1) }
    private func autour(_ x: Relecture.F, _ m: Depot.Morceau) -> [Depot.Ligne] {
        let a = (x.avant ?? "").components(separatedBy: "\n"), f = m.a + m.moins.count
        return a[max(0, m.a - 2)..<min(a.count, m.a)].map { Depot.Ligne(" ", $0) } + m.moins.map { Depot.Ligne("-", $0) } + m.plus.map { Depot.Ligne("+", $0) } + a[min(f, a.count)..<min(a.count, f + 2)].map { Depot.Ligne(" ", $0) }
    }
    private func choix(_ garde: Bool, _ f: @escaping (Bool) -> Void) -> some View {
        HStack(spacing: 2) { ForEach([true, false], id: \.self) { v in Button { f(v) } label: { Text(v ? L("Garder") : L("Refuser")).font(.wb(size: 12.5, weight: .medium)).padding(.horizontal, 12).frame(height: 26).background(garde == v ? Palette.touche : .clear, in: .capsule).contentShape(.capsule) }.buttonStyle(.plain).foregroundStyle(garde == v ? Palette.encre : Palette.doux).accessibilityAddTraits(garde == v ? .isSelected : []) } }.fixedSize()
    }
}

struct RetourVue: View {
    @Environment(Chantier.self) private var c
    let r: Retour
    var body: some View {
        Feuille(L("Revenir avant ce message ?")) {
            Text(r.l.isEmpty ? L("Les fichiers n’ont pas changé depuis ce message.") : L("Ces fichiers redeviennent comme ils étaient, même ceux que vous avez changés vous-même depuis. Vous pourrez annuler."))
            if !r.l.isEmpty { ScrollView { VStack(alignment: .leading, spacing: 7) { ForEach(r.l) { x in HStack { Text(x.p).lineLimit(1).truncationMode(.middle); Spacer(); Text(x.e == "A" ? L("Revient") : x.e == "D" ? L("Retiré") : L("Comme avant")).foregroundStyle(Palette.doux) } } }.font(.wb(size: 13)).padding(12) }.frame(maxHeight: 220).fixedSize(horizontal: false, vertical: true).cadre() }
        } bas: {
            Button(L("Annuler")) { c.retour = nil }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            Button(L("Reprendre la discussion d’ici")) { Task { await c.allerA(r, reprendre: true) } }.buttonStyle(Second())
            if !r.l.isEmpty { Button(L("Remettre les fichiers")) { Task { await c.allerA(r, reprendre: false) } }.buttonStyle(Premier()) }
        }
    }
}

struct ConcoursVue: View {
    @Environment(Chantier.self) private var c
    @State private var texte = ""
    @State private var choix: Set<String> = []
    private var git: Bool { c.git?.branche.isEmpty == false && c.projet?.sans != true }
    private var ias: [IA] { c.ias.filter { $0.chez != nil || $0.abo != nil && git } }
    var body: some View {
        Feuille(L("La même demande à plusieurs IA")) {
            Text(git ? L("Chacune travaille dans son worktree. Vous comparez, puis vous gardez la meilleure.") : L("Chacune prépare ses modifications à part, sans rien écrire. Vous comparez, puis vous gardez la meilleure.")).foregroundStyle(Palette.doux)
            TextField(L("Votre demande"), text: $texte, axis: .vertical).textFieldStyle(.plain).lineLimit(3...8).padding(12).cadre(Palette.champ)
            if ias.count < 2 { Text(L("Il faut au moins deux IA en ligne reliées.")).foregroundStyle(Palette.rouge) }
            ScrollView {
                VStack(spacing: 2) { ForEach(ias) { x in
                    let oui = choix.contains(x.id)
                    Button { if oui { choix.remove(x.id) } else if choix.count < 4 { choix.insert(x.id) } else { c.annonce = L("Quatre IA au plus.") } } label: { HStack(spacing: 10) { LogoIA(nom: x.nom, cote: 22); Text(x.nom); Spacer(); if oui { Image(systemName: "checkmark") } }.padding(.horizontal, 10).frame(height: 38).background(oui ? Palette.touche : .clear, in: .rect(cornerRadius: 9)).contentShape(.rect) }.buttonStyle(.plain).accessibilityAddTraits(oui ? .isSelected : [])
                } }
            }
            .frame(height: 200)
            Text(L("Quatre au plus. Chaque IA compte dans votre utilisation.")).font(.callout).foregroundStyle(Palette.doux)
        } bas: {
            Button(L("Annuler")) { c.concours = false }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            Button(L("Lancer")) { c.concours = false; c.plusieurs(texte.trimmingCharacters(in: .whitespacesAndNewlines), ias.filter { choix.contains($0.id) }) }.buttonStyle(Premier()).disabled(choix.count < 2 || c.projet == nil || texte.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
        }
        .onAppear { let l = ias; if let a = l.first(where: { $0.id == c.donnees.modele }) ?? l.first { choix.insert(a.id) }; if let b = l.first(where: { !choix.contains($0.id) }) { choix.insert(b.id) } }
    }
}
/// Où en est une des IA, avec son temps et ses chiffres.
@MainActor private struct EtatEssai {
    let f: Fil, r: MessageCode?, ici: Bool, nom: String
    init(_ f: Fil, _ c: Chantier) { self.f = f; r = f.messages.last.flatMap { $0.deMoi || $0.lot != nil ? nil : $0 }; ici = c.occupe(f.id) || f.travaille == true; nom = c.ia(f.modele)?.nom ?? r?.modele ?? "" }
    var bilan: [Bilan] { r?.bilan ?? [] }
    var chiffres: String { "+\(bilan.reduce(0) { $0 + $1.d.plus }) −\(bilan.reduce(0) { $0 + $1.d.moins })" }
    var dit: String {
        if ici { return L("Travaille…") }; guard let r else { return L("Interrompu") }; let n = bilan.count
        let faits = r.panne == true ? "" : n == 0 ? L("aucun fichier changé") : (n > 1 ? L("\(String(n)) fichiers") : L("1 fichier")) + " " + chiffres
        let cout = r.compte?.dollars.map { $0 > 0 ? Chiffres.argent($0) : "" } ?? ""
        return [r.panne == true ? L("A échoué") : L("Terminé"), duree, faits, cout].filter { !$0.isEmpty }.joined(separator: " · ")
    }
    private var duree: String {
        guard let a = f.messages.last(where: \.deMoi)?.quand, let b = r?.quand, b > a else { return "" }; let s = Int(b.timeIntervalSince(a).rounded()); return s < 60 ? L("\(String(s)) s") : L("\(String(s / 60)) min \(String(s % 60))")
    }
}
/// La carte d'une demande partie vers plusieurs IA.
struct LotVue: View {
    @Environment(Chantier.self) private var c
    let m: MessageCode
    var body: some View {
        let l = (m.lot ?? []).compactMap(c.filDe)
        VStack(alignment: .leading, spacing: 8) {
            ForEach(l) { f in
                let e = EtatEssai(f, c)
                HStack(spacing: 10) {
                    LogoIA(nom: e.nom, cote: 24)
                    VStack(alignment: .leading, spacing: 2) { Text(e.nom).bold(); Text(e.dit).font(.callout).foregroundStyle(Palette.doux) }
                    Spacer()
                    if m.choisi == f.id { Label(L("Gardée"), systemImage: "checkmark").font(.wb(size: 12.5, weight: .medium)).foregroundStyle(Palette.accent) }
                    if e.ici { ProgressView().controlSize(.small); Button(L("Arrêter")) { c.arreter(f.id) }.buttonStyle(Second()) }
                    Button(L("Ouvrir")) { c.aller(f.id) }.buttonStyle(Second())
                }
                .padding(12).cadre()
            }
            if l.count > 1 { HStack(spacing: 8) {
                let fini = !l.contains { EtatEssai($0, c).ici }
                if fini, m.choisi == nil { Button(L("Comparer et choisir")) { c.compare = m.id }.buttonStyle(Premier()) } else { Button(L("Comparer et choisir")) { c.compare = m.id }.buttonStyle(Second()) }
                Button(L("Voir côte à côte")) { c.cotes = Array(l.map(\.id).prefix(3)) }.buttonStyle(Second())
            } }
        }
    }
}
/// Les réponses de chaque IA, une par onglet, avec ce qu'elle a changé. La personne garde celle qu'elle préfère.
struct ComparerVue: View {
    @Environment(Chantier.self) private var c
    let id: UUID
    @State private var ici: UUID?
    @State private var plies: Set<String> = []
    var body: some View {
        let m = c.donnees.fils.lazy.compactMap { $0.messages.first { $0.id == id } }.first, l = (m?.lot ?? []).compactMap(c.filDe).map { EtatEssai($0, c) }, e = l.first { $0.f.id == ici } ?? l.first
        Feuille(L("Comparer et choisir"), large: 820) {
            if l.count > 1 { Picker(L("Comparer et choisir"), selection: Binding { e?.f.id } set: { ici = $0 }) { ForEach(l, id: \.f.id) { x in Text(x.bilan.isEmpty ? x.nom : x.nom + "  " + x.chiffres).tag(Optional(x.f.id)) } }.pickerStyle(.segmented).labelsHidden() }
            if let e {
                Text(e.dit).font(.callout).foregroundStyle(Palette.doux)
                ScrollView {
                    VStack(alignment: .leading, spacing: 12) {
                        if let r = e.r, !r.texte.isEmpty { TexteIA(t: r.texte) }
                        if !e.ici, e.bilan.isEmpty { Text(L("Cette IA n’a changé aucun fichier.")).foregroundStyle(Palette.doux) }
                        ForEach(e.bilan) { b in
                            let k = e.f.id.uuidString + b.p, ouvert = (e.bilan.count < 4) != plies.contains(k)
                            VStack(alignment: .leading, spacing: 0) {
                                Button { if plies.contains(k) { plies.remove(k) } else { plies.insert(k) } } label: { HStack { Image(systemName: ouvert ? "chevron.down" : "chevron.right").font(.wb(size: 10)); Text(b.p).bold().lineLimit(1); Text("+\(b.d.plus) −\(b.d.moins)").foregroundStyle(Palette.doux); Spacer(); if b.retire == true { Text(L("Retiré")).foregroundStyle(Palette.rouge) } else if b.neuf { Text(L("Nouveau")).foregroundStyle(Palette.doux) } }.font(.wb(size: 13)).padding(10).contentShape(.rect) }.buttonStyle(.plain)
                                if ouvert { Trait(); DifferencesVue(d: b.d).padding(.vertical, 6) }
                            }
                            .cadre()
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .frame(height: 440)
            }
        } bas: {
            Button(L("Fermer")) { c.compare = nil }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            if let e, m?.choisi == nil, !e.ici, let r = e.r, r.panne != true { Button(L("Garder le travail de \(e.nom)")) { c.compare = nil; c.garderEssai(e.f) }.buttonStyle(Premier()) }
        }
    }
}
/// Choisir les discussions montrées ensemble : quatre au plus.
struct CotesVue: View {
    @Environment(Chantier.self) private var c
    var body: some View {
        Feuille(L("Discussions côte à côte")) {
            Text(L("Quatre au plus. Cliquez dans l’une d’elles pour lui écrire.")).foregroundStyle(Palette.doux)
            let ici = [c.fil?.id].compactMap { $0 } + c.cotes, l = c.donnees.fils.reversed().filter { ici.contains($0.id) || $0.essaiDe == nil && $0.range != true && !$0.messages.isEmpty }
            ScrollView { VStack(spacing: 2) { ForEach((l.filter { ici.contains($0.id) } + l.filter { !ici.contains($0.id) }).prefix(40)) { f in
                let oui = ici.contains(f.id)
                Button { if oui { c.cotes.removeAll { $0 == f.id } } else { c.acote(f.id) } } label: { HStack(spacing: 10) { Image(systemName: oui ? "checkmark" : "bubble.left").frame(width: 18); VStack(alignment: .leading, spacing: 1) { Text(c.voile(f.titre)).lineLimit(1); Text(c.projet(f.projet)?.nom ?? "").font(.callout).foregroundStyle(Palette.doux).lineLimit(1) }; Spacer() }.padding(.horizontal, 10).frame(height: 44).background(oui ? Palette.touche : .clear, in: .rect(cornerRadius: 9)).contentShape(.rect) }.buttonStyle(.plain).disabled(f.id == c.fil?.id)
            } } }.frame(height: 300)
        } bas: {
            if !c.cotes.isEmpty { Button(L("N’en montrer qu’une")) { c.cotes = []; c.choixCotes = false }.buttonStyle(Second()) }
            Button(L("Fermer")) { c.choixCotes = false }.buttonStyle(Premier()).keyboardShortcut(.defaultAction)
        }
    }
}
#endif
