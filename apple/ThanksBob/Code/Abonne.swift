#if os(macOS)
import AppKit
import Atelier
import Observation

// L'abonnement Claude ou ChatGPT de la personne, le travail de nuit sur son serveur, et le lien qui partage une discussion.

/// Les lignes d'un outil qui travaille, dans l'ordre.
private final class Lecteur: @unchecked Sendable { var reste = Data(), session: String?, texte = "", reponse: String?, erreur: String?, limite: Date?, u: Tokens?, lu: Int?, par: String?, max: Int?, fin: Int?, suite: CheckedContinuation<Void, Never>?
    func finir(_ c: Int) { fin = c; suite?.resume(); suite = nil }
}
extension Chantier {
    // MARK: L'abonnement

    func chercherAbonnements() async { if let l: [Abonnement.Etat] = try? await Liaison.commune.faire(.abonnements(reglagesOutils)) { abonnements = l } }
    /// Comment lancer chaque outil, avec ses variables gardées dans le trousseau.
    var reglagesOutils: [String: ReglagesOutil] {
        var d = aise.outils ?? [:]
        for o in Abonnement.allCases { if let v = Trousseau.lire("outil-" + o.rawValue) { var x = d[o.rawValue] ?? ReglagesOutil(); x.env = Preferences.variables(v); d[o.rawValue] = x } }
        return d
    }
    /// Les IA d'un abonnement connecté : celle que l'outil choisit seul, puis les autres.
    var iasAbonnees: [IA] {
        abonnements.filter { $0.connecte != false }.flatMap { e in ([Abonnement.Modele(id: "", nom: e.outil.nom)] + e.modeles).map { IA(id: "cli-\(e.outil.rawValue)~\($0.id)", nom: $0.nom, api: nil, chez: nil, mo: 0, fenetre: 200_000, abo: e.outil, modele: $0.id.isEmpty ? nil : $0.id) } }
    }
    /// L'outil travaille dans le dossier et garde sa propre mémoire de la discussion : seul ce qu'il n'a pas vu part.
    func parAbonnement(_ id: UUID, _ p: Projet, _ o: Abonnement, _ x: IA, _ eff: Effort, _ m: inout MessageCode, _ k: Cours) async throws {
        guard let f = donnees.fils.first(where: { $0.id == id }), let d = f.messages.last else { return }
        let ecrit = modeDe(f) == .agent
        if ecrit, !f.attente.isEmpty { m.panne = true; m.texte = L("Gardez ou refusez d’abord les modifications qui attendent : \(o.nom) écrit directement dans le dossier."); return }
        if ecrit, d.points == nil, p.sans != true, !direct(f) { guard await demander(L("Laisser \(o.nom) écrire dans ce dossier ?"), L("Ce dépôt n’utilise pas Git : aucun point de retour ne peut être gardé avant."), oui: L("Autoriser"), fil: id, carte: true) else { throw CancellationError() } }
        let vieille = f.sessions?[o.rawValue].flatMap { $0.jusqua < f.messages.count ? $0 : nil }, autres = lieux(f).dropFirst()
        var t = ditMode(f); if !t.isEmpty { t += "\n\n" }
        if vieille == nil { let s = souhaits; if !s.isEmpty { t += s + "\n\n" } }
        // Ce que la personne a écrit et rangé pour ce classeur part avec la première demande, puis seulement s'il change.
        let part = ecritPar(f) + joints(f, d.texte), marque = part.isEmpty ? "" : Machine.empreinte(part), change = marque != f.vu?[o.rawValue] ?? ""
        if !part.isEmpty, vieille == nil || change { t += part + "\n\n" } else if change { t += "[Working Bob: the instructions and notes given earlier in this discussion no longer apply.]\n\n" }
        if vieille == nil, let r = donnees.regles, !r.isEmpty { t += L("Règles de la personne :"); t += "\n\(r.prefix(8000))\n\n" }
        if vieille == nil, !autres.isEmpty { let l = autres.map(\.projet.chemin).joined(separator: "\n"); t += L("Les autres dépôts de cette discussion :"); t += "\n\(l)\n\n" }
        var passe: [String] = []; for g in f.messages.dropFirst(vieille?.jusqua ?? (f.resume == nil ? 0 : f.resumeA ?? 0)).dropLast() where g.panne != true && !g.texte.isEmpty { passe.append((g.deMoi ? "> " : "") + g.texte) }
        var avant = String(passe.joined(separator: "\n\n").suffix(30000)); if vieille == nil, let r = f.resume { avant = r + (avant.isEmpty ? "" : "\n\n" + avant) }
        if !avant.isEmpty { t += L("Notre discussion jusqu’ici :"); t += "\n\n\(avant)\n\n"; t += L("Nouvelle demande :"); t += "\n" }
        t += regarde(id); if let y = d.piece { t += L("Document « \(d.nomPiece ?? "") » :"); t += "\n\(y)\n\n" }; t += d.texte + k.plus
        if vieille == nil { for y in (classeur(f.classeur)?.fichiers ?? []).filter({ $0.image == true }).prefix(5) { let ou = FichiersClasseur.place.appending(path: y.id.uuidString).path(percentEncoded: false); t += "\n\n\(y.n) : \(ou)" } }
        for n in d.images ?? [] { let ou = Images.place.appending(path: n).path(percentEncoded: false); t += "\n\n"; t += L("Image jointe"); t += " : \(ou)" }

        let dit = AbonneDit(session: vieille?.id, modele: x.modele, ecrit: ecrit, effort: donnees.efforts[x.id] == nil ? nil : eff.rawValue, plus: autres.map(\.projet.chemin), reglages: reglagesOutils[o.rawValue])
        let l = try await tourner(o, p.chemin, dit, t, k)
        // Ce qui a changé se relit dans tous les cas, même après un arrêt.
        if ecrit { await changements(f, d, &m) }
        await tenir(id, o, l, x, passe: f.messages.map(\.texte).joined())
        if let u = l.u { var c = MessageCode.Compte(); c.u = u; c.dollars = 0; m.compte = c; if !(aise.sansusage ?? []).contains(o.rawValue) { _ = donnees.journal.noter(x.id, u, gratuit: true, estime: false) } }
        changer(id) { $0.vu = ($0.vu ?? [:]).merging([o.rawValue: marque]) { $1 } }
        if let s = l.session { let i = f.messages.count + 1; changer(id) { $0.sessions = ($0.sessions ?? [:]).merging([o.rawValue: .init(id: s, jusqua: i)]) { $1 } } }
        m.texte = (l.reponse ?? l.texte).trimmingCharacters(in: .whitespacesAndNewlines)
        try Task.checkCancellation()
        if let e = l.erreur ?? (l.fin == 0 ? nil : "") {
            m.panne = true; changer(id) { $0.sessions?[o.rawValue] = nil }
            let quoi = l.limite.map { L("La limite de votre abonnement est atteinte. Elle se termine à \(Heures.heure($0)).") } ?? (e.isEmpty ? L("\(o.nom) s’est arrêté.") : "\(o.nom) : \(e)"); m.texte = [m.texte == e ? "" : m.texte, quoi].filter { !$0.isEmpty }.joined(separator: "\n\n")
        }
    }
    /// Lance l'outil et lit tout ce qu'il dit, jusqu'à la fin. `k` : où montrer le texte et les gestes.
    private func tourner(_ o: Abonnement, _ chemin: String, _ dit: AbonneDit, _ t: String, _ k: Cours?) async throws -> Lecteur {
        let l = Lecteur()
        let n = try await Liaison.commune.abonne(o, chemin, dit, t, recu: { b in
            l.reste.append(b)
            while let i = l.reste.firstIndex(of: 10) {
                let s = String(decoding: l.reste[l.reste.startIndex..<i], as: UTF8.self); l.reste = Data(l.reste[l.reste.index(after: i)...])
                if let e = J.lire(s)?["bob_erreur"]?.string { l.erreur = l.erreur ?? e; continue }
                guard let y = o.lire(s, par: l.par) else { continue }
                l.session = y.session ?? l.session; l.erreur = y.erreur ?? l.erreur; l.limite = y.limite ?? l.limite; l.reponse = y.reponse ?? y.dernier ?? l.reponse; l.u = y.u ?? l.u; l.lu = y.lu ?? l.lu; l.par = y.par ?? l.par; l.max = y.max ?? l.max
                if y.neuf, !l.texte.isEmpty { l.texte += "\n\n" }; if let z = y.texte { l.texte += z; k?.direct = l.texte }
                for g in y.gestes { k?.gestes.append(Etape(.lance, g)) }
            }
        }, fini: { l.finir($0) })
        await withTaskCancellationHandler { await withCheckedContinuation { c in if l.fin != nil { c.resume() } else { l.suite = c } } } onCancel: { Liaison.commune.dire(.arreter(n)) }
        return l
    }
    /// Ce que l'IA avait en tête à sa dernière étape, dit par l'outil. S'il ne le dit pas, rien ne s'affiche plutôt qu'un faux chiffre.
    private func tenir(_ id: UUID, _ o: Abonnement, _ l: Lecteur, _ x: IA, passe: String) async {
        var n = l.lu ?? 0, max = l.max ?? 0
        if o == .codex, let s = l.session, let y: [Int] = try? await Liaison.commune.faire(.memoire(o, s, reglagesOutils[o.rawValue])), y.count == 2 { n = y[0]; max = y[1] }
        guard n > 0, max > 1 else { return changer(id) { $0.contexte = nil } }
        let dis = min(n, Self.jetons(passe)); changer(id) { $0.contexte = .init(discussion: dis, fichiers: n - dis, max: max, outil: o) }
    }
    /// L'outil garde lui-même la discussion : il la résume sans rien changer, puis repart dans une session neuve avec ce résumé.
    /// Une demande à part, dans un dossier vide : l'outil n'y lit et n'y écrit rien.
    func unAbonne(_ o: Abonnement, _ x: IA, _ t: String) async throws -> String {
        let d: String = try await Liaison.commune.faire(.sansProjet), l = try await tourner(o, d, AbonneDit(session: nil, modele: x.modele, ecrit: false, effort: nil, plus: [], reglages: reglagesOutils[o.rawValue]), t, nil); try Task.checkCancellation()
        if let u = l.u, !(aise.sansusage ?? []).contains(o.rawValue) { _ = donnees.journal.noter(x.id, u, gratuit: true, estime: false) }
        let r = (l.reponse ?? l.texte).trimmingCharacters(in: .whitespacesAndNewlines); guard l.erreur == nil, l.fin == 0, !r.isEmpty else { throw Atelier.Panne("ia") }; return r
    }
    func resumerAbonne(_ f: Fil, _ o: Abonnement, _ x: IA, _ k: Cours) async throws {
        guard let p = donnees.projets.first(where: { $0.id == f.projet }) else { throw CancellationError() }
        let suit = f.sessions?[o.rawValue].flatMap { $0.jusqua <= f.messages.count ? $0 : nil }
        var t = L("Résume notre discussion pour pouvoir la continuer sans la relire : ce qui est demandé, ce qui est décidé, ce qui est fait et ce qui reste. Garde les noms de fichiers, les commandes et les valeurs exactes. Soixante lignes au plus. Ne lance aucun outil et ne change aucun fichier.")
        if suit == nil { t += "\n\n" + String(((f.resume.map { $0 + "\n\n" } ?? "") + f.messages.dropFirst(f.resumeA ?? 0).filter { $0.panne != true }.map { ($0.deMoi ? "> " : "") + $0.texte }.joined(separator: "\n\n")).suffix(300_000)) }
        let l = try await tourner(o, p.chemin, AbonneDit(session: suit?.id, modele: x.modele, ecrit: false, effort: nil, plus: [], reglages: reglagesOutils[o.rawValue]), t, nil)
        if let u = l.u, !(aise.sansusage ?? []).contains(o.rawValue) { _ = donnees.journal.noter(x.id, u, gratuit: true, estime: false) }
        try Task.checkCancellation()
        let r = (l.reponse ?? l.texte).trimmingCharacters(in: .whitespacesAndNewlines); guard l.erreur == nil, l.fin == 0, !r.isEmpty else { throw Atelier.Panne("resume") }
        changer(f.id) { $0.resume = r; $0.resumeA = f.messages.count; $0.sessions?[o.rawValue] = nil; $0.contexte?.discussion = Self.jetons(r); $0.contexte?.fichiers = 0 }
    }
    /// Compare les fichiers au point gardé avant la demande.
    private func changements(_ f: Fil, _ d: MessageCode, _ m: inout MessageCode) async {
        guard let points = donnees.fils.first(where: { $0.id == f.id })?.messages.first(where: { $0.id == d.id })?.points else { return }
        var b: [Bilan] = [], avant: [Ecriture] = []
        for (pre, p) in lieux(f) {
            guard let n = points[p.id.uuidString], let vus: [EtatGit.F] = try? await Liaison.commune.faire(.pointVoir(p.chemin, n)) else { continue }
            let l = vus.map(\.p).filter { !Depot.secret($0) }.prefix(200).map { $0 }; guard !l.isEmpty else { continue }
            guard let a: [String?] = try? await Liaison.commune.faire(.pointLire(p.chemin, n, l)), let h: [Lecture] = try? await Liaison.commune.faire(.lire(p.chemin, l)) else { continue }
            for (i, q) in l.enumerated() where a[i] != nil || h[i].h != nil { b.append(Bilan(p: pre + q, neuf: a[i] == nil, d: Depot.differences(a[i], h[i].h), retire: h[i].h == nil ? true : nil)); avant.append(Ecriture(p: pre + q, h: a[i], s: h[i].h.map(Machine.empreinte) ?? "")) }
        }
        if !b.isEmpty { m.bilan = b; m.avant = avant; m.suite = .ecrit }
    }
    /// Ouvre un terminal pour installer ou connecter un outil : la personne voit tout.
    func auTerminal(_ commande: String) { donnees.bas = true; let s = Session(self, nil, commande: commande) { [weak self] in Task { await self?.chercherAbonnements() } }; sessions.append(s); session = s.id }

