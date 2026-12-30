#if os(macOS)
import Atelier
import Foundation
import Observation
import SwiftUI

// Louer un serveur à Paris, chez Scaleway, sur le compte de la personne. Même travail que bureau/hebergeur.js et docs/js/loue.js.
// Rien n'est loué ni supprimé sans un oui. Un seul serveur à la fois par ordinateur.

@MainActor @Observable
final class Loueur {
    /// Ce que l'on retient du serveur loué d'ici. La clé d'API, elle, est dans le trousseau.
    struct Garde: Codable, Equatable { var id = "", zone = "", ip = "", projet = "", hote: String?, avant: String?, avantPort: String?; var reste: [Reste] = []; struct Reste: Codable, Equatable { var genre: String, id: String, zone: String } }
    @ObservationIgnored weak var c: Chantier?
    private(set) var l: [ServeurLoue] = []
    private(set) var offres: [OffreServeur]?
    private(set) var occupe = ""
    private(set) var panne: String?
    /// Les outils du serveur répondent.
    private(set) var pret = false
    @ObservationIgnored private var vu = Date.distantPast
    private(set) var relie = Trousseau.lire("scaleway") != nil
    var garde: Garde { get { c?.donnees.loue ?? Garde() } set { c?.donnees.loue = newValue == Garde() ? nil : newValue } }
    var moi: ServeurLoue? { l.first { $0.id == garde.id } }

    private func api(_ chemin: String, _ m: String = "GET", _ corps: J? = nil, texte: String? = nil, cle: String? = nil) async throws -> J {
        guard let k = cle ?? Trousseau.lire("scaleway") else { throw Atelier.Panne("hebcle") }
        var q = URLRequest(url: URL(string: "https://api.scaleway.com" + chemin)!, timeoutInterval: 30); q.httpMethod = m; q.setValue(k, forHTTPHeaderField: "X-Auth-Token")
        if let corps { q.httpBody = Data(corps.ecrit.utf8); q.setValue("application/json", forHTTPHeaderField: "Content-Type") } else if let texte { q.httpBody = Data(texte.utf8); q.setValue("text/plain", forHTTPHeaderField: "Content-Type") }
        let r: (Data, URLResponse); do { r = try await URLSession(configuration: .ephemeral, delegate: SansDetour.commun, delegateQueue: nil).data(for: q) } catch { throw Atelier.Panne("hebreseau") }
        let code = (r.1 as? HTTPURLResponse)?.statusCode ?? 0, j = J.lire(String(decoding: r.0, as: UTF8.self)) ?? [:]; if (200..<300).contains(code) { return j }
        let t = j["type"]?.string ?? "", dit = String((j["message"]?.string ?? String(code)).prefix(300))
        throw Atelier.Panne(code == 401 || t == "denied_authentication" ? "hebcle" : code == 404 ? "hebabsent" : t.contains("quota") ? "hebquota" : t.contains("stock") ? "hebstock" : code == 403 ? "hebdroit" : "heberreur", dit)
    }
    private static func I(_ z: String) -> String { "/instance/v1/zones/" + z }
    static func motif(_ e: Error) -> String {
        let p = e as? Atelier.Panne
        return switch p?.code {
        case "hebcle": L("Scaleway refuse cette clé. Vérifiez-la, ou créez-en une autre."); case "hebforme": L("La clé d’accès commence par SCW, et la clé secrète est une suite de lettres et de chiffres avec des tirets. Copiez les deux depuis Scaleway.")
        case "hebreseau": L("Scaleway ne répond pas. Vérifiez votre connexion et réessayez."); case "hebdroit": L("Cette clé n’a pas le droit de le faire, ou votre compte Scaleway n’est pas encore validé.")
        case "hebquota": L("Votre compte Scaleway ne permet pas ce serveur pour l’instant. Un compte tout neuf doit d’abord être validé chez eux."); case "hebstock": L("Ce serveur n’est plus disponible. Choisissez-en un autre.")
        case "hebdeja": L("Vous louez déjà un serveur depuis cet ordinateur."); case "hebabsent": L("Ce serveur n’existe plus chez Scaleway."); case "hebattend": L("Le serveur change d’état. Réessayez dans une minute.")
        case "hebreste": L("Le serveur est supprimé, mais un disque ou une adresse reste chez Scaleway et peut être facturé. Réessayez, ou supprimez-le depuis leur site.")
        default: L("Scaleway n’a pas pu le faire.") + (p?.dit.isEmpty == false ? "\n" + p!.dit : "")
        }
    }
    private func tous() async throws -> [ServeurLoue] { var r: [ServeurLoue] = []; for z in Hebergeur.zones { r += (try await api("\(Self.I(z))/servers?tags=\(Hebergeur.etiquette)&per_page=50")["servers"]?.array ?? []).compactMap { Hebergeur.serveur($0, zone: z) } }; return r }

