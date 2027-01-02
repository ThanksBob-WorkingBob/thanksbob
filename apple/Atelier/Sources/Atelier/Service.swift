#if os(macOS)
import Foundation
import XPC

// L'application reste enfermée dans son bac à sable. Un petit service à part, livré dedans, touche aux projets et au terminal : lui seul en a le droit.

@objc public protocol ServiceAtelier { func faire(_ demande: Data, _ reponse: @escaping (Data?, String?, String?) -> Void) }
@objc public protocol EcouteAtelier { func recu(_ n: Int, _ d: Data); func fini(_ n: Int, _ code: Int) }

public enum Demande: Codable, Sendable {
    case liste(String), lire(String, [String]), octets(String, String), ecrire(String, [Ecriture]), renommer(String, String, String), jeter(String, String), chercher(String, String)
    case racine(String), suivi(String), git(String), base(String, String), branche(String, String, Bool), version(String, String), signer(String, String, String)
    // Points de retour, copies de travail, GitHub : Travail.swift.
    case point(String), pointVoir(String, String), pointVa(String, String), pointLire(String, String, [String]), copies(String), copieNeuve(String, String, CopieDit), copieEtat(String, String), clonerAdresse(String, String, Bool), copieRetire(String, String)
    case origine(String), cloner(String, String, String?, Bool), pousser(String, String?), tirer(String, String?), courante(String, String?), cleGit
    /// Un serveur MCP lancé ici : numéro, commande, variables, demande, valeurs en JSON. Puis l'arrêt.
    case mcp(String, String, [String: String], String, String), mcpFermer(String)
    /// Ce que la personne a déjà dans d'autres outils, puis une de leurs discussions.
    case reprises, reprise(String), vscodeListe, vscodeLire(String)
    /// Une capture choisie par la personne. Rien si elle abandonne.
    case capture, captureFenetre(Int)
    /// Claude Code et Codex de la personne : ce qu'il y a, puis une réponse (numéro, outil, dossier, valeurs, message). Elle arrive comme un terminal.
    case abonnements([String: ReglagesOutil]), abonne(Int, Abonnement, String, AbonneDit, String)
    /// L'utilisation totale : les limites de l'abonnement, ses journaux sur ce Mac, la mémoire d'une discussion de Codex.
    case limites(Abonnement, ReglagesOutil?), journaux(Abonnement, ReglagesOutil?), memoire(Abonnement, String, ReglagesOutil?)
    /// Téléphones, simulateurs, Tailscale ; un message gardé dans un fichier le temps d'une commande ; la clé du serveur loué.
    case outillage(Outillage, [String]), message(String), louePaire, loueAdresse(String), loueConf(String), loueOublie
    /// La commande « workingbob » du terminal.
    case commandeWB(String?)
    /// Le dossier des discussions sans projet.
    case sansProjet
    /// Travail de nuit sur un serveur de la personne.
    case nuitVoir(String, String?), nuitConfier(Travail, String), nuitSuivre([Travail]), nuitReprendre(Travail, String), nuitEffacer(Travail, String?)
    /// Terminal : numéro, dossier (nil : dossier personnel), commande (nil : session de la personne), colonnes, lignes.
    case ouvrir(Int, String?, String?, Int, Int), taper(Int, Data), taille(Int, Int, Int), lu(Int, Int), arreter(Int)
    /// Ce que l'outil peut faire sans la personne (outil, valeurs en JSON, dossiers, lecture seule, écrit directement, commandes permises), et les fichiers secrets d'un dépôt.
    case avis(String, String, [String], Bool, Bool, Bool), secrets(String)
    /// Une ligne pour l'outil qui travaille, puis la fin de la conversation.
    case dire(Int, Data), clore(Int)
    /// Une commande qui reçoit des clés que la personne vient d'accepter : elles vont dans ses variables, jamais dans la ligne. Puis les clés d'un fichier .env : les trouver, les effacer, et un fichier rendu par un service.
    case ouvrirAvec(Int, String?, String, Int, Int, [String: String]), envCles(String), envEffacer(String, [CleEnv]), poserOctets(String, String, Data)
}
public struct Boite<T: Codable>: Codable { public var v: T; public init(_ v: T) { self.v = v } }
public struct AbonneDit: Codable, Sendable { public var session: String? = nil, modele: String? = nil, ecrit: Bool, effort: String? = nil, ultra: Bool, plus: [String], reglages: ReglagesOutil? = nil, tout: Bool? = nil, seule: Bool? = nil; public init(session: String?, modele: String?, ecrit: Bool, effort: String?, ultra: Bool = false, plus: [String], reglages: ReglagesOutil? = nil, tout: Bool = false, seule: Bool = false) { self.seule = seule; self.tout = tout; self.reglages = reglages; self.ultra = ultra; self.session = session; self.modele = modele; self.ecrit = ecrit; self.effort = effort; self.plus = plus } }
public struct Rien: Codable, Sendable { public init() {} }