    // MARK: Travail de nuit

    static func motifNuit(_ e: Error) -> String {
        guard let p = e as? Atelier.Panne else { return L("Le Mac n’a pas pu le faire.") }
        return switch p.code {
        case "adresse": L("Cette adresse n’a pas la bonne forme. Exemple : bob@203.0.113.10")
        case "cle": L("Le serveur a refusé votre clé SSH. Ajoutez la clé de ce Mac chez votre hébergeur.")
        case "empreinte": L("Ce serveur n’est plus celui que ce Mac connaît. Vérifiez auprès de votre hébergeur avant de continuer.")
        case "injoignable": L("Ce serveur ne répond pas. Vérifiez l’adresse et qu’il est allumé.")
        case "gros": L("Ce dépôt est trop gros pour être envoyé : 500 Mo au plus.")
        case "sousdossier": L("Ouvrez le dossier principal du dépôt, pas un dossier dedans.")
        case "sansgit": L("Ce dépôt n’utilise pas Git, ou Git n’est pas installé.")
        default: p.dit.isEmpty ? L("Le serveur a répondu une erreur.") : p.dit
        }
    }
    func confier(_ t: Travail) async -> String? {
        guard let p = donnees.projets.first(where: { $0.id == t.projet }) else { return L("Ce fichier ou ce dossier n’existe plus.") }
        do { try await Liaison.commune.faire(.nuitConfier(t, p.chemin)); donnees.nuit = [t] + (donnees.nuit ?? []); return nil } catch { return Self.motifNuit(error) }
    }
    /// Confie un travail à Claude ou à ChatGPT en ligne, avec leur outil installé ici. Le message passe par un fichier : aucun terminal n'en lit les guillemets.
    func enLigne(_ m: String, _ o: Abonnement, _ projet: UUID) async -> String? {
        guard let p = donnees.projets.first(where: { $0.id == projet }) else { return L("Ce fichier ou ce dossier n’existe plus.") }
        do {
            let f: String = try await Liaison.commune.faire(.message(m), String.self), r = aise.outils?[o.rawValue], q = { (t: String) in "'" + t.replacingOccurrences(of: "'", with: "'\\''") + "'" }
            let env = r?.dossier.map { (o == .claude ? "CLAUDE_CONFIG_DIR=" : "CODEX_HOME=") + q(($0 as NSString).expandingTildeInPath) + " " } ?? "", prog = r?.commande.map(q) ?? o.rawValue
            choisir(p.id); accueillir(); donnees.bas = true
            let s = Session(self, p.chemin, commande: "T=\"$(cat \(q(f)))\"; rm -f \(q(f)); \(env)\(prog) \(o == .claude ? "--cloud" : "exec --cloud") \"$T\""); sessions.append(s); session = s.id; return nil
        } catch { return Self.motifNuit(error) }
    }
    /// Où en sont les travaux. Les pannes de réseau se taisent : la prochaine visite réessaie.
    func suivreNuit() async {
        let l = (donnees.nuit ?? []).filter { $0.etape == .marche }
        for g in Dictionary(grouping: l, by: { $0.hote + " " + ($0.port ?? "") }).values {
            guard let r: [Travail] = try? await Liaison.commune.faire(.nuitSuivre(g)) else { continue }
            for y in r { if let i = donnees.nuit?.firstIndex(where: { $0.id == y.id }), donnees.nuit![i] != y { donnees.nuit![i] = y; if y.etape != .marche { annonce = L("Travail de nuit terminé : \(String(y.demande.prefix(50)))") } } }
        }
    }
    /// Remet le travail dans le projet, avec une discussion qui raconte ce qui a été fait.
    func reprendreNuit(_ t: Travail) async {
        guard let p = donnees.projets.first(where: { $0.id == t.projet }) else { annonce = L("Ce fichier ou ce dossier n’existe plus."); return }
        do {
            var dit = t.reponse, r = RetourNuit(fichiers: [], branche: nil); if t.change { r = try await Liaison.commune.faire(.nuitReprendre(t, p.chemin)) } else { try? await Liaison.commune.faire(.nuitEffacer(t, p.chemin)) }
            if let b = r.branche { dit += "\n\n" + L("Vos fichiers ont changé entre-temps. Le travail est rangé dans la branche \(b).") } else if !r.fichiers.isEmpty { dit += "\n\n" + L("Fichiers changés :") + "\n" + r.fichiers.prefix(50).map { "- " + $0 }.joined(separator: "\n") }
            var a = MessageCode(deMoi: false, texte: dit.isEmpty ? L("Terminé, aucun fichier changé") : dit); a.modele = t.outil.nom
            var f = Fil(projet: p.id); f.messages = [MessageCode(deMoi: true, texte: t.demande), a]; donnees.fils.append(f); donnees.nuit?.removeAll { $0.id == t.id }; aller(f.id); await relire()
        } catch { annonce = Self.motifNuit(error) }
    }
    func retirerNuit(_ t: Travail) async {
        do { try await Liaison.commune.faire(.nuitEffacer(t, donnees.projets.first { $0.id == t.projet }?.chemin)); donnees.nuit?.removeAll { $0.id == t.id } }
        catch { let dit = Self.motifNuit(error); demander(L("Le serveur ne répond pas. Retirer quand même de la liste ?"), dit + "\n\n" + L("Le travail peut continuer sur le serveur."), oui: L("Retirer")) { if $0 { self.donnees.nuit?.removeAll { $0.id == t.id } } } }
    }

