#if os(iOS)
import Foundation
import Observation
import Security
import Suivi
import SwiftUI
import UIKit

/// Texte traduit. Les traductions sont dans Localizable.xcstrings.
func L(_ t: String.LocalizationValue) -> String { String(localized: t) }

/// La clé GitHub, dans le trousseau de l'iPhone. Elle n'en sort que pour aller à GitHub : ni sauvegarde, ni synchronisation.
enum CleGitHub {
    private static var base: [CFString: Any] { [kSecClass: kSecClassGenericPassword, kSecAttrService: "app.thanksbob.github", kSecAttrAccount: "cle"] }
    static func lire() -> String? {
        var r: CFTypeRef?
        var f = base
        f[kSecReturnData] = true
        guard SecItemCopyMatching(f as CFDictionary, &r) == errSecSuccess, let d = r as? Data else { return nil }
        return String(decoding: d, as: UTF8.self)
    }
    /// Écrire et effacer se font l'un après l'autre, hors du fil principal : l'écran n'attend pas le trousseau.
    private static let file = DispatchQueue(label: "app.thanksbob.github.cle")
    /// Lisible écran verrouillé, pour regarder GitHub en arrière-plan, mais jamais sur un autre appareil.
    static func poser(_ cle: String) async -> Bool {
        await withCheckedContinuation { k in
            file.async {
                SecItemDelete(base as CFDictionary)
                var f = base
                f[kSecValueData] = Data(cle.utf8); f[kSecAttrAccessible] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
                k.resume(returning: SecItemAdd(f as CFDictionary, nil) == errSecSuccess)
            }
        }
    }
    static func effacer() { file.async { SecItemDelete(base as CFDictionary) } }
}

/// Working Bob sur le téléphone : suivre, décider, confier. Il parle à GitHub et à rien d'autre.
@MainActor @Observable
final class SuiviMobile {
    static let commun = SuiviMobile()
    /// Un travail fini reste à l'écran deux semaines.
    static let memoire: TimeInterval = 14 * 86400
    static let maxProjets = 20

    /// Ce que le téléphone retient.
    struct Garde: Codable, Equatable {
        var compte: String?
        var projets: [ProjetSuivi] = []
        /// Le projet à qui l'on a confié en dernier.
        var dernier: String?
        var prevenir: Bool?
        var exemple: Bool?
        /// L'état de chaque travail au dernier regard, pour ne prévenir que de ce qui change.
        var vus: [String: String]?
    }
    /// La dernière copie de GitHub : l'écran s'ouvre dessus, même sans réseau.
    struct Copie: Codable, Equatable {
        var travaux: [Travail] = []
        var branches: [String: Essais] = [:]
        var perdus: [String] = []
        var maj: Date?
    }

    var garde: Garde { didSet { if garde != oldValue { ecrire(garde, fichier) } } }
    private(set) var copie: Copie { didSet { if copie != oldValue { ecrire(copie, fichierCopie) } } }
    private(set) var charge = false
    private(set) var occupes: Set<String> = []
    /// Ce qui n'a pas marché, en une phrase.
    var annonce: String?
    @ObservationIgnored private var cle: String?
    @ObservationIgnored private var faux: FauxGitHub?
    @ObservationIgnored private var aRefaire = false
    private let fichier: URL
    private let fichierCopie: URL

    init(dossier: URL = .applicationSupportDirectory) {
        fichier = dossier.appending(path: "workingbob-mobile.json"); fichierCopie = dossier.appending(path: "workingbob-travaux.json")
        garde = (try? JSONDecoder().decode(Garde.self, from: Data(contentsOf: fichier))) ?? Garde()
        copie = (try? JSONDecoder().decode(Copie.self, from: Data(contentsOf: fichierCopie))) ?? Copie()
        cle = CleGitHub.lire()
    }
    private func ecrire<T: Encodable>(_ v: T, _ u: URL) {
        try? FileManager.default.createDirectory(at: u.deletingLastPathComponent(), withIntermediateDirectories: true)
        try? JSONEncoder().encode(v).write(to: u, options: .atomic)
    }

