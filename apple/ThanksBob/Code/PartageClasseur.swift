#if os(macOS)
import Atelier
import CryptoKit
import Foundation
import SwiftUI

// Les classeurs qui voyagent : entre les appareils d'une personne, et entre plusieurs personnes. Mêmes règles que docs/js/partage-classeur.js et actions-partage.js.
// Partent : nom, icône, couleur, instructions, souvenirs du classeur, dépôts GitHub, textes des fichiers de référence, et les discussions partagées une à une.
// Restent : dossiers du Mac, images, réglages, coûts, documents joints aux messages.

extension UUID { var mot: String { uuidString.lowercased() } }

extension Chantier {
    private func gh(_ k: Classeur) -> J { let o = origines; return .liste(k.aDire(k.depots.compactMap { o[$0] }, branches: branchesLoin).map { .plein([("d", .texte($0.d)), ("b", $0.b.map(J.texte))]) }) }
    private func souvenirs(_ k: Classeur) -> [J] { etat.donnees.souvenirs.filter { $0.classeur == k.id }.map { ["u": .texte($0.id.mot), "t": .texte($0.texte)] } }
    private func poserSouvenirs(_ k: UUID, _ l: [J]) {
        let r = l.compactMap { m in m["t"]?.string.map { t in var s = Souvenir(id: UUID(uuidString: m.u) ?? UUID(), texte: t); s.classeur = k; return s } }
        if r != etat.donnees.souvenirs.filter({ $0.classeur == k }) { etat.donnees.souvenirs = etat.donnees.souvenirs.filter { $0.classeur != k } + r }
    }
    private static func lointains(_ j: J?) -> [Classeur.Lointain] { (j?.array ?? []).compactMap { g in g["d"]?.string.map { .init(d: $0, b: g["b"]?.string) } } }
    private static func textes(_ j: J?) -> [String] { (j?.array ?? []).compactMap(\.string) }

    // MARK: Entre les appareils

    var classeursQuiVoyagent: [J] {
        classeurs.map { k in .plein([("u", .texte(k.id.mot)), ("n", .texte(k.nom)), ("i", .texte(k.icone)), ("k", .texte(k.couleur)), ("gh", gh(k)), ("c", .liste(k.instructions.map(J.texte))), ("ref", k.refusees.map { .liste($0.map(J.texte)) }), ("sansmem", k.sansGeneraux == true ? .nombre("1") : nil), ("col", k.collection.map(J.texte)), ("pt", k.partage.map { ["id": .texte($0.id), "cle": .texte($0.cle)] }), ("m", .liste(souvenirs(k)))]) }
    }
    /// Pose la liste réunie. Un classeur parti ailleurs sort d'ici ; ses discussions restent.
    func recevoirClasseurs(_ l: [J]) {
        let la = Set(l.map(\.u)), siens = Dictionary(classeursQuiVoyagent.map { ($0.u, $0.marque) }, uniquingKeysWith: { a, _ in a }), o = origines
        for k in classeurs where !la.contains(k.id.mot) { defaireClasseur(k) }
        for j in l where siens[j.u] != j.marque {
            guard let id = UUID(uuidString: j.u) else { continue }
            if classeur(id) == nil { var k = Classeur(nom: "", couleur: "bleu"); k.id = id; donnees.classeurs = classeurs + [k] }
            changerClasseur(id) { k in
                k.nom = j["n"]?.string ?? k.nom; k.icone = j["i"]?.string ?? k.icone; k.couleur = j["k"]?.string ?? k.couleur; k.instructions = Self.textes(j["c"]); k.refusees = j["ref"].map(Self.textes); k.sansGeneraux = j["sansmem"].map { $0 != .nul && $0 != .vrai(false) } == true ? true : nil; k.collection = j["col"]?.string
                k.recevoir(Self.lointains(j["gh"]), ici: o, loin: sansDossiers)
                if let p = j["pt"], let i = p["id"]?.string, let c = p["cle"]?.string { if k.partage?.id != i { k.partage = .init(id: i, cle: c, droit: "lire") } } else { k.partage = nil }
            }
            poserSouvenirs(id, j["m"]?.array ?? [])
        }
    }
    func nePlusSuivre(_ k: Classeur) { donnees.nonSuivis = (donnees.nonSuivis ?? []).filter { $0.id != k.id } + [k]; let f = defaireClasseur(k); annonce = L("Ce classeur n’est plus suivi ici."); defaire = { [weak self] in f(); self?.donnees.nonSuivis?.removeAll { $0.id == k.id } } }

