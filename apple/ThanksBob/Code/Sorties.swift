#if os(macOS)
import SwiftUI
import AppKit
import Atelier

// Ce qui sort de ce Mac, dit d'après ce qui est vraiment relié. La clé copiée sur la page d'un service. La liste des erreurs. Une sauvegarde abîmée, mise de côté.

extension Chantier {
    /// Seulement des faits : une ligne par service qui peut recevoir quelque chose.
    var sorties: [String] {
        var l = [L("L’installation d’une IA ou d’une voix la télécharge chez Hugging Face, qui voit votre adresse Internet, pas vos messages.")]
        if compte.connecte { l.append(L("Une recherche sur Internet envoie les mots cherchés à Exa ou à Parallel.")) }
        if !iasServeur.isEmpty { l.append(L("Vos messages partent à votre serveur d’IA quand vous choisissez une de ses IA.")) }
        for f in Fournisseur.allCases where donnees.ouvertes[f.rawValue]?.isEmpty == false { l.append(L("Vos messages, et les fichiers du dépôt utiles à la demande, partent chez \(f.nom) quand vous choisissez \(f.famille).")) }
        for a in Abonnement.allCases where iasAbonnees.contains(where: { $0.abo == a }) { l.append(L("Avec votre abonnement, \(a.nom) lit les fichiers du dépôt utiles à la demande et envoie vos messages chez \(a == .claude ? "Anthropic" : "OpenAI").")) }
        if github.relie { l.append(L("GitHub reçoit le code que vous enregistrez dans vos dépôts en ligne.")) }
        if !serveurs.liste.isEmpty { l.append(L("Une application reliée reçoit les demandes que vous validez, et celles de Bob quand il y lit.")) }
        let m = Dictee.commune.moteur
        if let e = EnLigne(rawValue: m) { l.append(L("Votre voix quand vous dictez : elle part chez \(e.nom). Choisissez une dictée sur cet appareil dans Voix et yap pour l’éviter.")) }
        else if m.isEmpty { l.append(L("La dictée du Mac se fait sur cet appareil quand votre langue le permet. Sinon, votre voix part chez Apple.")) }
        if let p = Parleur(rawValue: donnees.voix?.qui ?? "") { l.append(L("\(p.nom) reçoit le texte que Bob lit à voix haute.")) }
        if compte.connecte {
            let p = classeurs.contains { $0.partage != nil }
            l.append(L("Votre adresse mail est gardée par Supabase, qui gère les comptes."))
            if compte.copie != nil { l.append(L("La sauvegarde de vos discussions y est gardée chiffrée : sans votre code, personne ne peut la lire.")) } else if !p { l.append(L("Aucune discussion n’y est envoyée.")) }
            if p { l.append(L("Vos classeurs partagés, et les discussions que vous y partagez, y sont gardés chiffrés : seules les personnes invitées peuvent les lire.")) }
        }
        return l
    }
    /// Toutes les erreurs lues dans les commandes, une seule fois chacune, dans l'ordre des fichiers.
    var toutesFautes: [Proposer.Faute] { var v: Set<Proposer.Faute> = []; return fautes.values.flatMap { $0 }.filter { v.insert($0).inserted }.sorted { ($0.p, $0.l) < ($1.p, $1.l) } }
    /// Toutes ensemble dans une demande. Une seule commande en cause : elle repart ensuite pour vérifier.
    func corrigerTout() {
        let l = toutesFautes, k = fautes.filter { !$0.value.isEmpty }.keys; guard !l.isEmpty, !occupe(fil?.id) else { return }
        if fil == nil, let p = projet { nouveau(p.id) }
        if k.count == 1, let f = fil, let x = k.first { verifie = (x, f.id, 0) }
        envoyer(L("Corrigez ces erreurs :") + "\n\n" + l.prefix(60).map { "\($0.p):\($0.l) \($0.t)" }.joined(separator: "\n"))
    }
}

/// Un fichier de l'application qui ne se lit plus : il est mis de côté avant que le suivant prenne sa place.
enum Abime {
    static func lire<T: Decodable>(_ u: URL, _ t: T.Type) -> (T?, URL?) {
        guard let d = try? Data(contentsOf: u) else { return (nil, nil) }
        if let v = try? JSONDecoder().decode(t, from: d) { return (v, nil) }
        let n = u.deletingPathExtension().lastPathComponent + "-abime-\(Int(Date().timeIntervalSince1970)).json", c = u.deletingLastPathComponent().appending(path: n)
        do { try FileManager.default.copyItem(at: u, to: c); return (nil, c) } catch { return (nil, nil) }
    }
}

/// La personne a ouvert la page où créer sa clé. À son retour, si elle vient de copier une clé de ce service, Bob la prend. Rien d'autre n'est lu ni gardé.
struct PrendCle: ViewModifier {
    @Binding var attendue: String?
    let prise: (String) -> Void
    func body(content: Content) -> some View {
        content.onReceive(NotificationCenter.default.publisher(for: NSApplication.didBecomeActiveNotification)) { _ in
            guard let a = attendue, let t = NSPasteboard.general.string(forType: .string)?.trimmingCharacters(in: .whitespacesAndNewlines), Fournisseur.deviner(t) == a else { return }
            attendue = nil; prise(t)
        }
    }
}

/// Toutes les erreurs du dépôt, fichier par fichier.
struct FautesVue: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    var body: some View {
        let l = c.toutesFautes, f = Dictionary(grouping: l, by: \.p).sorted { $0.key < $1.key }
        Feuille(L("Erreurs"), large: 560) {
            if l.isEmpty { Text(L("Aucune erreur connue.")).foregroundStyle(Palette.doux) }
            ScrollView { VStack(alignment: .leading, spacing: 10) { ForEach(f, id: \.key) { p, x in
                Text(verbatim: p).bold(); ForEach(x) { ligne($0) }
            } } }.frame(maxHeight: 340)
        } bas: {
            Button(L("Fermer")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            Button(L("Effacer la liste")) { c.fautes = [:]; fermer() }.buttonStyle(Second()).disabled(l.isEmpty)
            Button(L("Tout corriger avec Bob")) { fermer(); c.corrigerTout() }.buttonStyle(Premier()).disabled(l.isEmpty || c.occupe(c.fil?.id))
        }
    }
    private func ligne(_ x: Proposer.Faute) -> some View {
        Button { fermer(); c.montrer(.fichiers); Task { await c.montrer(x.p, ligne: x.l) } } label: {
            HStack { Image(systemName: x.avis ? "exclamationmark.triangle" : "xmark.octagon").foregroundStyle(x.avis ? Palette.sens(.orange) : Palette.rouge); Text("\(x.l)").monospacedDigit().foregroundStyle(Palette.doux); Text(x.t).lineLimit(2); Spacer(minLength: 0) }.padding(8).contentShape(.rect)
        }.buttonStyle(.plain).cadre()
    }
}
#endif
