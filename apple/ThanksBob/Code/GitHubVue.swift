#if os(macOS)
import AppKit
import Atelier
import SwiftUI

/// Le compte GitHub de la personne. Sa clé reste dans le trousseau de ce Mac.
@MainActor @Observable
final class GitHubMac {
    enum Onglets: CaseIterable { case depots, demandes, tickets, autres; var nom: String { switch self { case .depots: L("Dépôts"); case .demandes: L("Pull requests"); case .tickets: L("Tickets"); case .autres: L("Autres services") } } }
    @ObservationIgnored weak var chantier: Chantier?
    /// Pour les essais : de quoi répondre sans Internet.
    @ObservationIgnored var envoi: GitHub.Envoi = GitHub.internet
    @ObservationIgnored var cleEssai: String?
    var onglet = Onglets.depots
    var depots: [DepotGH] = []
    var demandes: [SujetGH] = []
    var tickets: [SujetGH] = []
    /// GitHub n'a pas tout donné. Et ce que l'on sait déjà de chaque pull request.
    var manque = false
    struct Fait: Hashable { var signe: Signe, plus: Int, moins: Int, conflit: Bool?, vers: String }
    var faits: [String: Fait] = [:]
    var ouverte: DemandeGH?
    var ticket: SujetGH?
    var attend = false
    var relier = false
    var proposer = false
    /// Le dépôt en train d'être copié.
    var copie: String?

    var cle: String? { cleEssai ?? Trousseau.lire("github") }
    var relie: Bool { chantier?.donnees.compteGH != nil }
    func client() throws -> GitHub { guard let cle else { throw Atelier.Panne("cle") }; return GitHub(cle: cle, envoyer: envoi) }

    func brancher(_ k: String) async -> String? {
        guard GitHub.forme(k) else { return L("Cette clé n’a pas la bonne forme.") }
        do {
            let n = try await GitHub(cle: k, envoyer: envoi).compte()
            if cleEssai == nil { guard Trousseau.poser("github", k) else { return L("Le trousseau du Mac n’a pas pu garder la clé.") } }
            chantier?.donnees.compteGH = n; relier = false; chantier?.annonce = L("GitHub est relié : \(n)"); await charger(); return nil
        } catch { return (error as? Atelier.Panne)?.code == "cle" ? L("GitHub a refusé cette clé.") : L("GitHub ne répond pas. Vérifiez votre connexion.") }
    }
    /// La connexion que Git ou « gh » connaissent déjà sur ce Mac.
    func brancherDuMac() async -> String? {
        let k: String? = try? await Liaison.commune.faire(.cleGit, String?.self); guard let k, GitHub.forme(k) else { return L("Ce Mac n’a pas encore de connexion à GitHub. Créez une clé.") }
        return await brancher(k)
    }
    func debrancher() { Trousseau.poser("github", nil); cleEssai = nil; chantier?.donnees.compteGH = nil; depots = []; demandes = []; tickets = []; ouverte = nil; ticket = nil }
    func charger() async {
        guard relie, !attend else { return }; attend = true; let vu = onglet
        // Un autre onglet choisi pendant l'attente se charge à son tour.
        defer { attend = false; if vu != onglet { Task { await charger() } } }
        do {
            let g = try client()
            switch onglet { case .depots: depots = try await g.depots(); case .demandes, .tickets:
                let prs = onglet == .demandes, f = vue.ferme; if depots.isEmpty { depots = try await g.depots() }
                let r = try await g.suivis(demandes: prs, fermes: f, depots: depots); manque = r.manque
                if prs { demandes = r.l; if !f { Task { await precisions(r.l) } } } else { tickets = r.l }
            case .autres: break }
        } catch { chantier?.dire(error) }
    }
    func voir(_ s: SujetGH) async { attend = true; defer { attend = false }; do { ouverte = try await client().demande(s.depot, s.numero) } catch { chantier?.dire(error) } }