    // MARK: Compte

    var exemple: Bool { garde.exemple == true }
    var relie: Bool { exemple || (cle != nil && garde.compte != nil) }
    private var github: GitHub? {
        if exemple {
            if faux == nil { faux = ExempleMobile.creer() }
            return faux?.github
        }
        return cle.map { GitHub(cle: $0) }
    }

    func relier(_ saisie: String) async -> Bool {
        let c = saisie.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !c.isEmpty else { return false }
        do {
            let nom = try await GitHub(cle: c).compte()
            guard await CleGitHub.poser(c) else { annonce = L("L’iPhone n’a pas pu garder la clé. Réessayez."); return false }
            cle = c; faux = nil
            // Une clé renouvelée garde ses projets. Un autre compte repart de zéro.
            if exemple || garde.compte != nom { garde = Garde(compte: nom, prevenir: garde.prevenir); copie = Copie() }
            await rafraichir()
            return true
        } catch { dire(error); return false }
    }
    func oublier() {
        CleGitHub.effacer(); cle = nil; faux = nil
        garde = Garde(); copie = Copie()
        Prevenir.oublier(); Prevenir.pastille(0)
    }
    /// Sans compte : de faux projets, pour voir à quoi sert l'application. Rien n'est envoyé.
    func voirExemple() {
        let f = ExempleMobile.creer()
        faux = f
        garde = Garde(compte: f.compte, projets: ExempleMobile.projets, exemple: true); copie = Copie()
        Task { await rafraichir() }
    }

    // MARK: Suivre

    func partie(_ r: Travail.Rang) -> [Travail] { let l = copie.travaux.rang(r); return r == .termine ? Array(l.prefix(20)) : l }
    func travail(_ id: String) -> Travail? { copie.travaux.first { $0.id == id } }
    func du(_ projet: String) -> [Travail] { copie.travaux.filter { $0.projet == projet } }
    func occupe(_ t: Travail) -> Bool { occupes.contains(t.id) }

    /// Un regard sur GitHub. Rend ce qui a changé depuis le dernier et mérite de prévenir.
    @discardableResult
    func rafraichir(silence: Bool = false) async -> [Annonce] {
        guard let g = github, let compte = garde.compte else { return [] }
        // Un regard est déjà en route : il recommencera, pour ne pas montrer une image d'avant le dernier geste.
        if charge { aRefaire = true; return [] }
        charge = true
        defer { charge = false }
        var nouvelles: [Annonce] = []
        repeat {
            aRefaire = false
            do {
                let r = try await g.tout(garde.projets, de: compte, depuis: Date().addingTimeInterval(-Self.memoire))
                if aRefaire { continue }
                nouvelles = Annonce.entre(garde.vus, r.travaux)
                copie = Copie(travaux: r.travaux, branches: r.branches, perdus: r.perdus, maj: .now)
                garde.vus = Annonce.marques(r.travaux)
                if garde.prevenir == true { Prevenir.pastille(copie.travaux.rang(.decider).count) }
            } catch {
                aRefaire = false
                if !silence { dire(error) }
            }
        } while aRefaire
        return nouvelles
    }
    /// L'iPhone a rouvert l'application en arrière-plan : un regard sur GitHub, et un mot s'il y a du nouveau.
    func enFond() async {
        guard garde.prevenir == true, relie, !exemple else { return }
        Prevenir.prevoir()
        for a in await rafraichir(silence: true).prefix(4) { Prevenir.dire(a) }
    }

