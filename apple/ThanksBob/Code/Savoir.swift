#if os(macOS)
import AppKit
import Atelier
import AuthenticationServices
import Moteur
import Observation

// Ce que Bob sait faire de plus : chercher par le sens, lire des documentations, suivre des compétences, regarder la page, se servir de serveurs MCP.

/// Les serveurs MCP de la personne. Leurs clés restent dans le trousseau.
@MainActor @Observable
final class ServeursMac: NSObject, ASWebAuthenticationPresentationContextProviding {
    enum Etat: Equatable { case attend, pret, panne(String), connexion }
    @ObservationIgnored weak var chantier: Chantier?
    @ObservationIgnored var envoi: GitHub.Envoi = GitHub.internet
    var etats: [UUID: Etat] = [:]
    var outils: [UUID: [OutilMCP]] = [:]
    @ObservationIgnored private var distants: [UUID: McpDistant] = [:]
    @ObservationIgnored private var page: ASWebAuthenticationSession?
    /// Les services que la plupart des gens utilisent.
    static let connus: [(nom: String, dit: String, url: String)] = [("Notion", L("Pages et notes"), "https://mcp.notion.com/mcp"), ("Linear", L("Suivi de projets"), "https://mcp.linear.app/mcp"), ("ClickUp", L("Tâches et projets"), "https://mcp.clickup.com/mcp"), ("Fireflies", L("Comptes rendus de réunion"), "https://api.fireflies.ai/mcp"), ("Wix", L("Votre site Internet"), "https://mcp.wix.com/mcp"), ("PayPal", L("Factures et paiements"), "https://mcp.paypal.com/mcp"), ("Hugging Face", L("Modèles et outils d’IA"), "https://huggingface.co/mcp?login")]
    var liste: [ServeurMCP] { chantier?.donnees.mcp ?? [] }
    private static func compte(_ s: ServeurMCP, _ quoi: String) -> String { "mcp-\(s.id.uuidString)-\(quoi)" }
    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor { NSApp.keyWindow ?? NSApp.windows.first ?? ASPresentationAnchor() }

