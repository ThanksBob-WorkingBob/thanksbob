import SwiftUI

/// Où Bob travaille. Le téléphone ne fait que suivre, décider et confier : le travail tourne ailleurs.
enum Lieu: String, CaseIterable, Identifiable {
    case serveur, enLigne, ordinateur
    var id: String { rawValue }
    var nom: String { switch self { case .serveur: "Serveur de Paris"; case .enLigne: "En ligne"; case .ordinateur: "Mon ordinateur" } }
    var image: String { switch self { case .serveur: "server.rack"; case .enLigne: "cloud"; case .ordinateur: "laptopcomputer" } }
}

enum Outil: String, CaseIterable, Identifiable {
    case auto, claude, codex, libre
    var id: String { rawValue }
    var nom: String { switch self { case .auto: "Auto"; case .claude: "Claude Code"; case .codex: "Codex"; case .libre: "IA open source" } }
}

struct Ligne: Identifiable {
    enum Genre { case pareil, ajout, retrait }
    let id = UUID()
    let genre: Genre, texte: String
    init(_ genre: Genre, _ texte: String) { self.genre = genre; self.texte = texte }
}

struct Fichier: Identifiable {
    let id = UUID()
    let chemin: String, plus: Int, moins: Int
    var lignes: [Ligne] = []
}

struct Travail: Identifiable {
    enum Etat { case accord, relire, marche, fini, arrete }
    let id = UUID()
    var titre: String, projet: String, outil: Outil, lieu: Lieu, etat: Etat
    /// « depuis 12 min », « il y a 8 min »
    var quand: String
    /// Ce que Bob fait, ou comment le travail a fini.
    var etape = ""
    var commande = "", raison = ""
    var fait: [String] = [], fichiers: [Fichier] = [], essais = 0
    var plus: Int { fichiers.reduce(0) { $0 + $1.plus } }
    var moins: Int { fichiers.reduce(0) { $0 + $1.moins } }
}

struct Demande: Identifiable {
    enum Etat { case prete, conflit, essais, brouillon }
    let id = UUID()
    var numero: Int, projet: String, titre: String, etat: Etat, plus: Int, moins: Int, age: String
}

struct Ticket: Identifiable {
    let id = UUID()
    var numero: Int, projet: String, titre: String, age: String, reponses: Int
}

/// Tout ce que la maquette montre. Rien ne sort du téléphone : ce sont des exemples.
@MainActor @Observable
final class Maquette {
    var travaux = Exemples.travaux
    var demandes = Exemples.demandes
    var tickets = Exemples.tickets
    var serveur = true
    var brouillon = ""

    func ceux(_ etats: Travail.Etat...) -> [Travail] { travaux.filter { etats.contains($0.etat) } }

    private func changer(_ t: Travail, _ f: (inout Travail) -> Void) {
        guard let i = travaux.firstIndex(where: { $0.id == t.id }) else { return }
        withAnimation(.snappy) { f(&travaux[i]) }
    }
    func accepter(_ t: Travail) { changer(t) { $0.etat = .marche; $0.etape = "Bob lance la commande"; $0.quand = "à l’instant" } }
    func refuser(_ t: Travail) { changer(t) { $0.etat = .marche; $0.etape = "Bob cherche une autre façon"; $0.quand = "à l’instant" } }
    func arreter(_ t: Travail) { changer(t) { $0.etat = .arrete; $0.etape = "Arrêté avant la fin"; $0.quand = "à l’instant" } }
    func jeter(_ t: Travail) { changer(t) { $0.etat = .arrete; $0.etape = "Jeté, rien n’a été gardé"; $0.quand = "à l’instant" } }
    func reprendre(_ t: Travail) { changer(t) { $0.etat = .marche; $0.etape = "Bob reprend avec votre demande"; $0.quand = "à l’instant" } }
    /// Garder un travail, c'est ouvrir une pull request : rien n'est écrit dans la branche principale sans une deuxième décision.
    func garder(_ t: Travail) {
        changer(t) { $0.etat = .fini; $0.etape = "Pull request ouverte"; $0.quand = "à l’instant" }
        withAnimation(.snappy) { demandes.insert(Demande(numero: 43, projet: t.projet, titre: t.titre, etat: .essais, plus: t.plus, moins: t.moins, age: "à l’instant"), at: 0) }
    }
    func confier(_ titre: String, projet: String, outil: Outil, lieu: Lieu) {
        withAnimation(.snappy) { travaux.insert(Travail(titre: titre, projet: projet, outil: outil, lieu: lieu, etat: .marche, quand: "à l’instant", etape: "Bob lit le projet"), at: 0) }
    }
    func fusionner(_ d: Demande) {
        withAnimation(.snappy) {
            demandes.removeAll { $0.id == d.id }
            travaux.append(Travail(titre: d.titre, projet: d.projet, outil: .auto, lieu: .enLigne, etat: .fini, quand: "à l’instant", etape: "Fusionnée dans main"))
        }
    }
    func regler(_ d: Demande) {
        withAnimation(.snappy) { demandes.removeAll { $0.id == d.id } }
        confier("Régler le conflit de « \(d.titre) »", projet: d.projet, outil: .auto, lieu: serveur ? .serveur : .enLigne)
    }
    func confier(_ t: Ticket) {
        withAnimation(.snappy) { tickets.removeAll { $0.id == t.id } }
        confier(t.titre, projet: t.projet, outil: .auto, lieu: serveur ? .serveur : .enLigne)
    }
}