    // MARK: Entre les personnes

    /// Un message, réduit à ce que tout le monde peut lire.
    private static func leger(_ m: MessageCode) -> J { m.recu.flatMap(J.lire) ?? (m.deMoi ? .plein([("me", .nombre("1")), ("par", m.par.map(J.texte)), ("t", .texte(m.texte))]) : .plein([("m", m.modele.map(J.texte)), ("e", m.panne == true ? .nombre("1") : nil), ("t", .texte(m.texte))])) }
    private static func message(_ j: J) -> MessageCode {
        var m = MessageCode(deMoi: j["me"] != nil, texte: j["t"]?.string ?? "", modele: j["me"] == nil ? j["m"]?.string : nil); m.par = j["par"]?.string; if j["e"] != nil { m.panne = true }
        if leger(m).stable != j.stable { m.recu = j.ecrit }; return m
    }
    private static func discussion(_ f: Fil) -> J { ["u": .texte(f.partagee ?? ""), "a": .texte(f.genre ?? "code"), "t": .texte(f.titre), "ts": .nombre(String(Int(((f.dernierAppel ?? f.cree ?? .distantPast).timeIntervalSince1970 * 1000).rounded()))), "ms": .liste(f.messages.map(leger))] }
    /// Ce qui part. Mon nom est noté une fois sur mes messages.
    func paquet(_ k: Classeur, textes: Bool = true) -> Paquet {
        let nom = nomPartage; for f in donnees.fils where f.classeur == k.id && f.partagee != nil && f.messages.contains(where: { $0.deMoi && $0.par == nil }) { changer(f.id) { x in for i in x.messages.indices where x.messages[i].deMoi && x.messages[i].par == nil { x.messages[i].par = nom } } }
        let f: [J] = !textes ? [] : (k.fichiers ?? []).filter { $0.image != true }.compactMap { x in let t = FichiersClasseur.texte(x); return t.isEmpty ? nil : ["u": .texte(x.id.mot), "n": .texte(x.n), "t": .texte(t)] }
        return Paquet(cls: ["u": .texte(k.id.mot), "n": .texte(k.nom), "i": .texte(k.icone), "k": .texte(k.couleur), "gh": gh(k), "c": .liste(k.instructions.map(J.texte))], mem: souvenirs(k), f: f, chats: donnees.fils.filter { $0.classeur == k.id && $0.partagee != nil && !$0.messages.isEmpty }.map(Self.discussion))
    }
    var nomPartage: String { String((aise.prenom ?? "?").prefix(60)) }
    /// Remet le résultat dans le classeur. Vrai si les instructions ont changé.
    func recevoir(_ r: Paquet, _ id: UUID) -> Bool {
        guard let k = classeur(id) else { return false }; let avant = paquet(k); guard avant.marques != r.marques else { return false }; let o = origines
        changerClasseur(id) { k in k.nom = r.cls["n"]?.string ?? k.nom; k.icone = r.cls["i"]?.string ?? k.icone; k.couleur = r.cls["k"]?.string ?? k.couleur; k.instructions = Self.textes(r.cls["c"]); k.recevoir(Self.lointains(r.cls["gh"]), ici: o, loin: sansDossiers) }
        poserSouvenirs(id, r.mem)
        let la = Set(r.f.map(\.u)), partis = Set(avant.f.map(\.u)); var f = (k.fichiers ?? []).filter { $0.image == true || !partis.contains($0.id.mot) || la.contains($0.id.mot) }
        for z in r.f where !f.contains(where: { $0.id.mot == z.u.lowercased() }) { guard let u = UUID(uuidString: z.u), let t = z["t"]?.string else { continue }; var x = Classeur.Fichier(n: Classeur.nomLibre(f, z["n"]?.string ?? "?"), t: t.count); x.id = u; try? FichiersClasseur.garder(x, Data(t.utf8)); f.append(x) }
        let g = f; changerClasseur(id) { $0.fichiers = g.isEmpty ? nil : g }
        let vus = Set(r.chats.map(\.u)), ici = Dictionary(avant.chats.map { ($0.u, $0) }, uniquingKeysWith: { a, _ in a })
        for f in donnees.fils where f.classeur == id && f.partagee.map({ !vus.contains($0) }) == true { changer(f.id) { $0.partagee = nil } }   // plus partagée : chacun garde la sienne
        for z in r.chats {
            let mien = donnees.fils.first { $0.partagee == z.u }, ts = z["ts"]?.int.map { Date(timeIntervalSince1970: Double($0) / 1000) }
            if let m = mien, let x = ici[z.u] {
                switch Paquet.suite(ici: x, la: z) {
                case .rien: continue
                case .ajouter(let l): changer(m.id) { $0.messages += l.map(Self.message); $0.nom = z["t"]?.string ?? $0.nom; $0.dernierAppel = [$0.dernierAppel, ts].compactMap { $0 }.max(); if !l.isEmpty { $0.neuf = true } }; continue
                case .aPart: changer(m.id) { $0.partagee = nil }
                }
            }
            let lieu = classeur(id)?.depots.first { projet($0) != nil } ?? donnees.projets.first { $0.sans == true }?.id ?? donnees.projets.last?.id ?? UUID()
            var f = Fil(projet: lieu); f.classeur = id; f.partagee = z.u; f.genre = z["a"]?.string; f.nom = z["t"]?.string; f.dernierAppel = ts; f.messages = (z["ms"]?.array ?? []).map(Self.message); f.neuf = true; donnees.fils.append(f)
        }
        return Self.textes(r.cls["c"]) != k.instructions
    }
    /// Vrai si quelque chose d'ici n'est pas encore parti. Les fichiers comptent par leur numéro : leur texte ne change pas.
    func aPartager(_ k: Classeur) -> Bool {
        guard let p = k.partage, !p.lit else { return false }; guard let b = p.base else { return true }
        let m = paquet(k, textes: false).marques, f = (k.fichiers ?? []).filter { $0.image != true && $0.t > 0 }; return f.contains { b[$0.id.mot] == nil } || m.contains { b[$0.key] != $0.value } || b.count != m.count + f.count
    }
    var partageOuvert: Bool { compte.connecte && PartageClasseurs.commun.pret }
}