    func ajouter(_ s: ServeurMCP, cle: String?) {
        guard let c = chantier else { return }
        let suite = { [self] in
            // Les variables sont souvent des clés : elles vont dans le trousseau, jamais dans la sauvegarde.
            if let e = s.env, let d = try? JSONEncoder().encode(e) { Trousseau.poser(Self.compte(s, "env"), String(decoding: d, as: UTF8.self)) }
            if let cle { Trousseau.poser(Self.compte(s, "cle"), cle) }
            var x = s; x.env = nil; c.donnees.mcp = liste + [x]; Task { await ouvrir(x) }
        }
        guard let k = s.commande else { return suite() }
        c.demander(L("Lancer ce serveur MCP sur votre Mac ?"), k + "\n\n" + L("Ce programme aura les mêmes droits que vous. Acceptez seulement si vous connaissez son auteur. Il se relancera quand Bob en aura besoin."), oui: L("Lancer")) { if $0 { suite() } }
    }
    func retirer(_ s: ServeurMCP) {
        chantier?.donnees.mcp = liste.filter { $0.id != s.id }; for q in ["env", "cle", "acces"] { Trousseau.poser(Self.compte(s, q), nil) }
        etats[s.id] = nil; outils[s.id] = nil; distants[s.id] = nil; if s.commande != nil { Liaison.commune.dire(.mcpFermer(s.id.uuidString)) }
    }
    func changer(_ s: ServeurMCP, _ f: (inout ServeurMCP) -> Void) { if let i = chantier?.donnees.mcp?.firstIndex(where: { $0.id == s.id }) { f(&chantier!.donnees.mcp![i]) } }
    func demander(_ s: ServeurMCP, _ m: String, _ p: J = [:]) async throws -> J {
        if let g = Google(s) {
            guard let a = accesGoogle(s) else { etats[s.id] = .connexion; throw Atelier.Panne("mcp", "Google asks for the agreement of the person again. The person must click “Se connecter” next to \(s.nom) in the settings, MCP page.") }
            do {
                let t = try await g.faire(p["name"]?.string ?? "", p["arguments"] ?? [:], jeton: a.jeton, envoyer: envoi) { d, n in try await Self.lireDrive(d, n) }
                return ["content": .liste([["type": "text", "text": .texte(t)]])]
            } catch let e as Atelier.Panne where e.code == "mcpcle" { etats[s.id] = .connexion; Trousseau.poser(Self.compte(s, "acces"), nil); throw Atelier.Panne("mcp", "Google asks for the agreement of the person again.") }
        }
        if let k = s.commande {
            let env = Trousseau.lire(Self.compte(s, "env")).flatMap { try? JSONDecoder().decode([String: String].self, from: Data($0.utf8)) } ?? [:]
            let r: String = try await Liaison.commune.faire(.mcp(s.id.uuidString, k, env, m, p.ecrit)); return J.lire(r) ?? .nul
        }
        guard let u = s.url.flatMap(URL.init(string:)) else { throw Atelier.Panne("mcp") }
        var cle = Trousseau.lire(Self.compte(s, "cle"))
        if let t = Trousseau.lire(Self.compte(s, "acces")), let a = try? JSONDecoder().decode(Connexion.self, from: Data(t.utf8)) {
            let b = try await a.fraiche(envoyer: envoi); if b != a { garder(s, b); distants[s.id] = nil }; cle = b.jeton
        }
        let d = distants[s.id] ?? McpDistant(u, cle: cle, envoyer: envoi); distants[s.id] = d; return try await d.demander(m, p)
    }
    func garder(_ s: ServeurMCP, _ a: Connexion) { if let d = try? JSONEncoder().encode(a) { Trousseau.poser(Self.compte(s, "acces"), String(decoding: d, as: UTF8.self)) } }
    /// L'accès à Google, s'il est encore bon : il dure une heure.
    private func accesGoogle(_ s: ServeurMCP) -> Connexion? {
        guard let t = Trousseau.lire(Self.compte(s, "acces")), let a = try? JSONDecoder().decode(Connexion.self, from: Data(t.utf8)), let f = a.fin, f > Date() else { return nil }; return a
    }
    private static func lireDrive(_ d: Data, _ n: String) async throws -> String {
        let u = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString), f = u.appending(path: n.replacingOccurrences(of: "/", with: "-")); defer { try? FileManager.default.removeItem(at: u) }
        do { try FileManager.default.createDirectory(at: u, withIntermediateDirectories: true); try d.write(to: f); return try await Document.lire(f, voit: false).texte } catch { throw Atelier.Panne("mcp", "This file format cannot be read.") }
    }
    /// Un compte Google relie Gmail, Agenda et Drive en une fois. `encore` : l'accord a expiré, seules les applications déjà là le redemandent.
    func relierGoogle(encore: Bool = false) async {
        guard let c = chantier else { return }
        let la = liste.compactMap { Google($0) }, voulues = encore ? la : Google.allCases
        do {
            let d = Google.partir(voulues, mail: encore ? UserDefaults.standard.string(forKey: "compte-google") : nil), r = try await revenir(d.page), (a, ok) = try Google.finir(r, etat: d.etat, voulues: voulues)
            for g in ok {
                let s = liste.first { Google($0) == g } ?? ServeurMCP(nom: Self.nomGoogle(g), url: g.adresse); garder(s, a); if !la.contains(g) { c.donnees.mcp = liste + [s] }; await ouvrir(s)
            }
            if let m = await Google.mail(a.jeton, ok, envoyer: envoi) { UserDefaults.standard.set(m, forKey: "compte-google") }
            c.annonce = L("Relié : \(ok.map(Self.nomGoogle).joined(separator: ", "))")
        } catch {
            if (error as? ASWebAuthenticationSessionError)?.code != .canceledLogin { c.annonce = (error as? Atelier.Panne)?.code == "googlerien" ? L("Google n’a donné accès à aucune application.") : L("La connexion n’a pas marché. Réessayez.") }
        }
    }
    static func nomGoogle(_ g: Google) -> String { switch g { case .gmail: "Gmail"; case .gagenda: L("Google Agenda"); case .gdrive: "Google Drive" } }
    /// Ouvre la page du service, puis attend le retour de la personne.
    private func revenir(_ u: URL) async throws -> URL {
        try await withCheckedThrowingContinuation { k in
            let p = ASWebAuthenticationSession(url: u, callback: .customScheme("thanksbob")) { v, e in if let v { k.resume(returning: v) } else { k.resume(throwing: e ?? CancellationError()) } }
            p.presentationContextProvider = self; page = p; p.start()
        }
    }
    func ouvrir(_ s: ServeurMCP) async {
        etats[s.id] = .attend
        if let g = Google(s) { let oui = accesGoogle(s) != nil; outils[s.id] = g.outils; etats[s.id] = oui ? .pret : .connexion; return }
        do { outils[s.id] = Mcp.outils(try await demander(s, "tools/list")); etats[s.id] = .pret }
        catch { let p = error as? Atelier.Panne; etats[s.id] = p?.code == "mcpcle" ? .connexion : .panne(p.map { $0.dit.isEmpty ? L("Ce serveur ne répond pas.") : String($0.dit.prefix(300)) } ?? L("Ce serveur ne répond pas.")) }
    }
    func toutOuvrir() async { for s in liste where etats[s.id] == nil { await ouvrir(s) } }
    /// La page du service s'ouvre ; la personne se connecte, puis revient ici.
    func connecter(_ s: ServeurMCP) async {
        if Google(s) != nil { return await relierGoogle(encore: true) }
        guard let u = s.url.flatMap(URL.init(string:)) else { return }
        do {
            let d = try await Connexion.partir(u, portee: u.host == "huggingface.co" ? "openid profile read-mcp read-repos inference-api" : nil, envoyer: envoi)
            let r = try await revenir(d.page)
            garder(s, try await Connexion.finir(d, r, envoyer: envoi)); distants[s.id] = nil; await ouvrir(s)
        } catch { if (error as? ASWebAuthenticationSessionError)?.code != .canceledLogin { chantier?.annonce = (error as? Atelier.Panne)?.code == "mcpconnexion" ? L("Ce service demande une clé : créez-la sur son site, puis collez-la ici.") : L("La connexion n’a pas marché. Réessayez.") } }
    }
    func poserCle(_ s: ServeurMCP, _ k: String) { Trousseau.poser(Self.compte(s, "cle"), k); distants[s.id] = nil; Task { await ouvrir(s) } }

    /// Les outils prêts, avec le nom que l'IA leur donne.
    var prets: [(s: ServeurMCP, o: OutilMCP, nom: String)] { liste.flatMap { s in (outils[s.id] ?? []).filter { !(s.coupes ?? []).contains($0.nom) }.map { (s, $0, Mcp.nomOutil(s.nom, $0.nom)) } } }
}

