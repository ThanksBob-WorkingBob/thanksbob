import SwiftUI

/// Où une session tourne. Le téléphone suit, décide et lance : le code s'écrit ailleurs.
enum Lieu: String, CaseIterable, Identifiable {
    case serveur, enLigne, ordinateur
    var id: String { rawValue }
    var nom: String { switch self { case .serveur: "Serveur de Paris"; case .enLigne: "En ligne"; case .ordinateur: "Mon ordinateur" } }
    var image: String { switch self { case .serveur: "server.rack"; case .enLigne: "cloud"; case .ordinateur: "laptopcomputer" } }
}

enum Outil: String, CaseIterable, Identifiable {
    case auto, claude, codex, libre
    var id: String { rawValue }
    var nom: String { switch self { case .auto: "Auto"; case .claude: "Claude Code"; case .codex: "Codex"; case .libre: "Qwen Coder" } }
    /// Dans une liste, où la place manque.
    var court: String { switch self { case .auto: "Auto"; case .claude: "Claude"; case .codex: "Codex"; case .libre: "Qwen" } }
}

struct Ligne: Identifiable {
    enum Genre { case pareil, ajout, retrait }
    let id = UUID()
    let genre: Genre, numero: Int, texte: String
    init(_ genre: Genre, _ numero: Int, _ texte: String) { self.genre = genre; self.numero = numero; self.texte = texte }
}

struct Fichier: Identifiable {
    let id = UUID()
    let chemin: String, plus: Int, moins: Int
    var lignes: [Ligne] = []
}

/// Ce que Bob a fait, dans l'ordre : lire, écrire, lancer une commande, répondre.
struct Etape: Identifiable {
    enum Genre { case lu, ecrit, commande, dit }
    let id = UUID()
    let genre: Genre, titre: String
    var suite = ""
    var sortie: [String] = []
    var plus = 0, moins = 0
}

struct Session: Identifiable {
    enum Etat { case accord, relire, marche, fini, arrete }
    let id = UUID()
    var titre: String, projet: String, branche: String, outil: Outil, lieu: Lieu, etat: Etat
    var age: String
    /// La demande de départ.
    var demande = ""
    /// La commande attendue, ou la dernière ligne du terminal.
    var ligne = ""
    var raison = ""
    var etapes: [Etape] = [], fichiers: [Fichier] = []
    var essais = 0, cout = 0.0
    var plus: Int { fichiers.reduce(0) { $0 + $1.plus } }
    var moins: Int { fichiers.reduce(0) { $0 + $1.moins } }
}

struct Verification: Identifiable {
    enum Etat { case passe, rate, tourne }
    let id = UUID()
    let nom: String, etat: Etat, duree: String
    var sortie: [String] = []
}

struct Demande: Identifiable {
    enum Etat { case prete, rate, conflit, essais, brouillon }
    let id = UUID()
    var numero: Int, projet: String, branche: String, titre: String, etat: Etat, plus: Int, moins: Int, age: String, auteur: String
    var resume = ""
    var verifications: [Verification] = []
    var passees: Int { verifications.filter { $0.etat == .passe }.count }
    /// Le nom de la vérification qui a raté.
    var ratee: String { verifications.first(where: { $0.etat == .rate })?.nom ?? "" }
}

struct Ticket: Identifiable {
    let id = UUID()
    var numero: Int, projet: String, titre: String, age: String, reponses: Int
}

enum Route: Hashable { case session(UUID), diff(UUID), demande(UUID) }

/// Tout ce que la maquette montre. Rien ne sort du téléphone : ce sont des exemples.
@MainActor @Observable
final class Maquette {
    var sessions = Exemples.sessions
    var demandes = Exemples.demandes
    var tickets = Exemples.tickets
    var serveur = true
    var toujours: [String] = ["git status", "git diff", "npm test", "npm run lint"]

    func session(_ id: UUID) -> Session? { sessions.first { $0.id == id } }
    func demande(_ id: UUID) -> Demande? { demandes.first { $0.id == id } }
    func celles(_ etats: Session.Etat...) -> [Session] { sessions.filter { etats.contains($0.etat) } }

