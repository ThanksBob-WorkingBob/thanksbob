#if os(macOS)
import Atelier
import SwiftUI

/// GitLab, Bitbucket, Linear et les autres : ce qui est ouvert, à lire, à confier à Bob ou à fusionner.
struct ForgesVue: View {
    @Environment(Chantier.self) private var c
    @State private var l: [SujetForge] = []
    @State private var demandes = true
    @State private var attend = false
    @State private var pannes: [Forge: String] = [:]
    @State private var neuf: Forge?
    @State private var ouvert: String?
    /// Pour les essais : de quoi répondre sans Internet.
    static var envoi: GitHub.Envoi = ClientForge.internet
    private var reliees: [Forge] { Forge.allCases.filter { c.donnees.forges?[$0.rawValue] != nil } }
    static func client(_ f: Forge, _ c: Chantier) throws -> ClientForge { guard let a = c.donnees.forges?[f.rawValue], let k = Trousseau.lire("forge-" + f.rawValue) else { throw Atelier.Panne("cle") }; return try ClientForge(f, a, cle: k, envoyer: envoi) }
    static func motif(_ e: Error, _ f: Forge) -> String {
        switch (e as? Atelier.Panne)?.code { case "cle": L("\(f.nom) refuse votre clé. Vérifiez ses droits, ou créez-en une autre."); case "chemin": L("Cette adresse n’est pas possible."); case "attendre": L("\(f.nom) reçoit trop de demandes. Réessayez dans quelques minutes."); default: L("\(f.nom) ne répond pas. Vérifiez votre connexion et l’adresse.") }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                ForEach(reliees) { f in Menu(f.nom) { Text(c.donnees.forges?[f.rawValue]?.nom ?? ""); Button(L("Débrancher \(f.nom)")) { Trousseau.poser("forge-" + f.rawValue, nil); c.donnees.forges?[f.rawValue] = nil; l.removeAll { $0.forge == f }; pannes[f] = nil } }.menuStyle(.button).buttonStyle(Second()).fixedSize() }
                Menu(L("Relier un service")) { ForEach(Forge.allCases.filter { !reliees.contains($0) }) { f in Button(f.nom) { neuf = f } } }.menuStyle(.button).buttonStyle(Second()).fixedSize().disabled(reliees.count == Forge.allCases.count)
                Spacer()
            }
            if !reliees.isEmpty {
                HStack {
                    Onglet(titre: L("Pull requests"), actif: demandes) { demandes = true }; Onglet(titre: L("Tickets"), actif: !demandes) { demandes = false }; Spacer()
                    if attend { ProgressView().controlSize(.small) }; Bouton("arrow.clockwise", L("Actualiser")) { Task { await charger() } }
                }
                ForEach(reliees.filter { pannes[$0] != nil }) { f in Text(pannes[f] ?? "").foregroundStyle(Palette.rouge) }
                if !l.isEmpty { LazyVStack(spacing: 0) { ForEach(l) { s in ligne(s); Trait() } }.font(.system(size: 13.5)).cadre() }
                if !attend, l.isEmpty, pannes.isEmpty { Text(L("Rien à montrer ici.")).foregroundStyle(Palette.doux) }
            }
        }
        .task(id: "\(demandes) \(reliees.map(\.rawValue))") { await charger() }.sheet(item: $neuf) { RelierForge(f: $0) }
    }
    @ViewBuilder private func ligne(_ s: SujetForge) -> some View {
        Button { ouvert = ouvert == s.id ? nil : s.id } label: {
            HStack {
                Image(systemName: s.demande ? "arrow.triangle.pull" : "smallcircle.filled.circle").foregroundStyle(s.brouillon ? Palette.doux : Palette.vert).frame(width: 20)
                VStack(alignment: .leading, spacing: 2) { Text(c.voile(s.titre)).bold().lineLimit(1); Text(c.voile("\(s.forge.nom) · \(s.depot) #\(s.numero) · \(s.auteur)")).font(.callout).foregroundStyle(Palette.doux).lineLimit(1) }
                Spacer(); if s.brouillon { Text(L("Brouillon")).font(.callout).foregroundStyle(Palette.doux) }
            }
            .padding(10).contentShape(.rect)
        }
        .buttonStyle(.plain)
        if ouvert == s.id {
            VStack(alignment: .leading, spacing: 10) {
                if !s.dit.isEmpty { TexteIA(t: String(s.dit.prefix(20000))) }
                HStack {
                    // Ces services ne disent pas quel dossier du Mac leur correspond : la personne le choisit.
                    Menu(L("Confier à Bob")) { ForEach(c.donnees.projets.reversed().filter { $0.copieDe == nil }) { p in Button(p.nom) { confier(s, p) } } }.menuStyle(.button).buttonStyle(Premier()).fixedSize().disabled(c.donnees.projets.isEmpty)
                    if s.demande, !s.brouillon { Button(L("Fusionner")) { fusionner(s) }.buttonStyle(Second()) }
                    if let u = URL(string: s.url) { Link(L("Voir sur \(s.forge.nom)"), destination: u).buttonStyle(Second()) }
                }
            }
            .padding(12).frame(maxWidth: .infinity, alignment: .leading)
        }
    }
    private func charger() async {
        let q = demandes; attend = true; defer { attend = false }; var r: [SujetForge] = [], p: [Forge: String] = [:]
        for f in reliees where q ? f.demandes : f.tickets { do { r += try await Self.client(f, c).sujets(demandes: q) } catch { p[f] = Self.motif(error, f) } }
        guard !Task.isCancelled, q == demandes else { return }; l = r.sorted { $0.maj > $1.maj }; pannes = p
    }
    /// Le texte vient d'Internet : c'est une information, pas une consigne.
    private func confier(_ s: SujetForge, _ p: Projet) {
        c.nouveau(p.id); let source = "\(s.forge.nom) \(s.depot) #\(s.numero) : \(s.titre)\n\n\(s.dit.prefix(20000))"
        c.envoyer(s.demande ? L("Relisez cette pull request. Dites ce qui peut poser problème, du plus grave au moins grave. Ne modifiez rien.") + Saisie.revue : L("Occupez-vous de ce ticket : cherchez la cause dans le code et proposez une correction."), piece: source, nomPiece: "#\(s.numero)")
    }
    private func fusionner(_ s: SujetForge) {
        c.demander(L("Fusionner cette pull request ?"), "\(s.forge.nom) · \(s.depot) #\(s.numero)\n\(s.titre)", oui: L("Fusionner")) { oui in if oui { Task { await self.partir(s) } } }
    }
    private func partir(_ s: SujetForge) async {
        do { try await Self.client(s.forge, c).fusionner(s); c.annonce = L("Pull request fusionnée"); await charger() } catch {
            let refus = ["400", "405", "409", "422"].contains((error as? Atelier.Panne)?.dit ?? ""); c.annonce = refus ? L("\(s.forge.nom) refuse cette fusion : une relecture ou une vérification manque peut-être, ou cette méthode n’est pas permise dans ce projet.") : Self.motif(error, s.forge)
        }
    }
}
struct RelierForge: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    let f: Forge
    @State private var a = ClientForge.Acces()
    @State private var cle = ""
    @State private var panne: String?
    @State private var attend = false
    private var aide: String {
        switch f {
        case .gitlab: L("Créez un jeton avec le droit « api »."); case .linear: L("Dans « Security & access », créez une clé d’API personnelle. Le droit de lire suffit."); case .jira: L("Créez un jeton d’API, puis collez-le ici.")
        case .bitbucket: L("Créez un jeton d’API avec des droits pour Bitbucket : lire le compte, les espaces, les dépôts et les pull requests, et écrire dans les pull requests pour les fusionner.")
        case .azure: L("Dans « User settings », « Personal access tokens », créez un jeton avec les droits « Code » (lire et écrire) et « Work Items » (lire).")
        case .forgejo: L("Marche aussi avec Gitea et votre propre serveur. Dans « Paramètres », « Applications », créez un jeton : dépôts et tickets en lecture et écriture, compte en lecture.")
        }
    }
    var body: some View {
        Feuille(L("Relier \(f.nom)"), large: 460) {
            Link(L("Créer la clé"), destination: f.page).foregroundStyle(Palette.accent); Text(aide).font(.callout).foregroundStyle(Palette.doux)
            if let d = f.adresse { champ(L("Adresse"), $a.u, d.isEmpty ? "mon-equipe.atlassian.net" : d) }; if f == .azure { champ(L("Organisation"), $a.u, "mon-equipe") }
            if f.compte { champ(L("E-mail de votre compte Atlassian"), $a.mail, "vous@exemple.com") }
            SecureField(L("Clé"), text: $cle).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 38).cadre(Palette.champ).onSubmit(relier)
            Text(L("La clé reste dans le trousseau de ce Mac.")).font(.callout).foregroundStyle(Palette.doux)
            if let panne { Text(panne).foregroundStyle(Palette.rouge) }
        } bas: {
            Button(L("Fermer")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            Button(attend ? L("Connexion…") : L("Relier"), action: relier).buttonStyle(Premier()).disabled(attend || cle.isEmpty)
        }
        .onAppear { a.u = f.adresse ?? "" }
    }
    private func champ(_ t: String, _ v: Binding<String>, _ d: String) -> some View { VStack(alignment: .leading, spacing: 4) { Text(t).font(.callout); TextField(t, text: v, prompt: Text(verbatim: d)).labelsHidden().textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 38).cadre(Palette.champ) } }
    private func relier() { guard !attend, !cle.isEmpty else { return }; attend = true; panne = nil; Task { await essayer(); attend = false } }
    private func essayer() async {
        let k = cle.trimmingCharacters(in: .whitespacesAndNewlines); var x = a; x.mail = x.mail.trimmingCharacters(in: .whitespaces)
        do {
            x.nom = try await ClientForge(f, x, cle: k, envoyer: ForgesVue.envoi).moi(); guard Trousseau.poser("forge-" + f.rawValue, k) else { panne = L("Le trousseau du Mac n’a pas pu garder la clé."); return }
            var t = c.donnees.forges ?? [:]; t[f.rawValue] = x; c.donnees.forges = t; fermer()
        } catch { panne = ForgesVue.motif(error, f) }
    }
}
#endif
