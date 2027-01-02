#if os(macOS)
import AppKit
import Atelier
import Foundation
import Security

// Les clés sur ce Mac : le coffre dans le trousseau, ce qu'une IA en fait sans les voir, et celles trouvées dans un fichier .env. Mêmes règles que sur PC (bureau/coffre-pont.js, docs/js/cles-wb.js).

/// Le trousseau du Mac, tel que le coffre s'en sert.
final class TiroirMac: LieuSur, @unchecked Sendable {
    func lire(_ compte: String) throws -> String? {
        let (s, t) = Trousseau.etat(compte); if s == errSecItemNotFound { return nil }; guard s == errSecSuccess else { throw Atelier.Panne("coffre") }; return t
    }
    func poser(_ compte: String, _ v: String) -> Bool { Trousseau.poser(compte, v) }
    @discardableResult func oter(_ compte: String) -> Bool { Trousseau.poser(compte, nil) }
}

enum CoffreMac {
    static let commun: Coffre = { let c = Coffre(TiroirMac()); c.ailleurs = { CoffreMac.autres() }; return c }()
    /// Une variable qui vaut « production » n'est pas une clé.
    private static func forte(_ d: [String: String]) -> [String] { d.filter { $0.value.count >= 8 && $0.key.range(of: "KEY|TOKEN|SECRET|PASS|PWD|CRED|AUTH|PRIVATE", options: [.regularExpression, .caseInsensitive]) != nil }.map(\.value) }
    private static func dico(_ t: String) -> [String: String] { (try? JSONDecoder().decode([String: String].self, from: Data(t.utf8))) ?? [:] }
    /// Les clés rangées à leur propre nom (fournisseurs, GitHub, applications reliées…) : elles se cachent comme celles du coffre.
    private static func autres() -> [String] {
        var l: [String] = []
        for n in Trousseau.comptes {
            if n.hasPrefix("coffre") || n.hasPrefix("cle-") || ["compte", "synchro", "commande", "portail"].contains(n) { continue }
            guard let t = Trousseau.lire(n) else { continue }
            if n.hasPrefix("outil-") { l += forte(Preferences.variables(t)) } else if n.hasPrefix("mcp-"), n.hasSuffix("-env") { l += forte(dico(t)) }
            else if n.hasPrefix("mcp-"), n.hasSuffix("-acces") { if let a = try? JSONDecoder().decode(Connexion.self, from: Data(t.utf8)) { l.append(a.jeton); if let x = a.neuf { l.append(x) }; if let x = a.secret { l.append(x) } } }
            else { l.append(t) }
        }
        return l
    }
    /// Avant, les variables d'un outil ou d'un serveur étaient ensemble, et se relisaient. Chacune va au coffre ; l'ancienne copie ne s'efface qu'après relecture.
    private static let rangees: Bool = {
        for n in Trousseau.comptes {
            if n.hasPrefix("outil-") { commun.demenager(n, vers: "cli/" + String(n.dropFirst(6)) + "/", lire: { Preferences.variables($0) }) }
            else if n.hasPrefix("mcp-"), n.hasSuffix("-env") { commun.demenager(n, vers: "mcp/" + String(n.dropFirst(4).dropLast(4)) + "/", lire: { dico($0) }) }
        }
        return true
    }()
    static func demenager() { _ = rangees }
    /// La liste des clés et celles des outils, lues une première fois à côté ; ensuite elles sont en mémoire. Faux : le trousseau n'a pas répondu.
    static func ouvrir() async -> Bool { await Trousseau.aCote { demenager(); guard commun.repond else { return false }; _ = commun.valeurs("cli/"); _ = commun.valeurs("mcp/"); return true } }
    /// Les variables d'un outil d'abonnement. Si leur déménagement n'a pas marché, elles servent encore depuis l'ancien endroit.
    static func variables(_ o: Abonnement) -> [String: String] { demenager(); return (Trousseau.lire("outil-" + o.rawValue).map { Preferences.variables($0) } ?? [:]).merging(commun.valeurs("cli/" + o.rawValue + "/")) { $1 } }
    static func env(_ id: UUID) -> [String: String] { demenager(); return (Trousseau.lire("mcp-" + id.uuidString + "-env").map { dico($0) } ?? [:]).merging(commun.valeurs("mcp/" + id.uuidString + "/")) { $1 } }
    static func poser(_ d: [String: String], _ debut: String) throws { for (k, v) in d.sorted(by: { $0.key < $1.key }) { try commun.poser(v, debut + k, .init(n: k, prog: true)) } }
}

