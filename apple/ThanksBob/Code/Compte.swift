#if os(macOS)
import AppKit
import Atelier
import AuthenticationServices
import CoreImage.CIFilterBuiltins
import CryptoKit
import Observation
import SwiftUI

// Le compte Thanks Bob et la synchronisation chiffrée. Même travail que docs/js/compte.js, actions-compte.js et synchro.js.
// La session et le code de synchronisation sont dans le trousseau. L'adresse et la clé de Supabase sont publiques toutes les deux.

@MainActor @Observable
final class CompteMac: NSObject, ASWebAuthenticationPresentationContextProviding {
    struct Session: Codable, Equatable { var cle: String, suite: String, fin: Date, email: String?, deux: Bool?, attend: Bool? }
    struct Copie: Codable, Equatable { var code: String, uid: String, base: Synchro.Base?, le: Date? }
    @ObservationIgnored weak var c: Chantier?
    private(set) var s: Session? { didSet { if !Self.essai { Trousseau.poser("compte", Self.ecrire(s)) } } }
    private(set) var copie: Copie? { didSet { if !Self.essai { Trousseau.poser("synchro", Self.ecrire(copie)) } } }
    /// Ce qui n'a pas marché à la dernière copie.
    private(set) var erreur = ""
    /// Google, Apple, Microsoft : ceux que le compte accepte.
    private(set) var fournisseurs: [(id: String, nom: String)] = []
    /// Les discussions écrites sur les autres appareils, telles qu'elles voyagent.
    private(set) var ailleurs: [J] = []
    var connecter = false
    @ObservationIgnored private var enCours: Task<String, Error>?
    @ObservationIgnored private var page: ASWebAuthenticationSession?
    @ObservationIgnored private var vu = Date.distantPast
    @ObservationIgnored private var occupe = false
    private static let essai = ProcessInfo.processInfo.environment["THANKSBOB_ESSAI"] != nil
    private static let base = "https://caztpugtctkskksrxgxv.supabase.co", publique = "sb_publishable_gFSPiTSnv_hwTtYf5FD4AA_wAopCFs-"
    private static let retour = "https://app.thanksbob.app/?state=apple.compte"

    override init() { s = Self.lire("compte"); copie = Self.lire("synchro"); super.init() }
    private static func lire<T: Decodable>(_ n: String) -> T? { essai ? nil : Trousseau.lire(n).flatMap { try? JSONDecoder().decode(T.self, from: Data($0.utf8)) } }
    private static func ecrire<T: Encodable>(_ v: T?) -> String? { v.flatMap { try? JSONEncoder().encode($0) }.map { String(decoding: $0, as: UTF8.self) } }
    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor { NSApp.keyWindow ?? NSApp.windows.first ?? ASPresentationAnchor() }
    var connecte: Bool { s != nil && s?.attend != true }

    // MARK: Les demandes

    private func aller(_ chemin: String, _ m: String = "GET", _ corps: J? = nil, cle: String? = nil, plus: [String: String] = [:]) async throws -> (code: Int, j: J) {
        var q = URLRequest(url: URL(string: Self.base + chemin)!, timeoutInterval: 30); q.httpMethod = m; q.setValue(Self.publique, forHTTPHeaderField: "apikey"); q.setValue("application/json", forHTTPHeaderField: "Content-Type")
        if let cle { q.setValue("Bearer " + cle, forHTTPHeaderField: "Authorization") }; for (k, v) in plus { q.setValue(v, forHTTPHeaderField: k) }; if let corps { q.httpBody = Data(corps.ecrit.utf8) }
        let (d, r) = try await URLSession(configuration: .ephemeral, delegate: SansDetour.commun, delegateQueue: nil).data(for: q), code = (r as? HTTPURLResponse)?.statusCode ?? 0, j = J.lire(String(decoding: d, as: UTF8.self)) ?? .nul
        guard (200..<300).contains(code) || code == 409 && chemin.hasPrefix("/rest/") else { throw Atelier.Panne("\(code)", j["error_code"]?.string ?? "") }; return (code, j)
    }
    private func auth(_ chemin: String, _ corps: J = [:]) async throws -> J { try await aller("/auth/v1/" + chemin, "POST", corps).j }
    private func moi(_ chemin: String, _ m: String = "GET", _ corps: J? = nil) async throws -> J { try await aller("/auth/v1/" + chemin, m, corps, cle: try await jeton()).j }
    private static func dedans(_ cle: String) -> J {
        let p = cle.split(separator: "."); guard p.count > 1 else { return .nul }; var t = p[1].replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/"); while t.count % 4 != 0 { t += "=" }
        return Data(base64Encoded: t).flatMap { J.lire(String(decoding: $0, as: UTF8.self)) } ?? .nul
    }
    /// Une session toute neuve. Avec la double authentification, elle ne sert à rien tant que le code n'est pas donné.
    private func ranger(_ j: J, deux forcee: Bool? = nil) throws {
        guard let a = j["access_token"]?.string, let r = j["refresh_token"]?.string else { throw Atelier.Panne("compte") }
        let deux = forcee ?? (j["user"].flatMap { $0.estObjet ? $0["factors"]?.array?.contains { $0["status"]?.string == "verified" } ?? false : nil } ?? s?.deux ?? false)
        s = Session(cle: a, suite: r, fin: Date().addingTimeInterval(Double(j["expires_in"]?.int ?? 3600) - 60), email: j["user"]?["email"]?.string ?? s?.email, deux: deux ? true : nil, attend: deux && Self.dedans(a)["aal"]?.string != "aal2" ? true : nil)
    }
    func jeton() async throws -> String {
        guard let s else { throw Atelier.Panne("compte") }; if s.fin > Date() { return s.cle }; if let t = enCours { return try await t.value }
        let t = Task { defer { enCours = nil }
            do { try ranger(try await auth("token?grant_type=refresh_token", ["refresh_token": .texte(s.suite)])); return self.s?.cle ?? "" }
            catch let e as Atelier.Panne where ["400", "401", "403"].contains(e.code) { self.s = nil; throw Atelier.Panne("compte") }
        }
        enCours = t; return try await t.value
    }

