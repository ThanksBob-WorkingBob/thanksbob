import Foundation
setvbuf(stdout, nil, _IONBF, 0)
for t in ["Fais-moi un widget avec mes derniers mails", "Fais moi un widget avec les derniers résultats du PSG", "les derniers résultats de l’OM", "résultats de l'équipe de France", "Quel temps fait-il à La Rochelle", "la météo à Lyon", "le cours du bitcoin", "l'action LVMH", "les actualités sur la voile", "les titres du site lemonde.fr", "lemonde.fr", "combien de jours avant Noël", "mes prochains rendez-vous", "ma liste de courses", "les horaires des marées à Saint-Malo aujourd'hui", "une idée de repas pour ce soir", "mes derniers SMS", "résultats du loto", "les résultats du Stade Toulousain", "make me a widget with the latest Lakers results", "the weather in Chicago", "haz un widget con los últimos resultados del Real Madrid", "Die letzten Ergebnisse von Bayern Munich", "das Wetter in Hamburg", "札幌の天気", "レアル・マドリードの試合結果", "부산 날씨", "토트넘 경기 결과", "Bob, tu connais un bon film ?"] {
    let d = Comprendre.deviner(t); print("COMPRIS \(t) => \(d.sorte.rawValue) [\(d.sujet)]\(d.ferme ? " FERME" : "") widget:\(Comprendre.veutWidget(t))")
}
for t in ["résultats du PSG", "résultats de l'OM", "résultats de l'équipe de France", "résultats du Stade Toulousain", "Lakers results", "résultats du loto", "météo à La Rochelle", "cours du bitcoin", "l'action LVMH", "actualités sur la voile", "lemonde.fr", "les actualités", "météo à Xqzwtr"] {
    let d = Comprendre.deviner(t)
    do { let w = try await Source.preparer(WidgetCree(demande: t, sorte: d.sorte, sujet: d.sujet)); let c = try await Source.charger(w); print("SOURCE \(t) => \(w.sorte.rawValue) \(w.sujet) \(w.cle) | \(c.grand) \(c.texte) | " + c.lignes.prefix(4).map { "\($0.titre) ; \($0.detail) ; \($0.fin)" }.joined(separator: " | ").prefix(420)) }
    catch { print("SOURCE \(t) => PANNE \(error)") }
}
let c = try await Source.charger(WidgetCree(demande: "x", sorte: .jours, sujet: "Noël", jour: Date().addingTimeInterval(86400 * 12))); print("JOURS", c.grand, c.texte, c.lignes[0].titre)
let bon = CompteMail(adresse: "a@b.fr", serveur: "127.0.0.1", motDePasse: "mot\"de\\passe")
do { for l in try await Imap.derniers(bon, port: 1143, chiffre: false) { print("MAIL", l) } } catch { print("MAIL RATE", error) }
do { _ = try await Imap.derniers(CompteMail(adresse: "a@b.fr", serveur: "127.0.0.1", motDePasse: "faux"), port: 1143, chiffre: false); print("RATE accepté") } catch { print("MAIL faux mot de passe =>", error) }
do { _ = try await Imap.derniers(CompteMail(adresse: "x@gmail.com", serveur: "imap.gmail.com", motDePasse: "faux")); print("RATE accepté") } catch { print("MAIL vrai Gmail, faux compte =>", error) }
do { _ = try await Imap.derniers(CompteMail(adresse: "x@x.fr", serveur: "imap.nexistepas.invalid", motDePasse: "faux")); print("RATE") } catch { print("MAIL serveur absent =>", error) }
print("SERVEURS", CompteMail.serveur(pour: "x@Gmail.com"), CompteMail.serveur(pour: "x@asso.org"), CompteMail.refuse("x@hotmail.fr"), "FIN")