/// Où sont les clés d'un travail : avec le dépôt (tous ses worktrees), sinon avec la discussion.
struct LieuCles: Hashable { var debut: String, nom: String, dossier: Bool, fil: Bool }

@MainActor @Observable
final class ClesMac {
    /// Une IA attend une clé. La clé tapée va au coffre sans passer par la discussion.
    struct Demande: Identifiable { let id = UUID(), vue = Date(); let fil: UUID, d: DemandeCle, rendre: (String?) -> Void }
    /// Les clés mises au coffre, encore écrites dans leurs fichiers.
    struct Rangees { var p: Projet, faits: [String], f: [String], suivis: [String], autres: [String] }
    enum Ouverte: Identifiable {
        case ajouter(LieuCles?), remplacer(Coffre.Cle), supprimer(Coffre.Cle), effacer(Rangees)
        var id: String { switch self { case .ajouter: "ajouter"; case .remplacer(let k): "r" + k.place; case .supprimer(let k): "s" + k.place; case .effacer: "effacer" } }
    }
    @ObservationIgnored weak var chantier: Chantier?
    /// Pour les essais : de quoi répondre sans Internet.
    @ObservationIgnored var envoi: @Sendable (URLRequest) async throws -> (HTTPURLResponse, Data) = ClesMac.net
    var demandes: [Demande] = []
    var trouvees: [UUID: EnvVu] = [:]
    var ouverte: Ouverte?
    /// Change à chaque clé rangée ou retirée : les listes se relisent.
    private(set) var tour = 0
    /// Les adresses acceptées pour un dépôt, jusqu'à la fermeture.
    @ObservationIgnored private var oks: Set<String> = []
    /// Les clés que la personne a choisi d'envoyer quand même.
    @ObservationIgnored private var passees: Set<String> = []
    private var co: Coffre { CoffreMac.commun }
    /// Avant la première lecture, faite à côté, les écrans montrent une liste vide plutôt que d'attendre le trousseau.
    private(set) var ouvert = false
    func ouvrir() async { if !ouvert, await CoffreMac.ouvrir(), !ouvert { ouvert = true; tour += 1 } }

    // MARK: Les clés d'un dépôt