/// Les échanges avec le serveur, chacun à leur tour. Le serveur ne reçoit que du texte chiffré.
@MainActor @Observable
final class PartageClasseurs {
    static let commun = PartageClasseurs()
    /// Le serveur sait partager. Rien ne se montre tant que non.
    private(set) var pret = false
    @ObservationIgnored private var occupe = false
    @ObservationIgnored private var vu = Date.distantPast

    static func jeton(_ mot: String) -> String { SHA256.hash(data: Data(mot.utf8)).map { String(format: "%02x", $0) }.joined() }
    private static func nom(_ n: String, _ p: Classeur.Partage) throws -> String { try Synchro.chiffrer(J.objet([("n", .texte(n))]).ecrit, p.cle, p.id) }
    static func dire(_ e: Error) -> String { switch (e as? Atelier.Panne)?.code { case "gros": L("Ce classeur est trop gros pour être partagé. Retirez des fichiers ou des discussions."); default: L("Le partage n’a pas pu se faire. Réessayez.") } }

    func voir(_ c: Chantier) async { guard c.compte.connecte, !pret else { return }; do { _ = try await c.compte.rpc("partage_lire"); pret = true } catch { if (error as? Atelier.Panne)?.code != "404", (error as? Atelier.Panne) != nil { pret = false } } }
    /// Un passage sur tous les classeurs partagés. Sans rien de neuf, il ne demande que le numéro de version.
    func passer(_ c: Chantier, tout: Bool = false) async {
        guard c.compte.connecte, tout || Date().timeIntervalSince(vu) > 50 else { return }; vu = Date(); await voir(c); guard pret, !occupe else { return }; occupe = true; defer { occupe = false }; await c.noterOrigines()
        for k in c.classeurs { guard let p = k.partage else { continue }
            do {
                if !tout, !c.aPartager(k), let v = p.v {
                    let l = try await c.compte.rpc("partage_lire", [("p", .texte(p.id)), ("p_version", .nombre(String(v)))]); guard l.estObjet else { throw Atelier.Panne("sorti") }
                    if l["donnees"]?.string == nil, l["droit"]?.string == p.droit, l["membres"]?.array?.count == p.membres?.count { continue }
                }
                if try await echanger(c, k.id) { c.annonce = L("Les instructions de \(c.classeur(k.id)?.nom ?? k.nom) ont été changées par une autre personne.") }
            } catch {
                switch (error as? Atelier.Panne)?.code {
                case "sorti", "code": oublier(c, k.id); c.annonce = L("\(k.nom) n’est plus partagé avec vous. Ce que vous aviez reçu reste ici.")
                case "gros": c.changerClasseur(k.id) { $0.partage?.panne = Self.dire(error) }
                default: c.changerClasseur(k.id) { $0.partage?.panne = L("Le dernier échange n’a pas abouti. Un nouvel essai se fera tout seul.") }
                }
            }
        }
    }
    func oublier(_ c: Chantier, _ id: UUID) { c.changerClasseur(id) { $0.partage = nil }; for f in c.donnees.fils where f.classeur == id && f.partagee != nil { c.changer(f.id) { $0.partagee = nil } } }
    /// Un échange complet. Vrai si les instructions ont changé.
    private func echanger(_ c: Chantier, _ id: UUID) async throws -> Bool {
        for _ in 0..<4 {
            guard let p = c.classeur(id)?.partage else { return false }
            let l = try await c.compte.rpc("partage_lire", [("p", .texte(p.id)), ("p_version", .nombre("0"))]); guard l.estObjet, let d = l["donnees"]?.string, let droit = l["droit"]?.string else { throw Atelier.Panne("sorti") }
            guard let j = J.lire(try Synchro.dechiffrer(d, p.cle, p.id)), var la = Paquet(j) else { throw Atelier.Panne("version") }
            let membres = (l["membres"]?.array ?? []).map { m in Classeur.Membre(u: m.u, n: String((m["nom"]?.string.flatMap { try? Synchro.dechiffrer($0, p.cle, p.id) }.flatMap(J.lire)?["n"]?.string ?? "?").prefix(60)), droit: m["droit"]?.string ?? "lire", moi: m["moi"]?.bool == true ? true : nil) }
            guard let k = c.classeur(id), k.partage?.id == p.id else { return false }
            // À partir d'ici, tout se fait d'un trait. Le numéro du classeur est le même pour tous.
            let v = l["version"]?.int ?? 0; la.cls["u"] = .texte(id.mot); c.changerClasseur(id) { $0.partage?.droit = droit; $0.partage?.membres = membres }
            let regles = c.recevoir(Paquet.reunir(p.base ?? [:], c.paquet(k), la, lit: droit == "lire"), id); guard let n = c.classeur(id) else { return false }; let apres = c.paquet(n)
            let fini = { (b: [String: String], v: Int?) in c.changerClasseur(id) { $0.partage?.base = b; if let v { $0.partage?.v = v; $0.partage?.panne = nil } } }
            if droit == "lire" || apres.marques == la.marques { fini(la.marques, v); return regles }
            let z = try Synchro.chiffrer(apres.j.ecrit, p.cle, p.id); guard z.count <= 4_000_000 else { throw Atelier.Panne("gros") }
            // Une autre personne vient d'écrire : on recommence depuis ce qu'elle a mis.
            guard try await c.compte.rpc("partage_ecrire", [("p", .texte(p.id)), ("p_version", .nombre(String(v))), ("p_donnees", .texte(z))]).bool == true else { fini(la.marques, nil); continue }
            fini(apres.marques, v + 1); return regles
        }
        throw Atelier.Panne("occupe")
    }