    /// Relit l'état chez Scaleway : souvent pendant qu'un serveur démarre, rarement sinon.
    func suivre(vite: Bool = false) async {
        guard relie, occupe.isEmpty else { return }; let bouge = moi.map { !["running", "stopped"].contains($0.etat) || $0.etat == "running" && !pret } ?? false
        guard Date().timeIntervalSince(vu) > (vite ? 0 : bouge ? 6 : 300) else { return }; vu = Date()
        do {
            l = try await tous(); panne = nil
            // Supprimé depuis le site de Scaleway : on l'oublie ici aussi.
            if moi == nil, !garde.id.isEmpty { oublier() } else if let m = moi, !m.ip.isEmpty, m.ip != garde.ip { try? await poser(m) }
            if moi == nil, offres == nil { offres = Hebergeur.trois(try await toutes()) }
            if let m = moi, m.etat == "running", !m.ip.isEmpty, !pret { let v: ServeurNuit? = try? await Liaison.commune.faire(.nuitVoir("bob@" + m.ip, nil), ServeurNuit.self); if v?.git == true { pret = true; c?.annonce = L("Votre serveur est prêt.") } }
        } catch { panne = Self.motif(error) }
    }
    /// L'adresse du serveur loué devient celle du travail de nuit, et le reste quand elle change après un arrêt.
    private func poser(_ m: ServeurLoue) async throws {
        guard let c else { return }; let h = "bob@" + m.ip; try await Liaison.commune.faire(.loueAdresse(m.ip)); var g = garde
        if g.hote == nil, let a = c.donnees.nuitHote, !a.isEmpty { g.avant = a; g.avantPort = c.donnees.nuitPort }
        if let v = g.hote { for i in (c.donnees.nuit ?? []).indices where c.donnees.nuit![i].hote == v { c.donnees.nuit![i].hote = h } }
        g.hote = h; g.ip = m.ip; garde = g; c.donnees.nuitHote = h; c.donnees.nuitPort = nil; pret = false
    }
    private func oublier() {
        let g = garde; if let c, let h = g.hote, c.donnees.nuitHote == h { c.donnees.nuitHote = g.avant; c.donnees.nuitPort = g.avantPort }
        garde = Garde(projet: g.projet, reste: g.reste); pret = false; Liaison.commune.dire(.loueOublie)
    }
    private func toutes() async throws -> [OffreServeur] {
        var vus: [String: OffreServeur] = [:]
        for z in Hebergeur.zones {
            func pages(_ p: String) async throws -> J { var o: [(String, J)] = [], noms = Set<String>(); for i in 1..<12 { guard case .objet(let x)? = try await api("\(Self.I(z))/products/servers\(p)?per_page=50&page=\(i)")["servers"] else { break }; let n = x.filter { noms.insert($0.0).inserted }; if n.isEmpty { break }; o += n }; return .objet(o) }
            func image(_ t: String) async throws -> [J] { for i in ["ubuntu_noble", "ubuntu_jammy"] { let x = (try await api("/marketplace/v2/local-images?image_label=\(i)&zone=\(z)&type=\(t)&page_size=50")["local_images"]?.array ?? []).filter { $0["arch"]?.string == "x86_64" && $0["zone"]?.string == z }; if !x.isEmpty { return x } }; return [] }
            for o in Hebergeur.offres(zone: z, types: try await pages(""), dispo: try await pages("/availability"), local: try await image("instance_local"), bloc: try await image("instance_sbs")) where vus[o.type] == nil { vus[o.type] = o }
        }
        return Array(vus.values)
    }
    private func faire(_ k: String, _ f: @escaping () async throws -> Void) { guard occupe.isEmpty else { return }; occupe = k; panne = nil; Task { do { try await f() } catch { panne = Self.motif(error) }; occupe = ""; await suivre(vite: true) } }

