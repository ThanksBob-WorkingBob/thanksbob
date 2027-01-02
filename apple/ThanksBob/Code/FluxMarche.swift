#if os(macOS)
import Atelier
import Foundation

// Un flux en marche : chaque agent travaille dans sa propre discussion, remet son résultat au suivant, et la personne valide là où elle l'a demandé. Même travail que docs/js/flux-marche.js.
// Un lancement est une discussion comme pour les autres agents ; `lan.fx` garde le schéma du départ et ce qui reste à faire, pour reprendre après une fermeture. Les calculs sont dans FluxRegles.swift.

/// Ce qu'un élément a rendu : son texte, les cas choisis, et ce que la personne vient d'accepter.
private struct Fait: Sendable { var t = "", choix: [Int]? = nil, ok: String? = nil }
/// Le flux s'arrête sans panne : la personne a refusé, ou a arrêté un élément.
private struct ArretFlux: Error { var refus: Bool }

extension Chantier {
    /// Les applications reliées, par leur numéro.
    var applisReliees: [String] { serveurs.liste.filter { serveurs.etats[$0.id] != .connexion }.map(numeroApp) }
    func manquesFlux(_ r: ReglagesAgent) -> [(b: Int, q: FluxAgent.Manque, app: String?)] { r.flux?.manques(rythme: r.rythme, boite: r.boite, depot: r.depot, liees: applisReliees) ?? [] }

    private func noterFlux(_ id: UUID, _ f: (inout FluxParti) -> Void) { noterLan(id) { if var x = $0.fx { f(&x); $0.fx = x } } }
    /// Mène le lancement jusqu'au bout, ou le reprend là où il en était.
    func menerFlux(_ id: UUID) {
        guard !occupe(id), filDe(id)?.lan?.fx != nil else { return }
        let k = Cours(); cours[id] = k; changer(id) { $0.arret = nil }; noterLan(id) { $0.e = .cours; $0.fx?.vif = nil }; k.tache = Task { await self.marcher(id, k) }
    }
    private func marcher(_ id: UUID, _ k: Cours) async {
        var etat = Lancement.Etat.ok, mot = ""
        do {
            while let x = filDe(id)?.lan?.fx, !x.st.at.isEmpty {
                try Task.checkCancellation()
                if x.st.pas >= FluxAgent.maxPas { etat = .rate; mot = L("Ce flux a fait \(String(FluxAgent.maxPas)) étapes sans finir : il s’est arrêté."); break }
                let tour = x.d.prets(x.st); if tour.isEmpty { etat = .rate; mot = L("Une étape de ce flux n’a pas pu commencer."); break }; let faits = try await ensemble(id, tour, x.d)
                for j in tour {
                    guard let r = faits[j.b] else { continue }; var a = FluxAgent.Avance.va, nom = ""
                    noterFlux(id) { nom = $0.d.bloc(j.b)?.n ?? ""; a = $0.d.avancer(&$0.st, j.b, r.t, choix: r.choix, ok: r.ok) }
                    if a == .epuise { throw Atelier.Panne("flux", L("« \(nom) » n’est pas satisfait après tous les retours permis.")) }; if a == .aucun { throw Atelier.Panne("flux", L("« \(nom) » n’a trouvé aucune suite qui convienne.")) }
                }
            }
        } catch {
            if Task.isCancelled {
                let tard = filDe(id)?.lan?.tard == true; etat = tard ? .tard : .stop; mot = tard ? L("Votre accord n’est pas arrivé à temps : ce lancement s’est arrêté. Rien n’est parti.") : L("Lancement arrêté.")
            } else if let a = error as? ArretFlux { etat = .stop; mot = a.refus ? L("Vous avez refusé : rien n’est parti.") : L("Lancement arrêté.") } else if error is CancellationError { etat = .stop; mot = L("Lancement arrêté.") } else {
                etat = .rate; mot = (error as? Atelier.Panne).map { $0.dit.isEmpty ? L("Une étape de ce flux n’a pas pu commencer.") : $0.dit } ?? error.localizedDescription
            }
        }
        cours[id] = nil; guard let f = filDe(id), let x = f.lan?.fx else { return }
        let sortie = x.st.sorties.map(\.t).filter { !$0.isEmpty }.joined(separator: "\n\n"), dit = etat == .ok ? (sortie.isEmpty ? L("Le flux « \(x.n) » a fini.") : sortie) : [sortie, mot].filter { !$0.isEmpty }.joined(separator: "\n\n")
        noterLan(id) { $0.tard = nil; $0.dodo = nil; $0.fx?.vif = nil; $0.finir(etat, mot) }
        var m = MessageCode(deMoi: false, texte: dit); m.panne = etat == .rate || etat == .tard ? true : nil; m.filles = f.filles; m.quand = Date()
        changer(id) { $0.messages.append(m); $0.filles = nil; $0.dernierAppel = Date(); if etat == .stop { $0.arret = true } }; if page != .fil(id), vueAgents.lan != id || page != .agents { changer(id) { $0.neuf = true } }
        if etat != .stop { Alerte.commune.dire(etat == .ok ? L("Bob a fini") : L("Bob n’a pas pu finir"), f.titre, id, calme: etat == .ok) }
    }
    /// Ceux qui travaillent en même temps. Un élément qui échoue arrête ceux qui travaillent à côté.
    private func ensemble(_ id: UUID, _ tour: [MarcheFlux.Jeton], _ d: FluxAgent) async throws -> [Int: Fait] {
        var faits: [Int: Fait] = [:], panne: Error? = nil
        await withTaskGroup(of: (Int, Result<Fait, Error>).self) { g in
            for j in tour {
                let attend = d.bloc(j.b)?.k == .acc; noterFlux(id) { var v = $0.vif ?? [:]; v[String(j.b)] = attend ? "attend" : "cours"; $0.vif = v }
                g.addTask { @MainActor in let r: Result<Fait, Error>; do { r = .success(try await self.faire(id, j)) } catch { r = .failure(error) }; self.noterFlux(id) { $0.vif?[String(j.b)] = nil }; return (j.b, r) }
            }
            for await (b, r) in g {
                switch r {
                case .success(let f): faits[b] = f
                case .failure(let e): if panne == nil || panne is CancellationError { panne = e }; self.taireAccords(id); g.cancelAll()
                }
            }
        }
        try Task.checkCancellation(); if let panne { throw panne }; return faits
    }
    /// Un élément a échoué : l'accord demandé par un autre ne sert plus.
    private func taireAccords(_ id: UUID) { taire(id) }