    private func changer(_ id: UUID, _ f: (inout Session) -> Void) {
        guard let i = sessions.firstIndex(where: { $0.id == id }) else { return }
        withAnimation(.snappy) { f(&sessions[i]) }
    }
    func accepter(_ s: Session, toujours aussi: Bool = false) {
        if aussi { toujours.append(String(s.ligne.split(separator: " ").prefix(2).joined(separator: " "))) }
        changer(s.id) {
            $0.etapes.append(Etape(genre: .commande, titre: s.ligne, suite: "en cours"))
            $0.etat = .marche; $0.ligne = s.ligne; $0.age = "à l’instant"
        }
    }
    func refuser(_ s: Session) {
        changer(s.id) {
            $0.etapes.append(Etape(genre: .dit, titre: "Compris, je cherche une autre façon de faire, sans cette commande."))
            $0.etat = .marche; $0.ligne = "Cherche une autre façon"; $0.age = "à l’instant"
        }
    }
    func arreter(_ s: Session) { changer(s.id) { $0.etat = .arrete; $0.ligne = "Arrêtée"; $0.age = "à l’instant" } }
    func repondre(_ s: Session, _ message: String) {
        changer(s.id) {
            $0.etapes.append(Etape(genre: .dit, titre: message, suite: "vous"))
            $0.etat = .marche; $0.ligne = "Lit votre message"; $0.age = "à l’instant"
        }
    }
    /// Ouvre la pull request d'une session relue.
    func ouvrirDemande(_ s: Session) {
        changer(s.id) { $0.etat = .fini; $0.ligne = "Pull request #43 ouverte"; $0.age = "à l’instant" }
        withAnimation(.snappy) {
            demandes.insert(Demande(numero: 43, projet: s.projet, branche: s.branche, titre: s.titre, etat: .essais, plus: s.plus, moins: s.moins, age: "à l’instant", auteur: "Bob",
                                    verifications: [Verification(nom: "build", etat: .tourne, duree: ""), Verification(nom: "test", etat: .tourne, duree: "")]), at: 0)
        }
    }
    @discardableResult
    func lancer(_ demande: String, projet: String, outil: Outil, lieu: Lieu, plan: Bool) -> UUID {
        let mots = demande.split(separator: " ").prefix(5).joined(separator: " ")
        let nom = "bob/" + String(mots.lowercased().replacingOccurrences(of: " ", with: "-").prefix(24))
        let s = Session(titre: mots, projet: projet, branche: nom, outil: outil, lieu: lieu, etat: .marche, age: "à l’instant",
                        demande: demande, ligne: plan ? "Prépare un plan" : "Lit le projet")
        withAnimation(.snappy) { sessions.insert(s, at: 0) }
        return s.id
    }
    func fusionner(_ d: Demande) { withAnimation(.snappy) { demandes.removeAll { $0.id == d.id } } }
    /// Une vérification ratée ou un conflit : Bob ouvre une session sur la branche de la pull request.
    @discardableResult
    func corriger(_ d: Demande) -> UUID {
        if let i = demandes.firstIndex(where: { $0.id == d.id }) { demandes[i].etat = .essais }
        let quoi = d.etat == .conflit ? "Régler le conflit avec main" : "Corriger les essais ratés"
        let s = Session(titre: "\(quoi) (#\(d.numero))", projet: d.projet, branche: d.branche, outil: .auto, lieu: serveur ? .serveur : .enLigne, etat: .marche, age: "à l’instant",
                        demande: "\(quoi) de la pull request #\(d.numero).", ligne: "Lit la sortie des vérifications")
        withAnimation(.snappy) { sessions.insert(s, at: 0) }
        return s.id
    }
}

enum Exemples {
    static let projets = ["boutique", "site-vitrine", "api-clients"]