    // MARK: Partager une discussion

    /// Tout est dans l'adresse, après le « # » : aucun serveur ne reçoit la discussion. Même forme que docs/js/partage.js.
    static func lien(_ f: Fil) -> (url: String, coupe: Int)? {
        let l = f.messages.filter { !$0.texte.isEmpty && $0.panne != true }
        for i in l.indices {
            var x: J = ["v": 1, "t": .texte(String(f.titre.prefix(200))), "m": .liste(l[i...].map { .liste([$0.deMoi ? 1 : 0, .texte($0.texte)]) })]; if i > 0 { x["c"] = .nombre(String(i)) }
            guard let d = try? (Data(x.ecrit.utf8) as NSData).compressed(using: .zlib) as Data else { return nil }
            let s = d.base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: ""); if s.count <= 24000 { return ("https://app.thanksbob.app/invite.html#" + s, i) }
        }
        return nil
    }
    func partager(_ id: UUID) {
        guard let f = donnees.fils.first(where: { $0.id == id }), let l = Self.lien(f) else { annonce = L("Cette discussion ne peut pas être partagée."); return }
        demander(L("Copier un lien vers cette discussion ?"), L("La personne qui a ce lien lit une copie de la discussion, sans compte. Tout est dans le lien : il ne peut pas être repris. Vérifiez qu’elle ne contient ni mot de passe ni clé."), oui: L("Copier le lien"), fil: id) { oui in
            guard oui else { return }; NSPasteboard.general.clearContents(); NSPasteboard.general.setString(l.url, forType: .string); self.annonce = l.coupe > 0 ? L("Lien copié. Le début de la discussion n’a pas tenu dans le lien.") : L("Lien copié.")
        }
    }
}
extension Liaison {
    @MainActor func abonne(_ o: Abonnement, _ dossier: String, _ d: AbonneDit, _ message: String, recu: @escaping @MainActor (Data) -> Void, fini: @escaping @MainActor (Int) -> Void) async throws -> Int { try await suivre(recu, fini) { .abonne($0, o, dossier, d, message) } }
}
#endif