/// Un élément de la page, une image ou un texte à joindre à la prochaine demande.
struct Jointe: Equatable { var nom: String, texte: String?, image: Data? }
extension Notification.Name { static let joindre = Notification.Name("workingbob.joindre") }

/// Les images jointes aux demandes, dans des fichiers à part.
enum Images {
    static let place = URL.applicationSupportDirectory.appending(path: "images")
    /// Assez grande pour être lue par une IA, pas plus : une image coûte des tokens.
    @MainActor static func reduire(_ i: NSImage, max: CGFloat? = nil) -> Data? {
        let choix = Alerte.commune.chantier?.aise.img ?? 0; let max = max ?? CGFloat(choix > 0 ? choix : 1400)
        guard let c = i.cgImage(forProposedRect: nil, context: nil, hints: nil) else { return nil }
        let k = min(1, max / CGFloat(Swift.max(c.width, c.height))), l = Int(CGFloat(c.width) * k), h = Int(CGFloat(c.height) * k); guard l > 0, h > 0 else { return nil }
        guard let x = CGContext(data: nil, width: l, height: h, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return nil }
        x.setFillColor(.white); x.fill(CGRect(x: 0, y: 0, width: l, height: h)); x.interpolationQuality = .high; x.draw(c, in: CGRect(x: 0, y: 0, width: l, height: h))
        return x.makeImage().flatMap { NSBitmapImageRep(cgImage: $0).representation(using: .jpeg, properties: [.compressionFactor: 0.8]) }
    }
    static func garder(_ d: Data) -> String? { let n = UUID().uuidString + ".jpg"; try? FileManager.default.createDirectory(at: place, withIntermediateDirectories: true); do { try d.write(to: place.appending(path: n)); return n } catch { return nil } }
    static func lire(_ n: String) -> Data? { n.contains("/") ? nil : try? Data(contentsOf: place.appending(path: n)) }
    static func jeter(_ l: [String]) { for n in l where !n.contains("/") { try? FileManager.default.removeItem(at: place.appending(path: n)) } }
}

