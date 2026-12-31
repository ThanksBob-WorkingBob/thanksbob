#if os(macOS)
import Atelier
import SwiftUI
import UniformTypeIdentifiers

// La page d'un classeur et ses petites fenêtres. La logique est dans Classeurs.swift.

extension OngletClasseur {
    var nom: String { switch self { case .discussions: L("Discussions"); case .depots: L("Dépôts"); case .instructions: L("Instructions"); case .souvenirs: L("Souvenirs"); case .fichiers: L("Fichiers"); case .taches: L("Agents"); case .reglages: L("Réglages") } }
    var image: String { switch self { case .discussions: "bubble.left"; case .depots: "shippingbox"; case .instructions: "text.alignleft"; case .souvenirs: "brain"; case .fichiers: "paperclip"; case .taches: "clock"; case .reglages: "gearshape" } }
}

struct ClasseurVue: View {
    @Environment(Chantier.self) private var c
    @Environment(Etat.self) private var etat
    let k: Classeur
    @State private var cherche = ""
    @State private var neuf = ""
    @State private var fichier = false
    @State private var relire: [UUID: Int] = [:]
    private var lit: Bool { k.partage?.lit == true }

    var body: some View {
        let n = c.attendent(c.discussions(k).filter { c.visible($0) }), propose = k.propositions?.count ?? 0
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                HStack(spacing: 14) {
                    Button { c.feuilleClasseur = .identite(k.id, depot: nil, fil: nil) } label: { LogoClasseur(k: k, cote: 52) }.buttonStyle(.plain).disabled(lit).help(L("Changer le nom, l’icône et la couleur")).accessibilityLabel(L("Changer le nom, l’icône et la couleur"))
                    VStack(alignment: .leading, spacing: 3) {
                        Text(k.nom).font(.wb(size: 24, weight: .bold)).lineLimit(2)
                        HStack(spacing: 8) {
                            Text(n == 0 ? L("Rien ne vous attend ici.") : n == 1 ? L("1 discussion vous attend") : L("\(String(n)) discussions vous attendent")).foregroundStyle(n == 0 ? Palette.doux : .orange)
                            if k.partage != nil { Label(lit ? L("Classeur partagé : vous pouvez lire") : L("Classeur partagé"), systemImage: "person.2").foregroundStyle(Palette.doux) }
                        }
                        if let e = k.partage?.panne { Text(e).font(.callout).foregroundStyle(Palette.rouge) }
                    }
                    Spacer()
                    if k.repartiteur == true { Button(L("Répartiteur")) { Task { await c.ouvrirRepartiteur(k.id) } }.buttonStyle(Second()) }
                    Button(L("Nouvelle discussion")) { Task { await c.nouvelleDans(k.id) } }.buttonStyle(Premier())
                }
                ScrollView(.horizontal) { HStack(spacing: 2) { ForEach(OngletClasseur.allCases, id: \.self) { o in Onglet(titre: o == .instructions && propose > 0 ? "\(o.nom) (\(propose))" : o.nom, actif: c.ongletClasseur == o) { c.ongletClasseur = o } } } }.scrollIndicators(.hidden).accessibilityLabel(L("Parties du classeur"))
                switch c.ongletClasseur {
                case .discussions: discussions
                case .depots: depots
                case .instructions: instructions
                case .souvenirs: souvenirs
                case .fichiers: fichiers
                case .taches: taches
                case .reglages: reglages
                }
            }
            .frame(maxWidth: 800, alignment: .leading).padding(28).frame(maxWidth: .infinity)
        }
        .fileImporter(isPresented: $fichier, allowedContentTypes: Document.types + [.sourceCode, .json, .text], allowsMultipleSelection: true) { r in if let l = try? r.get() { Task { await c.ajouterFichiers(k.id, l) } } }
        .task(id: k.depots) { await c.verifierDossiers(); await compter() }
    }
    private func gris(_ t: String) -> some View { Text(t).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true) }
    private func carte<V: View>(@ViewBuilder _ v: () -> V) -> some View { VStack(alignment: .leading, spacing: 0) { v() }.padding(8).frame(maxWidth: .infinity, alignment: .leading).cadre() }

    // MARK: Discussions

    @ViewBuilder private var discussions: some View {
        let q = cherche.trimmingCharacters(in: .whitespaces), tout = c.discussions(k), l = c.enOrdre(tout.filter { $0.range != true }), arch = Array(tout.reversed().filter { $0.range == true })
        HStack {
            HStack { Image(systemName: "magnifyingglass").foregroundStyle(Palette.doux); TextField(L("Chercher dans ce classeur"), text: $cherche).textFieldStyle(.plain) }.padding(.horizontal, 12).frame(height: 34).cadre(Palette.champ, coins: 17)
            Button(L("Faire entrer une discussion")) { c.feuilleClasseur = .entrer(k.id) }.buttonStyle(Second())
        }
        if !q.isEmpty {
            let r = tout.reversed().compactMap { f in f.titre.localizedStandardContains(q) ? (f, String?.none) : Chantier.extrait(f, q).map { (f, Optional($0)) } }
            if r.isEmpty { gris(L("Aucun résultat.")) } else { carte { ForEach(r.prefix(100), id: \.0.id) { ligne($0.0, $0.1) } } }
        } else if tout.isEmpty { gris(L("Pas encore de discussion. Commencez-en une, ou faites-en entrer une déjà là.")) } else {
            let a = l.filter { c.etat($0)?.attend == true }, pris = Set(a.map(\.id)), r = l.filter { !pris.contains($0.id) }
            if !a.isEmpty { partie(L("Vous attendent"), a) }
            ForEach(c.groupes(k.id), id: \.self) { g in let y = r.filter { $0.groupe == g }; if !y.isEmpty { HStack { Text(g).font(.headline); Bouton("ellipsis", L("Modifier le groupe \(g)")) { c.groupeRegle = (g, k.id) } }; carte { ForEach(y) { ligne($0) } } } }
            let s = r.filter { $0.groupe == nil }; if !s.isEmpty { partie(L("Discussions"), s) }
            if !arch.isEmpty { DisclosureGroup(L("Discussions archivées : \(String(arch.count))")) { carte { ForEach(arch) { ligne($0) } } } }
        }
    }
    @ViewBuilder private func partie(_ t: String, _ l: [Fil]) -> some View { Text(t).font(.headline); carte { ForEach(l) { ligne($0) } } }
    private func ligne(_ f: Fil, _ x: String? = nil) -> some View { HStack(spacing: 4) { LigneFil(f: f, extrait: x); Bouton("arrow.right.square", L("Déplacer « \(f.titre) »")) { c.feuilleClasseur = .deplacer(f.id) } } }

    // MARK: Dépôts

    private func compter() async { for d in k.depots { if let p = c.projet(d) { if let g: EtatGit = try? await Liaison.commune.faire(.git(p.chemin)) { relire[d] = g.fichiers.count } } } }
    @ViewBuilder private var depots: some View {
        gris(L("Les dépôts se choisissent une fois pour le classeur : chaque nouvelle discussion les reçoit tous. Chacun se relit et s’enregistre à part."))
        if k.depots.isEmpty, k.lointains?.isEmpty != false { gris(L("Aucun dépôt. Un classeur peut aussi s’en passer.")) } else {
            carte {
                ForEach(Array(k.depots.enumerated()), id: \.element) { i, d in if let p = c.projet(d) {
                    let perdu = c.perdus.contains(d), w = c.donnees.projets.count { $0.copieDe == d }
                    HStack(spacing: 10) {
                        Image(systemName: perdu ? "exclamationmark.triangle" : p.loin != nil ? "cloud" : "shippingbox").foregroundStyle(perdu ? .orange : Palette.doux).frame(width: 20)
                        VStack(alignment: .leading, spacing: 2) {
                            HStack { Text(p.nom).bold(); if i == 0 { Text(L("Premier dépôt")).font(.callout).foregroundStyle(Palette.doux) } }
                            Text(perdu ? L("Dossier introuvable. Il a peut-être été déplacé ou renommé.") : [p.lieu, relire[d].map { $0 > 0 ? L("\(String($0)) à relire") : L("Rien à relire") }, w > 0 ? L("Worktrees : \(String(w))") : nil].compactMap { $0 }.joined(separator: " · ")).font(.callout).foregroundStyle(Palette.doux).lineLimit(2).truncationMode(.middle)
                        }
                        Spacer()
                        if let x = p.loin { Button(L("Cloner")) { Task { await c.clonerLointain(.init(d: x.d, b: x.b), k.id, au: d) } }.buttonStyle(Second()).accessibilityLabel(L("Cloner \(p.nom)")) }
                        if perdu { Button(L("Retrouver le dossier")) { c.retrouver(d) }.buttonStyle(Second()) }
                        if i > 0, !lit { Button(L("Mettre en premier")) { c.changerClasseur(k.id) { $0.depots.removeAll { $0 == d }; $0.depots.insert(d, at: 0) } }.buttonStyle(Second()).accessibilityLabel(L("Mettre \(p.nom) en premier")) }
                        if !lit { Bouton("xmark", L("Retirer \(p.nom)")) { let l = k.depots; c.changerClasseur(k.id) { $0.depots.removeAll { $0 == d } }; c.annonce = L("Dépôt retiré du classeur. Ses fichiers et ses discussions restent."); c.defaire = { c.changerClasseur(k.id) { $0.depots = l } } } }
                    }
                    .padding(8)
                } }
                ForEach(k.lointains ?? [], id: \.self) { x in
                    HStack(spacing: 10) { Image(systemName: "cloud").foregroundStyle(Palette.doux).frame(width: 20); VStack(alignment: .leading, spacing: 2) { Text(x.d).bold(); Text(L("Sur GitHub, pas encore sur ce Mac")).font(.callout).foregroundStyle(Palette.doux) }; Spacer(); Button(L("Cloner")) { Task { await c.clonerLointain(x, k.id) } }.buttonStyle(Second()) }.padding(8)
                }
            }
        }
        if !lit { Button(L("Ajouter un dépôt")) { c.feuilleClasseur = .depot(k.id) }.buttonStyle(Second()).disabled(k.depots.count + (k.lointains?.count ?? 0) >= Classeur.depotsMax) }
    }

    // MARK: Instructions

    @ViewBuilder private var instructions: some View {
        gris(L("Données à l’IA dans toutes les discussions du classeur, quel que soit le dépôt."))
        if c.cherchent.contains(k.id) { HStack { ProgressView().controlSize(.small); gris(L("L’IA relit ce que vous avez dit dans ce classeur…")) } }
        if let l = k.propositions, !lit {
            Text(L("L’IA propose, d’après vos discussions")).font(.headline)
            carte { ForEach(Array(l.enumerated()), id: \.element) { i, x in
                HStack(alignment: .top) {
                    VStack(alignment: .leading, spacing: 2) { Text(x.t).fixedSize(horizontal: false, vertical: true); Text(x.n > 1 ? L("Dit dans \(String(x.n)) discussions") : L("Dit dans une discussion")).font(.callout).foregroundStyle(Palette.doux) }; Spacer()
                    Button(L("Valider")) { c.changerClasseur(k.id) { $0.trancher(i, oui: true) } }.buttonStyle(Premier()); Button(L("Modifier")) { c.feuilleClasseur = .instruction(k.id, i, propose: true) }.buttonStyle(Second()); Button(L("Refuser")) { c.changerClasseur(k.id) { $0.trancher(i, oui: false) } }.buttonStyle(Second())
                }.padding(8)
            } }
        }
        if k.instructions.isEmpty { gris(L("Aucune instruction pour l’instant. L’IA ne reçoit rien de plus.")) } else {
            carte { ForEach(Array(k.instructions.enumerated()), id: \.element) { i, t in HStack(alignment: .top) {
                Text(t).textSelection(.enabled).fixedSize(horizontal: false, vertical: true); Spacer()
                if !lit { Bouton("pencil", L("Modifier")) { c.feuilleClasseur = .instruction(k.id, i, propose: false) }; Bouton("trash", L("Retirer")) { let l = k.instructions; c.changerClasseur(k.id) { $0.instructions.removeAll { $0 == t } }; c.annonce = L("Instruction retirée"); c.defaire = { c.changerClasseur(k.id) { $0.instructions = l } } } }
            }.padding(8) } }
        }
        if !lit {
            HStack { Button(L("Écrire une instruction moi-même")) { c.feuilleClasseur = .instruction(k.id, nil, propose: false) }.buttonStyle(Second()).disabled(k.instructions.count >= Classeur.instructionsMax); Button(L("Demander des propositions à l’IA")) { Task { await c.proposerInstructions(k.id) } }.buttonStyle(Second()).disabled(c.petite == nil || c.cherchent.contains(k.id) || c.discussions(k).isEmpty) }
            if let x = c.petite { gris(L("\(x.nom) lit ce que vous avez écrit dans les discussions de ce classeur. Rien n’est donné à l’IA sans que vous l’ayez validé.")).font(.callout) }
        }
    }

    // MARK: Souvenirs

    @ViewBuilder private var souvenirs: some View {
        @Bindable var etat = etat
        gris(L("Utilisés dans toutes les discussions de ce classeur, et jamais dans un autre."))
        if etat.donnees.souvenirs.contains(where: { $0.classeur == k.id }) {
            carte { ForEach($etat.donnees.souvenirs) { $s in if s.classeur == k.id { HStack { TextField("", text: $s.texte, axis: .vertical).textFieldStyle(.plain).labelsHidden().accessibilityLabel(L("Souvenir")).disabled(lit); if !lit { Bouton("trash", L("Oublier")) { let i = s.id; etat.donnees.souvenirs.removeAll { $0.id == i } } } }.padding(8) } } }
        }
        if !lit { TextField(L("Ajouter un souvenir"), text: $neuf).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 36).cadre(Palette.champ).onSubmit { let t = neuf.trimmingCharacters(in: .whitespacesAndNewlines); if !t.isEmpty { var s = Souvenir(texte: String(t.prefix(1000))); s.classeur = k.id; etat.donnees.souvenirs.append(s); neuf = "" } } }
        carte { Toggle(isOn: Binding { k.sansGeneraux != true } set: { v in c.changerClasseur(k.id) { $0.sansGeneraux = v ? nil : true } }) { Text(L("Utiliser aussi mes souvenirs généraux")); Text(L("Éteint : ce classeur ne voit que ses propres souvenirs.")).foregroundStyle(Palette.doux) }.toggleStyle(.switch).disabled(lit).padding(8) }
    }

    // MARK: Fichiers

    @ViewBuilder private var fichiers: some View {
        gris(L("Déposés une fois, lus par toutes les discussions du classeur. Ils restent sur cet ordinateur ; une IA en ligne reçoit ce qu’elle en lit."))
        if let l = k.fichiers, !l.isEmpty {
            carte { ForEach(l) { f in HStack(spacing: 10) {
                Image(systemName: f.image == true ? "photo" : "doc.text").foregroundStyle(Palette.doux).frame(width: 20); VStack(alignment: .leading, spacing: 2) { Text(f.n).bold().lineLimit(1); Text(f.image == true ? L("Image, pour les IA qui savent regarder") : L("\(f.t.formatted()) caractères")).font(.callout).foregroundStyle(Palette.doux) }; Spacer()
                Bouton("eye", L("Voir \(f.n)")) { c.feuilleClasseur = .voir(k.id, f.id) }; if !lit { Bouton("trash", L("Retirer \(f.n)")) { let a = k.fichiers; c.changerClasseur(k.id) { $0.fichiers?.removeAll { $0.id == f.id }; if $0.fichiers?.isEmpty == true { $0.fichiers = nil } }; c.annonce = L("Fichier retiré du classeur"); c.defaire = { c.changerClasseur(k.id) { $0.fichiers = a } } } }
            }.padding(8) } }
        }
        if !lit { Button(L("Ajouter un fichier")) { fichier = true }.buttonStyle(Second()).dropDestination(for: URL.self) { l, _ in Task { await c.ajouterFichiers(k.id, l) }; return true } }
    }

    // MARK: Tâches

    @ViewBuilder private var taches: some View {
        TachesVue(classeur: k.id)
        let l = Array(c.discussions(k).reversed().filter { $0.tache != nil }); if !l.isEmpty { partie(L("Passages"), Array(l.prefix(50))) }
    }

    // MARK: Réglages

    @ViewBuilder private var reglages: some View {
        let general = c.aise.acces == "direct" ? L("Écrire directement") : L("Demander")
        Text(L("Travail")).font(.headline)
        carte { VStack(alignment: .leading, spacing: 14) {
            Picker(selection: Binding { k.ia ?? "" } set: { v in c.changerClasseur(k.id) { $0.ia = v.isEmpty ? nil : v } }) { Text(L("Comme partout")).tag(""); ForEach(c.ias) { Text($0.nom).tag($0.id) } } label: { Text(L("IA de départ")); regle(k.ia != nil, c.ia(c.aise.iadef)?.nom ?? L("la dernière utilisée")) }
            Picker(selection: Binding { k.acces ?? "" } set: { v in
                if v != "direct" { c.changerClasseur(k.id) { $0.acces = v.isEmpty ? nil : v } } else { c.demander(L("Laisser l’IA écrire directement ?"), L("Elle modifiera les fichiers dans toutes les discussions de \(k.nom) sans vous demander. Vous pourrez revenir en arrière. Les commandes demandent toujours votre accord."), oui: L("Autoriser")) { if $0 { c.changerClasseur(k.id) { $0.acces = "direct" } } } }
            }) { Text(L("Comme partout")).tag(""); Text(L("Demander")).tag("demande"); Text(L("Écrire directement")).tag("direct") } label: { Text(L("Accès de Bob")); regle(k.acces != nil, general) }
            Toggle(isOn: Binding { k.worktree == true } set: { v in c.changerClasseur(k.id) { $0.worktree = v ? true : nil } }) { Text(L("Un worktree par discussion")); Text(L("Chaque nouvelle discussion a sa copie du dépôt, sur sa propre branche. Elle reste rangée ici, avec les mêmes instructions.")).foregroundStyle(Palette.doux) }.toggleStyle(.switch)
            if k.worktree == true { TextField(text: Binding { k.base ?? "" } set: { v in c.changerClasseur(k.id) { $0.base = v.isEmpty ? nil : String(v.prefix(100)) } }, prompt: Text(verbatim: "main")) { Text(L("Branche de départ")); Text(L("Vide : la branche ouverte dans le dossier.")).foregroundStyle(Palette.doux) } }
            if k.ia != nil || k.acces != nil || k.worktree == true { Button(L("Revenir aux réglages généraux")) { c.changerClasseur(k.id) { $0.ia = nil; $0.acces = nil; $0.worktree = nil; $0.base = nil } }.buttonStyle(Second()) }
        }.padding(8) }
        PersonnesVue(k: k)
        Text(L("Répartiteur")).font(.headline)
        carte { VStack(alignment: .leading, spacing: 12) {
            Toggle(isOn: Binding { k.repartiteur == true } set: { v in c.changerClasseur(k.id) { $0.repartiteur = v ? true : nil } }) { Text(L("Proposer le répartiteur")); Text(L("Une IA à qui confier une grosse demande : elle la découpe et ouvre plusieurs discussions dans ce classeur. Vous relisez chacune.")).foregroundStyle(Palette.doux) }.toggleStyle(.switch)
            if k.repartiteur == true { Button(L("Ouvrir le répartiteur")) { Task { await c.ouvrirRepartiteur(k.id) } }.buttonStyle(Second()) }
        }.padding(8) }
        Text(L("Utilisation")).font(.headline)
        carte { let m = k.depense(), t = total
            VStack(alignment: .leading, spacing: 8) { LabeledContent(L("Ce mois-ci"), value: dire(m)); LabeledContent(L("Discussions présentes, depuis leur début"), value: dire(t)); gris(L("Estimation. Avec un abonnement, rien n’est facturé en plus.")).font(.callout) }.padding(8)
        }
        Text(L("Rangement")).font(.headline)
        carte { VStack(alignment: .leading, spacing: 12) {
            LabeledContent(L("Collection")) { Menu(k.collection.flatMap { c.collections.contains($0) ? $0 : nil } ?? L("Aucune")) { ChoixCollection(k: k) }.fixedSize() }
            Toggle(L("Épingler en haut du menu"), isOn: Binding { k.epingle == true } set: { v in c.changerClasseur(k.id) { $0.epingle = v ? true : nil } }).toggleStyle(.switch)
            if c.compte.copie != nil { VStack(alignment: .leading, spacing: 4) { Button(L("Ne plus suivre sur cet appareil")) { c.nePlusSuivre(k) }.buttonStyle(Second()); gris(L("Le classeur reste sur vos autres appareils.")).font(.callout) } }
            Button(k.archive == true ? L("Remettre dans le menu") : L("Archiver le classeur")) { c.archiver(k) }.buttonStyle(Second())
            Button(L("Supprimer le classeur"), role: .destructive) { c.supprimerClasseur(k.id) }.buttonStyle(Second())
        }.padding(8) }
    }
    private func regle(_ ici: Bool, _ t: String) -> some View { Text(ici ? L("Réglé pour ce classeur") : L("Comme le réglage général : \(t)")).foregroundStyle(Palette.doux) }
    private var total: Classeur.Mois { c.discussions(k).flatMap(\.messages).compactMap(\.compte).reduce(into: .init()) { r, x in r.tokens += x.u.i + x.u.c + x.u.w + x.u.o; r.dollars += x.dollars ?? 0; if x.dollars == nil { r.flou = true } } }
    private func dire(_ m: Classeur.Mois) -> String { L("\(Chiffres.nombre(m.tokens)) tokens") + " · " + (m.flou == true && m.dollars == 0 ? L("Prix inconnu") : (m.flou == true ? "≥ " : "") + Chiffres.argent(m.dollars)) }
}

