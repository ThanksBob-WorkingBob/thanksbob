#if os(iOS)
import Foundation
import Moteur
import WidgetKit

extension Etat {
    func creerWidget(_ demande: String, _ teinte: Teinte) -> Bool {
        let w = WidgetCree(demande: demande, teinte: teinte)
        guard Coffre.garder(widgets + [w]) else { return false }
        widgets.append(w)
        if modele == nil { besoinIA = true } else { remplir(w.id) }
        return true
    }

    func supprimerWidget(_ id: UUID) {
        if widgetEnCours == id { ecriture?.cancel() }
        widgets.removeAll { $0.id == id }
        publierWidgets()
    }

    /// Un par un, et jamais pendant une discussion : une seule IA tourne à la fois.
    func rafraichirWidgets() {
        if let w = widgets.first(where: \.aRefaire) { remplir(w.id, puisSuivants: true) }
    }

    func remplir(_ id: UUID, puisSuivants: Bool = false) {
        guard widgetEnCours == nil, enCours == nil, installation == nil, let m = modele, let w = widgets.first(where: { $0.id == id }) else { return }
        widgetEnCours = id
        ecriture = Task {
            var recu = ""
            let regle = String(localized: "Écris le contenu d’un petit widget pour l’écran d’accueil : une ou deux phrases, 25 mots au plus. Donne seulement ce contenu, sans titre, sans mise en forme et sans question.")
            let avant = w.texte.isEmpty ? "" : "\n\n" + String(localized: "Propose autre chose que : \(w.texte)")
            do {
                for try await t in Moteur.commun.repondre(fichier: m.place, gabarit: m.gabarit, consigne: consigne(.question) + "\n\n" + regle, echanges: [Echange(deMoi: true, texte: w.demande + avant)], taille: Self.lecture, max: 120) { recu = t }
            } catch { recu = "" }
            let propre = recu.replacing("**", with: "").trimmingCharacters(in: .whitespacesAndNewlines)
            let fini = !Task.isCancelled && !propre.isEmpty
            if fini, let i = widgets.firstIndex(where: { $0.id == id }) {
                widgets[i].texte = propre
                widgets[i].date = .now
                publierWidgets()
            }
            widgetEnCours = nil
            if fini, puisSuivants { rafraichirWidgets() }
        }
    }

    private func publierWidgets() {
        Coffre.garder(widgets)
        WidgetCenter.shared.reloadAllTimelines()
    }

    /// Un widget touché ouvre l'application au bon endroit.
    func ouvrir(_ u: URL) {
        guard u.scheme == "thanksbob" else { return }
        donnees.bienvenueVue = true
        switch u.host() {
        case "outil": if let o = Outil(rawValue: u.lastPathComponent) { commencer(o) }
        case "widgets": ouvreWidgets = true
        case "widget":
            guard let w = widgets.first(where: { $0.id.uuidString == u.lastPathComponent }), !w.texte.isEmpty else { ouvreWidgets = true; return }
            // Le texte du widget devient le début d'une discussion : on peut demander la suite.
            commencer(.question, deja: [Message(deMoi: true, texte: w.demande), Message(deMoi: false, texte: w.texte)])
        default: break
        }
    }
}
#endif