    static let sessions: [Session] = [
        Session(titre: "Paiement par carte", projet: "boutique", branche: "feat/paiement-carte", outil: .claude, lieu: .serveur, etat: .accord, age: "3 min",
                demande: "Ajoute le paiement par carte sur la page du panier. Stripe, mode test.",
                ligne: "npm install stripe", raison: "La bibliothèque n’est pas encore dans package.json.",
                etapes: [
                    Etape(genre: .lu, titre: "6 fichiers", suite: "src/panier.js, src/commande.js, package.json…"),
                    Etape(genre: .dit, titre: "Le panier calcule déjà le total. Je vais ajouter une route /paiement et le bouton, puis les essais."),
                    Etape(genre: .ecrit, titre: "src/paiement.js", plus: 64, moins: 0),
                ], cout: 0.42),
        Session(titre: "Panier gardé d’une visite à l’autre", projet: "boutique", branche: "feat/panier-persistant", outil: .claude, lieu: .serveur, etat: .relire, age: "8 min",
                demande: "Le panier doit rester d’une visite à l’autre. Retire les produits qui ne sont plus en vente.",
                ligne: "42 essais réussis",
                etapes: [
                    Etape(genre: .lu, titre: "4 fichiers", suite: "src/panier.js, src/catalogue.js…"),
                    Etape(genre: .ecrit, titre: "src/panier.js", plus: 46, moins: 9),
                    Etape(genre: .ecrit, titre: "tests/panier.test.js", plus: 58, moins: 0),
                    Etape(genre: .commande, titre: "npm test", suite: "8 s", sortie: ["✓ panier › garde les lignes", "✓ panier › retire un produit hors vente", "✓ 42 passed (8.1 s)"]),
                    Etape(genre: .dit, titre: "C’est prêt. Le panier est lu au démarrage, et un produit retiré du catalogue en sort. J’ai ajouté quatre essais."),
                ],
                fichiers: [
                    Fichier(chemin: "src/panier.js", plus: 46, moins: 9, lignes: [
                        Ligne(.pareil, 12, "export function ouvrir() {"),
                        Ligne(.retrait, 13, "  return []"),
                        Ligne(.ajout, 13, "  const garde = localStorage.getItem(CLE)"),
                        Ligne(.ajout, 14, "  const lignes = JSON.parse(garde ?? '[]')"),
                        Ligne(.ajout, 15, "  return lignes.filter(enVente)"),
                        Ligne(.pareil, 16, "}"),
                    ]),
                    Fichier(chemin: "tests/panier.test.js", plus: 58, moins: 0, lignes: [
                        Ligne(.ajout, 1, "import { ouvrir } from '../src/panier.js'"),
                        Ligne(.ajout, 2, ""),
                        Ligne(.ajout, 3, "test('retire un produit hors vente', () => {"),
                        Ligne(.ajout, 4, "  expect(ouvrir().length).toBe(2)"),
                        Ligne(.ajout, 5, "})"),
                    ]),
                    Fichier(chemin: "src/catalogue.js", plus: 12, moins: 3, lignes: [
                        Ligne(.pareil, 30, "const produits = new Map()"),
                        Ligne(.ajout, 31, "export const enVente = l => produits.has(l.id)"),
                    ]),
                    Fichier(chemin: "LISEZMOI.md", plus: 12, moins: 2, lignes: [
                        Ligne(.retrait, 8, "Le panier se vide à chaque visite."),
                        Ligne(.ajout, 8, "Le panier est gardé d'une visite à l'autre."),
                    ]),
                ], essais: 42, cout: 0.61),
        Session(titre: "Traduire les mails en espagnol", projet: "api-clients", branche: "feat/mails-es", outil: .codex, lieu: .enLigne, etat: .marche, age: "12 min", ligne: "npm test · 38 passés, 4 en cours", cout: 0.18),
        Session(titre: "Page « À propos » plus rapide", projet: "site-vitrine", branche: "perf/a-propos", outil: .libre, lieu: .serveur, etat: .marche, age: "41 min", ligne: "lighthouse http://localhost:4173/a-propos"),
        Session(titre: "Corriger le total avec la TVA", projet: "boutique", branche: "fix/tva", outil: .claude, lieu: .serveur, etat: .fini, age: "hier", ligne: "Fusionnée dans main"),
        Session(titre: "Mettre à jour les bibliothèques", projet: "api-clients", branche: "chore/deps", outil: .codex, lieu: .enLigne, etat: .fini, age: "hier", ligne: "Fusionnée dans main"),
        Session(titre: "Résumer les tickets de la semaine", projet: "boutique", branche: "main", outil: .libre, lieu: .serveur, etat: .fini, age: "lun.", ligne: "Aucun fichier changé"),
        Session(titre: "Refaire le menu en accordéon", projet: "site-vitrine", branche: "feat/menu", outil: .claude, lieu: .serveur, etat: .arrete, age: "lun.", ligne: "Arrêtée"),
    ]

    static let demandes: [Demande] = [
        Demande(numero: 41, projet: "boutique", branche: "feat/frais-de-port", titre: "Frais de port selon le pays", etat: .rate, plus: 120, moins: 14, age: "20 min", auteur: "Bob",
                resume: "Ajoute une table des frais par pays et l’applique au total. Le calcul change pour la Suisse et le Royaume-Uni.",
                verifications: [
                    Verification(nom: "build", etat: .passe, duree: "1 min 12"),
                    Verification(nom: "lint", etat: .passe, duree: "18 s"),
                    Verification(nom: "test", etat: .rate, duree: "2 min 04", sortie: ["✕ Suisse : attendu 12.90, reçu 9.90", "✕ arrondi au centime", "40 passed, 2 failed (2 min 01)"]),
                ]),
        Demande(numero: 42, projet: "boutique", branche: "fix/panier-vide", titre: "Corriger le panier vide après un retour", etat: .prete, plus: 31, moins: 6, age: "2 h", auteur: "Bob",
                verifications: [Verification(nom: "build", etat: .passe, duree: "1 min 08"), Verification(nom: "lint", etat: .passe, duree: "17 s"), Verification(nom: "test", etat: .passe, duree: "1 min 58")]),
        Demande(numero: 17, projet: "site-vitrine", branche: "feat/photos-accueil", titre: "Nouvelles photos de la page d’accueil", etat: .conflit, plus: 204, moins: 88, age: "3 j", auteur: "vous"),
        Demande(numero: 9, projet: "api-clients", branche: "feat/limite-debit", titre: "Limiter les demandes par minute", etat: .brouillon, plus: 67, moins: 2, age: "6 j", auteur: "vous"),
    ]

    static let tickets: [Ticket] = [
        Ticket(numero: 57, projet: "boutique", titre: "Le code promo ne marche pas sur téléphone", age: "3 h", reponses: 4),
        Ticket(numero: 55, projet: "boutique", titre: "Ajouter le paiement en trois fois", age: "2 j", reponses: 1),
        Ticket(numero: 23, projet: "site-vitrine", titre: "La page Contact est lente à s’ouvrir", age: "5 j", reponses: 0),
    ]
}