    // MARK: Inviter, entrer, partir

    func ouvrir(_ c: Chantier, _ id: UUID) async throws {
        guard let k = c.classeur(id), k.partage == nil else { return }; await c.noterOrigines()
        // Le numéro vient de la base, et la clé en dépend : une première copie vide, puis la vraie.
        let cle = Synchro.nouveauCode(); guard let i = try await c.compte.rpc("partage_creer", [("p_donnees", "-"), ("p_nom", "-")]).string else { throw Atelier.Panne("synchro") }
        let p = Classeur.Partage(id: i, cle: cle, droit: "proprio"), z = try Synchro.chiffrer(c.paquet(k).j.ecrit, cle, i)
        guard z.count <= 4_000_000 else { _ = try? await c.compte.rpc("partage_supprimer", [("p", .texte(i))]); throw Atelier.Panne("gros") }
        _ = try await c.compte.rpc("partage_ecrire", [("p", .texte(i)), ("p_version", .nombre("1")), ("p_donnees", .texte(z))]); _ = try await c.compte.rpc("partage_nom", [("p", .texte(i)), ("p_nom", .texte(try Self.nom(c.nomPartage, p)))])
        c.changerClasseur(id) { $0.partage = p }; await passer(c, tout: true)
    }
    func inviter(_ c: Chantier, _ p: Classeur.Partage, _ droit: String) async throws -> String { let i = Invitation.neuve(p.id, p.cle); _ = try await c.compte.rpc("partage_inviter", [("p", .texte(p.id)), ("p_jeton", .texte(Self.jeton(i.mot))), ("p_droit", .texte(droit))]); return i.texte }
    /// Rend ce qui ne va pas, ou rien si la personne est entrée.
    func entrer(_ c: Chantier, _ t: String) async -> String? {
        guard let i = Invitation.lire(t) else { return L("Ce code n’est pas complet.") }; if let k = c.classeurs.first(where: { $0.partage?.id == i.id }) { return L("Vous êtes déjà dans \(k.nom).") }
        do {
            let p = Classeur.Partage(id: i.id, cle: i.cle, droit: "lire")
            guard let n = try await c.compte.rpc("partage_entrer", [("p_jeton", .texte(Self.jeton(i.mot))), ("p_nom", .texte(try Self.nom(c.nomPartage, p)))]).string, !n.isEmpty else { return L("Ce code a déjà servi, ou il a plus de 7 jours. Demandez-en un autre.") }
            pret = true; let k = c.nouveauClasseur(L("Classeur partagé")); c.changerClasseur(k.id) { $0.partage = .init(id: n, cle: i.cle, droit: "lire") }; await passer(c, tout: true)
            c.ouvrirClasseur(k.id, .instructions); c.annonce = L("Vous êtes dans \(c.classeur(k.id)?.nom ?? k.nom). Relisez ses instructions : l’IA les suivra ici."); return nil
        } catch { return Self.dire(error) }
    }
    func droit(_ c: Chantier, _ id: UUID, _ u: String, _ d: String?) async {
        guard let p = c.classeur(id)?.partage else { return }
        do { _ = try await c.compte.rpc("partage_droit", [("p", .texte(p.id)), ("p_qui", .texte(u)), ("p_droit", d.map(J.texte) ?? .nul)]); c.changerClasseur(id) { k in if let d { if let i = k.partage?.membres?.firstIndex(where: { $0.u == u }) { k.partage?.membres?[i].droit = d } } else { k.partage?.membres?.removeAll { $0.u == u } } }; if d == nil { c.annonce = L("Personne retirée. Ce qu’elle a déjà reçu reste chez elle.") } } catch { c.annonce = Self.dire(error) }
    }
    func finir(_ c: Chantier, _ id: UUID) async {
        guard let p = c.classeur(id)?.partage else { return }
        do {
            if p.droit == "proprio" { _ = try await c.compte.rpc("partage_supprimer", [("p", .texte(p.id))]) } else { _ = try await c.compte.rpc("partage_droit", [("p", .texte(p.id)), ("p_qui", .texte(p.membres?.first { $0.moi == true }?.u ?? c.compte.numero ?? "")), ("p_droit", .nul)]) }
            oublier(c, id); c.annonce = L("Ce classeur n’est plus partagé.")
        } catch { c.annonce = Self.dire(error) }
    }
}