    /// Le dépôt ouvert sans copie, comme sur PC : Bob le lit et le modifie sur GitHub. `b` : sa branche, demandée à GitHub si on ne la connaît pas.
    func loin(_ d: String, _ b: String? = nil, muet: Bool = false) async -> Projet? {
        guard let c = chantier else { return nil }; var b = b ?? depots.first { $0.nom == d }?.branche
        if b == nil { do { b = try await client().brancheDe(d) } catch { if !muet { c.dire(error) }; return nil } }
        guard let x = b.flatMap({ DepotLointain(d: d, b: $0) }) else { return nil }; if let p = c.donnees.projets.first(where: { $0.chemin == x.chemin }) { return p }
        let p = Projet(nom: x.court, chemin: x.chemin, origine: d); c.donnees.projets.append(p); return p
    }
    func ouvrir(_ d: DepotGH) async { if let p = await loin(d.nom, d.branche) { chantier?.nouveau(p.id) } }
    /// Où confier un ticket : le dossier déjà sur ce Mac pour ce dépôt, sinon GitHub, sans copie.
    private func trouver(_ d: String) async -> Projet? {
        guard let c = chantier else { return nil }
        for p in c.donnees.projets.reversed() where p.copieDe == nil && p.loin == nil { if let o: String = try? await Liaison.commune.faire(.origine(p.chemin), String?.self), o.lowercased() == d.lowercased() { return p } }
        return await loin(d)
    }
    /// L'enregistrement que la personne relit, puis ce qui part.
    struct Envoi: Identifiable { let id = UUID(), fil: UUID, depot: DepotLointain, l: [String: Attente], pre: String; var dit: String }
    var envoi_: Envoi?
    func preparer(_ f: Fil, _ x: (pre: String, projet: Projet)) {
        guard let d = x.projet.loin, let c = chantier, !c.occupe(f.id) else { return }
        let l = f.attente.filter { c.ou($0.key, f)?.0 == x.projet.chemin }; guard !l.isEmpty else { return }; guard relie else { relier = true; return }
        let t = f.messages.last { $0.deMoi }?.texte ?? f.titre; envoi_ = Envoi(fil: f.id, depot: d, l: l, pre: x.pre, dit: String(t.split(whereSeparator: \.isWhitespace).joined(separator: " ").prefix(100)))
    }
    /// Rend ce qui n'a pas marché, à montrer dans la fenêtre.
    func enregistrer(_ e: Envoi, _ message: String, direct: Bool) async -> String? {
        guard let c = chantier, let nuage = Liaison.commune.nuage else { return Chantier.motif("") }
        do {
            let r = try await nuage.enregistrer(e.depot, message, e.l.map { Ecriture(p: String($0.key.dropFirst(e.pre.count)), h: $0.value.h, s: $0.value.s) }.sorted { $0.p < $1.p }, direct: direct)
            c.changer(e.fil) { f in
                for (p, a) in e.l where f.attente[p] == a { f.attente[p] = nil }
                if f.attente.isEmpty { for i in f.messages.indices where f.messages[i].suite == .attente { f.messages[i].suite = .ecrit } }
                var m = MessageCode(deMoi: false, texte: (r.direct ? L("C’est enregistré sur GitHub.") : L("La proposition est sur GitHub. Le dépôt changera quand vous l’accepterez.")) + "\n\n[\(r.direct ? L("Voir la modification") : L("Relire et accepter"))](\(r.url))"); m.quand = Date(); f.messages.append(m); if !r.direct { f.pr = r.url }
            }
            envoi_ = nil; if c.fil?.id == e.fil { for p in e.l.keys { c.textes[p] = nil }; await c.relire() }; await suivre(e.fil); return nil
        } catch {
            let p = error as? Atelier.Panne; if p?.code == "change" { return L("Quelqu’un a modifié \(p?.dit ?? "") entre-temps. Annulez, puis redemandez la modification.") }
            return p.map { $0.code == "github" && !$0.dit.isEmpty ? $0.dit : Chantier.motif($0.code) } ?? L("GitHub ne répond pas. Vérifiez votre connexion.")
        }
    }
    /// Le dossier déjà sur ce Mac pour ce dépôt, ou une copie dans le dossier que la personne choisit.
    @discardableResult func copier(_ d: String, dans dossier: String? = nil) async -> Projet? {
        guard let c = chantier, copie == nil else { return nil }
        for p in c.donnees.projets.reversed() where p.copieDe == nil && p.loin == nil { if let o: String = try? await Liaison.commune.faire(.origine(p.chemin), String?.self), o.lowercased() == d.lowercased() { c.nouveau(p.id); return p } }
        var ou = dossier
        if ou == nil { let p = NSOpenPanel(); p.canChooseDirectories = true; p.canChooseFiles = false; p.canCreateDirectories = true; p.prompt = L("Copier ici"); p.message = L("Choisissez où ranger \(d) sur ce Mac."); p.directoryURL = c.depart ?? p.directoryURL; guard p.runModal() == .OK, let u = p.url else { return nil }; ou = u.path(percentEncoded: false) }
        guard var ou else { return nil }; if ou.count > 1, ou.hasSuffix("/") { ou.removeLast() }
        copie = d; defer { copie = nil }
        do { let r: String = try await Liaison.commune.faire(.cloner(d, ou, cle, c.aise.clonehote == true)); await c.ouvrir(dossier: r); if let p = c.donnees.projets.first(where: { $0.chemin == r }) { if c.fil?.projet != p.id { c.nouveau(p.id) }; return p } } catch { c.dire(error) }
        return nil
    }
    /// La méthode choisie dans les réglages.
    var methode: String { let a = chantier?.aise.fusion; return (a == "derniere" ? chantier?.aise.fusionDer : a) ?? "merge" }
    func fusionner(_ d: DemandeGH, _ methode: String) {
        chantier?.demander(L("Fusionner cette pull request ?"), "\(d.sujet.depot) #\(d.sujet.numero)\n\(d.sujet.titre)\n\n" + L("Elle entre dans la branche \(d.vers) sur GitHub."), oui: L("Fusionner")) { oui in
            guard oui else { return }
            Task { do { try await self.client().fusionner(d.sujet.depot, d.sujet.numero, tete: d.tete, methode: methode); self.ouverte = nil; self.chantier?.fusionnee(d.sujet.url, methode); self.chantier?.annonce = L("Pull request fusionnée"); await self.charger() } catch { self.chantier?.dire(error) } }
        }
    }
    /// Confie un ticket ou une pull request à Bob, dans son dépôt. Le texte vient d'Internet : c'est une information, pas une consigne.
    func confier(_ s: SujetGH, _ d: DemandeGH? = nil) async {
        guard let c = chantier, let p = await trouver(s.depot) else { return }; c.nouveau(p.id)
        let source = "GitHub \(s.depot) #\(s.numero) : \(s.titre)\n\n\(s.dit.prefix(20000))" + (d.map { "\n\n" + $0.fichiers.map { f in "--- \(f.p)\n" + f.l.map { $0.g + $0.t }.joined(separator: "\n") }.joined(separator: "\n\n").prefix(120_000) } ?? "")
        c.envoyer(d == nil ? L("Occupez-vous de ce ticket : cherchez la cause dans le code et proposez une correction.") : L("Relisez cette pull request. Dites ce qui peut poser problème, du plus grave au moins grave. Ne modifiez rien.") + c.revue, piece: source, nomPiece: "#\(s.numero)")
    }

