#if os(macOS)
import Atelier
import SwiftUI

// La page Applications : toutes celles que Bob peut relier, rangées par sujet, avec une recherche, puis le catalogue public et l'ajout par adresse. Les mêmes que sur PC (docs/js/page-applications.js).

struct ApplicationsVue: View {
    @Environment(Chantier.self) private var c
    /// Ce que montre la feuille ouverte.
    enum Montre: Identifiable { case app(AppConnue), publique(AppPublique), serveur(ServeurMCP), adresse; var id: String { switch self { case .app(let a): "a" + a.id; case .publique(let p): "p" + p.url; case .serveur(let s): "s" + s.id.uuidString; case .adresse: "adresse" } } }
    private enum Public: Equatable { case attend, panne, lu([AppPublique]) }
    @State private var q = ""
    @State private var sujet = ""
    @State private var montre: Montre?
    @State private var cat = Public.attend
    private static let colonnes = [GridItem(.adaptive(minimum: 190), spacing: 8)]
    private static func plat(_ t: String) -> String { t.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: nil).lowercased() }
    private var mot: String { q.trimmingCharacters(in: .whitespaces) }

    private func vues() -> [AppConnue] {
        let m = Self.plat(mot)
        return Catalogue.d.apps.filter { a in
            guard sujet.isEmpty || a.s == sujet else { return false }; if m.isEmpty { return true }
            let s = Catalogue.d.sujets.first { $0[0] == a.s }?[1] ?? "", t = [a.n, a.d, s].map { CataloguesMac.mot($0) }.joined(separator: " "); return Self.plat(t).contains(m)
        }
    }
    /// Celles que la personne a ajoutées elle-même, par leur adresse.
    private func perso() -> [ServeurMCP] { let m = Self.plat(mot); return c.serveurs.liste.filter { $0.url != nil && $0.livree == nil && Google($0) == nil && (m.isEmpty || Self.plat($0.nom).contains(m)) } }

    var body: some View {
        let l = vues(), miens = sujet.isEmpty ? perso() : []
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                HStack { Text(L("Applications")).font(.title.bold()).accessibilityAddTraits(.isHeader); Spacer(); TextField(L("Chercher une application…"), text: $q).textFieldStyle(.plain).padding(.horizontal, 12).frame(width: 260, height: 36).cadre(Palette.champ, coins: 12).accessibilityLabel(L("Chercher une application")) }
                ScrollView(.horizontal) { HStack(spacing: 2) { Onglet(titre: L("Toutes"), actif: sujet.isEmpty) { sujet = "" }; ForEach(Catalogue.d.sujets, id: \.self) { s in Onglet(titre: CataloguesMac.mot(s[1]), actif: sujet == s[0]) { sujet = s[0] } } } }.scrollIndicators(.never)
                if !miens.isEmpty { Text(L("Ajoutées par vous")).font(.headline).padding(.top, 6); LazyVGrid(columns: Self.colonnes, spacing: 8) { ForEach(miens) { s in tuile("", s.nom, c.serveurs.etats[s.id] == .pret, ouvre: { montre = .serveur(s) }, relie: { await c.serveurs.relier(s.nom, s.url ?? "") }) } } }
                if mot.isEmpty { ForEach(Catalogue.d.sujets, id: \.self) { s in let z = l.filter { $0.s == s[0] }; if !z.isEmpty { Text(CataloguesMac.mot(s[1])).font(.headline).padding(.top, 6).accessibilityAddTraits(.isHeader); grille(z) } } }
                else { if l.isEmpty, miens.isEmpty { Text(L("Rien de ce nom parmi les applications proposées.")).foregroundStyle(Palette.doux) } else { grille(l) }; publiques }
                HStack {
                    Text(L("La vôtre n’y est pas ?")).bold(); Text(L("Cherchez-la dans tout le catalogue public, ou collez son adresse.")).foregroundStyle(Palette.doux); Spacer()
                    Button(L("Ajouter une adresse")) { montre = .adresse }.buttonStyle(Second())
                }
                .padding(14).cadre().padding(.top, 10)
            }
            .frame(maxWidth: 1100, alignment: .leading).padding(28).frame(maxWidth: .infinity)
        }
        .task { await c.serveurs.toutOuvrir() }
        .task(id: mot) { await chercher() }
        .sheet(item: $montre) { m in
            switch m {
            case .app(let a): FicheApp(nom: CataloguesMac.mot(a.n), dit: CataloguesMac.mot(a.d), logo: a.id, url: a.u, connue: a)
            case .publique(let p): FicheApp(nom: p.n, dit: p.d, logo: "", url: p.url, connue: nil)
            case .serveur(let s): FicheApp(nom: s.nom, dit: "", logo: "", url: s.url ?? "", connue: nil)
            case .adresse: AdresseApp()
            }
        }
    }
    private func grille(_ l: [AppConnue]) -> some View {
        LazyVGrid(columns: Self.colonnes, spacing: 8) { ForEach(l) { a in tuile(a.id, CataloguesMac.mot(a.n), c.serveurs.reliee(a), ouvre: { montre = .app(a) }, relie: { await c.serveurs.relier(CataloguesMac.mot(a.n), a.u, id: a.id) }) } }
    }
    private func tuile(_ i: String, _ n: String, _ oui: Bool, ouvre: @escaping () -> Void, relie: @escaping () async -> Void) -> some View {
        HStack(spacing: 0) {
            Button(action: ouvre) { HStack(spacing: 10) { LogoService(i: i, n: n); Text(n).fontWeight(.semibold).lineLimit(1); Spacer(minLength: 0) }.contentShape(.rect) }.buttonStyle(.plain)
            if oui { Image(systemName: "checkmark").fontWeight(.semibold).foregroundStyle(Palette.vert).frame(width: 28, height: 28).accessibilityLabel(L("Reliée")) }
            else { Button { Task { await relie() } } label: { Image(systemName: "plus").fontWeight(.bold).foregroundStyle(Palette.surBleu).frame(width: 26, height: 26).background(Palette.bleu, in: .rect(cornerRadius: 8, style: .continuous)).contentShape(.rect) }.buttonStyle(.plain).help(L("Relier \(n)")).accessibilityLabel(L("Relier \(n)")) }
        }
        .font(.wb(size: 13.5)).padding(10).cadre(oui ? Palette.vert.opacity(0.2) : Palette.carte)
    }

    // MARK: Le catalogue public

    @ViewBuilder private var publiques: some View {
        HStack(alignment: .firstTextBaseline) { Text(L("Plus de choix")).font(.headline); Text(L("tout le catalogue public")).foregroundStyle(Palette.doux) }.padding(.top, 10)
        switch cat {
        case .attend: Text(mot.count < 2 ? L("Écrivez au moins deux lettres.") : L("Je cherche dans le catalogue…")).foregroundStyle(Palette.doux)
        case .panne: Text(L("Le catalogue public ne répond pas en ce moment. Réessayez dans un instant.")).foregroundStyle(Palette.doux)
        case .lu(let l):
            if l.isEmpty { Text(L("Rien de ce nom dans le catalogue public.")).foregroundStyle(Palette.doux) }
            ForEach(l) { x in
                HStack(spacing: 12) {
                    LogoService(i: "", n: x.n); VStack(alignment: .leading, spacing: 1) { Text(x.n).fontWeight(.semibold); Text(x.d).font(.callout).foregroundStyle(Palette.doux).lineLimit(2) }; Spacer(minLength: 8)
                    Text(L("Éditeur peu connu")).font(.callout).foregroundStyle(SigneVue.teinte("orange")); Button(L("Voir")) { montre = .publique(x) }.buttonStyle(Second()).accessibilityLabel(L("Voir \(x.n)"))
                }
                .padding(.vertical, 4)
            }
        }
    }
    private func chercher() async {
        cat = .attend; let m = mot; guard m.count >= 2 else { return }
        do { try await Task.sleep(for: .milliseconds(350)) } catch { return }
        do { let l = try await AppPublique.chercher(m, connues: Catalogue.d.apps.map(\.u) + c.serveurs.liste.compactMap(\.url), envoyer: c.serveurs.envoi); if !Task.isCancelled { cat = .lu(l) } } catch { if !Task.isCancelled { cat = .panne } }
    }
}