    func liste(_ debut: String = "") -> [Coffre.Cle] { _ = tour; return ouvert ? co.liste(debut) : [] }
    /// Celles qui servent dans un lieu : les siennes, puis celles de « Partout ».
    func cles(_ l: LieuCles) -> [Coffre.Cle] { let a = liste(l.debut), n = Set(a.map(\.v)); return a + liste("partout/").filter { !n.contains($0.v) } }
    func ici(_ l: LieuCles) -> Bool { _ = tour; return ouvert ? co.ici(l.debut) : true }
    func ici(_ l: LieuCles, _ v: Bool) { do { try co.ici(l.debut, v) } catch { dire(error) }; tour += 1 }
    /// Ajoute une clé. Sans adresse, elle est donnée au programme.
    func ajouter(_ l: LieuCles?, nom: String, service: String, logo: String, cle: String, adresse: String) throws {
        let a = adresse.trimmingCharacters(in: .whitespacesAndNewlines); guard Cles.nom(nom) else { throw Atelier.Panne("nom") }
        var h: [String] = []; if !a.isEmpty { guard let o = Cles.adresse(a), o.hasPrefix("https:") else { throw Atelier.Panne("coffreadresse") }; h = [o] }
        try co.poser(cle.trimmingCharacters(in: .whitespacesAndNewlines), (l?.debut ?? "partout/") + nom, .init(h: h, n: String(service.prefix(60)), i: logo, d: l?.nom ?? "", prog: h.isEmpty ? true : nil)); tour += 1
    }
    func remplacer(_ k: Coffre.Cle, _ v: String) throws { try co.remplacer(k.place, v.trimmingCharacters(in: .whitespacesAndNewlines)); tour += 1 }
    func retirer(_ place: String) { do { try co.retirer(place) } catch { dire(error) }; tour += 1 }
    private func dire(_ e: Error) { chantier?.annonce = Self.motif(e) }
    static func motif(_ e: Error) -> String {
        switch (e as? Atelier.Panne)?.code {
        case "coffreforme": L("Cette clé n’a pas la bonne forme.")
        case "coffreadresse": L("L’adresse doit commencer par https.")
        case "coffreabsente": L("Cette clé n’existe plus. Donnez-la à nouveau.")
        case "nom": L("Ce nom n’est pas possible.")
        default: L("La clé n’a pas pu être gardée. Réessayez.")
        }
    }

    // MARK: Une IA demande une clé

    func demander(_ fil: UUID, _ d: DemandeCle) async -> String? {
        await withCheckedContinuation { k in
            // Un agent parti seul attend là, et sa page le dit.
            let fini = chantier?.attendreLan(fil, L("\(d.service) demande une clé")) { _ in }
            demandes.append(Demande(fil: fil, d: d, rendre: { fini?($0 != nil); k.resume(returning: $0) })); Alerte.commune.dire(L("Bob a besoin de vous"), L("\(d.service) demande une clé"), fil)
        }
    }
    /// La réponse donnée sur la carte. Un clic parti avant que la carte soit là ne compte pas.
    func repondre(_ x: Demande, _ v: String?) {
        if let e = NSApp.currentEvent, e.type == .keyDown, e.isARepeat { return }
        guard Date().timeIntervalSince(x.vue) >= 0.4, let i = demandes.firstIndex(where: { $0.id == x.id }) else { return }; demandes.remove(at: i); x.rendre(v)
    }
    /// La discussion s'arrête : sa demande n'attend plus.
    func taire(_ fil: UUID) { let l = demandes.filter { $0.fil == fil }; demandes.removeAll { $0.fil == fil }; l.forEach { $0.rendre(nil) } }

    // MARK: Ce qu'une IA en fait, sans la voir