    /// Fait un élément, ou lève une erreur dont le texte se montre à la personne.
    private func faire(_ id: UUID, _ j: MarcheFlux.Jeton) async throws -> Fait {
        guard let x = filDe(id)?.lan?.fx, let b = x.d.bloc(j.b) else { throw CancellationError() }; let recu = j.r.map(\.t).filter { !$0.isEmpty }.joined(separator: "\n\n")
        switch b.k {
        case .dep: return Fait(t: recu)
        case .att: try await dormir(id, b, x); return Fait(t: recu, ok: j.ok)
        case .acc: return try await accorder(id, b, x, recu)
        case .app, .ag: return try await travailler(id, b, x, j, recu)
        }
    }
    private func dormir(_ id: UUID, _ b: FluxAgent.Bloc, _ x: FluxParti) async throws {
        let cle = String(b.id), fin = x.st.dodo[cle] ?? Date().addingTimeInterval(Double(b.mn ?? 60) * 60); noterLan(id) { $0.fx?.st.dodo[cle] = fin; $0.dodo = min($0.dodo ?? fin, fin) }
        while Date() < fin { try await Task.sleep(for: .seconds(max(0.1, min(60, fin.timeIntervalSinceNow)))) }
        noterLan(id) { $0.fx?.st.dodo[cle] = nil; $0.dodo = $0.fx?.st.dodo.values.min() }
    }
    /// Ce que la personne lit est ce qui partira : le mail d'origine dit à qui, puis le texte préparé (`couvert`, FluxRegles.swift).
    private func accorder(_ id: UUID, _ b: FluxAgent.Bloc, _ x: FluxParti, _ recu: String) async throws -> Fait {
        let texte = String([x.tete ?? "", recu].filter { !$0.isEmpty }.joined(separator: "\n\n").prefix(60000)); var e = 0; noterLan(id) { e = $0.ouvrir("accord", b.n) }
        let pourquoi = b.s.isEmpty ? L("Relisez, puis acceptez. Si l’action suivante envoie autre chose, Bob vous redemande.") : b.s
        let (oui, _) = await demander(L("« \(x.n) » : \(b.n)"), texte, oui: L("Accepter"), toujours: nil, pourquoi: pourquoi, fil: id, carte: true)
        try Task.checkCancellation(); let i = e; noterLan(id) { $0.fermer(i, r: oui ? L("Accepté") : L("Refusé")) }; if oui { return Fait(t: recu, ok: texte) }
        guard let st = filDe(id)?.lan?.fx?.st, let n = x.d.cas(st, b.id).firstIndex(where: { $0.l.k == .ret }) else { throw ArretFlux(refus: true) }
        return Fait(t: L("La personne a refusé ce résultat.") + "\n\n" + recu, choix: [n])
    }
    private func travailler(_ id: UUID, _ b: FluxAgent.Bloc, _ x: FluxParti, _ j: MarcheFlux.Jeton, _ recu: String) async throws -> Fait {
        // Une action commencée avant une fermeture est peut-être déjà partie : elle ne repart qu'avec un oui.
        if b.k == .app {
            if x.st.parti?.contains(b.id) == true {
                let oui = await demander(L("L’application s’est fermée pendant « \(b.n) ». L’action est peut-être déjà faite. La refaire ?"), b.s, oui: L("Refaire"), fil: id, carte: true); try Task.checkCancellation()
                if !oui { noterFlux(id) { $0.st.parti?.removeAll { $0 == b.id } }; return Fait(t: recu) }
            }
            noterFlux(id) { $0.st.parti = ($0.st.parti ?? []).filter { $0 != b.id } + [b.id] }
        }
        let C = b.k == .ag ? x.d.cas(filDe(id)?.lan?.fx?.st ?? x.st, b.id) : []; var p = Filles.Part(t: b.n, m: FluxAgent.demande(x.n, b, j) + (C.isEmpty ? "" : FluxAgent.question(C)), e: b.e == true)
        p.ici = true; p.ia = b.ia; p.applis = b.k == .app ? [b.app ?? ""] : b.aps ?? []; p.don = x.don; p.ok = j.ok; var e = 0; noterLan(id) { e = $0.ouvrir(b.k == .app ? "action" : "agent", b.n) }; let i = e
        var r: RenduFille, choix: (t: String, c: [Int])? = nil
        do {
            r = try await etapeDe(id, p); choix = C.isEmpty ? nil : FluxAgent.lireChoix(r.t, C.count)
            if !C.isEmpty, choix == nil, !r.rate, !r.stop {
                var q = p; q.m += "\n\n[Working Bob: your answer below did not end with its NEXT line. Give the same answer again, with it.]\n" + r.t; let y = try await etapeDe(id, q)
                if !y.rate, !y.stop { r = y; choix = FluxAgent.lireChoix(y.t, C.count) }
            }
        } catch { let coupee = Task.isCancelled || error is CancellationError; noterLan(id) { $0.fermer(i, rate: !coupee, coupee: coupee) }; throw error }
        noterFlux(id) { $0.st.parti?.removeAll { $0 == b.id } }; let muet = !C.isEmpty && choix == nil, rate = r.rate || r.stop || muet, texte = choix?.t ?? r.t
        noterLan(id) { $0.fermer(i, r: texte, rate: rate) }
        if r.stop { throw ArretFlux(refus: false) }; if r.rate { throw Atelier.Panne("flux", L("« \(b.n) » n’a pas pu finir.")) }; if muet { throw Atelier.Panne("flux", L("« \(b.n) » n’a pas dit quelle suite prendre.")) }
        return Fait(t: texte, choix: choix?.c)
    }
}
#endif