extension Chantier {
    // MARK: Une question courte, hors d'une discussion

    /// L'IA la moins chère parmi celles qui sont branchées, sinon celle du Mac.
    var petite: IA? {
        ia(donnees.petite) ?? ias.filter { $0.api != nil }.min { a, b in (Prix.de(a.api!)?.recus ?? 1e9) < (Prix.de(b.api!)?.recus ?? 1e9) } ?? ias.first { $0.abo == nil }
    }
    func courte(_ x: IA, _ s: String, _ t: String, max: Int, effort: Effort = .low) async throws -> String {
        if let y = try enLigne(x), let api = x.api {
            guard x.serveur || reste else { throw RefusIA(statut: 0, dit: "budget") }
            let qui = self, gratuit = x.serveur, nom = x.id
            return try await y.repondre(api, systeme: s, messages: [(true, t)], max: max, effort: effort, texte: { _ in }, mesure: { a, u, e in Self.surPrincipal { _ = qui.donnees.journal.noter(gratuit ? nom : a, u, gratuit: gratuit, estime: e) } }, permis: { Self.surPrincipal { gratuit || qui.reste } })
        }
        guard let m = Modele.trouver(x.id), !cours.values.contains(where: \.surMac) else { throw CancellationError() }
        var r = ""; for try await d in Moteur.commun.repondre(fichier: m.place, gabarit: m.gabarit, consigne: s, echanges: [Echange(deMoi: true, texte: t)], taille: x.lecture, max: min(max, 3000)) { r = d }; return r
    }

    // MARK: L'éditeur

    /// La suite proposée au curseur. Rien si la personne ne l'a pas demandée ou si le fichier peut contenir un secret.
    func suite(_ p: String, _ texte: String, _ pos: Int) async -> String? {
        guard !Depot.secret(p), texte.utf16.count < 400_000, let x = ia(aise.tabia) ?? petite else { return nil }
        let f = Proposer.fenetre(texte, pos), (s, t) = Proposer.suite(p, texte, pos, f)
        return (try? await courte(x, s, t, max: 1200)).flatMap { Proposer.ajout($0, texte, pos, f) }
    }
    /// Modifie le passage choisi, sur place. Rien n'est changé avant l'accord de la personne.
    func retoucher() async {
        guard let k = retouche, !k.consigne.trimmingCharacters(in: .whitespaces).isEmpty, let t = textes[k.p]?.h, let x = ia.flatMap({ $0.abo == nil ? $0 : nil }) ?? petite else { return }
        guard !Depot.secret(k.p) else { annonce = L("Ce fichier peut contenir un mot de passe : il n’est jamais montré à une IA."); return }
        retouche?.attend = true; retouche?.apres = nil; defer { retouche?.attend = false }
        let (s, d) = Proposer.place(k.p, t, k.r, k.consigne)
        do {
            guard let n = Proposer.code(try await courte(x, s, d, max: 12000, effort: .medium)) else { annonce = L("L’IA n’a pas rendu de code. Réessayez."); return }
            if retouche?.p == k.p, retouche?.r == k.r { retouche?.apres = n }
        } catch { annonce = x.chez != nil || x.serveur ? dire(error, x) : L("L’IA n’a pas rendu de code. Réessayez.") }
    }
    func garderRetouche() {
        guard let k = retouche, let n = k.apres, let t = textes[k.p]?.h as NSString?, k.r.upperBound <= t.length, t.substring(with: k.r) == k.avant else { retouche = nil; annonce = L("Le texte a changé entre-temps. Redemandez."); return }
        textes[k.p]?.h = t.replacingCharacters(in: k.r, with: n); retouche = nil
    }
    /// Lit les erreurs écrites par une commande : elles se soulignent dans l'éditeur.
    func lireFautes(_ k: Commande) {
        let l = Proposer.erreurs(k.texte, Set(fichiers.map(\.p))); fautes = fautes.filter { $0.key != k.ligne }; if !l.isEmpty { fautes[k.ligne] = l }
        // Bob vient de corriger cette commande : elle a été relancée pour vérifier.
        guard let v = verifie, v.ligne == k.ligne, k.fin != nil else { return }
        if k.fin == 0 { verifie = nil; annonce = L("La commande passe maintenant.") } else if v.n >= 3 { verifie = nil; annonce = L("La commande échoue encore. Regardez avec Bob ce qui bloque.") }
        else if v.n > 0 { envoyer(L("La commande échoue encore après votre correction. Cherchez une autre cause.") + "\n\n\(k.ligne)\n\n```\n\(k.texte.suffix(2500))\n```", dans: v.fil) }
    }
    /// Bob corrige une commande qui échoue. Une fois sa correction écrite, la commande est relancée, trois fois au plus.
    func reparer(_ k: Commande) {
        guard let f = fil, !occupe(f.id) else { annonce = L("Attendez la fin de la réponse."); return }
        verifie = (k.ligne, f.id, 0); envoyer(L("Cette commande échoue. Trouve pourquoi et corrige :") + "\n\n\(k.ligne)\n\n```\n\(k.texte.suffix(4000))\n```")
    }
    func verifier(_ f: Fil) {
        guard let v = verifie, v.fil == f.id, let p = donnees.projets.first(where: { $0.id == f.projet }), let d = p.dossier else { return }
        verifie = (v.ligne, v.fil, v.n + 1); annonce = L("Bob a corrigé. Je relance la commande pour vérifier…"); Task { _ = try? await lancer(v.ligne, dossier: d) }
    }
    func corriger(_ x: Proposer.Faute) { envoyer(L("Corrigez cette erreur dans \(x.p), ligne \(String(x.l)) :") + "\n\n" + x.t) }