    func executer(_ f: Fil, _ nom: String, _ a: J) async throws -> String {
        guard let c = chantier, let l = c.lieuCles(f, c.projet(f.projet)) else { throw Atelier.Panne("No key can be used here.") }; await ouvrir()
        guard co.ici(l.debut) else { return "The person turned the keys of this repository off for this computer." }
        let toutes = cles(l), commandes = l.dossier && c.aise.sanslocal != true
        if nom == "cles_liste" { return OutilsCles.dire(toutes) }
        guard c.prepas[f.id] == nil else { return "Not possible while this message waits." }
        guard c.modeDe(f) == .agent else { throw Atelier.Panne("Read-only request: nothing can be changed now.") }
        switch nom {
        case "cle_demander":
            let noms = Set(toutes.map(\.v)), r = try OutilsCles.demande(a, deja: { noms.contains($0) }, commandes: commandes), d = r.carte
            guard let v = await demander(f.id, d) else { return "The person did not give this key now. Do not ask again: say what stays to be done without it." }
            try co.poser(v, l.debut + d.nom, .init(h: r.h, n: d.service, i: d.logo, d: l.nom, prog: r.h.isEmpty ? true : nil)); tour += 1; return OutilsCles.donnee(d)
        case "lancer_avec_cles": return try await lancer(c, f, l, toutes, a, commandes)
        default: return try await appeler(c, f, l, toutes, a)
        }
    }
    private func lancer(_ c: Chantier, _ f: Fil, _ l: LieuCles, _ toutes: [Coffre.Cle], _ a: J, _ commandes: Bool) async throws -> String {
        guard commandes, let d = c.projet(f.projet)?.dossier else { throw Atelier.Panne("No command can run here.") }
        var env: [String: String] = [:]
        for n in (a["cles"]?.array ?? []).compactMap(\.string).prefix(20) {
            guard let k = toutes.first(where: { $0.v == n }), k.f.donnee, Cles.nom(n), let v = co.valeur(k.place) else { throw Atelier.Panne("There is no key named \(n) that a program can receive. See cles_liste.") }; env[n] = v
        }
        guard !env.isEmpty else { throw Atelier.Panne("Give the names of the keys in \"cles\".") }
        guard let s = try await c.lancer(a["commande"]?.string ?? "", dossier: d, deBob: true, fil: f.id, cles: env) else { return "The person refused this command. Do not ask again." }
        return (s.fin.map { "Exit code \($0)" } ?? "Still running after two minutes.") + "\n" + (s.t.count > 20000 ? "…" + String(s.t.suffix(20000)) : s.t)
    }
    private func appeler(_ c: Chantier, _ f: Fil, _ l: LieuCles, _ toutes: [Coffre.Cle], _ a: J) async throws -> String {
        let coffre = co
        let p = try OutilsCles.preparer(a) { (n: String) throws -> (v: String, h: [String])? in
            guard let k = toutes.first(where: { $0.v == n }) ?? toutes.first(where: { $0.v == n.uppercased() }) else { return nil }
            guard let v = coffre.valeur(k.place) else { throw Atelier.Panne("The key \(n) cannot be read on this computer any more: the person has to give it again.") }; return (v: v, h: k.f.h)
        }
        let su = l.debut + p.hote, fichier = (a["fichier"]?.string ?? "").trimmingCharacters(in: .whitespacesAndNewlines), acces = c.acces(f), seul = p.argent || p.m == "DELETE"
        let passe = !p.argent && (acces == .complet || acces == .auto && p.lit || !seul && oks.contains(su))
        if !passe {
            var dit = p.m + " " + p.montre; if let x = p.corps { dit += "\n\n" + String(coffre.cacher(x).prefix(6000)) }; if !fichier.isEmpty { dit += "\n\n→ " + fichier }
            let titre = p.argent ? L("Bob veut agir sur de l’argent, avec votre clé.") : L("Bob veut envoyer une demande à \(p.hote) avec votre clé.")
            let (oui, retenu) = await c.demander(titre, dit, oui: L("Envoyer"), toujours: seul ? nil : L("Ne plus demander pour \(p.hote) dans ce dépôt, jusqu’à la fermeture"), fil: f.id, carte: true)
            guard oui else { return "The person refused this request." }; if retenu { oks.insert(su) }
        }
        try Task.checkCancellation(); let r: HTTPURLResponse, o: Data
        do { (r, o) = try await envoi(p.demande) } catch { try Task.checkCancellation(); throw Atelier.Panne("The service did not answer.") }
        guard o.count <= 30_000_000 else { throw Atelier.Panne("The response is too large.") }
        let type = r.value(forHTTPHeaderField: "Content-Type") ?? "", tete = "HTTP \(r.statusCode)" + (type.isEmpty ? "" : " · " + type) + "\n", texte = OutilsCles.texte(type)
        // Chercher la clé dans une grosse réponse ne fige pas l'application.
        let (t, sale) = await Task.detached { () -> (String, Bool) in
            if texte { return (coffre.cacher(String(decoding: o, as: UTF8.self)), false) }; let x = String(data: o, encoding: .isoLatin1) ?? ""; return ("", coffre.cacher(x) != x)
        }.value
        if !fichier.isEmpty, r.statusCode < 400 {
            guard l.dossier, let (d, q) = c.ou(fichier, f), DepotLointain(d) == nil else { throw Atelier.Panne("No folder is open here: the response cannot be saved.") }
            guard !sale else { throw Atelier.Panne("The response holds the key: it was not saved.") }; let b = texte ? Data(t.utf8) : o
            do { let _: String = try await Liaison.commune.faire(.poserOctets(d, q, b)) } catch { throw Atelier.Panne((error as? Atelier.Panne)?.code == "existe" ? "This file already exists: choose another name." : "This file cannot be written this way.") }
            await c.relire(); return tete + "Saved in \(fichier) (\(b.count) bytes)."
        }
        guard texte else { return tete + "Binary response, \(o.count) bytes: give \"fichier\" to save it in the repository." }
        let loin = (300..<400).contains(r.statusCode) ? "\nThe service sends to another address (\(coffre.cacher(r.value(forHTTPHeaderField: "Location") ?? "").prefix(300))). The key was not sent there." : ""
        return tete + (t.count > 60000 ? String(t.prefix(60000)) + "\n[cut]" : t) + loin
    }
    /// Une redirection n'est suivie que sur le même serveur : la clé ne part jamais ailleurs.
    private final class SansDetour: NSObject, URLSessionTaskDelegate, @unchecked Sendable {
        func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
            let la = request.url.flatMap { Cles.origine($0) }, ici = response.url.flatMap { Cles.origine($0) }; completionHandler(la != nil && la == ici ? request : nil)
        }
    }
    /// Ni témoin de connexion, ni copie sur le disque.
    nonisolated private static let reseau: URLSession = { let c = URLSessionConfiguration.ephemeral; c.httpCookieStorage = nil; c.httpShouldSetCookies = false; c.urlCache = nil; c.urlCredentialStorage = nil; return URLSession(configuration: c, delegate: SansDetour(), delegateQueue: nil) }()
    nonisolated static let net: @Sendable (URLRequest) async throws -> (HTTPURLResponse, Data) = { q in
        let (d, r) = try await ClesMac.reseau.data(for: q); guard let h = r as? HTTPURLResponse else { throw Atelier.Panne("reseau") }; return (h, d)
    }

    // MARK: Les clés d'un fichier .env

    /// À l'ouverture d'un dépôt. Rien n'attend cette recherche, et aucune IA n'y prend part.
    func chercher(_ p: Projet?) async {
        guard let p, p.sans != true, p.loin == nil, let l = chantier?.lieuCles(nil, p), var x: EnvVu = try? await Liaison.commune.faire(.envCles(p.chemin)) else { return }
        await ouvrir(); guard ouvert else { return }; let non = Set(co.laissees(l.debut) + co.liste(l.debut).map(\.v)); x.l = x.l.filter { Cles.nom($0.v) && !non.contains($0.v) }; trouvees[p.id] = x.l.isEmpty ? nil : x
    }
    func noms(_ x: EnvVu) -> [String] { var l: [String] = []; for y in x.l where !l.contains(y.v) { l.append(y.v) }; return l }
    func laisser(_ p: Projet) { guard let x = trouvees.removeValue(forKey: p.id), let l = chantier?.lieuCles(nil, p) else { return }; do { try co.laisser(l.debut, noms(x)) } catch { dire(error) } }
    /// Met ces clés au coffre. Le fichier ne change pas ici.
    func ranger(_ p: Projet) {
        guard let x = trouvees[p.id], let l = chantier?.lieuCles(nil, p) else { return }
        var r = Rangees(p: p, faits: [], f: [], suivis: [], autres: [])
        do {
            for n in noms(x) {
                let miens = x.l.filter { $0.v == n }; guard let y = miens.first else { continue }; let s = Catalogue.parNom(n), net = s.map { !$0.h.isEmpty } == true && !y.x.contains("://")
                try co.poser(y.x, l.debut + n, .init(h: net ? [s!.h] : [], n: s.flatMap { $0.n.isEmpty ? nil : $0.n } ?? n, i: s?.i ?? "", d: l.nom, prog: net ? nil : true)); r.faits.append(n)
                for z in miens where !r.f.contains(z.f) { r.f.append(z.f) }; if miens.contains(where: { $0.x != y.x }) { r.autres.append(n) }
            }
        } catch { dire(error); tour += 1; return }
        r.suivis = x.suivis.filter { r.f.contains($0) }; trouvees[p.id] = nil; tour += 1; ouverte = .effacer(r)
    }
    /// Efface du fichier les clés qui sont bien au coffre, avec la même valeur.
    func effacer(_ r: Rangees) async {
        guard let c = chantier, let l = c.lieuCles(nil, r.p) else { return }
        do {
            let x: EnvVu = try await Liaison.commune.faire(.envCles(r.p.chemin)), miens = x.l.filter { r.faits.contains($0.v) && co.valeur(l.debut + $0.v) == $0.x }
            var n = 0; if !miens.isEmpty { n = try await Liaison.commune.faire(.envEffacer(r.p.chemin, miens)) }
            c.annonce = n > 1 ? L("\(String(n)) clés effacées du fichier") : n == 1 ? L("Clé effacée du fichier") : L("Rien à effacer"); await c.relire()
        } catch { c.annonce = L("Le fichier n’a pas changé.") }
    }

    // MARK: Une clé collée dans un message

    func collees(_ t: String) -> [CleVue] { Catalogue.trouver(t).filter { !passees.contains($0.v) } }
    func passer(_ l: [CleVue]) { passees.formUnion(l.map(\.v)) }
    /// Met ces clés au coffre, et rend le message avec leurs noms à leur place.
    func rangerCollees(_ x: [CleVue], _ t: String, _ l: LieuCles?) throws -> String {
        var r = t, pris: Set<String> = []
        for y in x {
            var nom = y.s.v, n = 2; while pris.contains(nom) { nom = y.s.v + "_" + String(n); n += 1 }; pris.insert(nom)
            try ajouter(l, nom: nom, service: y.s.n.isEmpty ? nom : y.s.n, logo: y.s.i, cle: y.v, adresse: y.s.i == "postgresql" ? "" : y.s.h); r = r.replacingOccurrences(of: y.v, with: nom)
        }
        return r
    }
}

extension Chantier {
    /// Ce qu'une IA lit quand un outil n'a pas marché.
    static func ditOutil(_ e: Error) -> String { (e as? Atelier.Panne).map { $0.dit.isEmpty ? $0.code : $0.dit } ?? "This did not work." }
    func lieuCles(_ f: Fil?, _ p: Projet?) -> LieuCles? {
        if let p, p.sans != true {
            let s = souche(p), d = s.loin.map { "github:" + $0.d.lowercased() } ?? s.chemin
            return LieuCles(debut: "depot/" + String(Machine.empreinte(d).prefix(16)) + "/", nom: s.nom, dossier: p.loin == nil, fil: false)
        }
        return f.map { LieuCles(debut: "fil/" + $0.id.uuidString + "/", nom: "", dossier: false, fil: true) }
    }
    /// Les outils des clés, pour une IA qui travaille dans cette discussion.
    func outilsCles(_ f: Fil) -> [OutilIA] {
        guard modeDe(f) == .agent else { return OutilsCles.liste.filter { $0.nom == "cles_liste" } }
        return OutilsCles.liste + (aise.sanslocal != true && lieuCles(f, projet(f.projet))?.dossier == true ? [OutilsCles.lancer] : [])
    }
}
#endif