// MARK: Les pages

/// La partie « Personnes » des réglages d'un classeur. Rien tant que le serveur ne sait pas partager.
struct PersonnesVue: View {
    @Environment(Chantier.self) private var c
    let k: Classeur
    @State private var attend = false
    @State private var code: String?
    private var s: PartageClasseurs { .commun }
    private func nom(_ d: String) -> String { d == "proprio" ? L("Propriétaire") : d == "modifier" ? L("Peut modifier") : L("Peut lire") }
    private func faire(_ f: @escaping () async throws -> Void) { attend = true; Task { do { try await f() } catch { c.annonce = PartageClasseurs.dire(error) }; attend = false } }
    var body: some View {
        Group {
            if let p = k.partage {
                let maitre = p.droit == "proprio"; titre
                VStack(alignment: .leading, spacing: 10) {
                    ForEach(p.membres ?? []) { m in HStack {
                        VStack(alignment: .leading, spacing: 1) { Text(m.moi == true ? L("Vous") : m.n).bold(); Text(nom(m.droit)).font(.callout).foregroundStyle(Palette.doux) }; Spacer()
                        if maitre, m.moi != true {
                            Picker("", selection: Binding { m.droit } set: { d in Task { await s.droit(c, k.id, m.u, d) } }) { Text(nom("modifier")).tag("modifier"); Text(nom("lire")).tag("lire") }.labelsHidden().fixedSize().accessibilityLabel(L("Droit de \(m.n)"))
                            Button(L("Retirer")) { Task { await s.droit(c, k.id, m.u, nil) } }.buttonStyle(Second()).accessibilityLabel(L("Retirer \(m.n)"))
                        }
                    } }
                    if let e = p.panne { Text(e).font(.callout).foregroundStyle(Palette.rouge) }
                    HStack {
                        if maitre { Menu(L("Inviter")) { Button(L("Lire et modifier")) { faire { code = try await s.inviter(c, p, "modifier") } }; Button(L("Lire seulement")) { faire { code = try await s.inviter(c, p, "lire") } } }.fixedSize().disabled(attend) }
                        Button(maitre ? L("Arrêter le partage") : L("Quitter ce classeur")) { c.demander(maitre ? L("Arrêter le partage ?") : L("Quitter ce classeur ?"), maitre ? L("La copie en ligne est supprimée. Chacun garde ce qu’il a déjà reçu.") : L("Vous ne recevrez plus rien. Ce que vous avez déjà reçu reste ici."), oui: maitre ? L("Arrêter") : L("Quitter"), danger: true) { if $0 { Task { await s.finir(c, k.id) } } } }.buttonStyle(Second())
                    }
                    if let code {
                        Text(L("Donnez ce code")).font(.headline); Text(L("Il sert une seule fois, pendant 7 jours. Envoyez-le à la personne : elle ouvre Working Bob, « Nouveau classeur », « J’ai une invitation ».")).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true)
                        Text(verbatim: code).font(.wb(size: 12, design: .monospaced)).textSelection(.enabled).padding(10).frame(maxWidth: .infinity).cadre(Palette.champ, coins: 10); Button(L("Copier le code")) { PortailMac.copier(code); c.annonce = L("Code copié") }.buttonStyle(Second())
                    }
                    Text(L("Chacun voit le nom, les instructions, les souvenirs, les dépôts GitHub et les textes des fichiers. Une discussion n’est vue que si vous la partagez, depuis « Ce que l’IA reçoit ici ».")).font(.callout).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true)
                }.padding(16).frame(maxWidth: .infinity, alignment: .leading).cadre()
            } else if !c.compte.connecte {
                titre; HStack { VStack(alignment: .leading, spacing: 1) { Text(L("Partager ce classeur")); Text(L("Il faut un compte Thanks Bob")).foregroundStyle(Palette.doux) }; Spacer(); Button(L("Se connecter")) { c.rubrique = .compte; c.page = .reglages; c.compte.connecter = true }.buttonStyle(Second()) }.padding(16).cadre()
            } else if s.pret {
                titre; HStack { VStack(alignment: .leading, spacing: 1) { Text(L("Partager ce classeur")); Text(L("Avec le droit de lire, ou de modifier")).foregroundStyle(Palette.doux) }; Spacer(); Button(L("Partager")) {
                    c.demander(L("Partager \(k.nom) ?"), L("Les personnes invitées verront le nom, les instructions, les souvenirs, les dépôts GitHub et les textes des fichiers de ce classeur. Vos discussions, vos images et vos dossiers restent ici.") + " " + L("Tout est chiffré avant de partir : seules les personnes invitées peuvent le lire."), oui: L("Partager")) { oui in if oui { faire { try await s.ouvrir(c, k.id) } } }
                }.buttonStyle(Second()).disabled(attend) }.padding(16).cadre()
            }
        }
        .task { await s.voir(c) }
    }
    private var titre: some View { Text(L("Personnes")).font(.headline) }
}
/// Entrer dans un classeur partagé avec le code reçu.
struct RejoindreVue: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    @State private var t = ""
    @State private var panne: String?
    @State private var attend = false
    var body: some View {
        Feuille(L("Entrer dans un classeur partagé"), large: 480) {
            Text(L("Collez le code que la personne vous a donné.")).foregroundStyle(Palette.doux); Zone(vide: "", t: $t, haut: 90).accessibilityLabel(L("Code d’invitation")); if let panne { Text(panne).foregroundStyle(Palette.rouge) }
        } bas: {
            Button(L("Annuler")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            Button(L("Entrer")) { attend = true; Task { panne = await PartageClasseurs.commun.entrer(c, t); attend = false; if panne == nil { fermer() } } }.buttonStyle(Premier()).disabled(attend || t.isEmpty)
        }
    }
}
#endif
