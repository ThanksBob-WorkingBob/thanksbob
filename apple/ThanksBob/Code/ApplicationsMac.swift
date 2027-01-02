#if os(macOS)
import AppKit
import Atelier
import SwiftUI

// Les applications reliées : ce que l'IA y fait, et ce qui se demande. Mêmes règles que sur PC (docs/js/confiance.js, regles-apps.js, outils-apps.js).

/// Le catalogue et les logos, les mêmes que sur PC : `outils/applications-mac.mjs`.
@MainActor
enum CataloguesMac {
    private static var faits: [String: NSImage] = [:], lu = false
    static func charger() {
        guard !lu else { return }; lu = true
        guard let u = Bundle.main.url(forResource: "applications", withExtension: "json"), let d = try? Data(contentsOf: u) else { return }; try? Catalogue.charger(d)
    }
    /// Un nom ou une phrase de la liste, dans la langue de la personne.
    static func mot(_ t: String) -> String { Catalogue.mot(t, Langue.ici) }
    static func logo(_ i: String) -> NSImage? {
        if let x = faits[i] { return x }; guard let s = Catalogue.d.logos[i], let x = NSImage(data: Data(s.utf8)) else { return nil }; faits[i] = x; return x
    }
}

/// Le logo d'un service sur un carré blanc, ou sa première lettre sur une couleur.
struct LogoService: View {
    let i: String, n: String; var cote: CGFloat = 30
    var body: some View {
        Group {
            if let x = CataloguesMac.logo(i) { Image(nsImage: x).resizable().scaledToFit().padding(cote * 0.17).frame(width: cote, height: cote).background(.white, in: .rect(cornerRadius: cote * 0.24, style: .continuous)) }
            else {
                let h = Double((Int(n.unicodeScalars.first?.value ?? 63) * 47) % 360) / 360
                Text(n.prefix(1).uppercased()).font(.system(size: cote * 0.46, weight: .bold)).foregroundStyle(.white).frame(width: cote, height: cote).background(Color(hue: h, saturation: 0.6, brightness: 0.55), in: .rect(cornerRadius: cote * 0.24, style: .continuous))
            }
        }
        .accessibilityHidden(true)
    }
}

extension ServeursMac {
    func serveur(_ a: AppConnue) -> ServeurMCP? { liste.first { $0.url == a.u } }
    func reliee(_ a: AppConnue) -> Bool { a.id == "github" ? chantier?.github.relie == true : serveur(a).map { etats[$0.id] == .pret } ?? false }
    /// Ajoute l'application si elle n'y est pas, puis ouvre la page où la personne se connecte.
    func relier(_ nom: String, _ url: String, id: String = "") async {
        if id == "github" { chantier?.github.relier = true; return }
        if url.hasPrefix("google:") { return await relierGoogle(encore: liste.contains { $0.url == url }) }
        guard let c = chantier else { return }; let la = liste.first { $0.url == url }, s = la ?? ServeurMCP(nom: nom, url: url); if la == nil { c.donnees.mcp = liste + [s] }
        await ouvrir(s); if etats[s.id] == .connexion { await connecter(s) }
        if etats[s.id] == .pret { c.annonce = L("Relié : \(nom)") }
        // Une application qui ne répond pas ne reste pas dans la liste.
        else if la == nil, case .panne = etats[s.id] { retirer(s); c.annonce = L("\(nom) ne répond pas. Réessayez dans un instant.") }
    }
}