// MARK: Les petites fenêtres

struct FeuillesClasseur: View {
    @Environment(Chantier.self) private var c
    let f: FeuilleClasseur
    var body: some View {
        switch f {
        case .identite(let k, let d, let x, let n): IdentiteVue(k: c.classeur(k), depot: c.projet(d), fil: x, collection: n)
        case .deplacer(let id): if let x = c.filDe(id) { DeplacerVue(f: x) }
        case .entrer(let id): EntrerVue(k: id)
        case .choisir: DeplacerVue(f: nil)
        case .recu(let id): if let x = c.filDe(id) { RecuVue(f: x) }
        case .depot(let id): if let k = c.classeur(id) { DepotVue(k: k) }
        case .collection(let id): MotVue(titre: L("Nouvelle collection"), dit: id == nil ? L("Une collection réunit des classeurs et des discussions. Elle peut rester vide.") : L("Une collection réunit des classeurs et des discussions : par client, ou pour séparer le travail de la vie privée."), nom: L("Nom"), oui: id == nil ? L("Créer la collection") : L("Créer")) { t in if let k = c.classeur(id) { c.ranger(k, collection: t) } else { c.creerCollection(t); c.montrer(collection: String(t.prefix(40))) } }
        case .nomCollection(let n): MotVue(titre: L("Renommer la collection"), dit: "", nom: L("Nom"), oui: L("Enregistrer"), t: n) { c.renommerCollection(n, $0) }
        case .supprimer(let id):
            if let k = c.classeur(id) {
                let n = c.donnees.fils.count { $0.classeur == id && $0.essaiDe == nil && !$0.messages.isEmpty }
                ChoixVue(titre: L("Supprimer \(k.nom) ?"), dit: L("Ses instructions, ses souvenirs et ses fichiers de référence s’en vont avec lui.") + " " + L("Vos dossiers ne changent pas.") + (n > 0 && k.collection.map { c.collections.contains($0) } == true ? " " + L("Gardées, ses discussions restent dans la collection \(k.collection ?? "").") : ""), l: n == 0 ? [.init(L("Supprimer"), true) { c.supprimer(k, discussions: false) }] : [
                    .init(n > 1 ? L("Garder ses \(String(n)) discussions") : L("Garder sa discussion")) { c.supprimer(k, discussions: false) }, .init(n > 1 ? L("Supprimer aussi ses \(String(n)) discussions") : L("Supprimer aussi sa discussion"), true) { c.supprimer(k, discussions: true) }])
            }
        case .oterCollection(let x):
            let ks = c.classeurs.filter { $0.collection == x }, ids = Set(ks.map(\.id)), n = c.directes(x).count { !$0.messages.isEmpty } + c.donnees.fils.count { $0.classeur.map(ids.contains) == true && $0.essaiDe == nil && !$0.messages.isEmpty }
            let quoi = [ks.count > 1 ? L("\(String(ks.count)) classeurs") : ks.count == 1 ? L("1 classeur") : "", n > 1 ? L("\(String(n)) discussions") : n == 1 ? L("1 discussion") : ""].filter { !$0.isEmpty }.joined(separator: ", ")
            ChoixVue(titre: L("Supprimer la collection \(x) ?"), dit: (quoi.isEmpty ? L("Elle est vide.") : L("Elle contient : \(quoi). Choisissez ce qui part avec elle.")) + " " + L("Vos dossiers ne changent pas."), l: quoi.isEmpty ? [.init(L("Supprimer"), true) { c.supprimerCollection(x, .rien) }] : [.init(L("Garder ce qu’elle contient")) { c.supprimerCollection(x, .rien) }]
                + (ks.isEmpty ? [] : [.init(n > 0 ? L("Supprimer ses classeurs, garder les discussions") : L("Supprimer aussi ses classeurs"), n == 0) { c.supprimerCollection(x, .classeurs) }]) + (n > 0 ? [.init(L("Tout supprimer, discussions comprises"), true) { c.supprimerCollection(x, .tout) }] : []))
        case .retirerDepot(let id):
            if let p = c.projet(id) {
                let n = c.duDepot(p).count
                ChoixVue(titre: L("Retirer \(p.nom) du menu ?"), dit: L("Aucun fichier de votre ordinateur n’est effacé."), l: [.init(n > 1 ? L("Archiver ses \(String(n)) discussions") : L("Archiver sa discussion")) { c.retirerDuMenu(p, supprimer: false) }, .init(n > 1 ? L("Supprimer ses \(String(n)) discussions") : L("Supprimer sa discussion"), true) { c.retirerDuMenu(p, supprimer: true) }])
            }
        case .versClasseur(let id): if let p = c.projet(id) { VersClasseurVue(p: p) }
        case .instruction(let id, let i, let propose):
            let k = c.classeur(id), l = propose ? k?.propositions?.map(\.t) : k?.instructions, t = i.flatMap { l?.indices.contains($0) == true ? l?[$0] : nil }
            MotVue(titre: i == nil ? L("Instruction") : L("Modifier l’instruction"), dit: "", nom: L("Par exemple : les prix sont en euros, taxes comprises"), oui: L("Enregistrer"), t: t ?? "", long: true) { n in
                c.changerClasseur(id) { x in
                    if propose, let i { x.trancher(i, oui: true, en: n) } else if let i { if x.instructions.indices.contains(i), !x.instructions.enumerated().contains(where: { $0 != i && $1 == n }) { x.instructions[i] = String(n.prefix(Classeur.instructionMax)) } } else { x.instruire(n) }
                }
            }
        case .voir(let id, let n): if let x = c.classeur(id)?.fichiers?.first(where: { $0.id == n }) { VoirVue(f: x) }
        case .travail(let id, let m, let t): if let x = c.filDe(id)?.messages.first(where: { $0.id == m })?.travaux?.first(where: { $0.id == t }), let y = c.filDe(id) { TravailVue(t: x, noms: c.nomsDepots(y)) { n in c.changerTravail(id, m, t) { $0 = n } } }
        }
    }
}
/// Nom, icône et couleur, et ce qui entre dans un nouveau classeur.
private struct IdentiteVue: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    let k: Classeur?, depot: Projet?, fil: UUID?; var collection: String?
    @State private var nom = ""
    @State private var icone = Classeur.icones[0]
    @State private var couleur = ""
    @State private var avec = true
    var body: some View {
        let siennes = depot.map { d in c.donnees.fils.filter { f in f.classeur == nil && f.essaiDe == nil && !f.messages.isEmpty && c.projet(f.projet).map { c.souche($0).id } == d.id } } ?? []
        Feuille(k == nil ? L("Nouveau classeur") : L("Nom, icône et couleur"), large: 460) {
            if k == nil { Text(L("Il réunit des dépôts, des discussions et ce que l’IA doit savoir. Rien n’est déplacé sur votre ordinateur.")).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true) }
            TextField(L("Nom"), text: $nom).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 36).cadre(Palette.champ).onSubmit(valider)
            Text(L("Icône")).font(.headline)
            HStack(spacing: 4) { ForEach(Classeur.icones, id: \.self) { i in Bouton(Classeur.imagesMac[i] ?? "briefcase", i, actif: icone == i) { icone = i } } }
            Text(L("Couleur")).font(.headline)
            HStack(spacing: 8) { ForEach(Classeur.couleurs, id: \.self) { x in Button { couleur = x } label: { Circle().fill(Classeur.teinte(x)).frame(width: 24, height: 24).overlay { if couleur == x { Image(systemName: "checkmark").font(.system(size: 11, weight: .bold)).foregroundStyle(.white) } } }.buttonStyle(.plain).help(Classeur.nom(x)).accessibilityLabel(Classeur.nom(x)).accessibilityAddTraits(couleur == x ? .isSelected : []) } }
            if k == nil, let collection { Text(L("Dans la collection \(collection).")).foregroundStyle(Palette.doux) }
            if k == nil, let d = depot {
                Label(L("Avec le dépôt \(d.nom).") + " " + L("Ses instructions et ses réglages sont repris."), systemImage: "shippingbox").foregroundStyle(Palette.doux)
                if !siennes.isEmpty { Toggle(siennes.count == 1 ? L("Y mettre sa discussion") : L("Y mettre ses \(String(siennes.count)) discussions"), isOn: $avec) }
            }
        } bas: {
            if k == nil, c.partageOuvert { Button(L("J’ai une invitation")) { c.feuilleClasseur = nil; c.rejoindre = true }.buttonStyle(Second()); Spacer() }
            Button(L("Annuler")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            Button(k == nil ? L("Créer le classeur") : L("Enregistrer"), action: valider).buttonStyle(Premier()).disabled(nom.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
        }
        .onAppear { nom = k?.nom ?? depot?.nom ?? ""; icone = k?.icone ?? icone; couleur = k?.couleur ?? Classeur.couleurLibre(c.classeurs) }
    }
    private func valider() {
        let n = String(nom.trimmingCharacters(in: .whitespacesAndNewlines).prefix(60)); guard !n.isEmpty else { return }
        if let k { c.changerClasseur(k.id) { $0.nom = n; $0.icone = icone; $0.couleur = couleur } } else {
            let k = c.nouveauClasseur(n, icone: icone, couleur: couleur, depot: depot)
            if let collection, c.collections.contains(collection) { c.changerClasseur(k.id) { $0.collection = collection } }
            if avec, let d = depot { for f in c.donnees.fils where f.classeur == nil && f.essaiDe == nil && c.projet(f.projet).map({ c.souche($0).id }) == d.id { c.changer(f.id) { $0.classeur = k.id; $0.collection = nil } } }
            if let fil { c.ranger(fil, dans: k.id) } else { c.ouvrirClasseur(k.id) }
        }
        fermer()
    }
}
/// Dans quel classeur ranger une discussion, ou la prochaine.
private struct DeplacerVue: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    let f: Fil?
    @State private var q = ""
    var body: some View {
        let ici = f?.classeur ?? (f == nil ? c.classeurNeuf : nil), ou = f.flatMap { c.classeur($0.classeur) == nil ? c.collection($0) : nil }
        Feuille(f == nil ? L("Mettre dans un classeur") : L("Déplacer vers…"), large: 420) {
            Text(L("La discussion suit ; les fichiers restent dans leur dépôt.")).foregroundStyle(Palette.doux)
            if c.actifs.count > 6 { TextField(L("Rechercher un classeur"), text: $q).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 34).cadre(Palette.champ) }
            ScrollView { VStack(spacing: 2) {
                ForEach(c.actifs.filter { q.isEmpty || $0.nom.localizedStandardContains(q) }) { k in LigneClasseur(k: k, choisie: k.id == ici) { aller(k.id) } }
                if let f, q.isEmpty { ForEach(c.collections, id: \.self) { x in LigneMenu("square.stack", x, choisie: ou == x, action: { c.ranger(f.id, collection: x); fermer() }) { Text(L("Collection")).foregroundStyle(Palette.doux) } } }
                LigneMenu("tray", f == nil || c.collections.isEmpty ? L("Sans classeur") : L("Ni classeur ni collection"), choisie: ici == nil && ou == nil) { if let f, c.classeur(f.classeur) == nil { c.ranger(f.id, collection: nil); fermer() } else { aller(nil) } }
                LigneMenu("plus", L("Nouveau classeur")) { let d = f.flatMap { c.projet($0.projet) }.map { c.souche($0) }; c.feuilleClasseur = .identite(nil, depot: d?.sans == true ? nil : d?.id, fil: f?.id) }
            } }.frame(maxHeight: 340)
        } bas: { Button(L("Annuler")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction) }
    }
    private func aller(_ k: UUID?) { if let f { c.ranger(f.id, dans: k) } else { c.prendreClasseur(k) }; fermer() }
}
/// Les discussions d'ailleurs, à faire entrer.
private struct EntrerVue: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    let k: UUID
    @State private var q = ""
    var body: some View {
        let l = c.donnees.fils.reversed().filter { $0.classeur != k && $0.essaiDe == nil && !$0.messages.isEmpty && (q.isEmpty || $0.titre.localizedStandardContains(q)) }
        Feuille(L("Faire entrer une discussion"), large: 460) {
            TextField(L("Rechercher"), text: $q).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 34).cadre(Palette.champ)
            ScrollView { LazyVStack(spacing: 2) { ForEach(l.prefix(200)) { f in LigneMenu("bubble.left", f.titre, action: { c.ranger(f.id, dans: k) }) { Text(c.classeur(f.classeur)?.nom ?? c.projet(f.projet)?.nom ?? "").foregroundStyle(Palette.doux).lineLimit(1) } }; if l.isEmpty { Text(L("Aucune autre discussion.")).foregroundStyle(Palette.doux) } } }.frame(height: 340)
        } bas: { Button(L("Fermer")) { fermer() }.buttonStyle(Premier()).keyboardShortcut(.cancelAction) }
    }
}
/// Ce que l'IA reçoit dans cette discussion.
private struct RecuVue: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    let f: Fil
    var body: some View {
        let k = c.classeur(f.classeur), m = c.souvenirsDe(f), l = Classeur.instructions(k, depot: c.projet(f.projet).flatMap { c.souche($0).consignes }), d = c.lieux(f).filter { $0.projet.sans != true }
        Feuille(L("Ce que l’IA reçoit ici")) {
            ScrollView { VStack(alignment: .leading, spacing: 10) {
                if let k {
                    HStack { LogoClasseur(k: k); Text(k.nom).bold() }
                    if let p = k.partage, !p.lit { Button(f.partagee == nil ? L("Partager cette discussion avec les personnes du classeur") : L("Ne plus partager cette discussion")) { let n = f.partagee == nil ? UUID().uuidString.lowercased() : nil; c.changer(f.id) { $0.partagee = n }; c.annonce = n != nil ? L("Partagée avec les personnes de \(k.nom). Les documents joints restent ici.") : L("Elle n’est plus partagée. Ce qui a déjà été reçu reste chez les autres."); fermer() }.buttonStyle(Second()) }
                } else { Text(L("Cette discussion n’est dans aucun classeur.")).foregroundStyle(Palette.doux) }
                partie(L("Dépôts"), d.map(\.projet.nom)); partie(L("Instructions"), l.map(\.t)); partie(L("Souvenirs"), m.map { $0.texte + " (" + ($0.classeur == nil ? L("général") : L("de ce classeur")) + ")" }); partie(L("Fichiers de référence"), (k?.fichiers ?? []).map(\.n))
            }.frame(maxWidth: .infinity, alignment: .leading) }.frame(height: 340)
        } bas: {
            if let k { Button(L("Ouvrir le classeur")) { fermer(); c.ouvrirClasseur(k.id) }.buttonStyle(Second()) }
            Button(k == nil ? L("Mettre dans un classeur") : L("Déplacer ou sortir du classeur")) { c.feuilleClasseur = .deplacer(f.id) }.buttonStyle(Second())
            Button(L("Fermer")) { fermer() }.buttonStyle(Premier()).keyboardShortcut(.cancelAction)
        }
    }
    @ViewBuilder private func partie(_ t: String, _ l: [String]) -> some View { Text(t).font(.headline); if l.isEmpty { Text(L("Rien.")).foregroundStyle(Palette.doux) }; ForEach(Array(l.enumerated()), id: \.offset) { Text($1).textSelection(.enabled).fixedSize(horizontal: false, vertical: true) } }
}
private struct DepotVue: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    let k: Classeur
    var body: some View {
        let l = c.depots.filter { !k.depots.contains($0.id) }
        Feuille(L("Ajouter un dépôt"), large: 440) {
            ScrollView { VStack(spacing: 2) {
                ForEach(l) { p in LigneMenu(p.loin != nil ? "cloud" : "shippingbox", p.nom, action: { c.attacher(p.chemin, a: k.id); fermer() }) { Text(p.lieu).font(.callout).foregroundStyle(Palette.doux).lineLimit(1).truncationMode(.middle) } }
                LigneMenu("folder.badge.plus", L("Choisir un dossier")) { fermer(); c.dossierPour(k.id) }
                LigneMenu("arrow.triangle.pull", L("Voir mes dépôts GitHub")) { fermer(); c.github.onglet = .depots; c.page = .github }
            } }.frame(maxHeight: 340)
        } bas: { Button(L("Annuler")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction) }
    }
}
private struct VoirVue: View {
    @Environment(\.dismiss) private var fermer
    let f: Classeur.Fichier
    var body: some View {
        Feuille(f.n, large: 640) {
            ScrollView { if f.image == true, let d = FichiersClasseur.lire(f), let i = NSImage(data: d) { Image(nsImage: i).resizable().scaledToFit() } else { Text(String(FichiersClasseur.texte(f).prefix(60000))).font(.wb(size: 12, design: .monospaced)).textSelection(.enabled).frame(maxWidth: .infinity, alignment: .leading) } }.frame(height: 440)
        } bas: { Button(L("Fermer")) { fermer() }.buttonStyle(Premier()).keyboardShortcut(.cancelAction) }
    }
}
private struct TravailVue: View {
    @Environment(\.dismiss) private var fermer
    @State var t: TravailReparti
    let noms: [String], ok: (TravailReparti) -> Void
    init(t: TravailReparti, noms: [String], ok: @escaping (TravailReparti) -> Void) { _t = State(initialValue: t); self.noms = noms; self.ok = ok }
    var body: some View {
        Feuille(L("Modifier ce travail")) {
            TextField(L("Titre"), text: $t.titre).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 36).cadre(Palette.champ)
            if noms.count > 1 { Picker(L("Dépôt"), selection: $t.depot) { ForEach(noms, id: \.self) { Text($0).tag($0) } } }
            Text(L("Demande")).font(.headline); Zone(vide: "", t: $t.demande, haut: 220)
        } bas: { Button(L("Annuler")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction); Button(L("Enregistrer")) { ok(t); fermer() }.buttonStyle(Premier()).disabled(t.titre.isEmpty || t.demande.isEmpty) }
    }
}
/// Une question à une seule réponse écrite.
/// Une question à plusieurs réponses, une par ligne.
private struct ChoixVue: View {
    struct Un: Identifiable { let id = UUID(), t: String, danger: Bool, f: () -> Void; init(_ t: String, _ danger: Bool = false, _ f: @escaping () -> Void) { self.t = t; self.danger = danger; self.f = f } }
    @Environment(\.dismiss) private var fermer
    let titre: String, dit: String, l: [Un]
    var body: some View {
        Feuille(titre, large: 440) {
            Text(dit).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true)
            ForEach(l) { x in Button { fermer(); x.f() } label: { Text(x.t).foregroundStyle(x.danger ? Palette.rouge : Palette.encre).frame(maxWidth: .infinity) }.buttonStyle(Second()) }
        } bas: { Button(L("Annuler")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction) }
    }
}
private struct VersClasseurVue: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    let p: Projet
    var body: some View {
        Feuille(L("Ranger dans un classeur"), large: 440) {
            ScrollView { VStack(spacing: 2) { ForEach(c.actifs) { k in LigneClasseur(k: k) { fermer(); c.rejoindre(p, k) } } } }.frame(maxHeight: 320)
            Text(L("Le dépôt rejoint le classeur avec ses discussions ; les fichiers restent où ils sont.")).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true)
        } bas: { Button(L("Annuler")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction) }
    }
}
private struct MotVue: View {
    @Environment(\.dismiss) private var fermer
    let titre: String, dit: String, nom: String, oui: String; var long = false; let ok: (String) -> Void
    @State private var t: String
    init(titre: String, dit: String, nom: String, oui: String, t: String = "", long: Bool = false, ok: @escaping (String) -> Void) { self.titre = titre; self.dit = dit; self.nom = nom; self.oui = oui; self.long = long; self.ok = ok; _t = State(initialValue: t) }
    var body: some View {
        Feuille(titre, large: 460) {
            if !dit.isEmpty { Text(dit).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true) }
            if long { Zone(vide: nom, t: $t, haut: 130) } else { TextField(nom, text: $t).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 36).cadre(Palette.champ).onSubmit(valider) }
        } bas: { Button(L("Annuler")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction); Button(oui, action: valider).buttonStyle(Premier()).disabled(net.isEmpty) }
    }
    private var net: String { t.trimmingCharacters(in: .whitespacesAndNewlines) }
    private func valider() { guard !net.isEmpty else { return }; ok(net); fermer() }
}