    // MARK: Entrer, sortir

    func reglages() async {
        guard fournisseurs.isEmpty, let j = try? await aller("/auth/v1/settings").j["external"] else { return }
        fournisseurs = [("google", "Google"), ("apple", "Apple"), ("azure", "Microsoft")].filter { j[$0.0]?.bool == true }
    }
    func envoyerCode(_ m: String) async throws { _ = try await auth("otp?redirect_to=" + (Self.retour.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? ""), ["email": .texte(m), "create_user": true]) }
    func parCode(_ m: String, _ code: String) async throws { try ranger(try await auth("verify", ["type": "email", "email": .texte(m), "token": .texte(code)])) }
    func parMotDePasse(_ m: String, _ p: String) async throws { try ranger(try await auth("token?grant_type=password", ["email": .texte(m), "password": .texte(p)])) }
    /// Google, Apple ou Microsoft, dans la fenêtre de connexion du Mac.
    func avec(_ id: String) async throws {
        let b64 = { (d: Data) in d.base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "") }
        let verif = b64(Data((0..<48).map { _ in UInt8.random(in: 0...255) })), defi = b64(Data(SHA256.hash(data: Data(verif.utf8))))
        var u = URLComponents(string: Self.base + "/auth/v1/authorize")!; u.queryItems = [.init(name: "provider", value: id), .init(name: "redirect_to", value: Self.retour), .init(name: "code_challenge", value: defi), .init(name: "code_challenge_method", value: "s256")]
        let but = u.url!, r: URL = try await withCheckedThrowingContinuation { k in
            let p = ASWebAuthenticationSession(url: but, callback: .customScheme("thanksbob")) { v, e in if let v { k.resume(returning: v) } else { k.resume(throwing: e ?? CancellationError()) } }
            p.presentationContextProvider = self; page = p; p.start()
        }
        guard let code = URLComponents(url: r, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "code" })?.value else { throw Atelier.Panne("compte") }
        try ranger(try await auth("token?grant_type=pkce", ["auth_code": .texte(code), "code_verifier": .texte(verif)]))
    }
    func sortir() async { let a = s?.cle; s = nil; ailleurs = []; if let a { _ = try? await aller("/auth/v1/logout?scope=local", "POST", [:], cle: a) } }
    func supprimer() async throws { _ = try await aller("/rest/v1/rpc/supprimer_mon_compte", "POST", [:], cle: try await jeton()); s = nil; copie = nil; ailleurs = [] }
    func motDePasse(_ p: String, _ code: String) async throws { var o: [(String, J)] = [("password", .texte(p))]; if !code.isEmpty { o.append(("nonce", .texte(code))) }; _ = try await moi("user", "PUT", .objet(o)) }
    func codeMotDePasse() async throws { _ = try await moi("reauthenticate") }
    private func facteurs() async throws -> [J] { let l = (try await moi("user")["factors"]?.array ?? []).filter { $0["factor_type"]?.string == "totp" }; if var x = s { x.deux = l.contains { $0["status"]?.string == "verified" } ? true : nil; if x.deux == nil { x.attend = nil }; s = x }; return l }
    func facteur() async throws -> String? { try await facteurs().first { $0["status"]?.string == "verified" }?["id"]?.string }
    func ajouterFacteur() async throws -> (id: String, uri: String, secret: String) {
        for f in try await facteurs() where f["status"]?.string != "verified" { if let i = f["id"]?.string { _ = try? await moi("factors/" + i, "DELETE") } }
        let f = try await moi("factors", "POST", ["factor_type": "totp", "friendly_name": .texte("Thanks Bob \(Int(Date().timeIntervalSince1970))")])
        guard let i = f["id"]?.string, let u = f["totp"]?["uri"]?.string, let k = f["totp"]?["secret"]?.string else { throw Atelier.Panne("compte") }; return (i, u, k)
    }
    func validerFacteur(_ id: String, _ code: String) async throws { let d = try await moi("factors/\(id)/challenge", "POST", [:]); try ranger(try await moi("factors/\(id)/verify", "POST", ["challenge_id": .texte(d["id"]?.string ?? ""), "code": .texte(code)]), deux: true) }
    func retirerFacteur(_ id: String) async throws { _ = try await moi("factors/" + id, "DELETE"); if var x = s { x.deux = nil; x.attend = nil; s = x } }

    /// Une fonction de la base. Rend « 404 » si le serveur ne la connaît pas.
    func rpc(_ n: String, _ a: [(String, J)] = []) async throws -> J { try await aller("/rest/v1/rpc/" + n, "POST", .objet(a), cle: try await jeton()).j }
    var numero: String? { s.flatMap { Self.dedans($0.cle)["sub"]?.string } }

    // MARK: Synchronisation

    private func ligne() async throws -> (version: Int, donnees: String)? { let l = try await aller("/rest/v1/synchro?select=version,donnees", cle: try await jeton()).j.array?.first; return l.map { ($0["version"]?.int ?? 0, $0["donnees"]?.string ?? "") } }
    /// Faux si un autre appareil vient d'écrire.
    private func ecrire(_ d: String, _ v: Int?) async throws -> Bool {
        guard let v, v > 0 else { return try await aller("/rest/v1/synchro", "POST", ["version": .nombre("1"), "donnees": .texte(d)], cle: try await jeton()).code != 409 }
        return try await aller("/rest/v1/synchro?select=version&version=eq.\(v)", "PATCH", ["version": .nombre(String(v + 1)), "donnees": .texte(d)], cle: try await jeton(), plus: ["Prefer": "return=representation"]).j.array?.isEmpty == false
    }
    func existe() async throws -> Bool { try await ligne()?.donnees.isEmpty == false }
    /// Laisse une copie vide : les autres appareils comprennent qu'il faut s'arrêter.
    func vider() async throws { for _ in 0..<4 { guard let l = try await ligne() else { return }; if try await ecrire("", l.version) { return } }; throw Atelier.Panne("occupe") }
    func arreter() { copie = nil; erreur = ""; ailleurs = [] }
    func activer(_ code: String) async throws -> Bool { copie = Copie(code: code, uid: Self.dedans(try await jeton())["sub"]?.string ?? "", base: nil, le: nil); await echanger(); if erreur == "code" { copie = nil; erreur = ""; return false }; return true }

    private static let vide: Set<String> = ["\"\"", "null", "false"]
    private func ici(_ e: Etat) -> (r: [String: String], m: [Synchro.Memoire]) {
        guard let a = c?.aise else { return ([:], []) }; let t = { (x: String?) in J.texte(x ?? "").ecrit }
        var r = ["lg": t(a.longueur), "ton": t(a.ton), "tu": a.tu == true ? "true" : "false", "ncode": t(a.souhaits)]; if let p = a.prenom, !p.isEmpty { r["n"] = t(p) }; if let l = c?.donnees.collections, !l.isEmpty { r["cols"] = J.liste(l.map(J.texte)).ecrit }
        return (r, e.donnees.souvenirs.filter { $0.classeur == nil }.map { .init(u: $0.id.uuidString.lowercased(), t: $0.texte) })
    }
    /// Un échange complet, à la fois.
    func echanger() async {
        guard !occupe, let k = copie, connecte, let c else { return }; let e = c.etat; occupe = true; vu = Date(); defer { occupe = false }
        await c.noterOrigines()
        do {
            guard Self.dedans(try await jeton())["sub"]?.string == k.uid else { erreur = "compte"; return }
            for _ in 0..<4 {
                let l = try await ligne(); if let l, l.donnees.isEmpty, k.le != nil { arreter(); c.annonce = L("Synchronisation arrêtée. Vos données restent ici."); return }
                let la = l.map(\.donnees).flatMap { $0.isEmpty ? nil : $0 }, x = try la.map { try Synchro.dechiffrer($0, k.code, k.uid) }.flatMap(J.lire) ?? ["v": .nombre("1")]
                if (x["v"]?.int ?? 1) > 1 { erreur = "version"; return }; guard copie?.code == k.code else { return }
                let chats = x["chats"]?.array ?? [], mem = x["mem"]?.array ?? [], pour = mem.filter { $0["pu"]?.string != nil }, lm = mem.filter { $0["pu"]?.string == nil }.compactMap { m in m["u"]?.string.flatMap { u in m["t"]?.string.map { Synchro.Memoire(u: u.lowercased(), t: $0) } } }
                var lr: [String: String] = [:]; if case .objet(let o)? = x["reglages"] { for (n, v) in o { lr[n] = v.ecrit } }
                let (r0, m0) = ici(e), b = la == nil ? nil : copie?.base; var r = Synchro.fusion(b?.reglages, r0, lr); let m = Synchro.fusion(b?.mem ?? [:], m0, lm)
                // Ce que ce Mac ne montre pas passe tel quel.
                for n in ["note", "garde", "wid"] { r[n] = lr[n] }
                let mot = { (n: String) -> String? in r[n].flatMap(J.lire)?.string.flatMap { $0.isEmpty ? nil : $0 } }
                var a = c.aise; a.longueur = mot("lg"); a.ton = mot("ton"); a.tu = r["tu"] == "true" ? true : nil; a.souhaits = mot("ncode"); a.prenom = mot("n"); if a != c.aise { c.aise = a }; let cols = r["cols"].flatMap(J.lire)?.array?.compactMap(\.string) ?? []; if cols != c.donnees.collections ?? [] { c.donnees.collections = cols.isEmpty ? nil : cols }
                let sv = m.map { x in Souvenir(id: UUID(uuidString: x.u) ?? UUID(), texte: x.t) } + e.donnees.souvenirs.filter { $0.classeur != nil }; if sv != e.donnees.souvenirs { e.donnees.souvenirs = sv }
                let g = r.filter { !Self.vide.contains($0.value) }, pareil = la != nil && g == lr.filter { !Self.vide.contains($0.value) } && Set(m.map { $0.u + $0.t }) == Set(lm.map { $0.u + $0.t })
                // Les classeurs. Ceux que ce Mac ne suit plus passent tels quels.
                let non = Set((c.donnees.nonSuivis ?? []).map { $0.id.uuidString.lowercased() }), lc = x["cls"]?.array, passe = (lc ?? []).filter { non.contains($0.u.lowercased()) }, suivis = (lc ?? []).filter { !non.contains($0.u.lowercased()) }
                let ic = c.classeursQuiVoyagent, rc = lc == nil ? ic : Synchro.reunir(b?.cls ?? [:], ic, suivis, deux: Synchro.deuxClasseurs).map(\.x)
                c.recevoirClasseurs(rc); let dc = c.classeursQuiVoyagent, marques = { (l: [J]) in Dictionary(l.map { ($0.u, $0.marque) }, uniquingKeysWith: { a, _ in a }) }
                ailleurs = chats
                if !pareil || marques(dc) != marques(suivis) {
                    let d = J.objet([("v", .nombre("1")), ("cls", .liste(dc + passe)), ("reglages", .objet(r.sorted { $0.key < $1.key }.compactMap { k, v in J.lire(v).map { (k, $0) } })), ("chats", .liste(chats)), ("mem", .liste(m.map { ["u": .texte($0.u), "t": .texte($0.t)] } + pour))])
                    if try await !ecrire(Synchro.chiffrer(d.ecrit, k.code, k.uid), l?.version) { continue }
                }
                var n = Synchro.Base(); n.reglages = r; n.cls = marques(dc); n.mem = Dictionary(m.map { ($0.u, $0.t) }, uniquingKeysWith: { a, _ in a }); if copie?.code == k.code { copie?.base = n; copie?.le = Date() }; erreur = ""; return
            }
            erreur = "occupe"
        } catch { erreur = (error as? Atelier.Panne)?.code == "code" ? "code" : "reseau" }
    }
    /// Une fois par minute, tant que l'application est ouverte.
    func suivre() async { if copie != nil, Date().timeIntervalSince(vu) > 55 { await echanger() }; if let c { await PartageClasseurs.commun.passer(c) } }
    var dit: String {
        switch erreur {
        case "": copie?.le.map { L("Dernière copie : \($0.formatted(.dateTime.day().month(.wide).hour().minute())).") } ?? L("Première copie en attente.")
        case "compte": L("Elle est liée à un autre compte. Reconnectez-vous avec le premier, ou arrêtez-la ici.")
        case "version": L("Mettez Thanks Bob à jour sur cet appareil.")
        default: L("La dernière copie n’a pas abouti. Un nouvel essai se fera tout seul.")
        }
    }
}