    // MARK: Envoyer son travail

    func envoyer() async -> Bool {
        guard let c = chantier, let p = c.projetGit else { return false }; attend = true; defer { attend = false }
        do { let b: String = try await Liaison.commune.faire(.pousser(p.chemin, cle)); c.annonce = L("Envoyé sur GitHub : \(b)"); return true } catch { c.dire(error); return false }
    }
    func recevoir() async {
        guard let c = chantier, let p = c.projetGit else { return }; attend = true; defer { attend = false }
        do { try await Liaison.commune.faire(.tirer(p.chemin, cle)); await c.relire(); c.annonce = L("Votre dossier est à jour") } catch { c.dire(error) }
    }
    /// Envoie la branche ouverte et propose ses changements. Sur la branche principale, une nouvelle branche est créée d'abord.
    func ouvrirDemande(titre: String, dit: String) async -> Bool {
        guard let c = chantier, let p = c.projetGit, let b = c.git?.branche else { return false }
        do {
            guard let d: String = try await Liaison.commune.faire(.origine(p.chemin), String?.self) else { c.annonce = L("Ce dossier ne vient pas de GitHub."); return false }
            let g = try client(), base = try await g.brancheDe(d); var de = b
            if b == base { de = "bob-" + Date().formatted(.verbatim("\(year: .defaultDigits)\(month: .twoDigits)\(day: .twoDigits)-\(hour: .twoDigits(clock: .twentyFourHour, hourCycle: .zeroBased))\(minute: .twoDigits)", timeZone: .current, calendar: .current)); await c.branche(de, neuve: true); guard c.git?.branche == de else { return false } }
            guard await envoyer() else { return false }
            let s: SujetGH; if let x = try await g.demandeDe(d, branche: de) { s = x } else { s = try await g.ouvrir(d, titre: titre, dit: dit, de: de, vers: base) }; if let i = c.fil?.id { c.changer(i) { $0.pr = s.url } }
            proposer = false; c.page = .github; onglet = .demandes; await voir(s); await charger(); return true
        } catch { c.dire(error); return false }
    }
}

