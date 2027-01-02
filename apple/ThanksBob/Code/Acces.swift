#if os(macOS)
import Atelier
import SwiftUI

// L'accès de Bob dans un dépôt (demande du propriétaire) : « Demander », « Accès auto » (au départ) ou « Accès complet ». Même travail que docs/js/acces.js et bureau/accords.js.
// Le service juge chaque commande (Risque.swift) ; ici, le choix, la question et ce qui a été autorisé pour de bon.

extension Acces {
    var court: String { switch self { case .demande: L("Demander"); case .auto: L("Accès auto"); case .complet: L("Accès complet") } }
    /// Ce que dit le bouton sous la saisie.
    var nom: String { self == .demande ? L("Demande à chaque fois") : court }
    var image: String { switch self { case .demande: "lock"; case .auto: "bolt"; case .complet: "exclamationmark.triangle" } }
    var dit: String {
        switch self {
        case .demande: L("Vous relisez chaque modification, et chaque commande qui ne fait pas que lire vous est demandée")
        case .auto: L("Bob écrit dans les fichiers et lance les commandes courantes. Il demande avant d’effacer en masse, de publier, d’installer depuis Internet ou d’agir hors du dépôt")
        case .complet: L("Bob fait tout sans demander, même hors du dépôt. Une erreur peut coûter cher")
        }
    }
}
extension Risque.Raison {
    var dit: String {
        switch self { case .efface: L("Elle peut effacer du travail."); case .publie: L("Elle envoie ou publie quelque chose."); case .internet: L("Elle va sur Internet."); case .hors: L("Elle agit hors du dépôt."); case .inconnue: L("Working Bob ne sait pas dire ce qu’elle fait.") }
    }
}

extension Chantier {
    /// L'accès complet ne compte que s'il a été donné dans la fenêtre qui le demande : un réglage venu d'ailleurs ne suffit pas.
    private func permis(_ x: String?) -> Acces { let a = Acces.lu(x); return a == .complet && donnees.accesComplet != true ? .auto : a }
    var accesGeneral: Acces { permis(aise.acces) }
    /// Le classeur décide, sinon le dépôt, sinon le réglage général.
    func acces(classeur k: UUID?, _ p: Projet?) -> Acces { permis(classeur(k)?.acces ?? p?.acces ?? aise.acces) }
    /// Ce qu'une discussion peut faire. Quand c'est une autre discussion qui demande, ou dans un essai entre plusieurs IA, tout se demande.
    func acces(_ f: Fil) -> Acces { f.essaiDe != nil || f.messages.last(where: \.deMoi)?.venu != nil ? .demande : ReglesAgent.acces(acces(classeur: f.classeur, projet(f.projet)), f.rg, inconnu: f.inc == true) }

    /// « Accès complet » est rare et lourd : la question est posée une fois, dans une fenêtre.
    func accorder(_ a: Acces, _ puis: @escaping () -> Void) {
        guard a == .complet, donnees.accesComplet != true else { return puis() }
        demander(L("Donner l’accès complet à Bob ?"), L("L’IA lancera toutes ses commandes et modifiera les fichiers sans rien demander, même hors du dépôt. Une erreur peut effacer des fichiers que « revenir en arrière » ne rend pas. Les fichiers de clés et de mots de passe restent refusés aux IA qui passent par Working Bob ; Codex suit ses propres réglages."), oui: L("Donner l’accès complet"), danger: true) { if $0 { self.donnees.accesComplet = true; puis() } }
    }
    /// Change l'accès là où il est réglé : le classeur, le dépôt, ou partout.
    func choisirAcces(_ a: Acces, classeur k: UUID?, _ p: Projet?) {
        accorder(a) { [self] in
            if let k = classeur(k), k.acces != nil { changerClasseur(k.id) { $0.acces = a.rawValue } } else if let p, projet(p.id)?.acces != nil { changerProjet(p.id) { $0.acces = a.rawValue } } else { aise.acces = a == .auto ? nil : a.rawValue }
        }
    }
    /// Le raccourci du clavier passe de « Demander » à « Accès auto », et retour. Jamais à l'accès complet.
    func basculerAcces() { let k = fil == nil ? classeurNeuf : fil?.classeur, a: Acces = acces(classeur: k, projet) == .demande ? .auto : .demande; choisirAcces(a, classeur: k, projet); annonce = a.nom }

    // MARK: Les commandes toujours autorisées

    /// Le mot exact, rien d'approchant, dans un dépôt et ses worktrees.
    func toujours(_ p: Projet?, _ c: String) -> Bool { p.map { donnees.commandes?[souche($0).chemin]?.contains(c) == true } ?? false }
    func autoriser(_ p: Projet, _ c: String) { guard !toujours(p, c) else { return }; let d = souche(p).chemin; donnees.commandes = (donnees.commandes ?? [:]).merging([d: Array(((donnees.commandes?[d] ?? []) + [c]).suffix(200))]) { $1 } }
    func oublier(_ d: String, _ c: String) { let l = (donnees.commandes?[d] ?? []).filter { $0 != c }; donnees.commandes?[d] = l.isEmpty ? nil : l; if donnees.commandes?.isEmpty == true { donnees.commandes = nil } }