extension Chantier {
    /// Reprend ici une discussion écrite sur un autre appareil : une copie, dans le projet ouvert.
    func reprendreAilleurs(_ j: J) {
        guard let p = projet ?? donnees.projets.last else { annonce = L("Ouvrez un dossier d’abord."); return }
        var f = Fil(projet: p.id); f.nom = j["t"]?.string; f.dernierAppel = Date(); f.messages = (j["ms"]?.array ?? []).compactMap { m in m["t"]?.string.map { MessageCode(deMoi: m["me"] != nil, texte: String($0.prefix(200_000)), modele: m["me"] == nil ? m["m"]?.string : nil) } }
        guard !f.messages.isEmpty else { return }; donnees.fils.append(f); aller(f.id)
    }
}

// MARK: Les pages

struct ComptePage: View {
    @Environment(Chantier.self) private var c
    @State private var feuille: Quoi?
    enum Quoi: String, Identifiable { case mdp, deux, sync, ailleurs; var id: String { rawValue } }
    var body: some View {
        let k = c.compte
        PageReglage(L("Compte")) {
            Section {
                if k.connecte {
                    LabeledContent(k.s?.email ?? L("Compte Thanks Bob"), value: L("Connecté"))
                    RangBoutons(L("Mot de passe"), L("Pour vous connecter sans attendre de mail")) { Button(L("Changer")) { feuille = .mdp } }
                    RangBoutons(L("Double authentification"), k.s?.deux == true ? L("Activée") : L("Un code de votre téléphone en plus à chaque connexion")) { Button(L("Ouvrir")) { feuille = .deux } }
                    RangBoutons(L("Synchronisation"), k.copie == nil ? L("Votre mémoire sur tous vos appareils") : k.erreur.isEmpty ? L("Activée") : L("En attente")) { Button(L("Ouvrir")) { feuille = .sync } }
                    if !k.ailleurs.isEmpty { RangBoutons(L("Discussions de vos autres appareils"), L("\(String(k.ailleurs.count)) à lire et à reprendre ici")) { Button(L("Voir")) { feuille = .ailleurs } } }
                } else { RangBoutons(L("Se connecter"), L("Gratuit, avec votre adresse mail")) { Button(L("Se connecter")) { k.connecter = true } } }
            } footer: { if !k.connecte { Text(L("Working Bob marche sans compte. Il sert à retrouver votre mémoire et vos réglages sur vos autres appareils.")) } }
            Section { TextField(L("Prénom"), text: Binding { c.aise.prenom ?? "" } set: { c.aise.prenom = $0.isEmpty ? nil : String($0.prefix(20)) }) }
            if k.connecte {
                Section {
                    Button(L("Se déconnecter")) { Task { await k.sortir(); c.annonce = L("Vous êtes déconnecté") } }
                    Button(L("Supprimer mon compte"), role: .destructive) {
                        c.demander(L("Supprimer votre compte ?"), (k.copie != nil ? L("La copie en ligne est effacée.") + " " : "") + L("Vos discussions restent sur cet appareil."), oui: L("Supprimer"), danger: true) { oui in guard oui else { return }; Task { do { try await k.supprimer(); c.annonce = L("Compte supprimé") } catch { c.annonce = L("Le compte n’a pas pu être supprimé. Réessayez.") } } }
                    }
                }
            }
        }
        .sheet(isPresented: Binding { k.connecter } set: { k.connecter = $0 }) { ConnexionVue() }
        .sheet(item: $feuille) { q in switch q { case .mdp: MotDePasseVue(); case .deux: DeuxVue(); case .sync: SynchroVue(); case .ailleurs: AilleursVue() } }
    }
}
private struct Entree: View {
    let t: String; @Binding var v: String; var secret = false
    init(_ t: String, _ v: Binding<String>, secret: Bool = false) { self.t = t; _v = v; self.secret = secret }
    var body: some View { VStack(alignment: .leading, spacing: 4) { Text(t).bold(); Group { if secret { SecureField("", text: $v) } else { TextField("", text: $v) } }.textFieldStyle(.plain).padding(.horizontal, 10).frame(height: 32).cadre(Palette.champ, coins: 8).accessibilityLabel(t) } }
}
private struct Rouge: View { let t: String?; init(_ t: String?) { self.t = t }; var body: some View { if let t { Text(t).foregroundStyle(Palette.rouge).fixedSize(horizontal: false, vertical: true) } } }