extension Chantier {
    private static let nomsEnvoi: [String: String] = ["destinataire": L("À"), "objet": L("Objet"), "texte": L("Texte"), "titre": L("Titre"), "debut": L("Début"), "fin": L("Fin"), "lieu": L("Lieu")]
    /// Tout ce qui partirait, tel que la personne le relit avant d'accepter.
    private static func envoye(_ o: OutilMCP, _ a: J) -> String {
        var l: [String] = [o.titre ?? o.nom]; guard case .objet(let d) = a else { return l[0] }
        for (k, v) in d where v != .nul { let t = v.string ?? v.ecrit; if !t.isEmpty { l.append((nomsEnvoi[k] ?? k) + " : " + (t.contains("\n") ? "\n" : "") + t) } }
        return l.joined(separator: "\n")
    }
    /// L'outil peut-il partir ? Une lecture chez une application connue, oui ; le reste se demande, avec tout ce qui partira.
    func accorder(_ f: Fil, _ s: ServeurMCP, _ o: OutilMCP, _ a: J) async throws -> Bool {
        guard let j = s.permis(o) else { return false }; if j.lecture { return true }
        let publie = f.rg?[.publier] ?? .oui; if publie == .jamais { throw Atelier.Panne(Self.interdit) }
        guard modeDe(f) == .agent else { throw Atelier.Panne("Read-only now: nothing can be sent or changed, and nobody can be asked.") }
        let google = Google(s) != nil, livree = s.livree, grave = j.argent || livree?.a == true || j.neuf || j.change || GenreApp.de(o, j) == .suppr
        // Dans un flux, la personne vient de lire ce texte et de l'accepter : une seule action part sans redemander, et seulement si elle n'envoie que ce qu'elle a lu. Jamais chez un service inconnu.
        if google || livree != nil, !grave, accepte(f.id, o.nom, a) { return true }
        let exige = publie == .demander || f.inc == true || f.etapeFlux == true
        // Le choix « sans demander » d'un serveur ajouté par la personne ne vaut ni pour l'argent, ni pour effacer, ni pour un outil nouveau ou changé.
        if !exige, !google, livree == nil, s.libre == true, !grave { return true }
        let pourquoi: String? = j.change ? L("Cet outil a changé depuis la dernière fois.") : j.neuf ? L("Nouvel outil : \(s.nom) ne le proposait pas avant.") : j.argent || livree?.a == true ? L("Il s’agit d’argent : Bob demande à chaque fois.") : nil
        let dit = google ? Self.dictee(a) : Self.envoye(o, a)
        let (oui, retenu) = await demander(L("Laisser Bob utiliser \(s.nom) ?"), dit, oui: L("Autoriser"), toujours: j.toujours ? L("Toujours autoriser cet outil") : nil, pourquoi: pourquoi, fil: f.id, carte: true)
        guard oui else { return false }; if !google { serveurs.changer(s) { $0.su = Confiance.accepter($0.su, o, toujours: retenu) } }; return true
    }
    private var aRelier: [AppConnue] { Catalogue.d.apps.filter { !serveurs.reliee($0) } }
    /// Une IA à clé a déjà chaque outil relié : il ne lui manque que de quoi proposer une application. `lignes` : pour un outil d'abonnement, qui passe par trois outils.
    func outilsApplis(_ f: Fil, lignes: Bool = false) -> [OutilIA] {
        guard f.essaiDe == nil else { return [] }
        // L'élément d'un flux n'a que les applications que la personne lui a données.
        if f.etapeFlux == true { return lignes && serveurs.liste.contains { sert($0, f) && serveurs.etats[$0.id] == .pret } ? [OutilsApps.voir, OutilsApps.utiliser] : [] }
        var p = OutilsApps.proposer; p.dit += " Known, not connected: " + aRelier.map(\.n).joined(separator: ", ") + "."
        let agent = modeDe(f) == .agent; return (lignes ? [OutilsApps.voir, OutilsApps.utiliser] : []) + (agent ? [p] : [])
    }
    /// Reliée, mais éteinte dans cette discussion : Google s'allume pour chacune.
    private func eteinte(_ f: Fil, _ q: String) -> String? {
        OutilsApps.proche(serveurs.liste.filter { !sert($0, f) && serveurs.etats[$0.id] == .pret }, { $0.nom }, q).map { "\($0.nom) is connected, but off in this discussion. The person turns it on with the + button, under the applications." }
    }
    func applis(_ f: Fil, _ n: String, _ a: J, note: @escaping @Sendable (Etape) -> Void) async throws -> String {
        let q = a["application"]?.string ?? "", liees = serveurs.liste.filter { sert($0, f) && serveurs.etats[$0.id] == .pret }, prets = serveurs.prets, s = OutilsApps.proche(liees, { $0.nom }, q)
        let noms = liees.isEmpty ? "none" : liees.map(\.nom).joined(separator: ", ")
        switch n {
        case "applications":
            if q.isEmpty, f.etapeFlux == true { return "Connected: \(noms)." }
            if q.isEmpty { return "Connected: \(noms).\nKnown, not connected: \(aRelier.map(\.n).joined(separator: ", "))." }
            guard let s else { if let x = eteinte(f, q) { return x }; if let x = OutilsApps.proche(aRelier, { $0.n }, q) { return "\(x.n) is known but not connected. Call application_proposer to offer it to the person." }; return "No application of this name. Connected: \(noms)." }
            note(Etape(.lu, s.nom)); let l = prets.filter { $0.s.id == s.id }; if l.isEmpty { return "The person left no tool of \(s.nom) to use." }
            let t = l.map { y -> String in let seul = s.permis(y.o)?.lecture == true ? "" : " (asks the person first)"; return y.o.nom + seul + ": " + y.o.dit + "\n  arguments: " + y.o.schema }.joined(separator: "\n"); return String(t.prefix(20000))
        case "application_utiliser":
            guard let s else { return "\(q) is not connected." }; let outil = a["outil"]?.string ?? ""
            guard let y = prets.first(where: { $0.s.id == s.id && $0.o.nom == outil }) else { return "\(s.nom) has no tool \"\(outil.prefix(60))\" here, or the person turned it off. Call \"applications\" with its name to see them." }
            let v = a["arguments"] ?? .objet([]); note(Etape(.lance, "\(s.nom) : \(y.o.nom)")); guard try await accorder(f, y.s, y.o, v) else { return "The person refused. Do not ask again." }
            return try Mcp.texte(try await serveurs.demander(y.s, "tools/call", ["name": .texte(y.o.nom), "arguments": v]))
        default:
            if s == nil, let x = eteinte(f, q) { return x }
            guard modeDe(f) == .agent, f.etapeFlux != true else { throw Atelier.Panne("Not possible here.") }
            guard let x = OutilsApps.proche(aRelier, { $0.n }, q) else { return s != nil ? "It is already connected: use it." : "This application is not among those Working Bob can offer." }
            var l = serveurs.proposees[f.id] ?? []; if !l.contains(x.id) { l.append(x.id) }; serveurs.proposees[f.id] = l
            return "A card now offers to connect \(x.n). Say in one sentence what you will do once it is connected, then stop."
        }
    }
}