enum Exemples {
    static let projets = ["boutique", "site-vitrine", "api-clients"]

    static let travaux: [Travail] = [
        Travail(titre: "Paiement par carte", projet: "boutique", outil: .claude, lieu: .serveur, etat: .accord, quand: "il y a 3 min",
                commande: "npm install stripe", raison: "Pour ajouter le paiement par carte, Bob a besoin de cette bibliothèque."),
        Travail(titre: "Panier gardé d’une visite à l’autre", projet: "boutique", outil: .claude, lieu: .serveur, etat: .relire, quand: "il y a 8 min",
                fait: ["Le panier est enregistré sur l’appareil et relu à l’ouverture.", "Un produit retiré du catalogue disparaît du panier.", "Quatre essais ajoutés, tous réussis."],
                fichiers: [
                    Fichier(chemin: "src/panier.js", plus: 46, moins: 9, lignes: [
                        Ligne(.pareil, "export function ouvrir() {"),
                        Ligne(.retrait, "  return []"),
                        Ligne(.ajout, "  const garde = localStorage.getItem(CLE)"),
                        Ligne(.ajout, "  const lignes = garde ? JSON.parse(garde) : []"),
                        Ligne(.ajout, "  return lignes.filter(l => catalogue.has(l.id))"),
                        Ligne(.pareil, "}"),
                    ]),
                    Fichier(chemin: "src/catalogue.js", plus: 12, moins: 3),
                    Fichier(chemin: "tests/panier.test.js", plus: 58, moins: 0),
                    Fichier(chemin: "LISEZMOI.md", plus: 12, moins: 2),
                ], essais: 42),
        Travail(titre: "Traduire les mails en espagnol", projet: "api-clients", outil: .codex, lieu: .enLigne, etat: .marche, quand: "depuis 12 min", etape: "Bob écrit les essais"),
        Travail(titre: "Page « À propos » plus rapide", projet: "site-vitrine", outil: .libre, lieu: .serveur, etat: .marche, quand: "depuis 41 min", etape: "Bob mesure le temps d’ouverture"),
        Travail(titre: "Corriger le total avec la TVA", projet: "boutique", outil: .claude, lieu: .serveur, etat: .fini, quand: "hier", etape: "Fusionné dans main"),
        Travail(titre: "Mettre à jour les bibliothèques", projet: "api-clients", outil: .codex, lieu: .enLigne, etat: .fini, quand: "hier", etape: "Fusionné dans main"),
        Travail(titre: "Résumer les tickets de la semaine", projet: "boutique", outil: .libre, lieu: .serveur, etat: .fini, quand: "lundi", etape: "Aucun fichier changé"),
        Travail(titre: "Refaire le menu en accordéon", projet: "site-vitrine", outil: .claude, lieu: .serveur, etat: .arrete, quand: "lundi", etape: "Arrêté avant la fin"),
    ]

    static let demandes: [Demande] = [
        Demande(numero: 42, projet: "boutique", titre: "Corriger le panier vide après un retour", etat: .prete, plus: 31, moins: 6, age: "il y a 2 h"),
        Demande(numero: 17, projet: "site-vitrine", titre: "Nouvelles photos de la page d’accueil", etat: .conflit, plus: 204, moins: 88, age: "il y a 3 j"),
        Demande(numero: 41, projet: "boutique", titre: "Frais de port selon le pays", etat: .essais, plus: 120, moins: 14, age: "il y a 20 min"),
        Demande(numero: 9, projet: "api-clients", titre: "Limiter les demandes par minute", etat: .brouillon, plus: 67, moins: 2, age: "il y a 6 j"),
    ]

    static let tickets: [Ticket] = [
        Ticket(numero: 57, projet: "boutique", titre: "Le code promo ne marche pas sur téléphone", age: "il y a 3 h", reponses: 4),
        Ticket(numero: 55, projet: "boutique", titre: "Ajouter le paiement en trois fois", age: "il y a 2 j", reponses: 1),
        Ticket(numero: 23, projet: "site-vitrine", titre: "La page Contact est lente à s’ouvrir", age: "il y a 5 j", reponses: 0),
    ]
}