    // MARK: Règles, compétences, documentations

    /// Les règles de la personne, puis celles que chaque dépôt écrit pour les IA.
    func regles(_ f: Fil) async -> String {
        var t = (donnees.regles ?? "").trimmingCharacters(in: .whitespacesAndNewlines); if !t.isEmpty { t = "\n\n" + L("Règles de la personne :") + "\n" + String(t.prefix(8000)) }
        if aise.sansregles != true { for (pre, p) in lieux(f) {
            let l: [Lecture] = (try? await Liaison.commune.faire(.lire(p.chemin, ["AGENTS.md", "CLAUDE.md", ".cursorrules"]))) ?? []
            if let h = l.compactMap(\.h).first(where: { !$0.isEmpty }) { t += "\n\n" + L("Règles écrites dans le dépôt \(p.nom)\(pre.isEmpty ? "" : " (\(pre))") :") + "\n" + String(h.prefix(16000)) }
        } }
        return t
    }
    /// Les outils ajoutés à ceux des fichiers.
    func outilsPlus(_ f: Fil, _ x: IA, _ skills: [Skill]) -> [OutilIA] {
        var l = aise.sansindex == true ? [] : [OutilIA(nom: "chercher_sens", dit: "Find the passages of the project that do something, described in plain words, when the exact name is unknown. Returns path:lines and the code.", valeurs: [("question", "string", "What the code does.")], voulues: ["question"])]
        l += outilFichiers(f)
        let docs = Savoir.docs(donnees.docs ?? "")
        if !docs.isEmpty { l.append(OutilIA(nom: "documentation", dit: "Read the documentation chosen by the person: \(docs.map(\.nom).joined(separator: ", ")). Returns the closest extracts.", valeurs: [("nom", "string", "Name from the list."), ("question", "string", "What to look for.")], voulues: ["nom", "question"])) }
        if !skills.isEmpty { l.append(OutilIA(nom: "competence", dit: "Read a skill from the list before doing the task it covers, or one of the files that come with it.\n" + skills.map { "- \($0.nom): \($0.dit.prefix(300))" }.joined(separator: "\n"), valeurs: [("nom", "string", "Its name."), ("fichier", "string", "Only to read one of its files: the name of that file.")], voulues: ["nom"])) }
        // Celle qui prépare un message lit, et rien d'autre.
        if prepas[f.id] != nil { return l }
        if aise.navia == true, f.mode ?? .agent == .agent, page == .fil(f.id) { l += Navigateur.outils } else if !navigateur.adresse.isEmpty, page == .fil(f.id) { l.append(OutilIA(nom: "regarder_page", dit: "See the page open in the browser of the app: its text, its console errors" + (x.chez?.voit == true ? ", and a picture." : "."), valeurs: [], voulues: [])) }
        if aise.appia == true, f.mode ?? .agent == .agent { l += AppareilsMac.outils }
        for y in serveurs.prets.filter({ sert($0.s, f) }).prefix(80) { l.append(OutilIA(nom: y.nom, dit: "[\(y.s.nom)] " + y.o.dit, schema: J.lire(y.o.schema) ?? ["type": "object", "properties": [:]])) }
        return l
    }
    /// Le résultat d'un de ces outils, ou rien si ce n'en est pas un.
    func outilPlus(_ f: Fil, _ n: String, _ a: J, note: @escaping @Sendable (Etape) -> Void) async throws -> String? {
        switch n {
        case "chercher_sens":
            let q = a["question"]?.string ?? ""; note(Etape(.cherche, q)); return try await passages(f, q)
        case "classeur_fichier": note(Etape(.lu, a["nom"]?.string ?? "")); return try lireFichier(f, a)
        case "documentation":
            guard let d = Savoir.docs(donnees.docs ?? "").first(where: { $0.nom == a["nom"]?.string }) else { throw Atelier.Panne("No documentation has this name.") }
            note(Etape(.lu, d.nom)); return try await lireDoc(d, a["question"]?.string ?? "")
        case "competence":
            let nom = a["nom"]?.string ?? "", g = a["fichier"]?.string ?? ""; note(Etape(.lu, nom + (g.isEmpty ? "" : " · " + g))); return try await lireSkill(f, nom, g)
        case "page_ouvrir", "page_lire", "page_cliquer", "page_ecrire", "page_photo":
            guard aise.navia == true, page == .fil(f.id) else { throw Atelier.Panne("The person is not looking at this conversation. The browser is not available.") }
            note(Etape(.lu, a["adresse"]?.string ?? navigateur.adresse)); return try await navigateur.agir(n, a, f.id)
        case "appareil_lire", "appareil_geste": guard prepas[f.id] == nil else { return nil }; note(Etape(.lu, L("Téléphone"))); return try await appareils.agir(n, a, f.id)
        case "regarder_page": note(Etape(.lu, navigateur.adresse)); return await navigateur.montrer()
        default:
            guard prepas[f.id] == nil, let y = serveurs.prets.first(where: { $0.nom == n && sert($0.s, f) }) else { return nil }
            note(Etape(.lance, "\(y.s.nom) : \(y.o.nom)"))
            // Google : lire ne change rien. Un mail ou un rendez-vous attend toujours l'accord, avec son texte entier.
            if Google(y.s) != nil { if y.o.lecture != true { guard await demander(L("Laisser Bob utiliser \(y.s.nom) ?"), Self.dictee(a), oui: L("Autoriser"), fil: f.id, carte: true) else { return "The person refused. Do not ask again." } } }
            else if y.s.libre != true, y.o.lecture != true { guard await demander(L("Laisser Bob utiliser \(y.s.nom) ?"), "\(y.o.nom)\n\n\(a.ecrit.prefix(3000))", oui: L("Autoriser"), fil: f.id, carte: true) else { return "The person refused. Do not ask again." } }
            return try Mcp.texte(try await serveurs.demander(y.s, "tools/call", ["name": .texte(y.o.nom), "arguments": a]))
        }
    }
    /// Un mail ou un rendez-vous, tel que la personne le relit avant d'accepter.
    static func dictee(_ a: J) -> String {
        let n = ["destinataire": L("À"), "objet": L("Objet"), "texte": L("Texte"), "titre": L("Titre"), "debut": L("Début"), "fin": L("Fin"), "lieu": L("Lieu")]
        return ["destinataire", "objet", "titre", "debut", "fin", "lieu", "texte"].compactMap { k in a[k]?.string.flatMap { $0.isEmpty ? nil : "\(n[k] ?? k) : \($0)" } }.joined(separator: "\n")
    }
    /// La recherche par le sens, pour la personne : le fichier, sa ligne et le début du passage.
    func chercherSens(_ q: String) async -> [(p: String, l: Int, t: String)] {
        guard let f = fil ?? projet.map({ Fil(projet: $0.id) }), let r = try? await passages(f, q) else { return [] }
        return r.components(separatedBy: "\n\n--- ").compactMap { b in
            let l = b.split(separator: "\n", maxSplits: 1).map(String.init); guard l.count == 2, let i = l[0].lastIndex(of: ":") else { return nil }
            let p = String(l[0][..<i]).replacingOccurrences(of: "--- ", with: ""); return (p, Int(l[0][l[0].index(after: i)...].split(separator: "-").first ?? "") ?? 1, String(l[1].prefix(300)))
        }
    }
    /// L'index se met à jour tout seul : seuls les fichiers changés sont relus.
    private func passages(_ f: Fil, _ q: String) async throws -> String {
        var r: [String] = []
        for (pre, p) in lieux(f) {
            let x = index[p.chemin] ?? Indexe(); index[p.chemin] = x
            let l: Liste = try await Liaison.commune.faire(.liste(p.chemin)), lisibles = Depot.lisibles(l.l).filter { $0.t < 200_000 }, utiles = p.loin == nil ? lisibles.prefix(4000).map(\.p) : Nuage.borner(lisibles), connus = x.connus
            for m in Set(connus.keys).subtracting(utiles) { x.retirer(m) }
            for i in stride(from: 0, to: utiles.count, by: 80) {
                try Task.checkCancellation(); let lot = Array(utiles[i..<min(utiles.count, i + 80)]), t: [Lecture] = try await Liaison.commune.faire(.lire(p.chemin, lot))
                await Task.detached { for (n, y) in zip(lot, t) { if let h = y.h { let k = y.s ?? Machine.empreinte(h); if connus[n] != k { x.poser(n, h, marque: k) } } else { x.retirer(n) } } }.value
            }
            let vus = x.chercher(q), t: [Lecture] = try await Liaison.commune.faire(.lire(p.chemin, vus.map(\.p)))
            for (v, y) in zip(vus, t) { if let h = y.h { let g = h.components(separatedBy: "\n"); if v.a <= g.count { r.append("--- \(pre)\(v.p):\(v.a)-\(v.b)\n" + g[(v.a - 1)..<min(g.count, v.b)].joined(separator: "\n")) } } }
        }
        return r.isEmpty ? "(nothing found)" : String(r.joined(separator: "\n\n").prefix(40000))
    }
    /// La page choisie par la personne et quelques pages rangées dessous. Jamais une adresse de la maison.
    private func lireDoc(_ d: Savoir.Doc, _ q: String) async throws -> String {
        guard let u = URL(string: d.url), u.scheme == "https", let h = u.host, h.contains("."), !R_.adresse(h) else { throw Atelier.Panne("This address is not possible.") }
        let c = URLSessionConfiguration.ephemeral; c.httpShouldSetCookies = false; c.timeoutIntervalForRequest = 15; let s = URLSession(configuration: c); defer { s.invalidateAndCancel() }
        func lire(_ x: URL) async -> String? { guard let (o, r) = try? await s.data(from: x), (r as? HTTPURLResponse)?.statusCode == 200, r.url?.host == h, o.count < 3_000_000 else { return nil }; return String(decoding: o, as: UTF8.self) }
        if docsLues[d.url] == nil || Date().timeIntervalSince(docsLues[d.url]!.le) > 3600 {
            guard let premiere = await lire(u) else { throw Atelier.Panne("This page does not answer.") }
            let base = u.path.hasSuffix("/") ? u.path : (u.path as NSString).deletingLastPathComponent; var l: [String] = []
            for m in R_.liens(premiere) { if let v = URL(string: m, relativeTo: u)?.absoluteURL, v.host == h, v.scheme == "https", v.path.hasPrefix(base), v.path != u.path, !l.contains(where: { URL(string: $0)?.path == v.path }) { l.append(v.absoluteString) } }
            var pages = [(d.url, Savoir.page(premiere))]
            await withTaskGroup(of: (String, String)?.self) { g in for v in l.prefix(24) { g.addTask { if let u = URL(string: v), let t = await lire(u) { return (v, Savoir.page(t)) }; return nil } }; for await z in g { if let z { pages.append(z) } } }
            let x = Indexe(); for (a, t) in pages { x.poser(a, t, marque: "") }; docsLues[d.url] = (Date(), Dictionary(pages) { a, _ in a }, x)
        }
        guard let k = docsLues[d.url] else { return "" }; var r = ""
        for v in k.index.chercher(q, max: 8) { let g = (k.pages[v.p] ?? "").components(separatedBy: "\n"); if v.a <= g.count { r += "--- \(v.p)\n" + g[(v.a - 1)..<min(g.count, v.b)].joined(separator: "\n") + "\n\n" } }
        return r.isEmpty ? String((k.pages[d.url] ?? "").prefix(8000)) : String(r.prefix(16000))
    }

