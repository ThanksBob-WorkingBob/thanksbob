#if os(macOS)
import Atelier
import SwiftUI

/// Le côté droit : les fichiers, les modifications, le navigateur.
struct PanneauDroit: View {
    @Environment(Chantier.self) private var c
    var body: some View {
        VStack(spacing: 0) {
            let n = c.fil.map { $0.attente.isEmpty ? c.git?.fichiers.count ?? 0 : $0.attente.count } ?? 0, l = c.rangee
            HStack(spacing: 4) {
                Bouton("folder", L("Fichiers"), actif: c.volet == .fichiers) { c.volet = .fichiers }
                Bouton("plus.forwardslash.minus", L("Modifications") + (n > 0 ? " \(n)" : ""), actif: c.volet == .modifications) { c.volet = .modifications }
                if n > 0 { Text(String(n)).font(.wb(size: 11)).monospacedDigit().foregroundStyle(Palette.doux).accessibilityHidden(true) }
                // Un onglet par document et par page. Dans un panneau étroit, ils glissent : les boutons restent.
                ScrollViewReader { s in
                    ScrollView(.horizontal) { HStack(spacing: 4) {
                        ForEach(l, id: \.self) { o in Onglet(titre: nom(o), image: image(o), actif: c.devant(o), fermer: { c.fermer(o) }) { c.aller(o) }.id(o) }
                        Bouton("plus", L("Nouvel onglet")) { c.pageNeuve() }
                    } }.scrollIndicators(.never).scrollBounceBehavior(.basedOnSize, axes: .horizontal)
                    .onChange(of: l.first(where: c.devant)) { _, o in if let o { s.scrollTo(o) } }
                }
                if c.volet != .navigateur { Bouton("arrow.clockwise", L("Actualiser")) { Task { await c.relire() } } }
                Bouton(c.grand ? "arrow.down.right.and.arrow.up.left" : "arrow.up.left.and.arrow.down.right", c.grand ? L("Taille normale") : L("En grand"), actif: c.grand) { c.grand.toggle() }
                // Il replie le panneau : les onglets restent ouverts.
                Bouton("sidebar.right", L("Replier le panneau")) { c.donnees.droite = false; c.grand = false }
            }
            .padding(.horizontal, 10).frame(height: 46).repere(.onglets)
            switch c.volet {
            case .fichiers: FichiersVue()
            case .modifications: ModificationsVue()
            case .navigateur: NavigateurVue()
            }
        }
        .clipShape(.rect(cornerRadius: 22, style: .continuous)).verre(22).padding([.trailing, .vertical], 8).padding(.leading, 4)
    }
    private func nom(_ o: Chantier.OngletDroit) -> String { switch o { case .doc(let p): (p as NSString).lastPathComponent + (c.textes[p]?.change == true ? " •" : ""); case .page(let x): Chantier.nomPage(x) } }
    private func image(_ o: Chantier.OngletDroit) -> String { switch o { case .doc: "doc"; case .page(let x): x.vue.url?.scheme == "projet" ? "doc" : "globe" } }
}

struct FichiersVue: View {
    @Environment(Chantier.self) private var c
    @State private var cherche = ""
    @State private var curseur = (1, 1)
    @State private var trouves: [Trouve]?
    @State private var nomme: String?
    @State private var nom = ""
    private struct Rang: Identifiable { let p: String, nom: String, dossier: Bool, niveau: Int; var id: String { p } }
    /// L'arbre, à plat : seulement les dossiers dépliés.
    private var rangs: [Rang] {
        var tous = Set(c.fichiers.map(\.p)); tous.formUnion((c.fil?.attente ?? [:]).keys)
        var enfants: [String: Set<String>] = [:], dossiers: Set<String> = []
        for p in tous { var x = p; while true { let d = (x as NSString).deletingLastPathComponent; let neuf = enfants[d, default: []].insert(x).inserted; if d.isEmpty { break }; dossiers.insert(d); if !neuf { break }; x = d } }
        var r: [Rang] = []
        func poser(_ d: String, _ n: Int) {
            for x in (enfants[d] ?? []).sorted(by: { a, b in let m = dossiers.contains(a), k = dossiers.contains(b); return m != k ? m : a.localizedStandardCompare(b) == .orderedAscending }) {
                let k = dossiers.contains(x); r.append(Rang(p: x, nom: (x as NSString).lastPathComponent, dossier: k, niveau: n)); if k, c.deplies.contains(x) { poser(x, n + 1) }
            }
        }
        poser("", 0); return r
    }