/// Une application : qui la fait, ce que Bob peut y faire, et de quoi la relier ou la retirer.
struct FicheApp: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    let nom: String, dit: String, logo: String, url: String, connue: AppConnue?
    @State private var cle = ""
    private var s: ServeurMCP? { c.serveurs.liste.first { $0.url == url } }
    private var github: Bool { connue?.id == "github" }
    private func ditGenre(_ g: GenreApp) -> String { switch g { case .lire: L("Chercher et lire"); case .ecrire: L("Créer et modifier"); case .suppr: L("Supprimer") } }
    private func ditRegle(_ r: RegleApp) -> String { switch r { case .oui: L("Oui"); case .demander: L("Demander"); case .jamais: L("Jamais") } }
    private func teinte(_ r: RegleApp) -> Color { switch r { case .oui: Palette.vert; case .demander: SigneVue.teinte("orange"); case .jamais: Palette.rouge } }
    /// Ce qui attend la personne avant qu'elle relie.
    private var promesse: String {
        let d = connue == nil ? L("Working Bob ne connaît pas cet éditeur. Bob vous demandera avant chaque action, même pour lire.") : connue?.a == true ? L("Bob vous demandera avant chaque paiement, chaque envoi et chaque changement, même avec l’accès complet.") : L("Bob vous demandera avant d’envoyer, de modifier ou de supprimer.")
        return d + " " + L("Vous vous connectez sur le site de \(nom) : Bob ne voit pas votre mot de passe.")
    }
    var body: some View {
        let reliee = connue.map { c.serveurs.reliee($0) } ?? s.map { c.serveurs.etats[$0.id] == .pret } ?? false
        VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 14) {
                LogoService(i: logo, n: nom, cote: 46)
                VStack(alignment: .leading, spacing: 3) {
                    Text(nom).font(.title3.bold()).accessibilityAddTraits(.isHeader)
                    if connue != nil { Label(L("Éditeur vérifié"), systemImage: "checkmark").font(.callout).foregroundStyle(Palette.vert) } else { Text(L("Éditeur peu connu")).font(.callout).foregroundStyle(SigneVue.teinte("orange")) }
                }
            }
            if !dit.isEmpty { Text(dit).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true) }
            if connue == nil { Text(L("Son adresse : \(URL(string: url)?.host ?? url)")).textSelection(.enabled) }
            if reliee { if !github, let s { regles(s) } } else { Text(promesse).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true) }
            if reliee { Text(L("Vous changez ces règles quand vous voulez.") + " " + L("Ce que Bob y lit est envoyé à l’IA choisie.")).font(.callout).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true) }
            // Certains services ne savent pas ouvrir leur page de connexion : ils donnent une clé sur leur site.
            if !reliee, let s, Google(s) == nil, c.serveurs.etats[s.id] == .connexion { HStack { SecureField(L("ou collez une clé"), text: $cle).textFieldStyle(.plain).padding(.horizontal, 10).frame(height: 34).cadre(Palette.champ, coins: 10); Button(L("Enregistrer")) { c.serveurs.poserCle(s, cle.trimmingCharacters(in: .whitespacesAndNewlines)); cle = "" }.buttonStyle(Second()).disabled(cle.isEmpty) } }
            HStack {
                if reliee { Button(L("Déconnecter")) { if github { c.github.debrancher() } else if let s { c.serveurs.retirer(s) }; fermer() }.buttonStyle(Second()) } else if let s { Button(L("Retirer")) { c.serveurs.retirer(s); fermer() }.buttonStyle(Second()) }
                Spacer(); Button(L("Fermer")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
                if !reliee { Button(L("Relier")) { let n = nom, u = url, i = connue?.id ?? ""; fermer(); Task { await c.serveurs.relier(n, u, id: i) } }.buttonStyle(Premier()) }
            }
        }
        .environment(\.surVerre, true).font(.wb(size: 13.5)).padding(22).frame(width: 440).foregroundStyle(Palette.encre).preferredColorScheme(Palette.schema)
    }
    private func regles(_ s: ServeurMCP) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            ForEach(GenreApp.allCases, id: \.self) { g in
                // Un éditeur peu connu demande même pour lire : « Oui » n'y est pas proposé.
                let l = g.choix.filter { connue != nil || $0 != .oui }, vaut = connue == nil && s.regle(g) == .oui ? RegleApp.demander : s.regle(g)
                HStack(spacing: 6) {
                    Text(ditGenre(g)); Spacer(minLength: 8)
                    ForEach(l, id: \.self) { r in
                        Button { c.serveurs.changer(s) { $0.poser(g, r) } } label: { Text(ditRegle(r)).fontWeight(.medium).foregroundStyle(vaut == r ? teinte(r) : Palette.doux).padding(.horizontal, 11).frame(height: 28).background(vaut == r ? teinte(r).opacity(0.18) : Palette.touche.opacity(0.6), in: .rect(cornerRadius: 9, style: .continuous)).contentShape(.rect) }
                            .buttonStyle(.plain).accessibilityLabel(ditGenre(g) + " : " + ditRegle(r)).accessibilityAddTraits(vaut == r ? .isSelected : [])
                    }
                }
            }
        }
    }
}

/// Une application ajoutée par l'adresse donnée dans son aide.
private struct AdresseApp: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    @State private var nom = ""
    @State private var adresse = ""
    var body: some View {
        let u = adresse.trimmingCharacters(in: .whitespacesAndNewlines), bonne = Cles.origine(u)?.hasPrefix("https:") == true
        Feuille(L("Ajouter une adresse"), large: 440) {
            TextField(L("Nom"), text: $nom).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 36).cadre(Palette.champ, coins: 10)
            TextField("https://", text: $adresse).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 36).cadre(Palette.champ, coins: 10).accessibilityLabel(L("Adresse"))
            Text(L("Collez l’adresse donnée dans son aide.") + " " + L("Bob vous demandera avant chaque action, même pour lire.")).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true)
        } bas: {
            Button(L("Annuler")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            Button(L("Relier")) { let n = nom.trimmingCharacters(in: .whitespaces).isEmpty ? URL(string: u)?.host ?? u : nom; fermer(); Task { await c.serveurs.relier(n, u) } }.buttonStyle(Premier()).disabled(!bonne)
        }
    }
}
#endif