    // MARK: Demandes programmées

    /// Regarde toutes les trente secondes si une demande doit partir. L'application doit être ouverte.
    func surveiller() async {
        while !Task.isCancelled { partir(); entretenir(); try? await Task.sleep(for: souffle) }
    }
    /// Un agent lancé tout de suite, sans changer son prochain départ.
    func lancerTache(_ t: Tache) { guard !ias.isEmpty else { relier = .anthropic; return }; passage(t) { self.aller($0) } }
    /// Un passage : sa discussion se range avec l'agent, dans un worktree neuf s'il l'a demandé.
    private func passage(_ t: Tache, vers: @escaping (UUID) -> Void = { _ in }) {
        guard let p = projet(t.projet), !ias.isEmpty else { return }
        if t.copie == true, p.sans != true, p.loin == nil, p.copieDe == nil { Task { let r = await copies(t.titre, [p], base: nil); if let q = r.l[p.id].flatMap({ adopter($0) }) { partir(t, dans: q, vers) } else { annonce = L("« \(t.titre) » n’a pas pu créer son worktree.") } }; return }
        partir(t, dans: p.id, vers)
    }
    private func partir(_ t: Tache, dans p: UUID, _ vers: (UUID) -> Void) {
        var f = Fil(projet: p); f.tache = t.id; f.classeur = classeur(t.classeur)?.id; f.nom = t.titre; f.cree = Date(); f.modele = classeur(t.classeur)?.ia; donnees.fils.append(f); envoyer(t.demande, dans: f.id); annonce = L("Agent lancé : \(t.titre)"); vers(f.id)
    }
    func partir(_ d: Date = Date()) { for i in (donnees.taches ?? []).indices where donnees.taches![i].due(d) { let t = donnees.taches![i]; donnees.taches![i].partie(d); passage(t) } }