    var body: some View {
        HStack(spacing: 0) {
            VStack(spacing: 0) {
                HStack(spacing: 4) {
                    TextField(L("Rechercher"), text: $cherche).vise("fichiers").textFieldStyle(.plain).font(.wb(size: 13)).padding(.horizontal, 10).frame(height: 32).cadre(Palette.champ, coins: 8)
                    Bouton("plus", L("Nouveau fichier")) { nomme = ""; nom = "" }.disabled(c.projet == nil)
                }
                .padding(8)
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 1) {
                        if let trouves {
                            if trouves.isEmpty { Text(L("Rien trouvé.")).foregroundStyle(Palette.doux).padding(10) }
                            ForEach(Array(trouves.enumerated()), id: \.offset) { _, t in Button { Task { await c.montrer(t.p, ligne: t.n) } } label: { VStack(alignment: .leading) { Text("\(t.p):\(t.n)").font(.wb(size: 11)).foregroundStyle(Palette.doux); Text(t.t).font(.wb(size: 12, design: .monospaced)).lineLimit(1) }.frame(maxWidth: .infinity, alignment: .leading).padding(6).contentShape(.rect) }.buttonStyle(.plain) }
                        } else { ForEach(rangs) { r in rang(r) } }
                        if c.plein { Text(L("Ce dossier est très grand : seuls les 20 000 premiers fichiers sont affichés.")).font(.caption).foregroundStyle(Palette.doux).padding(8) }
                    }
                    .padding(6)
                }
            }
            .frame(minWidth: 120, maxWidth: min(420, max(140, c.aise.tailles?.fichiers ?? 215)))
            Trait(debout: true).overlay { Poignee(taille: c.aise.tailles?.fichiers ?? 215, sens: 1, nom: L("Largeur de la liste des fichiers")) { v in var t = c.aise.tailles ?? .init(); t.fichiers = min(420, max(140, v)); c.aise.tailles = t }.frame(width: 8) }.zIndex(2)
            VStack(spacing: 0) {
                contenu
            }
            .frame(maxWidth: .infinity)
        }
        .task(id: cherche) { guard cherche.count > 1 else { trouves = nil; return }; try? await Task.sleep(for: .milliseconds(250)); guard !Task.isCancelled else { return }; let l = await c.chercher(cherche); if !Task.isCancelled { let q = cherche; trouves = c.fichiers.filter { $0.p.localizedCaseInsensitiveContains(q) }.prefix(20).map { Trouve(p: $0.p, n: 1, t: ($0.p as NSString).lastPathComponent) } + l } }
        .alert(nomme == "" ? L("Nouveau fichier") : L("Renommer"), isPresented: Binding { nomme != nil } set: { if !$0 { nomme = nil } }) {
            TextField(L("Nom, avec son dossier"), text: $nom)
            Button(L("Annuler"), role: .cancel) {}
            Button(L("Enregistrer")) { let a = nomme ?? "", b = nom.trimmingCharacters(in: .whitespaces); Task { if a.isEmpty { await c.nouveauFichier(b) } else { await c.renommer(a, b) } } }
        }
    }
    private func rang(_ r: Rang) -> some View {
        // Orange : modifié ; vert : nouveau ; rouge, barré : supprimé.
        let etat = c.git?.fichiers.first { c.preGit + $0.p == r.p }?.e, attend = c.fil?.attente[r.p] != nil, neuf = etat.map { $0 == "??" || $0.contains("A") } ?? false, ote = etat?.contains("D") == true, teinte = etat == nil ? Palette.encre : neuf ? Palette.vert : ote ? Palette.rouge : Palette.sens(.orange)
        return Button { if r.dossier { if c.deplies.contains(r.p) { c.deplies.remove(r.p) } else { c.deplies.insert(r.p) } } else { Task { await c.montrer(r.p) } } } label: {
            HStack(spacing: 6) {
                Image(systemName: r.dossier ? c.deplies.contains(r.p) ? "chevron.down" : "chevron.right" : "doc").font(.wb(size: 10)).foregroundStyle(Palette.doux).frame(width: 14)
                Text(r.nom).lineLimit(1).strikethrough(ote).foregroundStyle(teinte); Spacer(minLength: 0)
                if attend { Text(L("à relire")).font(.wb(size: 11)).foregroundStyle(Palette.vert).lineLimit(1).fixedSize() } else if let etat { Text(etat == "??" ? "N" : etat).font(.wb(size: 11, design: .monospaced)).foregroundStyle(teinte).accessibilityLabel(L("modifié")) }
            }
            .font(.wb(size: 13)).padding(.leading, CGFloat(r.niveau) * 13 + 6).padding(.trailing, 8).frame(height: 28).background(c.actif == r.p ? Palette.touche : .clear, in: .rect(cornerRadius: 9, style: .continuous)).contentShape(.rect)
        }
        .buttonStyle(.plain)
        .contextMenu {
            if !r.dossier {
                Button(L("Citer dans la demande")) { NotificationCenter.default.post(name: .citer, object: r.p) }
                if r.p.hasSuffix(".html") { Button(L("Ouvrir dans le navigateur")) { c.ouvrirPage(r.p) } }
                Button(L("Renommer")) { nom = r.p; nomme = r.p }
                Button(L("Mettre à la corbeille"), role: .destructive) { c.jeter(r.p) }
            }
        }
    }
    @ViewBuilder private var contenu: some View {
        if let a = c.actif, let f = c.fil, let x = f.attente[a] {
            // Une modification proposée se relit ici ; le fichier du Mac n'a pas encore changé.
            ScrollView { DifferencesVue(d: Depot.differences(x.s.isEmpty ? nil : c.textes[a]?.garde, x.h, max: 3000)).padding(.vertical, 8) }
            Trait()
            Text(L("Modification proposée par Bob. Acceptez-la ou annulez-la dans la discussion.")).font(.wb(size: 12)).foregroundStyle(Palette.doux).frame(maxWidth: .infinity, alignment: .leading).padding(10)
        } else if let a = c.actif, let t = c.textes[a] {
            if let p = t.panne { vide(p) } else {
                if let k = c.retouche, k.p == a { RetoucheVue(k: k); Trait() }
                Editeur(nom: a, texte: Binding { c.textes[a]?.h ?? "" } set: { if c.textes[a]?.h != $0 { c.textes[a]?.h = $0; c.ecritBientot(a) } }, retour: c.aise.retour == true, fautes: fautes(a), ligne: c.ligne?.p == a ? c.ligne?.n : nil, choix: { a, b, t in c.selection = t.isEmpty ? nil : (a: a, b: b, t: t) }, rang: { r, t in c.choisi = (r, t); let h = (c.textes[a]?.h ?? "") as NSString, n = min(r.location, h.length); curseur = (h.substring(to: n).components(separatedBy: "\n").count, n - h.lineRange(for: NSRange(location: n, length: 0)).location + 1) }, enregistrer: { Task { await c.enregistrer(a) } }, retoucher: { r, t in c.retouche = .init(p: a, r: r, avant: t) }, suite: c.donnees.completion == true ? { t, p in await c.suite(a, t, p) } : nil).id(a)
                    .task(id: c.ligne) { if c.ligne != nil { try? await Task.sleep(for: .milliseconds(120)); c.ligne = nil } }
                aide(a)
                if t.change { Trait(); HStack { Text(L("Pas encore enregistré")).foregroundStyle(Palette.doux); Spacer(); Button(L("Revenir")) { c.textes[a]?.h = t.garde }.buttonStyle(Second()); Button(L("Enregistrer")) { Task { await c.enregistrer(a) } }.buttonStyle(Premier()) }.font(.wb(size: 13)).padding(8) }
            }
        } else { vide(c.projet == nil ? L("Ouvrez un dépôt pour voir ses fichiers.") : L("Choisissez un fichier.")) }
    }
    private func fautes(_ p: String) -> [Proposer.Faute] { var v: Set<Proposer.Faute> = []; return c.fautes.values.flatMap { $0 }.filter { $0.p == p && v.insert($0).inserted }.sorted { $0.l < $1.l } }
    /// Sous l'éditeur : les erreurs du fichier, et l'aide de Bob pendant l'écriture.
    @ViewBuilder private func aide(_ a: String) -> some View {
        let l = fautes(a)
        if !l.isEmpty {
            Trait()
            ScrollView { VStack(alignment: .leading, spacing: 0) { ForEach(l.prefix(30)) { f in HStack { Button { c.ligne = .init(p: a, n: f.l) } label: { HStack { Image(systemName: f.avis ? "exclamationmark.triangle" : "xmark.octagon").foregroundStyle(f.avis ? Palette.sens(.orange) : Palette.rouge); Text("\(f.l)").monospacedDigit().foregroundStyle(Palette.doux); Text(f.t).lineLimit(2); Spacer(minLength: 0) }.contentShape(.rect) }.buttonStyle(.plain); Button(L("Corriger")) { c.corriger(f) }.buttonStyle(Second()).disabled(c.occupe(c.fil?.id)) }.padding(.horizontal, 10).padding(.vertical, 4) } } }.frame(maxHeight: 130).fixedSize(horizontal: false, vertical: true).font(.wb(size: 12))
        }
        Trait()
        HStack(spacing: 14) {
            Button { c.retouche = .init(p: a, r: NSRange(location: 0, length: 0), avant: ""); if let s = c.choisi { c.retouche?.r = s.r; c.retouche?.avant = s.t } } label: { Label(L("Modifier avec Bob"), systemImage: "wand.and.sparkles").lineLimit(1).fixedSize() }.help(L("Modifier le passage choisi : ⌘ I"))
            Toggle(L("Proposer la suite"), isOn: Binding { c.donnees.completion == true } set: { c.donnees.completion = $0 }).toggleStyle(Bascule()).controlSize(.mini).help(L("Pendant que vous écrivez, l’IA propose la suite. Tab la garde. Chaque proposition consomme quelques tokens."))
            Spacer(minLength: 0)
            Text(L("Ligne \(String(curseur.0)), colonne \(String(curseur.1))")).monospacedDigit()
            Text(Depot.secret(a) ? L("Fichier secret : jamais montré à une IA") : L("Bob voit ce fichier")).layoutPriority(-1)
        }
        .lineLimit(1).buttonStyle(.plain).font(.wb(size: 12)).foregroundStyle(Palette.doux).padding(.horizontal, 12).frame(height: 32)
    }
    private func vide(_ t: String) -> some View { Text(t).foregroundStyle(Palette.doux).multilineTextAlignment(.center).padding(24).frame(maxWidth: .infinity, maxHeight: .infinity) }
}
/// Git refuse d'enregistrer sans savoir qui : cela se demande une fois par dépôt.
struct SignerVue: View {
    @Environment(Chantier.self) private var c
    @State private var nom = NSFullUserName()
    @State private var mel = ""
    @State private var non = false
    var body: some View {
        Feuille(L("Qui enregistre cette version ?"), large: 460) {
            Text(L("« user.name » et « user.email » manquent. Ils seront réglés pour ce dépôt seulement."))
            TextField(L("Nom"), text: $nom).textFieldStyle(.plain).padding(.horizontal, 10).frame(height: 34).cadre(Palette.champ, coins: 8)
            TextField(L("Adresse mail"), text: $mel).textFieldStyle(.plain).padding(.horizontal, 10).frame(height: 34).cadre(Palette.champ, coins: 8)
            if non { Text(L("Git refuse ce nom ou cette adresse.")).foregroundStyle(Palette.rouge) }
        } bas: { Button(L("Enregistrer la version")) { Task { non = await !c.signer(nom, mel) && c.signe != nil } }.buttonStyle(Premier()) }
    }
}
/// Dire à Bob quoi changer dans le passage choisi, puis garder ou non.
private struct RetoucheVue: View {
    @Environment(Chantier.self) private var c
    let k: Chantier.Retouche
    @FocusState private var ici: Bool
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                TextField(k.avant.isEmpty ? L("Que faut-il écrire ici ?") : L("Que faut-il changer dans ce passage ?"), text: Binding { c.retouche?.consigne ?? "" } set: { c.retouche?.consigne = $0 }).textFieldStyle(.plain).focused($ici).padding(.horizontal, 10).frame(height: 32).cadre(Palette.champ, coins: 8).onSubmit { Task { await c.retoucher() } }
                if k.attend { ProgressView().controlSize(.small) }
                Bouton("xmark", L("Fermer")) { c.retouche = nil }
            }
            if let n = k.apres {
                ScrollView { DifferencesVue(d: Depot.differences(k.avant.isEmpty ? nil : k.avant, n, max: 400)).padding(.vertical, 6) }.frame(maxHeight: 240).fixedSize(horizontal: false, vertical: true).cadre()
                HStack { Button(L("Garder")) { c.garderRetouche() }.buttonStyle(Premier()); Button(L("Abandonner")) { c.retouche = nil }.buttonStyle(Second()) }
            }
        }
        .font(.wb(size: 13)).padding(10).onAppear { ici = true }
    }
}
extension Notification.Name { static let citer = Notification.Name("workingbob.citer") }