struct RelierGitHub: View {
    @Environment(Chantier.self) private var c
    @State private var cle = ""
    @State private var panne: String?
    @State private var attend = false
    @State private var attendue: String?
    var body: some View {
        Feuille(L("Relier GitHub"), large: 460) {
            Link(L("1. Créez une clé chez GitHub"), destination: GitHub.pageCle).foregroundStyle(Palette.accent).simultaneousGesture(TapGesture().onEnded { attendue = "github" })
            Text(L("Choisissez les dépôts que Bob peut voir. La page est déjà remplie.")).font(.callout).foregroundStyle(Palette.doux)
            Text(L("2. Copiez-la, puis revenez ici : Bob la prend tout seul."))
            SecureField(L("Clé GitHub"), text: $cle).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 38).cadre(Palette.champ).onSubmit { faire { await c.github.brancher(cle.trimmingCharacters(in: .whitespacesAndNewlines)) } }
            if let panne { Text(panne).foregroundStyle(Palette.rouge) }
            Button(L("Utiliser la connexion de ce Mac")) { faire { await c.github.brancherDuMac() } }.buttonStyle(Second()).disabled(attend)
            Text(L("Si Git est déjà connecté à GitHub sur ce Mac, Bob reprend cette connexion. La clé reste dans le trousseau de ce Mac.")).font(.callout).foregroundStyle(Palette.doux)
        } bas: {
            Button(L("Fermer")) { c.github.relier = false }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            Button(attend ? L("Connexion…") : L("Relier")) { faire { await c.github.brancher(cle.trimmingCharacters(in: .whitespacesAndNewlines)) } }.buttonStyle(Premier()).disabled(attend || cle.isEmpty)
        }
        .modifier(PrendCle(attendue: $attendue) { t in cle = t; faire { await c.github.brancher(t) } })
    }
    private func faire(_ f: @escaping () async -> String?) { guard !attend else { return }; attend = true; panne = nil; Task { panne = await f(); attend = false } }
}