    func relier(_ a: String, _ s: String) async -> String? {
        let a = a.trimmingCharacters(in: .whitespacesAndNewlines), s = s.trimmingCharacters(in: .whitespacesAndNewlines)
        do {
            guard Hebergeur.acces(a), Hebergeur.identifiant(s) else { throw Atelier.Panne("hebforme") }
            let d: J; do { d = try await api("/iam/v1alpha1/api-keys/" + a, cle: s) } catch let e as Atelier.Panne where e.code == "hebabsent" { throw Atelier.Panne("hebcle") }
            guard let p = d["default_project_id"]?.string, Hebergeur.identifiant(p) else { throw Atelier.Panne("hebdroit") }
            _ = try await api(Self.I(Hebergeur.zones[0]) + "/servers?per_page=1", cle: s)
            guard Trousseau.poser("scaleway", s) else { return L("Le trousseau de ce Mac n’a pas gardé la clé.") }; relie = true; var g = garde; g.projet = p; garde = g; offres = nil; await suivre(vite: true); return nil
        } catch { return Self.motif(error) }
    }
    func retirerCle() {
        c?.demander(L("Retirer la clé ?"), moi != nil ? L("Votre serveur reste loué et facturé. Sans la clé, Working Bob ne pourra plus l’éteindre ni le supprimer : il faudra passer par le site de Scaleway.") : L("Rien n’est loué. Vous pourrez relier votre compte à nouveau."), oui: L("Retirer la clé")) { if $0 { Trousseau.poser("scaleway", nil); self.relie = false; self.l = []; self.offres = nil; self.panne = nil } }
    }
    static func prix(_ n: Double) -> String { n.formatted(.currency(code: "EUR").precision(.fractionLength(2...4))) }
    static func mois(_ n: Double) -> String { (n * 730).formatted(.currency(code: "EUR").precision(.fractionLength(0))) }
    /// Le prix est relu chez Scaleway juste avant la question.
    func louer(_ o: OffreServeur) {
        faire(o.type) { [self] in
            if try await tous().contains(where: { $0.id == garde.id }) { throw Atelier.Panne("hebdeja") }
            guard let o = try await toutes().first(where: { $0.type == o.type }), let c else { throw Atelier.Panne("hebstock") }
            let dit = "\(o.type) · \(L("\(String(o.go)) Go de mémoire")) · \(L("\(String(o.coeurs)) cœurs")) · \(L("disque de \(String(o.disqueGo)) Go"))\n\(L("\(Self.prix(o.heure)) de l’heure, soit environ \(Self.mois(o.heure)) par mois."))\n\n\(L("Scaleway ajoute l’adresse Internet, le disque et les taxes. Il facture votre compte, à l’heure, jusqu’à ce que vous supprimiez le serveur, même si Working Bob est fermé."))"
            guard await c.demander(L("Louer ce serveur chez Scaleway ?"), dit, oui: L("Louer")) else { return }
            let pub: String = try await Liaison.commune.faire(.louePaire, String.self), z = Self.I(o.zone)
            let volume: J = ["size": .nombre(String(o.disque)), "volume_type": .texte(o.genre)], corps: J = ["name": .texte(Hebergeur.etiquette), "commercial_type": .texte(o.type), "image": .texte(o.image), "project": .texte(garde.projet), "dynamic_ip_required": true, "tags": [.texte(Hebergeur.etiquette)], "volumes": ["0": volume]]
            guard let id = try await api(z + "/servers", "POST", corps)["server"]?["id"]?.string else { throw Atelier.Panne("heberreur") }
            var g = garde; g.id = id; g.zone = o.zone; g.ip = ""; garde = g; pret = false
            // Rien ne reste loué à moitié.
            do { _ = try await api("\(z)/servers/\(id)/user_data/cloud-init", "PATCH", texte: Hebergeur.preparation(pub)); _ = try await api("\(z)/servers/\(id)/action", "POST", ["action": "poweron"]) } catch { try? await effacer(id, o.zone); throw error }
            c.annonce = L("Serveur loué. Il sera prêt dans quelques minutes.")
        }
    }
    func marche(_ v: Bool) { let g = garde; faire("pause") { [self] in _ = try await api("\(Self.I(g.zone))/servers/\(g.id)/action", "POST", ["action": v ? "poweron" : "poweroff"]); if v { pret = false } } }
    func supprimer(_ s: ServeurLoue) {
        let mien = s.id == garde.id, n = mien ? (c?.donnees.nuit ?? []).filter { $0.hote == garde.hote }.count : 0
        c?.demander(L("Supprimer ce serveur ?"), "\(s.type)\(s.ip.isEmpty ? "" : " · " + s.ip)\n\n\(mien ? "" : L("Il a été loué depuis un autre ordinateur.") + " ")\(n > 0 ? L("Des travaux n’ont pas été repris : ils seront perdus.") + " " : "")\(L("Le serveur et ses disques sont effacés pour toujours. Scaleway arrête de le facturer."))", oui: L("Supprimer"), danger: true) { oui in
            guard oui else { return }; let h = self.garde.hote
            self.faire("fin") { [self] in try await effacer(s.id, s.zone); if mien, let h { c?.donnees.nuit?.removeAll { $0.hote == h } }; offres = nil; c?.annonce = L("Serveur supprimé. Scaleway arrête de le facturer.") }
        }
    }
    func nettoyer() { faire("net") { [self] in try await restes() } }
    /// Efface un serveur, son adresse et ses disques, puis vérifie qu'il ne reste rien à payer. Ce qui résiste est noté, pour réessayer.
    private func effacer(_ id: String, _ z: String) async throws {
        func la() async throws -> J? { do { return try await api("\(Self.I(z))/servers/\(id)")["server"] } catch let e as Atelier.Panne where e.code == "hebabsent" { return nil } }
        if let s = try await la() {
            var r: [Garde.Reste] = []; if case .objet(let v)? = s["volumes"] { r += v.compactMap { x in x.1["id"]?.string.map { .init(genre: x.1["volume_type"]?.string == "sbs_volume" ? "bloc" : "disque", id: $0, zone: z) } } }
            r += (s["public_ips"]?.array ?? []).filter { $0["dynamic"]?.bool == false }.compactMap { $0["id"]?.string.map { .init(genre: "adresse", id: $0, zone: z) } }
            var g = garde; g.reste = g.reste.filter { x in !r.contains { $0.id == x.id } } + r; garde = g
            switch s["state"]?.string { case "running": _ = try await api("\(Self.I(z))/servers/\(id)/action", "POST", ["action": "terminate"]); case "stopped", "stopped in place": _ = try await api("\(Self.I(z))/servers/\(id)", "DELETE"); default: throw Atelier.Panne("hebattend") }
            for i in 0... { if try await la() == nil { break }; if i > 60 { throw Atelier.Panne("hebattend") }; try await Task.sleep(for: .seconds(5)) }
        }
        if garde.id == id { oublier() }; try await restes()
    }
    private func restes() async throws {
        for x in garde.reste {
            let u = x.genre == "bloc" ? "/block/v1/zones/\(x.zone)/volumes/\(x.id)" : x.genre == "disque" ? "\(Self.I(x.zone))/volumes/\(x.id)" : "\(Self.I(x.zone))/ips/\(x.id)"; var parti = false
            for i in 0..<6 where !parti {
                if i > 0 { try await Task.sleep(for: .seconds(5)) }
                do { _ = try await api(u, "DELETE") } catch let e as Atelier.Panne { if ["hebcle", "hebreseau"].contains(e.code) { throw e } }
                do { let d = try await api(u); parti = (d["status"]?.string ?? d["volume"]?["state"]?.string) == "deleted" } catch let e as Atelier.Panne { if e.code == "hebabsent" { parti = true } else { throw e } }
            }
            if parti { var g = garde; g.reste.removeAll { $0.id == x.id }; garde = g }
        }
        if !garde.reste.isEmpty { throw Atelier.Panne("hebreste") }
    }
}
/// Une clé ne suit jamais un détour vers un autre site.
final class SansDetour: NSObject, URLSessionTaskDelegate, @unchecked Sendable {
    static let commun = SansDetour()
    func urlSession(_ s: URLSession, task: URLSessionTask, willPerformHTTPRedirection r: HTTPURLResponse, newRequest q: URLRequest, completionHandler f: @escaping (URLRequest?) -> Void) { f(nil) }
}

