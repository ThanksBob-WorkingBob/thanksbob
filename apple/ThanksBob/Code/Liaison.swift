#if os(macOS)
import Atelier
import Foundation
import Security

/// Texte traduit. Les traductions sont dans Localizable.xcstrings.
func L(_ t: String.LocalizationValue) -> String { String(localized: t) }

/// Le lien avec le petit service qui touche aux projets et au terminal.
final class Liaison: NSObject, EcouteAtelier, @unchecked Sendable {
    static let commune = Liaison()
    /// Une réponse arrive une seule fois, même si le service tombe.
    private final class Une<T>: @unchecked Sendable {
        private var c: CheckedContinuation<T, Error>?; private let v = NSLock()
        init(_ c: CheckedContinuation<T, Error>) { self.c = c }
        func rendre(_ r: Result<T, Error>) { v.lock(); let x = c; c = nil; v.unlock(); x?.resume(with: r) }
    }
    /// Les dépôts GitHub ouverts sans copie : personne ici n'a leur dossier, GitHub répond.
    var nuage: Nuage?
    private let verrou = NSLock()
    private var lien: NSXPCConnection?, ecoutes: [Int: (recu: (Data) -> Void, fini: (Int) -> Void)] = [:], dernier = 0

    private func connexion() -> NSXPCConnection {
        verrou.lock(); defer { verrou.unlock() }
        if let lien { return lien }
        let c = NSXPCConnection(serviceName: "app.thanksbob.ThanksBob.Service")
        c.remoteObjectInterface = NSXPCInterface(with: ServiceAtelier.self)
        c.exportedInterface = NSXPCInterface(with: EcouteAtelier.self); c.exportedObject = self
        c.interruptionHandler = { [weak self] in self?.perdu() }
        c.invalidationHandler = { [weak self] in self?.perdu() }
        c.resume(); lien = c
        return c
    }
    private func perdu() { verrou.lock(); lien = nil; let l = ecoutes; ecoutes = [:]; verrou.unlock(); for e in l.values { e.fini(-1) } }

    func faire<T: Codable>(_ d: Demande, _: T.Type = T.self) async throws -> T {
        if let l = d.lointain { guard let nuage, let v = try await nuage.repondre(d, l) as? T else { throw Atelier.Panne("lointain") }; return v }
        let envoi = try JSONEncoder().encode(d), c = connexion()
        let r: Data = try await withCheckedThrowingContinuation { k in
            let une = Une(k)
            guard let s = c.remoteObjectProxyWithErrorHandler({ _ in une.rendre(.failure(Atelier.Panne("service"))) }) as? ServiceAtelier else { return une.rendre(.failure(Atelier.Panne("service"))) }
            s.faire(envoi) { d, code, dit in une.rendre(d.map { .success($0) } ?? .failure(Atelier.Panne(code ?? "erreur", dit ?? ""))) }
        }
        return try JSONDecoder().decode(Boite<T>.self, from: r).v
    }
    func faire(_ d: Demande) async throws { _ = try await faire(d, Rien.self) }
    /// Sans attendre la réponse : ce qui se tape au terminal garde son ordre.
    func dire(_ d: Demande) { if let e = try? JSONEncoder().encode(d), let s = connexion().remoteObjectProxy as? ServiceAtelier { s.faire(e) { _, _, _ in } } }

