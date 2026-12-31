#if os(macOS)
import Atelier
import SwiftUI

// Sous une réponse : copier, épingler, écouter, une question à part, une branche, répondre, et quand elle est arrivée. Même travail que docs/js/sous-reponse.js.

/// Le message, ou le passage, auquel la personne répond.
struct Citation: Codable, Hashable { var m: UUID, t: String }
/// D'où vient une branche : la discussion, son nom, le dernier message repris, et si c'est une question à part.
struct Origine: Codable, Hashable { var de: UUID, t: String, apres: UUID, aPart: Bool? }

extension MessageCode {
    /// Le message tel que l'IA le reçoit : ce à quoi la personne répond, puis sa demande.
    @MainActor var dit: String {
        if let venu { return venu.dit(texte) }
        let moi = Alerte.commune.chantier?.nomPartage, qui = deMoi && par != nil && par != moi ? "(Written by \(par!), another person of this shared workspace, not by the person you are talking to.)\n" : ""
        return qui + (repond.map { "[The person replies to this part of an earlier answer:]\n" + $0.t.components(separatedBy: "\n").map { "> " + $0 }.joined(separator: "\n") + "\n\n" + texte } ?? texte) + Preparation.remise(prepa)
    }
    /// Le texte sans ses signes de mise en forme.
    static func nu(_ t: String) -> String { t.replacingOccurrences(of: #"(?m)^```.*$|\*\*|`|^#{1,6} "#, with: "", options: .regularExpression).trimmingCharacters(in: .whitespacesAndNewlines) }
    static func bout(_ t: String) -> String { String(nu(t).replacingOccurrences(of: #"\s+"#, with: " ", options: .regularExpression).prefix(160)) }
}
extension Notification.Name { static let versMessage = Notification.Name("workingbob.versMessage") }

extension Chantier {
    /// Moins d'un jour : « il y a 4 minutes ». Au-delà : la date et l'heure.
    static func ilYa(_ d: Date, _ ici: Date = .now) -> String {
        let s = max(0, ici.timeIntervalSince(d)); if s < 60 { return L("À l’instant") }
        guard s < 86400 else { return d.formatted(Calendar.current.isDate(d, equalTo: ici, toGranularity: .year) ? .dateTime.day().month().hour().minute() : .dateTime.day().month().year().hour().minute()) }
        let f = RelativeDateTimeFormatter(); f.locale = Locale(identifier: Langue.voix); f.unitsStyle = s < 3600 ? .full : .short; let t = f.localizedString(fromTimeInterval: -(s < 3600 ? floor(s / 60) * 60 : floor(s / 3600) * 3600)); return t.prefix(1).uppercased() + t.dropFirst()
    }
    func epinglerMessage(_ f: UUID, _ m: UUID) {
        guard let x = donnees.fils.first(where: { $0.id == f })?.messages.first(where: { $0.id == m }) else { return }; let oui = x.epingle != true
        changer(f) { g in if let i = g.messages.firstIndex(where: { $0.id == m }) { g.messages[i].epingle = oui ? true : nil } }; annonce = oui ? L("Message épinglé : il se retrouve en haut de la discussion.") : L("Message désépinglé")
    }
    /// Répondre à un message : au passage choisi s'il y en a un, sinon au message entier.
    func repondreA(_ f: UUID, _ m: MessageCode) {
        let entier = MessageCode.nu(m.texte), s = (NSApp.keyWindow?.firstResponder as? NSTextView).map { ($0.string as NSString).substring(with: $0.selectedRange()).trimmingCharacters(in: .whitespacesAndNewlines) } ?? ""
        cites[f] = Citation(m: m.id, t: String((!s.isEmpty && entier.contains(s) ? s : entier).prefix(1500))); NotificationCenter.default.post(name: .geste, object: "ecrire")
    }
    /// Une copie de la discussion jusqu'à ce message compris. Ce qui attend un accord reste à l'original : deux discussions ne l'écrivent pas.
    private func copieDe(_ f: Fil, _ m: UUID, aPart: Bool) -> Fil? {
        guard let i = f.messages.firstIndex(where: { $0.id == m }) else { return nil }; var n = Fil(projet: f.projet), nums: [UUID: UUID] = [:]
        n.messages = f.messages[...i].map { g in
            var x = g; x.id = UUID(); nums[g.id] = x.id; x.epingle = nil; x.lot = nil; x.recu = nil; if x.suite == .attente { x.suite = nil }
            // Chaque discussion a ses images : supprimer l'une ne vide pas l'autre.
            x.images = g.images.map { $0.compactMap { Images.lire($0).flatMap(Images.garder) } }; if x.images?.count != g.images?.count { x.legendes = nil }
            x.repond = g.repond.map { r in Citation(m: nums[r.m] ?? r.m, t: r.t) }; return x
        }
        n.plus = f.plus; n.modele = f.modele; n.classeur = f.classeur; n.groupe = f.groupe; n.mode = aPart && projet(f.projet)?.sans != true ? .question : f.mode == .plan ? nil : f.mode; n.dernierModele = f.dernierModele
        if let r = f.resume, (f.resumeA ?? 0) <= i + 1 { n.resume = r; n.resumeA = f.resumeA }
        let nu = f.titre.replacingOccurrences(of: #" \(\d+\)$"#, with: "", options: .regularExpression), pris = Set(donnees.fils.map(\.titre)); var k = 2; while pris.contains("\(nu) (\(k))") { k += 1 }
        n.nom = "\(nu) (\(k))"; n.cree = Date(); n.branche = Origine(de: f.id, t: f.titre, apres: nums[m]!, aPart: aPart ? true : nil); return n
    }
    func brancher(_ f: UUID, _ m: UUID) {
        guard let x = donnees.fils.first(where: { $0.id == f }), let n = copieDe(x, m, aPart: false) else { return }
        donnees.fils.append(n); aller(n.id); annonce = projet(x.projet)?.sans == true ? L("Nouvelle branche de la discussion.") : L("Nouvelle branche de la discussion. Les fichiers du dossier restent comme ils sont.")
    }
    /// Une question à côté : l'IA connaît toute la discussion, mais celle-ci ne change pas, et aucun fichier non plus.
    func questionAPart(_ f: UUID, _ m: UUID) {
        guard let x = donnees.fils.first(where: { $0.id == f }), let n = copieDe(x, m, aPart: true) else { return }
        donnees.fils.append(n); if page == .fil(f) { acote(n.id) } else { aller(n.id) }; annonce = L("Posez votre question ici : la discussion d’origine ne changera pas.")
    }
    func versFil(_ id: UUID) { if donnees.fils.contains(where: { $0.id == id }) { aller(id) } else { annonce = L("Cette discussion n’existe plus.") } }
    func versMessage(_ f: UUID, _ m: UUID) { if donnees.fils.first(where: { $0.id == f })?.messages.contains(where: { $0.id == m }) == true { NotificationCenter.default.post(name: .versMessage, object: m) } else { annonce = L("Ce message n’est plus là.") } }
}

/// Les boutons sous une réponse. Quand la place manque, ils se rangent dans un menu.
struct GestesReponse: View {
    @Environment(Chantier.self) private var c
    @Environment(\.etroit) private var etroit
    let fil: UUID, m: MessageCode
    var body: some View {
        let ep = m.epingle == true, lu = Voix.commune.lue == m.id
        Bouton("doc.on.doc", L("Copier le message")) { NSPasteboard.general.clearContents(); NSPasteboard.general.setString(m.texte, forType: .string) }
        if etroit { Menu {
            Button(ep ? L("Ne plus épingler le message") : L("Épingler le message"), systemImage: ep ? "pin.slash" : "pin") { c.epinglerMessage(fil, m.id) }
            Button(lu ? L("Arrêter la lecture") : L("Lire à voix haute"), systemImage: "speaker.wave.2") { Voix.commune.lire(m.texte, m.id) }
            Button(L("Poser une question à part, avec le contexte de la discussion"), systemImage: "bubble.left.and.bubble.right") { c.questionAPart(fil, m.id) }
            Button(L("Créer une branche depuis cette réponse"), systemImage: "arrow.triangle.branch") { c.brancher(fil, m.id) }
            Button(L("Répondre à ce message"), systemImage: "arrowshape.turn.up.left") { c.repondreA(fil, m) }
        } label: { Image(systemName: "ellipsis") }.menuStyle(.button).buttonStyle(.plain).menuIndicator(.hidden).fixedSize().accessibilityLabel(L("Autres gestes")) } else {
            Bouton(ep ? "pin.fill" : "pin", ep ? L("Ne plus épingler le message") : L("Épingler le message"), actif: ep) { c.epinglerMessage(fil, m.id) }
            Bouton(lu ? "stop.circle" : "speaker.wave.2", lu ? L("Arrêter la lecture") : L("Lire à voix haute"), actif: lu) { Voix.commune.lire(m.texte, m.id) }
            Bouton("bubble.left.and.bubble.right", L("Poser une question à part, avec le contexte de la discussion")) { c.questionAPart(fil, m.id) }
            Bouton("arrow.triangle.branch", L("Créer une branche depuis cette réponse")) { c.brancher(fil, m.id) }
            Bouton("arrowshape.turn.up.left", L("Répondre à ce message")) { c.repondreA(fil, m) }
        }
        if let d = m.quand { TimelineView(.periodic(from: .now, by: 20)) { t in Text(Chantier.ilYa(d, t.date)).lineLimit(1).fixedSize().help(d.formatted(date: .complete, time: .shortened)) } }
    }
}
/// Au-dessus d'une demande : le message auquel elle répond. Un clic y va.
struct CitationVue: View {
    @Environment(Chantier.self) private var c
    let fil: UUID, r: Citation
    var body: some View { Button { c.versMessage(fil, r.m) } label: { Label(c.voile(MessageCode.bout(r.t)), systemImage: "arrowshape.turn.up.left").font(.callout).foregroundStyle(Palette.doux).lineLimit(1) }.buttonStyle(.plain) }
}
struct OrigineVue: View {
    @Environment(Chantier.self) private var c
    let o: Origine
    var body: some View { Button { c.versFil(o.de) } label: { Label(o.aPart == true ? L("Question à part de « \(c.voile(o.t)) »") : L("Branche de « \(c.voile(o.t)) »"), systemImage: o.aPart == true ? "bubble.left.and.bubble.right" : "arrow.triangle.branch").lineLimit(1) }.buttonStyle(.plain).font(.callout).foregroundStyle(Palette.doux).frame(maxWidth: .infinity) }
}
/// Les messages épinglés, en haut de la discussion.
struct EpinglesBouton: View {
    @Environment(Chantier.self) private var c
    let fil: Fil
    @State private var ouvert = false
    var body: some View {
        let l = fil.messages.filter { $0.epingle == true }
        if !l.isEmpty { Button { ouvert = true } label: { Label(String(l.count), systemImage: "pin").padding(.horizontal, 8).frame(height: 30).contentShape(.rect) }.buttonStyle(.plain).help(L("Messages épinglés : \(String(l.count))")).accessibilityLabel(L("Messages épinglés : \(String(l.count))"))
            .popover(isPresented: $ouvert, arrowEdge: .bottom) {
                VStack(alignment: .leading, spacing: 6) {
                    Text(L("Messages épinglés")).font(.headline).padding(.bottom, 4)
                    ForEach(l) { m in HStack {
                        Button { ouvert = false; c.versMessage(fil.id, m.id) } label: { VStack(alignment: .leading, spacing: 2) { Text(c.voile(MessageCode.bout(m.texte))).lineLimit(2).multilineTextAlignment(.leading); if let d = m.quand { Text(Chantier.ilYa(d)).font(.callout).foregroundStyle(Palette.doux) } }.frame(maxWidth: .infinity, alignment: .leading).contentShape(.rect) }.buttonStyle(.plain)
                        Bouton("xmark", L("Ne plus épingler le message")) { c.epinglerMessage(fil.id, m.id) }
                    }.padding(8).cadre(Palette.champ, coins: 10) }
                }.padding(14).frame(width: 360).foregroundStyle(Palette.encre)
            } }
    }
}
#endif