    func depots() async -> [ProjetSuivi]? {
        guard let g = github else { return nil }
        do { return try await g.depots() } catch { dire(error); return nil }
    }
    func suit(_ p: ProjetSuivi) -> Bool { garde.projets.contains { $0.nom == p.nom } }
    func suivre(_ p: ProjetSuivi, _ oui: Bool) {
        if oui {
            guard !suit(p) else { return }
            guard garde.projets.count < Self.maxProjets else { annonce = L("Vous suivez déjà \(String(Self.maxProjets)) projets. Retirez-en un d’abord."); return }
            garde.projets.append(p)
        } else {
            garde.projets.removeAll { $0.nom == p.nom }
            if garde.dernier == p.nom { garde.dernier = nil }
            copie.travaux.removeAll { $0.projet == p.nom }; copie.branches[p.nom] = nil; copie.perdus.removeAll { $0 == p.nom }
        }
        Task { await rafraichir(silence: true) }
    }
    /// Tous les tickets ouverts d'un projet, pas seulement ceux que la personne a confiés.
    func tickets(_ projet: String) async -> [Travail] {
        guard let g = github else { return [] }
        do { return try await g.tickets(projet) } catch { dire(error); return [] }
    }
    func detail(_ t: Travail) async -> Detail? {
        guard let g = github else { return nil }
        do {
            let d = try await g.detail(t)
            if let i = copie.travaux.firstIndex(where: { $0.id == t.id }) { copie.travaux[i] = d.travail; garde.vus?[t.id] = Annonce.marque(d.travail) }
            return d
        } catch { dire(error); return nil }
    }

    // MARK: Décider, confier

    /// Un geste sur un travail. L'écran change tout de suite, puis GitHub confirme.
    private func faire(_ t: Travail, _ geste: (GitHub) async throws -> Void, puis: ((inout Travail) -> Void)? = nil) async -> Bool {
        guard let g = github, !occupes.contains(t.id) else { return false }
        occupes.insert(t.id)
        defer { occupes.remove(t.id) }
        do {
            try await geste(g)
            if let puis, let i = copie.travaux.firstIndex(where: { $0.id == t.id }) {
                puis(&copie.travaux[i])
                // Ce que la personne fait elle-même ne la prévient pas.
                garde.vus?[t.id] = Annonce.marque(copie.travaux[i])
            }
            UINotificationFeedbackGenerator().notificationOccurred(.success)
            Task { await rafraichir(silence: true) }
            return true
        } catch { dire(error); return false }
    }
    @discardableResult func fusionner(_ t: Travail) async -> Bool { await faire(t, { try await $0.fusionner(t) }) { $0.ouvert = false; $0.fusionne = true; $0.fin = .now } }
    @discardableResult func fermer(_ t: Travail) async -> Bool { await faire(t, { try await $0.fermer(t) }) { $0.ouvert = false; $0.fin = .now } }
    @discardableResult func rouvrir(_ t: Travail) async -> Bool { await faire(t, { try await $0.fermer(t, ouvert: true) }) { $0.ouvert = true; $0.fin = nil; $0.maj = .now } }
    @discardableResult func arreter(_ t: Travail) async -> Bool {
        await faire(t, { try await $0.arreter(t) }) { x in for i in x.lancers.indices where x.lancers[i].etat == .enCours { x.lancers[i].etat = .arretes } }
    }
    @discardableResult func relancer(_ t: Travail) async -> Bool {
        await faire(t, { try await $0.relancer(t) }) { x in for i in x.lancers.indices where x.lancers[i].etat != .reussis { x.lancers[i].etat = .enCours } }
    }
    func commenter(_ t: Travail, _ texte: String) async -> Bool { await faire(t, { try await $0.commenter(t, texte) }) }

    /// Le projet proposé pour confier : le dernier servi, sinon le premier.
    var cible: String? { garde.projets.first { $0.nom == garde.dernier }?.nom ?? garde.projets.first?.nom }
    func confier(_ texte: String, a projet: String) async -> Bool {
        guard let g = github else { return false }
        do {
            let t = try await g.confier(texte, a: projet)
            copie.travaux.append(t)
            garde.vus?[t.id] = Annonce.marque(t); garde.dernier = projet
            UINotificationFeedbackGenerator().notificationOccurred(.success)
            Task { await rafraichir(silence: true) }
            return true
        } catch { dire(error); return false }
    }