    /// Ouvre un terminal et rend son numéro. `recu` et `fini` sont appelés sur le fil principal.
    func terminal(dossier: String?, commande: String?, colonnes: Int, lignes: Int, cles: [String: String] = [:], recu: @escaping @MainActor (Data) -> Void, fini: @escaping @MainActor (Int) -> Void) async throws -> Int {
        let n = noter({ d in DispatchQueue.main.async { MainActor.assumeIsolated { recu(d) } } }, { c in DispatchQueue.main.async { MainActor.assumeIsolated { fini(c) } } })
        do { if let commande, !cles.isEmpty { try await faire(.ouvrirAvec(n, dossier, commande, colonnes, lignes, cles)) } else { try await faire(.ouvrir(n, dossier, commande, colonnes, lignes)) } } catch { oublier(n); throw error }
        return n
    }
    /// Un programme qui parle au fil de l'eau. Rend son numéro.
    func suivre(_ recu: @escaping @MainActor (Data) -> Void, _ fini: @escaping @MainActor (Int) -> Void, _ d: (Int) -> Demande) async throws -> Int {
        let n = noter({ x in DispatchQueue.main.async { MainActor.assumeIsolated { recu(x) } } }, { c in DispatchQueue.main.async { MainActor.assumeIsolated { fini(c) } } })
        do { try await faire(d(n)) } catch { oublier(n); throw error }; return n
    }
    private func noter(_ r: @escaping (Data) -> Void, _ f: @escaping (Int) -> Void) -> Int { verrou.lock(); defer { verrou.unlock() }; dernier += 1; ecoutes[dernier] = (r, f); return dernier }
    private func oublier(_ n: Int) { verrou.lock(); ecoutes[n] = nil; verrou.unlock() }
    private func ecoute(_ n: Int) -> (recu: (Data) -> Void, fini: (Int) -> Void)? { verrou.lock(); defer { verrou.unlock() }; return ecoutes[n] }
    func recu(_ n: Int, _ d: Data) { ecoute(n)?.recu(d) }
    func fini(_ n: Int, _ code: Int) { let e = ecoute(n); oublier(n); e?.fini(code) }
}

/// Les clés des fournisseurs, dans le trousseau du Mac.
enum Trousseau {
    private static func question(_ f: String) -> [CFString: Any] { [kSecClass: kSecClassGenericPassword, kSecAttrService: "app.thanksbob.cles", kSecAttrAccount: f] }
    static func lire(_ f: Fournisseur) -> String? { lire(f.rawValue) }
    @discardableResult static func poser(_ f: Fournisseur, _ cle: String?) -> Bool { poser(f.rawValue, cle) }
    static func lire(_ f: String) -> String? { etat(f).1 }
    /// Une lecture à côté. Après une mise à jour, macOS redemande l'autorisation de lire le trousseau : l'application ne reste pas figée derrière sa question.
    static func aCote<T: Sendable>(_ f: @escaping @Sendable () -> T) async -> T { await withCheckedContinuation { k in DispatchQueue.global(qos: .userInitiated).async { k.resume(returning: f()) } } }
    static func lireACote(_ f: String) async -> String? { await aCote { lire(f) } }
    /// La réponse du trousseau avec la clé : « rien à ce nom » n'est pas « le trousseau ne répond pas ».
    static func etat(_ f: String) -> (OSStatus, String?) {
        var q = question(f), r: CFTypeRef? = nil; q[kSecReturnData] = true; let s = SecItemCopyMatching(q as CFDictionary, &r)
        return (s, s == errSecSuccess ? (r as? Data).map { String(decoding: $0, as: UTF8.self) } : nil)
    }
    /// Les noms de tout ce qui est gardé ici.
    static var comptes: [String] {
        let q: [CFString: Any] = [kSecClass: kSecClassGenericPassword, kSecAttrService: "app.thanksbob.cles", kSecMatchLimit: kSecMatchLimitAll, kSecReturnAttributes: true]; var r: CFTypeRef?
        guard SecItemCopyMatching(q as CFDictionary, &r) == errSecSuccess, let l = r as? [[String: Any]] else { return [] }; return l.compactMap { $0[kSecAttrAccount as String] as? String }
    }
    @discardableResult static func poser(_ f: String, _ cle: String?) -> Bool {
        defer { CoffreMac.commun.oublierMasque() }
        guard let cle else { let s = SecItemDelete(question(f) as CFDictionary); return s == errSecSuccess || s == errSecItemNotFound }
        // Une clé se change sur place : coupé au milieu, le Mac garde l'ancienne.
        let neuf: [CFString: Any] = [kSecValueData: Data(cle.utf8)], s = SecItemUpdate(question(f) as CFDictionary, neuf as CFDictionary); if s == errSecSuccess { return true }; guard s == errSecItemNotFound else { return false }
        var q = question(f); q[kSecValueData] = Data(cle.utf8); q[kSecAttrAccessible] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
        return SecItemAdd(q as CFDictionary, nil) == errSecSuccess
    }
}
#endif