    /// Une commande de l'IA : part-elle ? Selon l'accès, ce qui a déjà été accepté, puis la carte, avec la raison. `muet` : rien ne se demande, alors c'est non.
    func laisserLancer(_ titre: String, _ c: String, vraie: String, _ r: Risque, _ a: Acces, dans p: Projet?, dossier: String, fil: UUID?, muet: Bool = false) async -> Bool {
        // Une règle de l'agent qui demande, ou une question reposée après une fermeture : ni l'accès ni un ancien « oui » ne comptent.
        let f = filDe(fil), t = ReglesAgent.trancher(f?.rg, c, r); if case .non = t { return false }; let force = t == .demander || fil.map { vieAgents.force.contains($0) } == true
        if !force, a.passe(r) { return true }; if muet { return false }
        let cle = dossier + "\0" + c; if !force, sures.contains(cle) || toujours(p, c) { return true }
        if let fil { vieAgents.commandes[fil] = (c, dossier) }; defer { if let fil { vieAgents.commandes[fil] = nil } }
        let dit = c + (vraie == c ? "" : "\n\n" + L("Ce qui sera vraiment lancé :") + "\n" + vraie)
        // Ce qui efface se redemande chaque fois : la case n'y est pas.
        let (oui, retenu) = await demander(titre, dit, oui: L("Lancer"), toujours: p != nil && r.r != .efface && !force ? L("Toujours autoriser cette commande dans ce dépôt") : nil, pourquoi: r.r?.dit, fil: fil, carte: true)
        guard oui else { return false }; if !force { sures.insert(cle) }; if retenu, let p { autoriser(p, c) }; return true
    }
}

/// Sous la saisie : les trois niveaux, avec ce qu'ils changent.
struct AccesVue: View {
    @Environment(Chantier.self) private var c
    let classeur: UUID?, p: Projet?, codex: Bool, fermer: () -> Void
    var body: some View {
        let a = c.acces(classeur: classeur, p)
        VStack(alignment: .leading, spacing: 10) {
            Text(L("Accès de Bob")).font(.headline).accessibilityAddTraits(.isHeader)
            ForEach(Acces.allCases, id: \.self) { x in
                Button { fermer(); c.choisirAcces(x, classeur: classeur, p) } label: {
                    HStack(alignment: .firstTextBaseline, spacing: 10) {
                        Image(systemName: x.image).frame(width: 18).foregroundStyle(x == .complet ? Palette.sens(.orange) : x == .auto ? Palette.vert : Palette.doux)
                        VStack(alignment: .leading, spacing: 3) { Text(x.court).fontWeight(.medium); Text(x.dit).font(.callout).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true) }
                        Spacer(minLength: 0); Image(systemName: "checkmark").opacity(a == x ? 1 : 0).accessibilityHidden(true)
                    }
                    .padding(10).background(a == x ? Palette.touche : .clear, in: .rect(cornerRadius: 11, style: .continuous)).contentShape(.rect)
                }
                .buttonStyle(.plain).accessibilityAddTraits(a == x ? .isSelected : [])
            }
            Text(codex ? L("Avec votre abonnement ChatGPT, Codex lance ses commandes et lit les fichiers selon ses propres réglages, sans vous demander : Working Bob ne peut pas lui interdire les fichiers de clés et de mots de passe. Il n’écrit pas avec « Demander », et reste dans le dépôt avec « Accès auto ».") : L("Les fichiers de clés et de mots de passe ne sont jamais montrés à une IA. Louer un serveur, ouvrir à Internet ou piloter un appareil demande toujours votre accord."))
                .font(.callout).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true)
        }
        .padding(16).frame(width: 380, alignment: .leading).environment(\.surVerre, true).foregroundStyle(Palette.encre).preferredColorScheme(Palette.schema)
    }
}

/// Dépôt par dépôt, chaque commande toujours autorisée se retire.
struct CommandesAutorisees: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    var body: some View {
        let l = (c.donnees.commandes ?? [:]).sorted { $0.key < $1.key }
        Feuille(L("Commandes toujours autorisées")) {
            if l.isEmpty { Text(L("Aucune pour l’instant. Cochez « Toujours autoriser » sur une demande de Bob pour en ajouter une.")).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true) } else {
                ScrollView {
                    VStack(alignment: .leading, spacing: 8) {
                        ForEach(l, id: \.key) { d, x in
                            ForEach(x, id: \.self) { y in
                                HStack(alignment: .firstTextBaseline, spacing: 10) {
                                    VStack(alignment: .leading, spacing: 2) { Text(verbatim: y).font(.wb(size: 12.5, design: .monospaced)).lineLimit(3).textSelection(.enabled); Text(verbatim: (d as NSString).lastPathComponent).font(.callout).foregroundStyle(Palette.doux) }
                                    Spacer(minLength: 0); Button(L("Retirer")) { c.oublier(d, y) }.buttonStyle(Second()).accessibilityLabel(L("Retirer \(String(y.prefix(80)))"))
                                }
                                .padding(10).background(Palette.touche.opacity(0.6), in: .rect(cornerRadius: 11, style: .continuous))
                            }
                        }
                    }
                }
                .frame(maxHeight: 340).fixedSize(horizontal: false, vertical: true)
            }
        } bas: { Button(L("Fermer")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction) }
    }
}
#endif
