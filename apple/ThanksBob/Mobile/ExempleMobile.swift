#if os(iOS)
import Foundation
import Suivi

/// De faux projets, pour voir Working Bob sans compte. Tout se passe dans le téléphone : rien n'est envoyé.
enum ExempleMobile {
    static let boutique = "vous/boutique", blog = "vous/blog"
    static let projets = [ProjetSuivi(nom: boutique, prive: true), ProjetSuivi(nom: blog)]

    private static let prix = "@@ -1,6 +1,6 @@\n // Prix affiché dans le panier\n export function prix(ht) {\n-  return ht * 1.25;\n+  return ht * TVA;\n }\n \n-export const TVA = 1.25;\n+export const TVA = 1.2;"
    private static let essai = "@@ -0,0 +1,5 @@\n+import { prix } from '../src/prix.js';\n+\n+test('la TVA est de 20 %', () => {\n+  expect(prix(100)).toBe(120);\n+});"
    private static let page = "@@ -0,0 +1,4 @@\n+<h1>À propos</h1>\n+<p>Un blog sur la cuisine de saison.</p>\n+<img src=\"portrait.jpg\">\n+<a href=\"contact.html\">Contact</a>"

    static func creer() -> FauxGitHub {
        let f = FauxGitHub()
        f.projet(boutique, prive: true); f.projet(blog)
        f.essais(boutique, [("Essais", .reussis)], ilYA: 3 * 3600); f.essais(blog, [("Essais", .reussis)], ilYA: 26 * 3600)
        f.demande(boutique, L("Mettre le logo à jour"), branche: "bob/logo", fusionnee: true, ilYA: 3 * 3600)
        f.ticket(blog, L("Corriger le pied de page"), ferme: true, ilYA: 26 * 3600)
        f.ticket(blog, L("Traduire le blog en anglais"), texte: L("Toutes les pages, et le menu. Gardez le ton du français."), ilYA: 2 * 3600)
        f.demande(boutique, L("Refaire la page d’accueil"), branche: "bob/accueil", brouillon: true, ilYA: 40 * 60)
        f.demande(boutique, L("Ajouter le paiement en trois fois"), branche: "bob/paiement", ilYA: 90, essais: [("Essais", .enCours), ("Site", .reussis)], duree: 50)
        f.demande(blog, L("Nouvelle page « À propos »"), texte: L("La page est écrite. Il manque la photo : dites-moi laquelle prendre."), branche: "bob/a-propos", ilYA: 25 * 60, essais: [("Essais", .rates)], fichiers: [("a-propos.html", page)])
        f.demande(boutique, L("Corriger le taux de TVA du panier"), texte: L("Le panier comptait 25 % de TVA au lieu de 20 %. Le calcul est corrigé, et un essai le vérifie."), branche: "bob/tva", ilYA: 7 * 60, essais: [("Essais", .reussis), ("Site", .reussis)],
                  fichiers: [("src/prix.js", prix), ("tests/prix.test.js", essai)], avis: [("bob", L("C’est prêt. Les essais passent."))])
        return f
    }
}
#endif
