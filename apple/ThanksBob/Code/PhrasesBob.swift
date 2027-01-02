#if os(macOS)
import Atelier
import SwiftUI

/// La petite phrase de Bob, en haut de la page d'ouverture de Working Bob. Une autre à chaque ouverture, jamais deux fois la même de suite. Les mêmes que docs/js/phrases.js.
enum PhrasesBob {
    /// Le rang de la phrase, différent du précédent.
    static func autre(_ avant: Int?) -> Int { let n = toutes.count, i = Int.random(in: 0..<(n - 1)); if let avant, i >= avant, avant < n { return i + 1 }; return i }
    /// Jamais un signe seul au début d'une ligne.
    static func dire(_ i: Int) -> String { toutes[i % toutes.count].replacingOccurrences(of: "« ", with: "«\u{A0}").replacingOccurrences(of: #" (?=[»:!?])"#, with: "\u{A0}", options: .regularExpression) }
    static let toutes: [String] = [
        L("Bob a compilé son café : 0 erreur, 2 sucres."),
        L("« Ça marche sur ma machine », dit Bob. Bob est la machine."),
        L("Bob a dit bonjour au bug. Le bug est parti."),
        L("Bob compte jusqu’à trois : 0, 1, 2."),
        L("Bob a voulu quitter Vim. Il est de retour."),
        L("Bob n’a pas peur du noir : il code en thème sombre."),
        L("Bob a lu toute la documentation. Oui, même celle-là."),
        L("Il y a 10 sortes de gens. Bob parle aux deux."),
        L("Bob a retrouvé le point-virgule. Il était sous le canapé."),
        L("sudo Bob, au travail !"),
        L("Bob ne fait pas de bugs. Il crée des fonctions que personne n’a osé demander."),
        L("Bob peut diviser par zéro. Zéro s’excuse."),
        L("Bob a compté jusqu’à l’infini. Deux fois. En binaire."),
        L("Les boucles infinies finissent quand Bob le leur demande."),
        L("Bob ne lit pas les messages d’erreur. Ce sont eux qui le lisent."),
        L("Le code de Bob compile avant d’être écrit."),
        L("Bob met en production le vendredi à 18 h. Lundi, tout marche encore."),
        L("Quand Bob fait « git push », le serveur recule d’un pas."),
        L("Git ne propose jamais de conflit à Bob. Il tient à la vie."),
        L("Bob n’a pas de mot de passe. Les ordinateurs le reconnaissent à sa façon d’entrer."),
        L("Le Wi-Fi demande à Bob son code pour se connecter."),
        L("Bob n’attend pas les réponses du serveur. Le serveur attend les questions de Bob."),
        L("Bob a fini Internet. Il attend la suite."),
        L("Bob n’utilise pas la touche Retour arrière. Il n’en voit pas l’intérêt."),
        L("Le clavier de Bob n’a pas de touche Échap. Personne n’échappe à Bob."),
        L("Bob a gagné au démineur en un clic. Les mines se sont rendues."),
        L("Bob a battu les échecs. Pas l’adversaire, le jeu."),
        L("Tetris envoie à Bob uniquement des barres."),
        L("Bob n’a jamais perdu de sauvegarde. Les fichiers n’osent pas partir."),
        L("Quand Bob vide la corbeille, elle dit merci."),
        L("Bob n’a pas besoin de cookies. Les sites lui en offrent des vrais."),
        L("Les captchas demandent à Bob de prouver qu’ils ne sont pas des robots."),
        L("Bob a trouvé la page 404. Elle n’était pas perdue, elle se cachait."),
        L("L’erreur 500 devient 200 quand Bob fronce les sourcils."),
        L("Bob tutoie le processeur."),
        L("Le ventilateur ne tourne pas pour refroidir. Il applaudit Bob."),
        L("Bob n’a pas de latence. Le temps lui fait de l’avance."),
        L("Bob a fermé tous ses onglets. Volontairement."),
        L("Bob sort de Vim par la porte principale."),
        L("Bob indente avec des tabulations et des espaces. Personne ne dit rien."),
        L("Les parenthèses de Bob se ferment toutes seules, par respect."),
        L("Bob a oublié un point-virgule. Le langage a changé ses règles."),
        L("Bob ne cherche pas sur Internet. Internet lui envoie les réponses."),
        L("Quand Bob pose une question sur un forum, le forum ferme. Tout a été dit."),
        L("Bob a corrigé un bug d’hier. Hier va mieux."),
        L("Les bugs vérifient sous leur lit que Bob n’y est pas."),
        L("Bob n’a pas peur des bugs. Les bugs ont un groupe de soutien."),
        L("Un bug a voulu négocier avec Bob. Il est devenu un commentaire."),
        L("Bob ne commente pas son code. Son code commente Bob."),
        L("Les tests de Bob passent avant d’être lancés."),
        L("Bob n’a pas de dette technique. C’est la technique qui lui doit."),
        L("Bob a relu sa pull request. Elle s’est mise au garde-à-vous."),
        L("Les réunions de Bob tiennent en un e-mail. L’e-mail est vide."),
        L("Bob estime une tâche à deux jours. Elle est déjà finie."),
        L("Bob a redémarré le cloud. Il a plu un peu."),
        L("Il n’y a pas de cloud. Il y a juste Bob, un peu plus haut."),
        L("Bob a éteint et rallumé. Même les autres ordinateurs marchent mieux."),
        L("La mémoire vive de Bob n’oublie rien. Même débranchée."),
        L("Bob a compressé un fichier jusqu’à zéro octet. Tout y est encore."),
        L("Bob connaît la dernière décimale de pi. Il garde le secret."),
        L("Bob génère des nombres vraiment au hasard. Ils sortent dans l’ordre."),
        L("Bob trie une liste en la regardant."),
        L("Les algorithmes de Bob sont en temps constant. Constamment bons."),
        L("La récursivité s’arrête quand elle rencontre Bob. Qui rencontre Bob."),
        L("Pour comprendre Bob, il faut d’abord comprendre Bob."),
        L("Bob a deux états : allumé, et déjà fini."),
        L("null a peur de Bob. undefined aussi, mais on ne sait pas trop."),
        L("Bob a rangé le tableau à partir de 1. L’ordinateur a dit oui."),
        L("Bob comprend les expressions régulières. À la première lecture."),
        L("Bob a centré une div du premier coup. Il y a eu des témoins."),
        L("Bob ne met jamais « !important ». Tout ce qu’il écrit l’est."),
        L("Le CSS obéit à Bob. On ne sait pas comment."),
        L("Bob a lu les conditions d’utilisation. Elles ont accepté Bob."),
        L("Les mises à jour demandent à Bob si c’est le bon moment."),
        L("Bob retire sa clé USB sans prévenir. Elle dit « pardon »."),
        L("Bob branche l’USB du bon côté. Toujours."),
        L("Bob imprime. Du premier coup. Sans prière."),
        L("L’imprimante a de l’encre quand Bob la regarde."),
        L("La batterie de Bob se recharge en le voyant travailler."),
        L("Bob tape si vite que le curseur prend le taxi."),
        L("Bob a un seul écran. Les autres sont venus pour regarder."),
        L("Bob ne dort pas. Il se met en veille, un œil ouvert."),
        L("Bob rêve en ASCII. Les cauchemars sont en COBOL."),
        L("Le café boit du Bob pour rester éveillé."),
        L("Bob a hacké sa cafetière. Elle fait aussi les pull requests."),
        L("Bob a un sabre et un terminal. Il se sert surtout du terminal."),
        L("Bob a tranché un bug en deux. Il a fermé les deux tickets."),
        L("Les hackers changent leur mot de passe quand Bob passe."),
        L("Le pare-feu de Bob est un simple panneau : « Bob est là »."),
        L("Bob a chiffré un message. Même le message a oublié ce qu’il disait."),
        L("Bob a une seule adresse IP : ici."),
        L("127.0.0.1, c’est chez Bob. Essuyez vos pieds."),
        L("Bob ne fait pas de copier-coller. Le code vient de lui-même."),
        L("Bob a un seul défaut. Il l’a déjà corrigé."),
        L("La version 1.0 de Bob était déjà la dernière. Il en a fait d’autres par politesse."),
        L("Bob a supprimé la branche main. Elle est revenue s’excuser."),
        L("« rm -rf » demande l’avis de Bob avant de partir."),
        L("Bob n’a pas besoin de sudo. Il dit « s’il te plaît »."),
        L("Le terminal finit les phrases de Bob. Elles étaient déjà justes."),
        L("Bob a appris un langage pendant sa pause. Celui des dauphins."),
        L("Bob parle Java, Python et chat. Le chat ne répond pas non plus."),
        L("Le canard en plastique de Bob a trouvé un poste d’ingénieur."),
        L("Le chat de Schrödinger va bien. Bob a vérifié."),
        L("Bob a réussi le test de Turing. Il a noté l’examinateur."),
        L("42 a demandé à Bob quelle était la question."),
        L("Bob a refait le planning. Le lundi est facultatif."),
        L("Bob a dit « deux minutes ». Ça a pris deux minutes."),
        L("Le stagiaire de Bob s’appelle Bob. C’est Bob, en plus jeune."),
        L("Merci Bob. Pardon, réflexe."),
    ]

    // MARK: Pendant que Bob travaille

    /// Les petites phrases, quand on ne sait pas ce qu'il fait. Aucune ne parle d'attente, de lenteur ou de panne. Sans dépôt, celles qui parlent de code ne se disent pas.
    static func petites(code: Bool, ia: String?) -> [String] {
        var l = [L("Bob aiguise son sabre…"), L("Bob noue son bandeau…"), L("Bob prépare un coup spécial…"), L("Bob enchaîne les katas…"), L("Bob dresse les virgules…"), L("Bob parle couramment l’octet…")]
        if let ia, !ia.isEmpty, !ia.lowercased().hasPrefix("bob") { l.append(L("Bob fait équipe avec \(ia)…")) }
        if code { l += [L("Bob combat le code…"), L("Bob négocie avec une parenthèse…"), L("Bob apprivoise une fonction…"), L("Bob fait briller les pixels…"), L("Bob range les accolades par paires…")] }
        return l
    }
    /// Ce qu'il fait, dit simplement. `l` : les petites phrases du moment.
    static func dire(_ f: Fait, _ l: [String]) -> String {
        switch f {
        case .ouvre: L("Bob ouvre l’IA"); case .repond: L("Bob écrit la réponse"); case .relit: L("Bob relit son travail"); case .essais: L("Bob lance les essais")
        case .lit(let n): n.isEmpty ? L("Bob lit un fichier") : L("Bob lit \(n)")
        case .regarde(let n): n.isEmpty || n == "." ? L("Bob regarde les fichiers") : L("Bob regarde \(n)")
        case .cherche(let n): n.isEmpty ? L("Bob cherche dans les fichiers") : L("Bob cherche « \(n) »")
        case .ecrit(let n): n.isEmpty ? L("Bob écrit dans un fichier") : L("Bob écrit dans \(n)")
        case .ecritDans(let n): L("Bob écrit dans \(String(n)) fichiers")
        case .lance(let n): n.isEmpty ? L("Bob lance une commande") : L("Bob lance \(n)")
        case .compare(let n): L("Bob compare avec la pull request \(n)")
        case .page(let n): n.isEmpty ? L("Bob ouvre une page") : L("Bob ouvre \(n)")
        case .petite(let i): l.isEmpty ? L("Bob travaille") : l[i % l.count]
        }
    }
}
/// La ligne sous la demande : ce que Bob fait quand on le sait, une petite phrase sinon. Un lecteur d'écran n'entend que ce qui est sûr.
struct LigneBobVue: View {
    let k: Chantier.Cours, code: Bool
    @State private var vu = LigneBob()
    private var petites: [String] { PhrasesBob.petites(code: code, ia: k.prevu?.ia) }
    var body: some View {
        Text(vu.etat.map { PhrasesBob.dire($0, petites) } ?? L("Bob travaille")).lineLimit(1).truncationMode(.middle).accessibilityLabel(vu.dit.map { PhrasesBob.dire($0, petites) } ?? L("Bob travaille"))
            .task { while !Task.isCancelled { k.ligne.avancer(Chantier.Cours.ici, petites: petites.count); if k.ligne != vu { vu = k.ligne }; try? await Task.sleep(for: .milliseconds(200)) } }
    }
}
#endif
