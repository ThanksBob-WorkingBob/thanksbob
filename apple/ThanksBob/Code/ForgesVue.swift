#if os(macOS)
import Atelier
import SwiftUI

/// GitLab, Bitbucket, Linear et les autres : ce qui est ouvert, à lire, à confier à Bob ou à fusionner.
struct ForgesVue: View {
    @Environment(Chantier.self) private var c
    @State private var l: [SujetForge] = []
    @State private var demandes = true
    @State private var finis = false
    @State private var attend = false
    @State private var pannes: [Forge: String] = [:]
    @State private var neuf: Forge?
    @State private var ouvert: String?
    /// Pour les essais : de quoi répondre sans Internet.
    static var envoi: GitHub.Envoi = ClientForge.internet
    private var reliees: [Forge] { Forge.allCases.filter { c.donnees.forges?[$0.rawValue] != nil } }
    static func client(_ f: Forge, _ c: Chantier) throws -> ClientForge { guard let a = c.donnees.forges?[f.rawValue], let k = Trousseau.lire("forge-" + f.rawValue) else { throw Atelier.Panne("cle") }; return try ClientForge(f, a, cle: k, envoyer: porte(f, c)) }
    /// Cursor Origin passe par son outil, après un accord ; les autres, par Internet.
    static func porte(_ f: Forge, _ c: Chantier) -> GitHub.Envoi {
        guard f.outil else { return envoi }
        return { [weak c] q in
            guard let a = ClientForge.outil(q) else { throw Atelier.Panne("chemin") }; guard await c?.accordOrigine() == true else { throw Atelier.Panne("cle") }
            return ClientForge.rendu(try await Liaison.commune.faire(.outillage(.origin, a), Rendu.self))
        }
    }
    static func motif(_ e: Error, _ f: Forge) -> String {
        if f.outil, (e as? Atelier.Panne)?.code == "absent" { return L("L’outil « origin » n’est pas installé sur cet ordinateur.") }
        return switch (e as? Atelier.Panne)?.code { case "cle": L("\(f.nom) refuse votre clé. Vérifiez ses droits, ou créez-en une autre."); case "chemin": L("Cette adresse n’est pas possible."); case "attendre": L("\(f.nom) reçoit trop de demandes. Réessayez dans quelques minutes."); default: L("\(f.nom) ne répond pas. Vérifiez votre connexion et l’adresse.") }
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
                    Onglet(titre: L("Pull requests"), actif: demandes) { demandes = true }; Onglet(titre: L("Tickets"), actif: !demandes) { demandes = false }; Spacer(); Picker(L("État"), selection: $finis) { Text(L("Ouvertes")).tag(false); Text(L("Fermées")).tag(true) }.labelsHidden().fixedSize()
                    if attend { ProgressView().controlSize(.small) }; Bouton("arrow.clockwise", L("Actualiser")) { Task { await charger() } }
                }
                ForEach(reliees.filter { pannes[$0] != nil }) { f in Text(pannes[f] ?? "").foregroundStyle(Palette.rouge) }
                if !l.isEmpty { LazyVStack(spacing: 0) { ForEach(l) { s in ligne(s); Trait() } }.font(.wb(size: 13.5)).cadre() }
                if !attend, l.isEmpty, pannes.isEmpty { Text(L("Rien à montrer ici.")).foregroundStyle(Palette.doux) }
            }
        }
        .task(id: "\(demandes) \(finis) \(reliees.map(\.rawValue))") { await charger() }.sheet(item: $neuf) { RelierForge(f: $0) }
    }
    @ViewBuilder private func ligne(_ s: SujetForge) -> some View {
        Button { ouvert = ouvert == s.id ? nil : s.id } label: {
            HStack {
                Image(systemName: s.demande ? "arrow.triangle.pull" : "smallcircle.filled.circle").foregroundStyle(s.brouillon ? Palette.doux : Palette.vert).frame(width: 20)
                VStack(alignment: .leading, spacing: 2) { Text(c.voile(s.titre)).bold().lineLimit(1); Text(c.voile("\(s.forge.nom) · \(s.depot) #\(s.numero) · \(s.auteur)")).font(.callout).foregroundStyle(Palette.doux).lineLimit(1) }
                Spacer(); if s.fusion { Text(L("Fusionnée")).font(.callout).foregroundStyle(Palette.doux) } else if s.brouillon { Text(L("Brouillon")).font(.callout).foregroundStyle(Palette.doux) }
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
                    if s.demande, !s.brouillon, !s.ferme { Menu { ForEach(ReglagesWB.methodes.filter { $0.0 != "derniere" }, id: \.0) { m, n in Button(n) { fusionner(s, m.isEmpty ? "merge" : m) } } } label: { Text(L("Fusionner")) } primaryAction: { fusionner(s, c.github.methode) }.menuStyle(.button).buttonStyle(Second()).fixedSize() }
                    if let u = URL(string: s.url) { Link(L("Voir sur \(s.forge.nom)"), destination: u).buttonStyle(Second()) }
                }
            }
            .padding(12).frame(maxWidth: .infinity, alignment: .leading)
        }
    }
    private func charger() async {
        let q = demandes, z = finis; attend = true; defer { attend = false }; var r: [SujetForge] = [], p: [Forge: String] = [:]
        for f in reliees where q ? f.demandes : f.tickets { do { r += try await Self.client(f, c).sujets(demandes: q, ferme: z) } catch { p[f] = Self.motif(error, f) } }
        guard !Task.isCancelled, q == demandes, z == finis else { return }; l = r.sorted { $0.maj > $1.maj }; pannes = p
    }
    /// Le texte vient d'Internet : c'est une information, pas une consigne.
    private func confier(_ s: SujetForge, _ p: Projet) {
        c.nouveau(p.id); let source = "\(s.forge.nom) \(s.depot) #\(s.numero) : \(s.titre)\n\n\(s.dit.prefix(20000))"
        c.envoyer(s.demande ? L("Relisez cette pull request. Dites ce qui peut poser problème, du plus grave au moins grave. Ne modifiez rien.") + c.revue : L("Occupez-vous de ce ticket : cherchez la cause dans le code et proposez une correction."), piece: source, nomPiece: "#\(s.numero)")
    }
    private func fusionner(_ s: SujetForge, _ m: String) {
        c.demander(L("Fusionner cette pull request ?"), "\(s.forge.nom) · \(s.depot) #\(s.numero)\n\(s.titre)", oui: L("Fusionner")) { oui in if oui { Task { await self.partir(s, m) } } }
    }
    private func partir(_ s: SujetForge, _ m: String) async {
        do { try await Self.client(s.forge, c).fusionner(s, methode: m); c.annonce = L("Pull request fusionnée"); await charger() } catch {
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
        case .bitbucketdc: L("Le Bitbucket installé chez votre équipe. Dans votre compte, « HTTP access tokens », créez un jeton avec le droit d’écrire dans les dépôts.")
        case .gitcafe: L("Dans « Settings », « Tokens », créez un jeton avec le modèle « Agent / CLI ».")
        case .tanstack: L("Créez un jeton personnel. TanStack Source ouvre encore ses comptes sur liste d’attente.")
        case .origin: L("Installez l’outil « origin » de Cursor, puis lancez « origin auth login » dans un terminal. Working Bob s’en sert avec votre compte : aucune clé à copier.")
        case .azure: L("Dans « User settings », « Personal access tokens », créez un jeton avec les droits « Code » (lire et écrire) et « Work Items » (lire).")
        case .forgejo: L("Marche aussi avec Gitea et votre propre serveur. Dans « Paramètres », « Applications », créez un jeton : dépôts et tickets en lecture et écriture, compte en lecture.")
        }
    }
    var body: some View {
        Feuille(L("Relier \(f.nom)"), large: 460) {
            Link(f.outil ? L("Ouvrir la page") : L("Créer la clé"), destination: f.page).foregroundStyle(Palette.accent); Text(aide).font(.callout).foregroundStyle(Palette.doux)
            if let d = f.adresse { champ(L("Adresse"), $a.u, !d.isEmpty ? d : f == .jira ? "mon-equipe.atlassian.net" : "https://bitbucket.mon-equipe.fr") }; if f == .azure { champ(L("Organisation"), $a.u, "mon-equipe") }
            if f.compte { champ(L("E-mail de votre compte Atlassian"), $a.mail, "vous@exemple.com") }
            if !f.outil {
            SecureField(L("Clé"), text: $cle).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 38).cadre(Palette.champ).onSubmit(relier)
            Text(L("La clé reste dans le trousseau de ce Mac.")).font(.callout).foregroundStyle(Palette.doux)
            }
            if let panne { Text(panne).foregroundStyle(Palette.rouge) }
        } bas: {
            Button(L("Fermer")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            Button(attend ? L("Connexion…") : L("Relier"), action: relier).buttonStyle(Premier()).disabled(attend || cle.isEmpty && !f.outil)
        }
        .onAppear { a.u = f.adresse ?? "" }
    }
    private func champ(_ t: String, _ v: Binding<String>, _ d: String) -> some View { VStack(alignment: .leading, spacing: 4) { Text(t).font(.callout); TextField(t, text: v, prompt: Text(verbatim: d)).labelsHidden().textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 38).cadre(Palette.champ) } }
    private func relier() { guard !attend, !cle.isEmpty || f.outil else { return }; attend = true; panne = nil; Task { await essayer(); attend = false } }
    private func essayer() async {
        let k = f.outil ? "outil" : cle.trimmingCharacters(in: .whitespacesAndNewlines); var x = a; x.mail = x.mail.trimmingCharacters(in: .whitespaces)
        do {
            x.nom = try await ClientForge(f, x, cle: k, envoyer: ForgesVue.porte(f, c)).moi(); guard Trousseau.poser("forge-" + f.rawValue, k) else { panne = L("Le trousseau du Mac n’a pas pu garder la clé."); return }
            var t = c.donnees.forges ?? [:]; t[f.rawValue] = x; c.donnees.forges = t; fermer()
        } catch { panne = ForgesVue.motif(error, f) }
    }
}
#endif