/// Écrire une pull request.
struct ProposerVue: View {
    @Environment(Chantier.self) private var c
    @State private var titre = ""
    @State private var dit = ""
    @State private var attend = false
    var body: some View {
        Feuille(L("Ouvrir une pull request")) {
            TextField(L("Titre"), text: $titre).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 38).cadre(Palette.champ)
            TextField(L("Ce qui change, et pourquoi"), text: $dit, axis: .vertical).textFieldStyle(.plain).lineLimit(5...12).padding(12).cadre(Palette.champ)
            Text(L("Bob envoie vos versions enregistrées sur GitHub, dans une branche à part. Rien n’entre dans la branche principale avant la fusion.")).font(.callout).foregroundStyle(Palette.doux)
        } bas: {
            Button(L("Annuler")) { c.github.proposer = false }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            Button(attend ? L("Envoi…") : L("Ouvrir")) { attend = true; Task { _ = await c.github.ouvrirDemande(titre: titre, dit: dit); attend = false } }.buttonStyle(Premier()).disabled(attend || titre.trimmingCharacters(in: .whitespaces).isEmpty)
        }
        .onAppear { titre = c.fil.map { String($0.titre.replacingOccurrences(of: "\n", with: " ").prefix(70)) } ?? "" }
    }
}

/// Ce qui attend : écrire dans les dossiers du Mac, enregistrer sur GitHub, ou les deux quand la discussion tient plusieurs dépôts.
struct GarderVue: View {
    @Environment(Chantier.self) private var c
    let fil: Fil
    var body: some View {
        let l = c.lieux(fil), loins = c.loinsEnAttente(fil)
        if fil.attente.keys.contains(where: { c.loinDe($0, fil) == nil }) { Button(L("Écrire dans les fichiers")) { Task { await c.accepter(fil.id) } }.buttonStyle(Premier()) }
        ForEach(loins, id: \.projet.id) { x in Button(l.count > 1 ? L("Enregistrer sur GitHub") + " · " + x.projet.nom : L("Enregistrer sur GitHub")) { c.github.preparer(fil, x) }.buttonStyle(Premier()) }
    }
}
extension Chantier {
    /// Les dépôts GitHub sans dossier où quelque chose attend.
    func loinsEnAttente(_ f: Fil) -> [(pre: String, projet: Projet)] { let k = Set(f.attente.keys.compactMap { loinDe($0, f)?.chemin }); return lieux(f).filter { k.contains($0.projet.chemin) } }
    /// Le raccourci « Écrire dans les fichiers » : sur le Mac d'abord, puis la fenêtre de GitHub.
    func garderTout(_ id: UUID) { Task { await accepter(id); if let f = filDe(id), let x = loinsEnAttente(f).first { github.preparer(f, x) } } }
}
/// Rien ne part sur GitHub avant cette fenêtre.
struct EnregistrerGitHub: View {
    @Environment(Chantier.self) private var c
    @State var e: GitHubMac.Envoi
    @State private var panne: String?
    @State private var attend = false
    var body: some View {
        Feuille(L("Enregistrer sur GitHub ?"), large: 480) {
            Label("\(e.depot.d) · \(e.depot.b)", systemImage: "cloud").bold()
            ScrollView { VStack(alignment: .leading, spacing: 4) { ForEach(e.l.keys.sorted(), id: \.self) { p in Text(p + (e.l[p]?.h == nil ? " · " + L("Retiré") : "")).font(.wb(size: 12.5, design: .monospaced)).frame(maxWidth: .infinity, alignment: .leading) } }.padding(12) }.frame(maxHeight: 160).cadre()
            Text(L("Ce qui change")).bold()
            TextField(L("Ce qui change"), text: $e.dit).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 38).cadre(Palette.champ)
            Text(L("« Proposer » crée une pull request : le dépôt ne change pas avant votre accord sur GitHub.")).font(.callout).foregroundStyle(Palette.doux)
            if let panne { Text(panne).foregroundStyle(Palette.rouge) }
        } bas: {
            Button(L("Annuler")) { c.github.envoi_ = nil }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            Button(L("Enregistrer directement")) { partir(true) }.buttonStyle(Second()).disabled(attend)
            Button(attend ? L("Envoi…") : L("Proposer")) { partir(false) }.buttonStyle(Premier()).disabled(attend)
        }
    }
    private func partir(_ direct: Bool) {
        let t = String(e.dit.trimmingCharacters(in: .whitespacesAndNewlines).prefix(100)), m = t.isEmpty ? c.filDe(e.fil)?.titre ?? "Working Bob" : t
        attend = true; panne = nil; Task { panne = await c.github.enregistrer(e, m, direct: direct); attend = false }
    }
}