    // MARK: Reprendre un autre outil

    func chercherReprises() async { do { reprises = try await Liaison.commune.faire(.reprises) } catch { dire(error) } }
    func reprendre(_ d: Reprises.Discussion) async {
        do {
            let l: [Reprises.Message] = try await Liaison.commune.faire(.reprise(d.fichier)); await ouvrir(dossier: d.dossier)
            guard let p = projet ?? donnees.projets.last, p.chemin == d.dossier || (p.chemin as NSString).lastPathComponent == (d.dossier as NSString).lastPathComponent else { return }
            nouveau(p.id); if let f = fil { changer(f.id) { $0.messages = l.map { var m = MessageCode(deMoi: $0.deMoi, texte: $0.texte); if !$0.deMoi { m.modele = d.source }; return m } } }
        } catch { dire(error) }
    }
}
/// Petites lectures de texte.
enum R_ {
    static func adresse(_ h: String) -> Bool { h.range(of: #"^[\d.]+$|^\[|:|\.(local|internal|lan|home)$"#, options: .regularExpression) != nil }
    static func liens(_ h: String) -> [String] { let r = try! NSRegularExpression(pattern: #"<a\b[^>]*?\bhref\s*=\s*["']([^"'#?]+)"#, options: .caseInsensitive); return r.matches(in: h, range: NSRange(h.startIndex..., in: h)).compactMap { Range($0.range(at: 1), in: h).map { String(h[$0]) } } }
}
#endif
