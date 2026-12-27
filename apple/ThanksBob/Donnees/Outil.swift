import Foundation

struct Exemple: Hashable {
    let demande: String
    let reponse: String
    let courte: String
}

/// Les applications prêtes à l'emploi. Les réponses sont préparées en attendant le vrai moteur d'IA.
enum Outil: String, Codable, CaseIterable, Identifiable {
    case question, ecrire, document, traduire, arnaque, recette, lecon

    var id: String { rawValue }

    var nom: String {
        switch self {
        case .question: "Poser une question"
        case .ecrire: "Écrire"
        case .document: "Expliquer un document"
        case .traduire: "Traduire"
        case .arnaque: "Repérer une arnaque"
        case .recette: "Recettes et courses"
        case .lecon: "Comprendre une leçon"
        }
    }

    var detail: String {
        switch self {
        case .question: "Une réponse claire, à lire ou à écouter"
        case .ecrire: "Courriers, mails et messages"
        case .document: "Une lettre ou un PDF devient clair"
        case .traduire: "Un mot ou un texte entier"
        case .arnaque: "Vérifie un SMS ou un mail douteux"
        case .recette: "Trouve un repas et fait la liste"
        case .lecon: "Explique sans donner la réponse"
        }
    }

    var icone: String {
        switch self {
        case .question: "questionmark.circle"
        case .ecrire: "pencil"
        case .document: "doc.text"
        case .traduire: "character.bubble"
        case .arnaque: "exclamationmark.shield"
        case .recette: "fork.knife"
        case .lecon: "book"
        }
    }

    var invitation: String {
        switch self {
        case .question: "Que voulez-vous savoir ?"
        case .ecrire: "Que voulez-vous écrire ?"
        case .document: "Quel document faut-il expliquer ?"
        case .traduire: "Que voulez-vous traduire ?"
        case .arnaque: "Quel message vous semble douteux ?"
        case .recette: "Que voulez-vous cuisiner ?"
        case .lecon: "Quelle leçon voulez-vous comprendre ?"
        }
    }

    var exemples: [Exemple] {
        switch self {
        case .question:
            [.init(demande: "Que veut dire « prélèvement automatique » ?",
                   reponse: "C’est une autorisation que vous donnez à une entreprise pour prendre l’argent d’une facture sur votre compte, à la date prévue.\n\nVous n’avez rien à faire chaque mois. Vérifiez quand même vos relevés.",
                   courte: "L’entreprise prend elle-même l’argent de la facture sur votre compte. Vous l’avez autorisée à le faire.")]
        case .ecrire:
            [.init(demande: "Un mot pour remercier ma voisine",
                   reponse: "Chère voisine,\n\nMerci beaucoup d’avoir arrosé mes plantes pendant mon absence. Elles sont superbes ! Passez prendre un café quand vous voulez.\n\nÀ très bientôt",
                   courte: "Un grand merci pour les plantes ! Passez prendre un café quand vous voulez.")]
        case .document:
            [.init(demande: "Expliquez-moi la lettre d’exemple",
                   reponse: "La caisse de retraite demande un justificatif de domicile récent.\n\n1. Prenez une facture de moins de 3 mois à votre nom.\n2. Envoyez une copie avant le 30 janvier 2027.\n\nLa retraite continue d’être versée pendant ce temps.",
                   courte: "Envoyez un justificatif de domicile avant le 30 janvier 2027.")]
        case .traduire:
            [.init(demande: "« Où est la gare ? » en anglais",
                   reponse: "Where is the train station?",
                   courte: "Where is the station?")]
        case .arnaque:
            [.init(demande: "« Votre colis est bloqué. Payez 1,99 € ici. »",
                   reponse: "Ce message ressemble fortement à une arnaque.\n\n1. Il réclame un petit paiement en urgence.\n2. Il vous pousse à toucher un lien.\n\nNe touchez pas le lien. Ouvrez vous-même le site du transporteur.",
                   courte: "Arnaque probable. Ne touchez pas le lien.")]
        case .recette:
            [.init(demande: "Un dîner avec des œufs et des pommes de terre",
                   reponse: "Tortilla pour 4 personnes\n\n1. Faites cuire 600 g de pommes de terre en fines tranches à la poêle.\n2. Mélangez-les avec 6 œufs battus et du sel.\n3. Faites cuire 5 minutes de chaque côté, à feu doux.",
                   courte: "Une tortilla : pommes de terre à la poêle, 6 œufs battus, 5 minutes de chaque côté.")]
        case .lecon:
            [.init(demande: "C’est quoi, une fraction ?",
                   reponse: "Imaginez une pizza coupée en 4 parts égales. Si vous en mangez 1, vous avez mangé 1/4 de la pizza.\n\nÀ vous : si vous mangez 3 parts, quelle fraction avez-vous mangée ?",
                   courte: "Un morceau d’une chose coupée en parts égales. 1/4, c’est 1 part sur 4.")]
        }
    }

    static let inconnue = "Cette première version ne répond qu’aux exemples proposés. Le vrai moteur d’IA viendra ensuite."

    func reponse(a demande: String, courte: Bool = false) -> String {
        guard let e = exemples.first(where: { $0.demande.compare(demande, options: .caseInsensitive) == .orderedSame }) else { return Self.inconnue }
        return courte ? e.courte : e.reponse
    }
}