public final class Serviteur: NSObject, ServiceAtelier, @unchecked Sendable {
    private weak var lien: NSXPCConnection?; private var pty: [Int: Pseudo] = [:], outils: [Int: Coureur] = [:]; private let verrou = NSLock()
    public init(_ c: NSXPCConnection) { lien = c }
    public func toutArreter() { verrou.withLock { pty.values.forEach { $0.arreter() }; outils.values.forEach { $0.arreter() } } }

    public func faire(_ demande: Data, _ reponse: @escaping (Data?, String?, String?) -> Void) {
        nonisolated(unsafe) let rep = reponse
        guard let d = try? JSONDecoder().decode(Demande.self, from: demande) else { return rep(nil, "inconnu", nil) }
        func rendre<T: Codable>(_ f: () throws -> T) {
            do { rep(try JSONEncoder().encode(Boite(f())), nil, nil) } catch let e as Panne { rep(nil, e.code, e.dit) } catch { rep(nil, "erreur", "\(error)") }
        }
        // Ce qui se tape garde son ordre ; le reste ne fait pas attendre.
        switch d {
        case .ouvrir(let n, let ou, let c, let col, let lig): return rendre { try self.ouvrir(n, ou, c, col, lig); return Rien() }
        case .ouvrirAvec(let n, let ou, let c, let col, let lig, let cles): return rendre { try self.ouvrir(n, ou, c, col, lig, cles); return Rien() }
        case .taper(let n, let t): return rendre { self.un(n)?.ecrire(t); return Rien() }
        case .taille(let n, let c, let l): return rendre { self.un(n)?.taille(c, l); return Rien() }
        case .lu(let n, let o): return rendre { self.un(n)?.lu(o); return Rien() }
        case .arreter(let n): return rendre { self.un(n)?.arreter(); self.verrou.withLock { self.outils[n] }?.arreter(); return Rien() }
        case .dire(let n, let t): return rendre { self.verrou.withLock { self.outils[n] }?.ecrire(t); return Rien() }
        case .clore(let n):
            return rendre {
                guard let x = self.verrou.withLock({ self.outils[n] }) else { return Rien() }; x.clore()
                DispatchQueue.global().asyncAfter(deadline: .now() + 5) { if self.verrou.withLock({ self.outils[n] === x }) { x.arreter() } }; return Rien()
            }
        default: break
        }
        DispatchQueue.global(qos: .userInitiated).async {
            switch d {
            case .racine(let c): rendre { try Machine.racine(c) }
            case .avis(let o, let e, let l, let lit, let direct, let com): rendre { Accords.avisIci(Permission(id: "", outil: o, e: J.lire(e) ?? [:], geste: ""), l, lecture: lit, direct: direct, commandes: com) }
            case .secrets(let c): rendre { try Accords.secrets(c) }
            case .liste(let c): rendre { try Machine.liste(c) }
            case .lire(let c, let p): rendre { try Machine.lire(c, p) }
            case .octets(let c, let p): rendre { try Machine.octets(c, p) }
            case .ecrire(let c, let l): rendre { try Machine.ecrire(c, l) }
            case .renommer(let c, let a, let b): rendre { try Machine.renommer(c, a, b); return Rien() }
            case .jeter(let c, let p): rendre { try Machine.jeter(c, p); return Rien() }
            case .chercher(let c, let q): rendre { try Machine.chercher(c, q) }
            case .suivi(let c): rendre { Machine.suivi(try Machine.racine(c)) && Machine.git != nil }
            case .git(let c): rendre { try Machine.etatGit(c) }
            case .base(let c, let p): rendre { try Machine.base(c, p) }
            case .branche(let c, let b, let neuve): rendre { try Machine.branche(c, b, neuve: neuve); return Rien() }
            case .signer(let c, let n, let e): rendre { try Machine.signer(c, n, e); return Rien() }
            case .version(let c, let m): rendre { try Machine.version(c, m); return Rien() }
            case .point(let c): rendre { try Machine.point(c) }
            case .pointVoir(let c, let n): rendre { try Machine.pointVoir(c, n) }
            case .pointVa(let c, let n): rendre { try Machine.pointVa(c, n) }
            case .pointLire(let c, let n, let l): rendre { try Machine.pointLire(c, n, l) }
            case .copies(let c): rendre { try Machine.copies(c) }
            case .copieNeuve(let c, let b, let o): rendre { try Machine.copieNeuve(c, b, o) }
            case .vscodeListe: rendre { VSCode.liste() }
            case .vscodeLire(let k): rendre { try VSCode.lire(k) }
            case .copieEtat(let c, let d): rendre { try Machine.copieEtat(c, d) }
            case .clonerAdresse(let u, let ou, let site): rendre { try Machine.clonerAdresse(u, ou, parSite: site) }
            case .copieRetire(let c, let d): rendre { try Machine.copieRetire(c, d); return Rien() }
            case .origine(let c): rendre { try Machine.origine(c) }
            case .cloner(let d, let ou, let cle, let site): rendre { try Machine.cloner(d, ou, cle: cle, parSite: site) }
            case .pousser(let c, let cle): rendre { try Machine.pousser(c, cle: cle) }
            case .tirer(let c, let cle): rendre { try Machine.tirer(c, cle: cle); return Rien() }
            case .courante(let c, let cle): rendre { try Machine.courante(c, cle: cle); return Rien() }
            case .mcp(let id, let c, let env, let m, let p): rendre { try McpLocal.ouvrir(id, c, env).demander(m, J.lire(p) ?? [:]).ecrit }
            case .mcpFermer(let id): rendre { McpLocal.fermer(id); return Rien() }
            case .reprises: rendre { Reprises.chercher() }
            case .reprise(let f): rendre { try Reprises.discussion(f) }
            case .abonnements(let r): rendre { Abonnement.etats(r) }
            case .limites(let o, let r): rendre { o.limites(r).map { [$0] } ?? [] }
            case .journaux(let o, let r): rendre { o.releve(r) }
            case .memoire(let o, let s, let r): rendre { o.contexte(s, r) ?? [] }
            case .abonne(let n, let o, let c, let v, let m): rendre { try self.repondre(n, o, c, v, m); return Rien() }
            case .nuitVoir(let h, let p): rendre { try Nuit.regarder(h, p) }
            case .nuitConfier(let t, let c): rendre { try Nuit.confier(t, c); return Rien() }
            case .nuitSuivre(let l): rendre { try Nuit.suivre(l) }
            case .nuitReprendre(let t, let c): rendre { try Nuit.rapporter(t, c) }
            case .nuitEffacer(let t, let c): rendre { try Nuit.effacer(t, c); return Rien() }
            case .capture: rendre { try Machine.capture() }
            case .captureFenetre(let n): rendre { try Machine.capture(n) }
            case .outillage(let o, let a): rendre { try Machine.outillage(o, a) }
            case .message(let t): rendre { try Machine.message(t) }
            case .sansProjet: rendre { try Machine.sansProjet() }
            case .commandeWB(let j): rendre { try Machine.commandeWB(j) }
            case .louePaire: rendre { try Loue.paire() }
            case .loueAdresse(let ip): rendre { try Loue.adresse(ip); return Rien() }
            case .loueConf(let h): rendre { Loue.conf(h) ?? "" }
            case .loueOublie: rendre { Loue.oublier(); return Rien() }
            case .cleGit: rendre { Machine.cleGit() }
            case .envCles(let c): rendre { try Env.chercher(c) }
            case .envEffacer(let c, let l): rendre { try Env.effacer(c, l) }
            case .poserOctets(let c, let p, let d): rendre { try Env.poser(c, p, d) }
            default: rep(nil, "inconnu", nil)
            }
        }
    }
    private func un(_ n: Int) -> Pseudo? { verrou.withLock { pty[n] } }
    private func repondre(_ n: Int, _ o: Abonnement, _ c: String, _ v: AbonneDit, _ m: String) throws {
        guard let p = o.programme(v.reglages?.commande) else { throw Panne("outil") }; let r = try Machine.racine(c), a = try o.valeurs(session: v.session, modele: v.modele, ecrit: v.ecrit, tout: v.tout == true, effort: v.effort, ultra: v.ultra, plus: v.plus.map(Machine.racine), reglages: v.reglages, seule: v.seule == true)
        let e = { [weak self] in self?.lien?.remoteObjectProxy as? EcouteAtelier }; xpc_transaction_begin()
        do {
            // Rangé avant que quiconque puisse lui parler : un arrêt demandé dès ses premiers mots le trouve.
            try verrou.withLock { outils[n] = try Coureur(p, a, dossier: r, env: o.environnement(p, v.reglages), entree: o == .claude ? Accords.demande(m) : Data(m.utf8), ouverte: o == .claude, recu: { e()?.recu(n, $0) }, fin: { [weak self] code, err in
                // Une panne s'explique avec les derniers mots de l'outil, dans la même forme que ses lignes.
                if code != 0, !err.isEmpty, let d = try? JSONEncoder().encode(["bob_erreur": String(err.suffix(600))]) { e()?.recu(n, Data([10]) + d + Data([10])) }
                self?.verrou.withLock { self?.outils[n] = nil }; e()?.fini(n, Int(code)); xpc_transaction_end()
            }) }
        } catch { xpc_transaction_end(); throw error }
    }
    private func ouvrir(_ n: Int, _ ou: String?, _ c: String?, _ col: Int, _ lig: Int, _ cles: [String: String] = [:]) throws {
        let r = try ou.map(Machine.racine)
        if let c, !Machine.commandeSure(c, max: 8000) { throw Panne("commande") }
        try verrou.withLock {
            guard pty[n] == nil, pty.count < 14 else { throw Panne("trop") }
            // Le service reste ouvert tant qu'un programme tourne.
            xpc_transaction_begin()
            let e = { [weak self] in self?.lien?.remoteObjectProxy as? EcouteAtelier }
            do {
                pty[n] = try Pseudo(dossier: r, commande: c, colonnes: col, lignes: lig, plus: cles, recu: { e()?.recu(n, $0) }, fini: { [weak self] code in
                    _ = self?.verrou.withLock { self?.pty.removeValue(forKey: n) }; e()?.fini(n, code); xpc_transaction_end()
                })
            } catch { xpc_transaction_end(); throw error }
        }
    }
}

/// À lancer dans le service : attend l'application.
public final class Guichet: NSObject, NSXPCListenerDelegate {
    public func listener(_ l: NSXPCListener, shouldAcceptNewConnection c: NSXPCConnection) -> Bool {
        let s = Serviteur(c)
        c.exportedInterface = NSXPCInterface(with: ServiceAtelier.self); c.exportedObject = s
        c.remoteObjectInterface = NSXPCInterface(with: EcouteAtelier.self)
        c.invalidationHandler = { s.toutArreter() }; c.interruptionHandler = { s.toutArreter() }
        c.resume(); return true
    }
    public static func ouvrir() -> Never { let d = Guichet(), l = NSXPCListener.service(); l.delegate = d; withExtendedLifetime(d) { l.resume() }; fatalError() }
}
#endif