struct ConnexionVue: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    enum Pas { case mail, code, motdepasse, deux }
    @State private var pas = Pas.mail
    @State private var mail = ""
    @State private var v = ""
    @State private var panne: String?
    @State private var attend = false
    private func code(_ e: Error) -> (String, String) { let p = e as? Atelier.Panne; return (p?.code ?? "", p?.dit ?? "") }
    private func fini() { if c.compte.s?.attend == true { pas = .deux; v = ""; return }; c.annonce = L("Vous êtes connecté"); Task { await c.compte.echanger() }; fermer() }
    private func faire(_ f: @escaping () async throws -> Void, _ non: @escaping (Error) -> String) { attend = true; panne = nil; Task { do { try await f() } catch { panne = non(error) }; attend = false } }
    private func envoyer() {
        let m = mail.trimmingCharacters(in: .whitespaces); guard m.range(of: #"^\S+@\S+\.\S+$"#, options: .regularExpression) != nil else { panne = L("Vérifiez l’adresse."); return }; mail = m
        faire({ try await c.compte.envoyerCode(m); pas = .code; v = "" }) { code($0).0 == "429" ? L("Attendez une minute avant de redemander un code.") : L("Le code n’a pas pu être envoyé. Réessayez.") }
    }
    private func valider() {
        let k = v.filter { !$0.isWhitespace }
        switch pas {
        case .mail: envoyer()
        case .code: faire({ try await c.compte.parCode(mail, k); fini() }) { code($0).1 == "user_banned" ? L("Ce compte est bloqué.") : L("Ce code n’est pas bon ou a expiré.") }
        case .motdepasse: faire({ try await c.compte.parMotDePasse(mail.trimmingCharacters(in: .whitespaces), v); fini() }) { e in let (n, d) = code(e); return d == "user_banned" ? L("Ce compte est bloqué.") : n == "429" ? L("Trop d’essais. Attendez quelques minutes.") : n.hasPrefix("4") ? L("L’adresse ou le mot de passe n’est pas bon.") : L("La connexion n’a pas abouti. Réessayez.") }
        case .deux: guard k.count == 6 else { panne = L("Le code a 6 chiffres."); return }; faire({ if let i = try await c.compte.facteur() { try await c.compte.validerFacteur(i, k) }; fini() }) { code($0).0.hasPrefix("4") ? L("Ce code n’est pas bon. Attendez le suivant et réessayez.") : L("La vérification n’a pas abouti. Réessayez.") }
        }
    }
    var body: some View {
        Feuille(pas == .code ? L("Code reçu par mail") : pas == .deux ? L("Double authentification") : L("Se connecter"), large: 440) {
            switch pas {
            case .mail:
                ForEach(c.compte.fournisseurs, id: \.id) { x in Button(L("Continuer avec \(x.nom)")) { faire({ try await c.compte.avec(x.id); fini() }) { ($0 as? ASWebAuthenticationSessionError)?.code == .canceledLogin ? L("La connexion a été annulée.") : L("La connexion n’a pas abouti. Réessayez.") } }.buttonStyle(Second()).frame(maxWidth: .infinity) }
                Text((c.compte.fournisseurs.isEmpty ? L("Vous recevrez un code par mail.") : L("Ou recevez un code par mail.")) + " " + L("Pas encore de compte ? Il se crée tout seul.")).foregroundStyle(Palette.doux)
                Entree(L("Adresse mail"), $mail).onSubmit(envoyer)
                Button(L("J’ai un mot de passe")) { pas = .motdepasse; v = ""; panne = nil }.buttonStyle(.link)
            case .code: Text(L("Envoyé à \(mail).")).foregroundStyle(Palette.doux); Entree(L("Code"), $v).onSubmit(valider)
            case .motdepasse: Entree(L("Adresse mail"), $mail); Entree(L("Mot de passe"), $v, secret: true).onSubmit(valider); Button(L("Pas de mot de passe, ou oublié ? Recevez un code")) { pas = .mail; v = ""; panne = nil }.buttonStyle(.link)
            case .deux: Text(L("Entrez le code à 6 chiffres de votre application d’authentification.")).foregroundStyle(Palette.doux); Entree(L("Code à 6 chiffres"), $v).onSubmit(valider); Button(L("Utiliser un autre compte")) { Task { await c.compte.sortir(); pas = .mail; v = "" } }.buttonStyle(.link)
            }
            Rouge(panne)
        } bas: {
            Button(L("Annuler")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            Button(attend ? L("Un instant…") : pas == .mail ? L("Recevoir le code") : L("Se connecter"), action: valider).buttonStyle(Premier()).disabled(attend)
        }
        .task { if c.compte.s?.attend == true { pas = .deux }; await c.compte.reglages() }
    }
}
private struct MotDePasseVue: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    @State private var a = ""
    @State private var b = ""
    @State private var code = ""
    @State private var demande = false
    @State private var panne: String?
    @State private var attend = false
    var body: some View {
        Feuille(L("Mot de passe"), large: 440) {
            Text(L("Pour vous connecter sans attendre de mail. Le code par mail marche toujours.")).foregroundStyle(Palette.doux)
            Entree(L("Nouveau mot de passe"), $a, secret: true); Text(L("Dix caractères au moins. Une phrase de quelques mots est facile à retenir et difficile à deviner.")).font(.callout).foregroundStyle(Palette.doux)
            Entree(L("Encore une fois"), $b, secret: true); if demande { Entree(L("Code reçu par mail"), $code) }; Rouge(panne)
        } bas: { Button(L("Annuler")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction); Button(attend ? L("Enregistrement…") : L("Enregistrer"), action: garder).buttonStyle(Premier()).disabled(attend) }
    }
    private func garder() {
        if a.count < 10 { panne = L("Il faut dix caractères au moins."); return }; if a != b { panne = L("Les deux mots de passe ne sont pas les mêmes."); return }; attend = true; panne = nil
        Task { defer { attend = false }
            do { try await c.compte.motDePasse(a, code.filter { !$0.isWhitespace }); c.annonce = L("Mot de passe enregistré"); fermer() } catch {
                let d = (error as? Atelier.Panne)?.dit ?? ""
                if d == "reauthentication_needed" { do { try await c.compte.codeMotDePasse(); demande = true; panne = L("Votre connexion est ancienne : un code vient de partir par mail. Entrez-le pour finir.") } catch { panne = L("Le code n’a pas pu être envoyé. Réessayez.") }; return }
                panne = d.contains("reauthentication") || d.contains("nonce") ? L("Ce code n’est pas bon ou a expiré.") : d == "weak_password" ? L("Ce mot de passe est trop facile à deviner. Choisissez-en un autre.") : d == "same_password" ? L("C’est déjà votre mot de passe.") : L("Le mot de passe n’a pas pu être enregistré. Réessayez.")
            }
        }
    }
}
private struct DeuxVue: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    @State private var la: String?
    @State private var neuf: (id: String, uri: String, secret: String)?
    @State private var v = ""
    @State private var panne: String?
    @State private var attend = true
    private func image(_ t: String) -> NSImage? { let f = CIFilter.qrCodeGenerator(); f.message = Data(t.utf8); guard let i = f.outputImage?.transformed(by: .init(scaleX: 8, y: 8)), let g = CIContext().createCGImage(i, from: i.extent) else { return nil }; return NSImage(cgImage: g, size: .init(width: 190, height: 190)) }
    private func faire(_ non: String, _ f: @escaping () async throws -> Void) { attend = true; panne = nil; Task { do { try await f() } catch { panne = non }; attend = false } }
    var body: some View {
        Feuille(L("Double authentification"), large: 460) {
            if let n = neuf {
                Text(L("Scannez cette image avec une application d’authentification (Google Authenticator, 1Password, Mots de passe d’Apple…), puis entrez le code qu’elle affiche.")).foregroundStyle(Palette.doux)
                if let i = image(n.uri) { Image(nsImage: i).interpolation(.none).padding(10).background(.white, in: .rect(cornerRadius: 10)).frame(maxWidth: .infinity).accessibilityLabel(L("Image à scanner")) }
                Text(L("Sans appareil photo, tapez cette clé. Gardez-la aussi en lieu sûr : elle remet le code sur un nouveau téléphone.")).font(.callout).foregroundStyle(Palette.doux)
                HStack { Text(verbatim: n.secret).font(.callout.monospaced()).textSelection(.enabled); Button(L("Copier")) { PortailMac.copier(n.secret); c.annonce = L("Clé copiée") }.buttonStyle(Second()) }
                Entree(L("Code à 6 chiffres"), $v)
            } else if attend, la == nil { Text(L("Je vérifie…")).foregroundStyle(Palette.doux) }
            else { Text(la != nil ? L("Activée. À chaque connexion, un code de votre application d’authentification est demandé en plus.") : L("Un code à 6 chiffres, donné par une application de votre téléphone, est demandé en plus à chaque connexion. Même avec votre mot de passe ou votre boîte mail, personne d’autre n’entre.")).foregroundStyle(Palette.doux) }
            Rouge(panne)
        } bas: {
            Button(L("Fermer")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            if let i = la { Button(L("Désactiver")) { c.demander(L("Désactiver la double authentification ?"), L("Votre compte sera protégé seulement par votre boîte mail et votre mot de passe."), oui: L("Désactiver"), danger: true) { oui in guard oui else { return }; faire(L("La double authentification n’a pas pu être désactivée. Réessayez.")) { try await c.compte.retirerFacteur(i); c.annonce = L("Double authentification désactivée"); fermer() } } }.buttonStyle(Second()).disabled(attend) }
            else if let n = neuf { Button(L("Activer")) { let k = v.filter(\.isNumber); guard k.count == 6 else { panne = L("Le code a 6 chiffres."); return }; faire(L("Ce code n’est pas bon. Attendez le suivant et réessayez.")) { try await c.compte.validerFacteur(n.id, k); c.annonce = L("Double authentification activée"); fermer() } }.buttonStyle(Premier()).disabled(attend) }
            else { Button(L("Activer")) { faire(L("L’activation n’a pas pu commencer. Réessayez.")) { neuf = try await c.compte.ajouterFacteur() } }.buttonStyle(Premier()).disabled(attend) }
        }
        .task { do { la = try await c.compte.facteur() } catch { panne = L("La vérification n’a pas abouti. Réessayez.") }; attend = false }
    }
}
private struct SynchroVue: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    enum Pas { case debut, neuf(String), code, perdu }
    @State private var pas = Pas.debut
    @State private var v = ""
    @State private var panne: String?
    @State private var attend = false
    private func faire(_ non: String, _ f: @escaping () async throws -> Void) { attend = true; panne = nil; Task { do { try await f() } catch { panne = non }; attend = false } }
    private func partir(_ k: String) { faire(L("La synchronisation n’a pas pu démarrer. Réessayez.")) { if try await c.compte.activer(k) { c.annonce = c.compte.erreur.isEmpty ? L("Vos appareils sont synchronisés") : L("La synchronisation reprendra dès que possible."); fermer() } else { pas = .code; panne = L("Ce n’est pas le bon code.") } } }
    private func montre(_ k: String) -> some View { Text(verbatim: k).font(.wb(size: 19, weight: .semibold).monospaced()).textSelection(.enabled).frame(maxWidth: .infinity).padding(12).cadre(Palette.champ, coins: 10) }
    private func copier(_ k: String) -> some View { Button(L("Copier le code")) { PortailMac.copier(k); c.annonce = L("Code copié") }.buttonStyle(Second()) }
    var body: some View {
        let k = c.compte
        Feuille(L("Synchronisation"), large: 500) {
            if let x = k.copie, !attend { Text(k.dit); Text(L("Votre code, pour vos autres appareils :")).foregroundStyle(Palette.doux); montre(x.code); copier(x.code)
                if let l = c.donnees.nonSuivis, !l.isEmpty { Text(L("Classeurs qui ne viennent pas sur cet appareil :")).foregroundStyle(Palette.doux); ForEach(l) { y in Button(L("Suivre à nouveau \(y.nom)")) { c.donnees.nonSuivis?.removeAll { $0.id == y.id }; Task { await k.echanger() } }.buttonStyle(Second()) } }
            }
            else {
                switch pas {
                case .debut: Text(L("Retrouvez vos souvenirs, vos discussions et vos réglages sur vos autres appareils. Tout est chiffré avec un code que vous seul connaissez.")); Text(L("Une discussion sur un dossier de ce Mac reste sur ce Mac. Vos IA installées, vos images et vos clés ne sont pas copiées.")).foregroundStyle(Palette.doux)
                case .neuf(let n): Text(L("Notez ce code")).bold(); Text(L("Il sera demandé sur vos autres appareils. Personne d’autre ne l’a, même pas Thanks Bob : si vous le perdez partout, la copie en ligne ne pourra plus être lue.")).foregroundStyle(Palette.doux); montre(n); copier(n)
                case .code: Text(L("Une copie existe déjà. Le code est sur votre premier appareil : Paramètres, Compte, Synchronisation.")).foregroundStyle(Palette.doux); Entree(L("Code de synchronisation"), $v); Button(L("J’ai perdu mon code")) { pas = .perdu; panne = nil }.buttonStyle(.link)
                case .perdu: Text(L("Repartir de zéro ?")).bold(); Text(L("La copie en ligne sera remplacée par celle de cet appareil. Vos autres appareils gardent leurs données et demanderont le nouveau code.")).foregroundStyle(Palette.doux)
                }
            }
            Rouge(panne)
        } bas: {
            Button(L("Fermer")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            if k.copie != nil, !attend {
                Button(L("Supprimer la copie en ligne")) { c.demander(L("Supprimer la copie en ligne ?"), L("Vos données restent sur chacun de vos appareils, mais ne passeront plus de l’un à l’autre."), oui: L("Supprimer"), danger: true) { oui in guard oui else { return }; faire(L("La copie n’a pas pu être supprimée. Réessayez.")) { try await k.vider(); k.arreter(); c.annonce = L("Copie supprimée"); fermer() } } }.buttonStyle(Second())
                Button(L("Arrêter sur cet appareil")) { k.arreter(); c.annonce = L("Synchronisation arrêtée. Vos données restent ici."); fermer() }.buttonStyle(Second())
            } else {
                switch pas {
                case .debut: Button(attend ? L("Un instant…") : L("Activer")) { faire(L("La synchronisation n’a pas pu démarrer. Réessayez.")) { pas = try await k.existe() ? .code : .neuf(Synchro.nouveauCode()) } }.buttonStyle(Premier()).disabled(attend)
                case .neuf(let n): Button(attend ? L("Un instant…") : L("C’est noté, activer")) { partir(n) }.buttonStyle(Premier()).disabled(attend)
                case .code: Button(attend ? L("Un instant…") : L("Continuer")) { if let n = Synchro.lireCode(v) { partir(n) } else { panne = L("Ce code n’est pas complet. Il a 20 lettres et chiffres.") } }.buttonStyle(Premier()).disabled(attend)
                case .perdu: Button(attend ? L("Un instant…") : L("Créer un nouveau code")) { faire(L("La copie n’a pas pu être remplacée. Réessayez.")) { try await k.vider(); pas = .neuf(Synchro.nouveauCode()) } }.buttonStyle(Premier()).disabled(attend)
                }
            }
        }
    }
}
private struct AilleursVue: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    var body: some View {
        Feuille(L("Discussions de vos autres appareils")) {
            Text(L("Ouvrir en fait une copie dans le dépôt choisi. L’original ne change pas.")).foregroundStyle(Palette.doux)
            ScrollView { VStack(spacing: 2) { ForEach(Array(c.compte.ailleurs.reversed().prefix(200).enumerated()), id: \.offset) { _, x in LigneMenu("bubble.left", c.voile(x["t"]?.string ?? "")) { fermer(); c.reprendreAilleurs(x) } } } }.frame(maxHeight: 380)
        } bas: { Button(L("Fermer")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction) }
    }
}

