import XCTest
@testable import Atelier

final class OrdresTests: XCTestCase {
    func testCommandes() {
        let cas: [(String, Ordre)] = [
            ("Bob, nouvelle session.", .neuve(depot: "", branche: "")), ("Bob, crée une nouvelle session dans le dépôt Working Bob sur la branche main.", .neuve(depot: "working bob", branche: "main")),
            ("Dis Bob, ouvre une nouvelle discussion sur la branche feature slash paiement", .neuve(depot: "", branche: "feature slash paiement")), ("OK Bob, lance une session dans boutique", .neuve(depot: "boutique", branche: "")), ("Bob, new session in the repository shop on the branch dev", .neuve(depot: "shop", branche: "dev")),
            ("Bob, va sur la branche développement", .branche("developpement", neuve: false)), ("Bob, crée une branche correction des prix", .branche("correction des prix", neuve: true)), ("Bob, ouvre le repo api", .depot("api", branche: "")), ("Bob, passe sur le dépôt du site", .depot("du site", branche: "")),
            ("Bob, ajoute le dépôt api", .ajoute("api")), ("Bob, ouvre la discussion panier", .fil("panier")), ("Bob, prends Opus 5.6", .ia("opus 5.6")), ("Bob, session suivante", .faire(.suivante)), ("Bob, ouvre les paramètres", .page(.reglages)), ("Bob, montre les pull requests", .page(.pr)), ("Bob, terminal", .page(.terminal)),
            ("Bob, envoie !", .envoie), ("Bob, retour", .retour), ("Bob, arrête", .faire(.arreter)), ("Bob, aide", .aide), ("Bob, passe en mode plan", .plan), ("Bob, mode question", .question), ("Bob, mets-toi en mode agent", .agent), ("Bob, côte à côte", .faire(.cote)), ("Bob, relis les modifications", .faire(.relire)), ("Bob, demande à plusieurs IA", .faire(.plusieurs)),
            ("Bob, arrête-toi", .faire(.arreter)), ("Bob, aide-moi", .aide), ("Bob, retourne en arrière", .retour), ("Bob, ouvre le dépôt boutique sur la branche essai", .depot("boutique", branche: "essai")), ("Bob, change de dépôt pour boutique", .depot("boutique", branche: "")),
        ]
        for (t, o) in cas { XCTAssertEqual(Ordre.lire(t), o, t) }
        for t in ["Ouvre une nouvelle session", "Je veux que Bob, le robot, ouvre la porte", "Bob, le bouton du panier ne marche pas", "Ajoute un bouton envoyer", "", "Bob"] { XCTAssertNil(Ordre.lire(t), t) }
        for t in ["Bob, accepte", "Bob, écris dans les fichiers", "Bob, supprime la session", "Bob, fusionne la pull request", "Bob, approve it", "Bob, enregistre sur GitHub"] { XCTAssertEqual(Ordre.lire(t), .accord, t) }
        for t in ["Bob, ouvre le projet boutique", "Bob, ajoute le projet api", "Bob, crée un projet", "Bob, nouvelle session dans le projet boutique", "Bob, open the project shop"] { XCTAssertEqual(Ordre.lire(t), .projet, t) }
        XCTAssertEqual(Ordre.lire("Bob, ouvre le dépôt mon projet"), .depot("mon projet", branche: ""))
    }
    func testNoms() {
        let l = [(nom: "thanksbob-workingbob/workingbob-appPC", valeur: 1), (nom: "moi/boutique", valeur: 2), (nom: "moi/api-prix", valeur: 3)]
        XCTAssertEqual(Ordre.proche("working bob app pc", l), 1); XCTAssertEqual(Ordre.proche("boutiques", l), 2); XCTAssertEqual(Ordre.proche("api tiret prix", l), 3); XCTAssertNil(Ordre.proche("jardinage", l)); XCTAssertNil(Ordre.proche("", l))
        XCTAssertEqual(Ordre.nomBranche("Feature slash paiement tiret deux."), "feature/paiement-deux"); XCTAssertEqual(Ordre.nomBranche("correction des prix"), "correction-des-prix"); XCTAssertEqual(Ordre.nomBranche("../../x; rm"), "x-rm")
    }
    func testDire() {
        XCTAssertEqual(Ordre.dire("## Fait\n- **Le prix** est dans `prix.js`.\n```js\nx\n```\nVoir [la page](https://a.fr)."), "Fait\nLe prix est dans prix.js.\nVoir la page.")
        let l = Yap.garder("a", dans: Yap.garder("b", dans: [Yap("a")])); XCTAssertEqual(l.map(\.texte), ["a", "b"]); XCTAssertEqual(Yap.garder("z", dans: (0..<80).map { Yap("\($0)") }).count, 60)
    }
}