// MARK: Dans une discussion

/// La puce du classeur, à l'accueil et en haut d'une discussion.
struct PuceClasseur: View {
    @Environment(Chantier.self) private var c
    let fil: Fil?
    var body: some View {
        let k = c.classeur(fil == nil ? c.classeurNeuf : fil?.classeur)
        Button { c.feuilleClasseur = fil.map { .recu($0.id) } ?? .choisir } label: { HStack(spacing: 7) { if let k { LogoClasseur(k: k); Text(k.nom).lineLimit(1) } else { Image(systemName: "briefcase").foregroundStyle(Palette.doux); if fil == nil { Text(c.colPortee ?? L("Mettre dans un classeur")).lineLimit(1) } } }.contentShape(.rect) }
            .help(k.map { L("Classeur : \($0.nom)") } ?? L("Mettre dans un classeur")).accessibilityLabel(k.map { L("Classeur : \($0.nom)") } ?? L("Mettre dans un classeur"))
    }
}
/// Les travaux que le répartiteur propose : la personne choisit, corrige, puis ouvre.
struct TravauxVue: View {
    @Environment(Chantier.self) private var c
    let fil: UUID, m: MessageCode
    @State private var non: Set<UUID> = []
    var body: some View {
        let l = m.travaux ?? [], restent = l.filter { $0.fil == nil && $0.attend != true }, choisis = restent.filter { !non.contains($0.id) }
        VStack(alignment: .leading, spacing: 8) {
            Text(restent.isEmpty ? L("Les discussions ouvertes pour cette demande :") : L("Chaque travail aura sa discussion. Rien ne part sans vous.")).foregroundStyle(Palette.doux)
            ForEach(l) { t in
                HStack(spacing: 10) {
                    if t.fil == nil, t.attend != true { Toggle("", isOn: Binding { !non.contains(t.id) } set: { if $0 { non.remove(t.id) } else { non.insert(t.id) } }).labelsHidden().toggleStyle(.checkbox).accessibilityLabel(t.titre) } else { SigneVue(s: c.filDe(t.fil).map { c.etat($0) ?? .ok } ?? (t.fil == nil ? .sable : .stop)) }
                    VStack(alignment: .leading, spacing: 1) { Text(t.titre).bold().lineLimit(1); Text(t.attend == true ? L("Attend qu’une place se libère") : t.fil != nil ? c.filDe(t.fil).map { c.etat($0)?.nom ?? L("Terminée") } ?? L("Discussion supprimée") : [t.depot, t.demande].filter { !$0.isEmpty }.joined(separator: " · ")).font(.callout).foregroundStyle(Palette.doux).lineLimit(2) }
                    Spacer()
                    if let f = c.filDe(t.fil) { Button(L("Ouvrir")) { c.aller(f.id) }.buttonStyle(Second()).accessibilityLabel(L("Ouvrir « \(t.titre) »")) } else if t.fil == nil, t.attend != true { Button(L("Modifier")) { c.feuilleClasseur = .travail(fil, m.id, t.id) }.buttonStyle(Second()).accessibilityLabel(L("Modifier « \(t.titre) »")) }
                }
            }
            HStack {
                if !restent.isEmpty { Button(L("Ouvrir ces discussions")) { c.ouvrirTravaux(fil, m.id, Set(choisis.map(\.id))) }.buttonStyle(Premier()).disabled(choisis.isEmpty) }
                if l.contains(where: { $0.fil != nil }) { Button(L("Faire le bilan")) { c.bilanTravaux(fil, m) }.buttonStyle(Second()).disabled(c.occupe(fil) || l.contains { $0.attend == true || $0.fil.map { c.occupe($0) } == true }) }
            }
        }
        .padding(14).frame(maxWidth: .infinity, alignment: .leading).cadre()
    }
}
#endif