struct BienVue: View {
    @Environment(Chantier.self) private var c
    var body: some View {
        PageReglage(L("Bien-être")) {
            Section {
                ChoixDessine(L("Proposer une pause après"), dessin: "rgpause", [(0, L("Jamais"), "0"), (30, L("30 min"), "30"), (60, L("1 h"), "60")], Binding { c.aise.pause ?? 0 } set: { c.aise.pause = $0 == 0 ? nil : $0 })
                Toggle(isOn: Binding { c.aise.soir == true } set: { c.aise.soir = $0 ? true : nil }) { Text(L("Rappel du soir")); Text(L("À partir de 22 h")) }
            }
        }
    }
}
/// Bob propose une pause, ou rappelle qu'il est tard.
struct PauseVue: View {
    let p: Pause
    @Environment(\.dismiss) private var fermer
    var body: some View { Feuille(p.titre, large: 380) { Mascotte(geste: .salut, cote: 130).frame(maxWidth: .infinity); Text(p.dit).foregroundStyle(Palette.doux) } bas: { Button(L("Continuer")) { fermer() }.buttonStyle(Premier()).keyboardShortcut(.defaultAction) } }
}
struct Pause: Identifiable { let id = UUID(); let titre: String, dit: String }
extension Chantier {
    /// Le temps passé ne compte que quand l'application est devant.
    func veiller(_ d: Date = Date()) {
        guard NSApp.isActive else { if d.timeIntervalSince(presentVu) > 300 { presentDepuis = d }; return }
        if d.timeIntervalSince(presentVu) > 300 { presentDepuis = d }; presentVu = d; guard cours.isEmpty, question == nil, pause == nil else { return }
        if let m = aise.pause, d.timeIntervalSince(presentDepuis) >= Double(m) * 60 { presentDepuis = d; pause = Pause(titre: L("Une petite pause ?"), dit: m == 60 ? L("Vous êtes là depuis une heure.") : L("Vous êtes là depuis \(String(m)) minutes.")); return }
        let j = d.formatted(.iso8601.year().month().day()); if aise.soir == true, Calendar.current.component(.hour, from: d) >= 22, aise.soirvu != j { aise.soirvu = j; pause = Pause(titre: L("Il est tard"), dit: L("Tout sera encore là demain.")) }
    }
}
#endif
