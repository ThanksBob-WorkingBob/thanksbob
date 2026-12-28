import re
open('Moteur/Package.swift','w').write('// swift-tools-version: 6.0\nimport PackageDescription\nlet package = Package(name: "Moteur", platforms: [.iOS(.v18), .macOS(.v15)], products: [.library(name: "Moteur", targets: ["Moteur"])], targets: [.target(name: "Moteur", swiftSettings: [.swiftLanguageMode(.v5)])])\n')
open('Moteur/Sources/Moteur/Moteur.swift','w').write('''import Foundation
public enum Gabarit: String, Sendable { case qwen, minicpm, smollm, mistral, gemma, chatml, phi, granite, apertus }
public struct Echange: Sendable { public let deMoi: Bool, texte: String; public init(deMoi: Bool, texte: String) { self.deMoi = deMoi; self.texte = texte } }
public enum Panne: Error { case ouverture, tropLong, calcul }
public actor Moteur { public static let commun = Moteur(); public func fermer() {}
public nonisolated func repondre(fichier: URL, gabarit: Gabarit, consigne: String, echanges: [Echange], taille: Int = 8192, max: Int = 1024) -> AsyncThrowingStream<String, Error> { AsyncThrowingStream { s in Task { print("ESSAI demande à l'IA :", echanges.last!.texte.prefix(400)); fflush(stdout); try? await Task.sleep(for: .seconds(1)); s.yield("**Pleine mer** à 8 h 12 et 20 h 34."); s.finish() } } } }
''')
p='ThanksBob/ThanksBobApp.swift';s=open(p).read()
a='            .onOpenURL { if let u = etat.ouvrir($0) { ouvrir(u) } }\n';assert a in s
s=s.replace(a,a+'''            .task {
                func dire(_ t: String) { print("ESSAI", t); fflush(stdout) }
                let e = ProcessInfo.processInfo.environment["ECRAN"] ?? ""
                if e == "liste" {
                    for (t, c) in [("Les derniers résultats du PSG", Teinte.bleu), ("La météo à Lyon", .clair), ("Les actualités sur le cinéma", .nuit), ("Les horaires des marées à Saint-Malo aujourd’hui", .bleu)] {
                        let d = Comprendre.deviner(t)
                        do { let r = try await etat.essayer(WidgetCree(demande: t, teinte: c, sorte: d.sorte, sujet: d.sujet)); dire("créé \\(etat.creerWidget(r.0, r.1)) \\(r.0.titre)") } catch { dire("RATE \\(t) \\(error)") }
                    }
                    dire("trousseau \\(CompteMail.garder(CompteMail(adresse: "a@b.fr", serveur: "s", motDePasse: "m"))) \\(CompteMail.lire()?.adresse ?? "RATE")")
                    try? await Task.sleep(for: .seconds(8)); dire("recherche : \\(etat.widgets.last.flatMap { etat.contenus[$0.id]?.texte } ?? "RATE")")
                    CompteMail.garder(nil); _ = etat.ouvrir(URL(string: "thanksbob://widgets")!)
                }
                if e == "chat" { etat.commencer(.question, demande: "Fais-moi un widget avec la météo à Bordeaux") }
                if e == "toucher" { _ = etat.ouvrir(etat.widgets[0].adresse) }
            }
''')
s=s.replace('        Group { if etat.donnees','        Group { if let e = ProcessInfo.processInfo.environment["ECRAN"], e.hasPrefix("former:") { NavigationStack { CreerWidget(demande: String(e.dropFirst(7))) } } else if ProcessInfo.processInfo.environment["ECRAN"] == "mail" { NavigationStack { RelierMail() } } else if ProcessInfo.processInfo.environment["ECRAN"] == "galerie" { Galerie() } else if etat.donnees')
s+='''
struct Galerie: View {
    @Environment(Etat.self) private var etat
    func v(_ i: Int, _ t: VueWidget.Taille, _ l: CGFloat, _ h: CGFloat) -> some View { let w = etat.widgets[i]; return VueWidget(widget: w, contenu: Coffre.contenu(w.id), taille: t, attente: "RATE", touchable: true).padding(16).frame(width: l, height: h).background(w.teinte.fond, in: .rect(cornerRadius: 26)) }
    var body: some View { ScrollView { VStack(spacing: 14) { Text({ let k = CompteMail.garder(CompteMail(adresse: "a@b.fr", serveur: "s", motDePasse: "m")); let l = CompteMail.lire()?.adresse ?? "RATE"; CompteMail.garder(nil); return "trousseau \\(k) \\(l) puis \\(CompteMail.lire()?.adresse ?? "vide")" }()); HStack(spacing: 14) { v(0, .petit, 164, 164); v(1, .petit, 164, 164) }; HStack(spacing: 14) { v(2, .petit, 164, 164); v(3, .petit, 164, 164) }; v(1, .moyen, 350, 164); v(2, .grand, 350, 376) }.padding(.vertical, 20) }.background(Color.gray) }
}
'''
open(p,'w').write(s)