    func dire(_ e: Error) {
        if e is CancellationError { return }
        guard let p = e as? PanneGitHub else { annonce = L("Pas de réponse de GitHub. Vérifiez votre connexion."); return }
        switch p {
        case .cle: annonce = L("GitHub ne reconnaît pas cette clé. Reliez GitHub de nouveau, dans Réglages.")
        case .droit: annonce = L("Votre clé GitHub n’a pas ce droit sur ce projet. Créez-en une nouvelle, dans Réglages.")
        case .introuvable: annonce = L("GitHub ne trouve plus ce projet ou ce travail.")
        case .limite: annonce = L("GitHub demande d’attendre un peu. Réessayez dans quelques minutes.")
        case .refus(let dit): annonce = dit.isEmpty ? L("GitHub a refusé.") : L("GitHub a refusé : \(dit)")
        case .reseau: annonce = L("Pas de réponse de GitHub. Vérifiez votre connexion.")
        }
    }
}

/// Une question avant un geste qui compte.
struct Question: Identifiable {
    let id = UUID()
    let titre: String, dit: String, oui: String
    var danger = false
    let faire: () async -> Void
}

/// Où mène un toucher.
enum Route: Hashable { case travail(Travail), projet(String) }

/// Les couleurs de Working Bob : toujours sombres, les mêmes que sur l'ordinateur (Code/Style.swift).
enum Palette {
    private static func c(_ h: UInt32) -> Color { Color(.sRGB, red: Double(h >> 16 & 255) / 255, green: Double(h >> 8 & 255) / 255, blue: Double(h & 255) / 255) }
    static let fond = c(0x070A18), carte = c(0x0B1026), champ = c(0x111836), pastille = c(0x151E47), trait = c(0x1C2659)
    static let encre = c(0xDDE3FF), doux = c(0x8F9BCB), bleu = c(0x4D68FF), accent = c(0xA9B7FF), rouge = c(0xFF938C), vert = c(0x9BE8BD)
    static let plus = c(0x13331F), moins = c(0x3D1A1D)
}

extension View {
    func fondMobile() -> some View { scrollContentBackground(.hidden).background(Palette.fond, ignoresSafeAreaEdges: .all) }
    /// Une carte de Working Bob : opaque, avec un trait fin. Le verre est réservé aux commandes.
    func carteMobile(_ marge: CGFloat = 14) -> some View {
        frame(maxWidth: .infinity, alignment: .leading).padding(marge)
            .background(Palette.carte, in: .rect(cornerRadius: 20))
            .overlay { RoundedRectangle(cornerRadius: 20).strokeBorder(Palette.trait) }
    }
    /// Sous la saisie du bas, la liste s'efface : rien ne se lit à travers.
    func voileBas() -> some View {
        background {
            LinearGradient(stops: [.init(color: Palette.fond.opacity(0), location: 0), .init(color: Palette.fond.opacity(0.95), location: 0.4), .init(color: Palette.fond, location: 1)], startPoint: .top, endPoint: .bottom)
                .padding(.top, -28)
                .ignoresSafeArea(edges: .bottom)
                .allowsHitTesting(false)
        }
    }
    func question(_ q: Binding<Question?>) -> some View {
        alert(q.wrappedValue?.titre ?? "", isPresented: Binding { q.wrappedValue != nil } set: { if !$0 { q.wrappedValue = nil } }, presenting: q.wrappedValue) { x in
            Button(x.oui, role: x.danger ? .destructive : nil) { Task { await x.faire() } }
            Button(L("Annuler"), role: .cancel) {}
        } message: { Text($0.dit) }
    }
}

/// Un texte venu de GitHub : le gras, l'italique, le code et les liens sont rendus, le reste est montré tel quel.
func texteRiche(_ s: String) -> Text {
    if let a = try? AttributedString(markdown: s, options: AttributedString.MarkdownParsingOptions(interpretedSyntax: .inlineOnlyPreservingWhitespace)) { return Text(a) }
    return Text(verbatim: s)
}
#endif