/// La carte « Louer un serveur » du travail de nuit.
struct LouerVue: View {
    @Environment(Chantier.self) private var c
    @State private var relier = false
    private func etat(_ s: ServeurLoue) -> String {
        let t = switch s.etat { case "running": c.loueur.pret ? L("En marche") : L("Installation des outils, encore quelques minutes"); case "starting": L("Démarrage"); case "stopping": L("Arrêt en cours"); case "stopped", "stopped in place": L("Éteint. Le disque reste facturé."); case "locked": L("Bloqué par Scaleway"); default: s.etat }
        return t + (s.le.map { " · " + L("loué depuis le \($0.formatted(.dateTime.day().month(.wide)))") } ?? "")
    }
    private func rang<B: View>(_ t: String, _ d: String, @ViewBuilder _ b: () -> B) -> some View { HStack { VStack(alignment: .leading, spacing: 2) { Text(t).bold(); if !d.isEmpty { Text(d).font(.callout).foregroundStyle(Palette.doux) } }; Spacer(); b() } }
    var body: some View {
        let m = c.loueur, pris = !m.occupe.isEmpty
        VStack(alignment: .leading, spacing: 12) {
            Text(L("Louer un serveur à Paris")).font(.headline)
            if !m.relie { rang(L("Avec votre propre compte Scaleway"), L("Un hébergeur français, avec des serveurs à Paris. Vous le payez directement, à l’heure. Working Bob prépare le serveur, et le supprime quand vous n’en voulez plus.")) { Button(L("Relier")) { relier = true }.buttonStyle(Second()) } }
            else if let s = m.moi {
                rang(s.type + (s.ip.isEmpty ? "" : " · " + s.ip), etat(s)) {
                    if s.etat == "running" { Button(m.occupe == "pause" ? L("Un instant…") : L("Éteindre")) { m.marche(false) }.buttonStyle(Second()).disabled(pris) } else if s.etat == "stopped" { Button(m.occupe == "pause" ? L("Un instant…") : L("Allumer")) { m.marche(true) }.buttonStyle(Second()).disabled(pris) }
                    Button(m.occupe == "fin" ? L("Un instant…") : L("Supprimer")) { m.supprimer(s) }.buttonStyle(Second()).disabled(pris)
                }
            } else {
                Text(L("Prix donné par Scaleway, sans l’adresse Internet, le disque ni les taxes. 4 Go suffisent pour un projet courant.")).font(.callout).foregroundStyle(Palette.doux)
                if let l = m.offres {
                    if l.isEmpty { Text(L("Aucun serveur n’est disponible à Paris pour l’instant.")).foregroundStyle(Palette.doux) }
                    ForEach(l) { o in rang(L("\(String(o.go)) Go de mémoire"), "\(L("\(String(o.coeurs)) cœurs")) · \(L("disque de \(String(o.disqueGo)) Go")) · \(o.type)\n\(L("\(Loueur.prix(o.heure)) de l’heure, environ \(Loueur.mois(o.heure)) par mois"))") { Button(m.occupe == o.type ? L("Un instant…") : L("Louer")) { m.louer(o) }.buttonStyle(Second()).disabled(pris) } }
                } else if m.panne == nil { ProgressView().controlSize(.small) }
            }
            ForEach(m.l.filter { $0.id != m.garde.id }) { s in rang(s.type + (s.ip.isEmpty ? "" : " · " + s.ip), L("Loué depuis un autre ordinateur, ou resté après une panne. Il est facturé.")) { Button(L("Supprimer")) { m.supprimer(s) }.buttonStyle(Second()).disabled(pris) } }
            if !m.garde.reste.isEmpty { rang(L("Un disque ou une adresse reste chez Scaleway"), L("Il peut être facturé.")) { Button(m.occupe == "net" ? L("Un instant…") : L("Réessayer")) { m.nettoyer() }.buttonStyle(Second()).disabled(pris) } }
            if m.relie { rang(L("Compte Scaleway relié"), L("La clé est chiffrée sur cet ordinateur.")) { Button(L("Retirer la clé")) { m.retirerCle() }.buttonStyle(Second()).disabled(pris) } }
            if let p = m.panne { Text(p).foregroundStyle(Palette.rouge) }
        }
        .padding(14).frame(maxWidth: .infinity, alignment: .leading).cadre()
        .task { await m.suivre(vite: true); while !Task.isCancelled { try? await Task.sleep(for: .seconds(6)); await m.suivre() } }
        .sheet(isPresented: $relier) { RelierScaleway() }
    }
}
private struct RelierScaleway: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    @State private var a = ""
    @State private var s = ""
    @State private var panne: String?
    @State private var attend = false
    var body: some View {
        Feuille(L("Relier votre compte Scaleway")) {
            HStack(spacing: 4) { Text(verbatim: "1."); Link(L("Créez un compte Scaleway"), destination: URL(string: "https://account.scaleway.com/register")!); Text(L("et ajoutez votre moyen de paiement.")) }
            HStack(spacing: 4) { Text(verbatim: "2."); Link(L("Créez une clé d’API"), destination: URL(string: "https://console.scaleway.com/iam/api-keys")!); Text(L("dans leur page « Clés API ».")) }
            HStack(spacing: 4) { Text(verbatim: "3."); Text(L("Copiez les deux parties de la clé ici.")) }
            TextField(L("Clé d’accès"), text: $a, prompt: Text(verbatim: "SCW…")).textFieldStyle(.plain).padding(.horizontal, 10).frame(height: 32).cadre(Palette.champ, coins: 8)
            SecureField(L("Clé secrète"), text: $s).textFieldStyle(.plain).padding(.horizontal, 10).frame(height: 32).cadre(Palette.champ, coins: 8)
            Text(L("La clé reste sur cet ordinateur. Elle permet de louer et de supprimer des serveurs sur votre compte : ne la donnez à personne.")).font(.callout).foregroundStyle(Palette.doux)
            if let panne { Text(panne).foregroundStyle(Palette.rouge) }
        } bas: {
            Button(L("Annuler")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            Button(attend ? L("Un instant…") : L("Relier")) { attend = true; panne = nil; Task { panne = await c.loueur.relier(a, s); attend = false; if panne == nil { s = ""; fermer() } } }.buttonStyle(Premier()).disabled(attend || a.isEmpty || s.isEmpty)
        }
    }
}
#endif