/// « Relier Airtable ? », proposé au bon moment, sans quitter la discussion.
struct CarteRelier: View {
    @Environment(Chantier.self) private var c
    let fil: UUID
    private func oter(_ id: String) { let l = (c.serveurs.proposees[fil] ?? []).filter { $0 != id }; c.serveurs.proposees[fil] = l.isEmpty ? nil : l }
    var body: some View {
        ForEach((c.serveurs.proposees[fil] ?? []).compactMap { i in Catalogue.d.apps.first { $0.id == i } }) { x in
            let oui = c.serveurs.reliee(x), nom = CataloguesMac.mot(x.n)
            HStack(spacing: 12) {
                LogoService(i: x.id, n: x.n, cote: 34)
                VStack(alignment: .leading, spacing: 2) {
                    Text(oui ? L("\(nom) est reliée") : L("Relier \(nom) ?")).fontWeight(.semibold)
                    Text(oui ? L("Bob peut reprendre votre demande.") : L("Il faut cette application pour votre demande.")).foregroundStyle(Palette.doux)
                }
                Spacer(minLength: 0)
                if oui { Button(L("Reprendre")) { if let s = c.serveurs.serveur(x), let f = c.filDe(fil), !c.sert(s, f) { c.poser(s, true, f) }; oter(x.id); c.envoyer(L("C’est relié : continue."), dans: fil) }.buttonStyle(Premier()); Bouton("xmark", L("Fermer")) { oter(x.id) } }
                else { Button(L("Relier")) { Task { await c.serveurs.relier(nom, x.u, id: x.id) } }.buttonStyle(Premier()); Button(L("Pas maintenant")) { oter(x.id) }.buttonStyle(Second()) }
            }
            .font(.wb(size: 13.5)).padding(14).verre(18, plein: 0.55).accessibilityElement(children: .contain)
        }
    }
}
#endif