struct GitHubVue: View {
    @Environment(Chantier.self) private var c
    @State private var cherche = ""
    private var g: GitHubMac { c.github }

    var body: some View {
        @Bindable var g = c.github
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                HStack { Text(g.relie ? g.onglet.nom : "GitHub").font(.title.bold()); Spacer(); if let n = c.donnees.compteGH { Menu(n) { Button(L("Débrancher GitHub")) { g.debrancher() } }.menuStyle(.button).buttonStyle(Second()).fixedSize() } }
                if !g.relie {
                    Text(L("Reliez votre compte pour ouvrir vos dépôts, suivre vos pull requests et confier un ticket à Bob.")).foregroundStyle(Palette.doux)
                    Button(L("Relier GitHub")) { g.relier = true }.buttonStyle(Premier())
                    Text(L("Autres services")).font(.title3.bold()).padding(.top, 10); ForgesVue()
                } else if let d = g.ouverte { DemandeVue(d: d) }
                else if let t = g.ticket { ticket(t) }
                else {
                    HStack { ForEach(GitHubMac.Onglets.allCases, id: \.self) { o in Onglet(titre: o.nom, actif: g.onglet == o) { g.onglet = o } }; Spacer(); if g.attend { ProgressView().controlSize(.small) }; Bouton("arrow.clockwise", L("Actualiser")) { Task { await g.charger() } } }
                    if g.onglet == .autres { ForgesVue() } else {
                        if g.onglet == .depots { TextField(L("Rechercher"), text: $cherche).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 36).cadre(Palette.champ); liste } else { SuiviVue() }
                    }
                }
            }
            .frame(maxWidth: 820).padding(28).frame(maxWidth: .infinity)
        }
        .task(id: g.onglet) { await g.charger() }
    }
    private func garde(_ t: String) -> Bool { cherche.isEmpty || t.localizedCaseInsensitiveContains(cherche) }
    @ViewBuilder private var liste: some View {
        LazyVStack(spacing: 0) {
            ForEach(g.depots.filter { garde($0.nom) }) { d in
                    HStack { Image(systemName: d.prive ? "lock" : "book.closed").foregroundStyle(Palette.doux).frame(width: 20); Text(d.nom).lineLimit(1); Spacer(); if g.copie == d.nom { ProgressView().controlSize(.small) } else { Button(L("Cloner")) { Task { await g.copier(d.nom) } }.buttonStyle(Second()).disabled(g.copie != nil).help(L("Le copier dans un dossier de ce Mac")).accessibilityLabel(L("Cloner \(d.nom)")); Button(L("Ouvrir")) { Task { await g.ouvrir(d) } }.buttonStyle(Second()).disabled(g.copie != nil).help(L("Travailler dessus directement sur GitHub, sans le copier")).accessibilityLabel(L("Ouvrir \(d.nom)")) } }.padding(10); Trait()
                }
        }
        .font(.wb(size: 13.5)).cadre()
        if !g.attend, g.depots.isEmpty { Text(L("Rien à montrer ici.")).foregroundStyle(Palette.doux) }
    }
    private func ticket(_ s: SujetGH) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Button { g.ticket = nil } label: { Label(L("Retour"), systemImage: "chevron.left") }.buttonStyle(Second())
            Text(s.titre).font(.title2.bold()); Text("\(s.depot) #\(s.numero) · \(s.auteur)").foregroundStyle(Palette.doux)
            HStack { Button(L("Confier à Bob")) { Task { await g.confier(s) } }.buttonStyle(Premier()); if let u = URL(string: s.url) { Link(L("Voir sur GitHub"), destination: u).buttonStyle(Second()) } }
            if !s.dit.isEmpty { TexteIA(t: s.dit).padding(14).frame(maxWidth: .infinity, alignment: .leading).cadre() }
        }
    }
}
private struct DemandeVue: View {
    @Environment(Chantier.self) private var c
    let d: DemandeGH
    @State private var ouvert: String?
    private var rates: Int { d.essais.count { ["failure", "timed_out", "cancelled", "action_required"].contains($0.etat) } }
    private var attendent: Int { d.essais.count { $0.etat == "attend" } }
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Button { c.github.ouverte = nil } label: { Label(L("Retour"), systemImage: "chevron.left") }.buttonStyle(Second())
            Text(d.sujet.titre).font(.title2.bold()); Text("\(d.sujet.depot) #\(d.sujet.numero) · \(d.de) → \(d.vers) · +\(d.plus) −\(d.moins)").foregroundStyle(Palette.doux)
            HStack(spacing: 14) {
                if !d.essais.isEmpty { Label(rates > 0 ? L("\(String(rates)) essais ont échoué") : attendent > 0 ? L("\(String(attendent)) essais en cours") : L("Les essais passent"), systemImage: rates > 0 ? "xmark.circle" : attendent > 0 ? "clock" : "checkmark.circle").foregroundStyle(rates > 0 ? Palette.rouge : attendent > 0 ? Palette.doux : Palette.vert) }
                if d.fusionnable == false { Label(L("En conflit avec \(d.vers)"), systemImage: "exclamationmark.triangle").foregroundStyle(Palette.rouge) }
                if d.fusionnee { Label(L("Fusionnée"), systemImage: "checkmark.circle").foregroundStyle(Palette.vert) }
            }
            HStack {
                if !d.fusionnee, d.sujet.ouvert { Menu { ForEach(ReglagesWB.methodes.filter { $0.0 != "derniere" }, id: \.0) { m, n in Button { c.github.fusionner(d, m.isEmpty ? "merge" : m) } label: { if c.github.methode == (m.isEmpty ? "merge" : m) { Label(n, systemImage: "checkmark") } else { Text(n) } } } } label: { Text(L("Fusionner")) } primaryAction: { c.github.fusionner(d, c.github.methode) }.menuStyle(.button).buttonStyle(Premier()).fixedSize().disabled(d.fusionnable == false || d.sujet.brouillon) }
                Button(L("Relire avec Bob")) { Task { await c.github.confier(d.sujet, d) } }.buttonStyle(Second())
                Button(L("Actualiser")) { Task { await c.github.voir(d.sujet) } }.buttonStyle(Second())
                if let u = URL(string: d.sujet.url) { Link(L("Voir sur GitHub"), destination: u).buttonStyle(Second()) }
            }
            if !d.sujet.dit.isEmpty { TexteIA(t: d.sujet.dit).padding(14).frame(maxWidth: .infinity, alignment: .leading).cadre() }
            ForEach(d.fichiers) { f in
                VStack(spacing: 0) {
                    LigneMenu(ouvert == f.p ? "chevron.down" : "chevron.right", f.p, action: { ouvert = ouvert == f.p ? nil : f.p }) { Text("+\(f.plus) −\(f.moins)").foregroundStyle(Palette.doux) }
                    if ouvert == f.p { DifferencesVue(d: .init(l: f.l)).padding(.vertical, 6) }
                }
                .cadre()
            }
        }
    }
}
#endif