/// Ce qui a changé depuis la dernière version, et le bouton pour en enregistrer une nouvelle.
struct ModificationsVue: View {
    @Environment(Chantier.self) private var c
    @State private var ouverts: [String: Depot.Differences] = [:]
    @State private var message = ""
    @State private var neuve = false
    @State private var nom = ""
    @State private var attend = false

    var body: some View {
        VStack(spacing: 0) { contenu }
            .alert(L("Nouvelle branche"), isPresented: $neuve) { TextField(L("Nom de la branche"), text: $nom); Button(L("Annuler"), role: .cancel) {}; Button(L("Créer")) { let b = nom; Task { await c.branche(b, neuve: true) } } }
    }
    @ViewBuilder private var contenu: some View {
        if let f = c.fil, !f.attente.isEmpty {
            ScrollView { VStack(alignment: .leading, spacing: 10) { Text(L("Proposé par Bob, pas encore écrit")).foregroundStyle(Palette.doux); ForEach(f.attente.keys.sorted(), id: \.self) { p in LigneMenu("doc", p, action: { Task { await c.montrer(p) } }) { Text(L("à relire")).foregroundStyle(Palette.vert).font(.wb(size: 11)) } } }.padding(14) }
            Spacer(minLength: 0); Trait()
            Souple { GarderVue(fil: f); Button(L("Tout annuler")) { c.refuser(f.id) }.buttonStyle(Second()) }.frame(maxWidth: .infinity, alignment: .leading).padding(10).disabled(c.occupe(f.id))
        } else if let g = c.git {
            if let f = c.fil, c.lieux(f).count > 1 { HStack { ForEach(c.lieux(f), id: \.projet.id) { x in Onglet(titre: x.projet.nom, actif: c.projetGit?.id == x.projet.id) { c.depotGit = x.projet.id; ouverts = [:]; Task { await c.relireGit() } } }; Spacer() }.padding(.horizontal, 10).padding(.top, 8) }
            HStack {
                Menu { ForEach(g.branches, id: \.self) { b in Button(b) { Task { await c.branche(b, neuve: false) } }.disabled(b == g.branche) }; Divider(); Button(L("Nouvelle branche…")) { nom = c.aise.prefixe ?? ""; neuve = true } } label: { Label(g.branche.isEmpty ? "?" : g.branche, systemImage: "arrow.triangle.branch") }.menuStyle(.button).buttonStyle(Second()).fixedSize()
                Menu {
                    Button(L("Recevoir les nouveautés")) { Task { await c.github.recevoir() } }
                    Button(L("Envoyer sur GitHub")) { Task { _ = await c.github.envoyer() } }
                    Divider(); Button(L("Ouvrir une pull request…")) { if c.github.relie { c.github.proposer = true } else { c.github.relier = true } }
                } label: { Text(verbatim: "GitHub") }.menuStyle(.button).buttonStyle(Second()).fixedSize().disabled(c.github.attend)
                Spacer(); Text(L("\(String(g.fichiers.count)) fichiers modifiés")).foregroundStyle(Palette.doux).font(.wb(size: 12))
            }
            .padding(10)
            Trait()
            ScrollView {
                VStack(alignment: .leading, spacing: 6) {
                    if g.fichiers.isEmpty { Text(L("Rien n’a changé depuis la dernière version.")).foregroundStyle(Palette.doux).padding(10) }
                    ForEach(g.fichiers) { x in
                        VStack(spacing: 0) {
                            LigneMenu(ouverts[x.p] == nil ? "chevron.right" : "chevron.down", x.p, action: { basculer(x) }) { Text(x.e == "??" ? "N" : x.e).font(.wb(size: 11, design: .monospaced)).foregroundStyle(Palette.vert) }
                            if let d = ouverts[x.p] { DifferencesVue(d: d).padding(.vertical, 6) }
                        }
                        .cadre()
                    }
                }
                .padding(10)
            }
            if !g.fichiers.isEmpty {
                Trait()
                HStack { TextField(L("Qu’est-ce qui a changé ?"), text: $message).textFieldStyle(.plain).padding(.horizontal, 10).frame(height: 34).cadre(Palette.champ, coins: 8); Bouton("wand.and.sparkles", L("Écrire le message avec l’IA")) { attend = true; Task { if let t = await c.rediger() { message = t }; attend = false } }.disabled(attend || c.petite == nil); Button(L("Enregistrer une version")) { attend = true; Task { if await c.version(message) { message = ""; ouverts = [:] }; attend = false } }.buttonStyle(Premier()).disabled(attend || message.trimmingCharacters(in: .whitespaces).isEmpty) }.padding(10)
            }
        } else {
            Text(c.projet == nil ? L("Ouvrez un dépôt pour voir ses modifications.") : c.projetGit?.loin != nil ? L("Rien à enregistrer sur GitHub. Ce que l’IA propose s’affichera ici.") : L("Ce dépôt n’utilise pas Git, ou Git n’est pas installé.")).foregroundStyle(Palette.doux).multilineTextAlignment(.center).padding(24).frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }
    private func basculer(_ x: EtatGit.F) {
        if ouverts[x.p] != nil { ouverts[x.p] = nil; return }
        guard let d = c.projetGit?.chemin else { return }
        Task {
            let a: String? = try? await Liaison.commune.faire(.base(d, x.p), String?.self), b = try? await c.lire(c.preGit + x.p)
            if a == nil, b?.h == nil { ouverts[x.p] = Depot.Differences(l: [.init("…", Chantier.motif(b?.e ?? ""))]) } else { ouverts[x.p] = Depot.differences(a, b?.h) }
        }
    }
}
#endif
