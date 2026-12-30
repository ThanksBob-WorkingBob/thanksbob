#if os(macOS)
import AppKit
import Atelier
import Observation
import SwiftUI

// Téléphones, simulateurs et autres machines de la personne. Même travail que docs/js/outils-wb.js.

@MainActor @Observable
final class AppareilsMac {
    @ObservationIgnored weak var c: Chantier?
    private(set) var l: [Appareil]?
    private(set) var adb = false
    private(set) var xcode = false
    private(set) var cherche = false
    /// Les appareils que l'IA peut piloter, tant que l'application est ouverte.
    @ObservationIgnored private var pilotes: [String: Bool] = [:]
    private func un(_ o: Outillage, _ a: String...) async throws -> Rendu { try await Liaison.commune.faire(.outillage(o, a), Rendu.self) }
    private func bien(_ o: Outillage, _ a: String...) async throws -> Rendu { let r = try await Liaison.commune.faire(.outillage(o, a), Rendu.self); if r.code != 0 { throw Atelier.Panne("machine", r.erreur) }; return r }
    func chercher() async {
        guard !cherche else { return }; cherche = true; defer { cherche = false }
        async let a = try? un(.adb, "devices", "-l"), e = try? un(.emulateur, "-list-avds"), i = try? un(.simctl, "list", "devices", "available", "--json")
        let (x, y, z) = await (a, e, i); adb = x != nil; xcode = z != nil
        let avd = (y?.texte ?? "").split(separator: "\n").map { $0.trimmingCharacters(in: .whitespaces) }.filter(Appareils.avd).map { Appareil(id: $0, nom: $0.replacingOccurrences(of: "_", with: " "), sorte: .avd, etat: .arrete, simule: true) }
        l = Appareils.lireAdb(x?.texte ?? "") + avd + Appareils.lireSimctl(z?.texte ?? "")
    }
    private func dire(_ e: Error) { let p = e as? Atelier.Panne; c?.annonce = p?.dit.isEmpty == false ? p!.dit : L("L’ordinateur n’a pas pu le faire.") }
    func demarrer(_ x: Appareil) {
        c?.annonce = L("Démarrage. Cela prend une minute…")
        Task { do { if x.sorte == .avd { _ = try await un(.emulateur, "-avd", x.id) } else { let r = try await un(.simctl, "boot", x.id); if r.code != 0, !r.erreur.contains("Booted") { throw Atelier.Panne("machine", r.erreur) } } } catch { return dire(error) }; for n in [4, 16, 25] { try? await Task.sleep(for: .seconds(n)); await chercher() } }
    }
    func eteindre(_ x: Appareil) { Task { do { if x.sorte == .ios { _ = try await bien(.simctl, "shutdown", x.id) } else { _ = try await bien(.adb, "-s", x.id, "emu", "kill") } } catch { dire(error) }; try? await Task.sleep(for: .seconds(1.5)); await chercher() } }
    func aller(_ x: Appareil, _ page: String) {
        guard let u = Appareils.adresse(page.isEmpty ? "http://localhost:3000" : page) else { c?.annonce = L("Cette adresse n’est pas possible."); return }
        Task {
            do {
                if x.sorte == .ios { _ = try await bien(.simctl, "openurl", x.id, u.absoluteString); return }
                let port = String(u.port ?? (u.scheme == "https" ? 443 : 80)); if ["localhost", "127.0.0.1"].contains(u.host ?? "") { _ = try await bien(.adb, "-s", x.id, "reverse", "tcp:" + port, "tcp:" + port) }
                _ = try await bien(.adb, "-s", x.id, "shell", "am", "start", "-a", "android.intent.action.VIEW", "-d", "'" + u.absoluteString + "'")
            } catch { dire(error) }
        }
    }
    /// L'écran de l'appareil se joint à la demande ; il ne part pas tout seul.
    func montrer(_ x: Appareil) {
        Task {
            do {
                let r = x.sorte == .ios ? try await bien(.simctl, "io", x.id, "screenshot", "--type=png", "-") : try await bien(.adb, "-s", x.id, "exec-out", "screencap", "-p")
                guard let i = NSImage(data: r.sortie), let d = Images.reduire(i) else { throw Atelier.Panne("machine") }
                c?.accueillir(); try? await Task.sleep(for: .milliseconds(300)); NotificationCenter.default.post(name: .joindre, object: Jointe(nom: L("Écran du téléphone"), texte: nil, image: d))
            } catch { dire(error) }
        }
    }
    func relier(_ a: String) async -> String? {
        guard a.range(of: #"^[\w.-]{1,80}:\d{2,5}$"#, options: .regularExpression) != nil, !a.hasPrefix("-") else { return L("Cette adresse n’est pas possible.") }
        do { let r = try await un(.adb, "connect", a); guard r.texte.contains("connected to") else { return String(r.texte.trimmingCharacters(in: .whitespacesAndNewlines).prefix(300)) }; await chercher(); return nil } catch { return L("Installez Android Studio pour utiliser un téléphone Android ou un émulateur.") }
    }

    // MARK: L'IA pilote un appareil Android

    nonisolated static let outils: [OutilIA] = [
        OutilIA(nom: "appareil_lire", dit: "Read what is on the screen of the connected Android device or emulator: one line per element, with its place [x,y].", valeurs: [], voulues: []),
        OutilIA(nom: "appareil_geste", dit: "Act on the Android device: tape (x, y), glisse (x, y to x2, y2), ecrit (texte), or a key: retour, accueil, recents, entree, effacer.", valeurs: [("geste", "string", "tape, glisse, ecrit, retour, accueil, recents, entree or effacer."), ("x", "integer", "From appareil_lire."), ("y", "integer", "From appareil_lire."), ("x2", "integer", "End of the slide."), ("y2", "integer", "End of the slide."), ("texte", "string", "Simple letters, digits and punctuation.")], voulues: ["geste"]),
    ]
    func agir(_ n: String, _ a: J, _ fil: UUID) async throws -> String {
        guard let x = Appareils.lireAdb((try? await un(.adb, "devices", "-l").texte) ?? "").first(where: { $0.etat == .pret }), let c else { throw Atelier.Panne("No Android device is ready.") }
        let non = "The person refused. Do not ask again."; if pilotes[x.id] == false { return non }
        if pilotes[x.id] == nil { let r = await c.demander(L("Laisser l’IA piloter cet appareil ?"), x.nom + "\n\n" + L("Elle pourra toucher l’écran, écrire et ouvrir des pages jusqu’à la fermeture de Working Bob. Préférez un simulateur ou un appareil de test."), oui: L("Autoriser"), fil: fil); pilotes[x.id] = r; if !r { return non } }
        if n == "appareil_geste" {
            func e(_ k: String) -> Int? { a[k]?.int ?? a[k]?.string.flatMap(Int.init) }
            guard let g = Appareils.geste(a["geste"]?.string ?? "", x: e("x"), y: e("y"), x2: e("x2"), y2: e("y2"), texte: a["texte"]?.string) else { throw Atelier.Panne("This action is not possible.") }
            let r = try await Liaison.commune.faire(.outillage(.adb, ["-s", x.id, "shell", "input"] + g), Rendu.self); if r.code != 0 { throw Atelier.Panne(r.erreur) }; try await Task.sleep(for: .milliseconds(800))
        }
        let t = Appareils.lireEcran(try await bien(.adb, "-s", x.id, "exec-out", "uiautomator", "dump", "/dev/tty").texte); return t.isEmpty ? "Empty screen." : t
    }
}

struct AppareilsVue: View {
    @Environment(Chantier.self) private var c
    @State private var reseau = false
    @State private var adresse = ""
    private func etat(_ x: Appareil) -> String { switch x.etat { case .pret: L("Prêt"); case .absent: L("Ne répond pas"); case .accord: L("Acceptez la connexion sur le téléphone"); case .arrete: x.sorte == .avd ? L("Émulateur Android") : L("Éteint") } }
    private func rang(_ x: Appareil) -> some View {
        RangBoutons(x.nom, [x.os, etat(x)].filter { !$0.isEmpty }.joined(separator: " · ")) {
            if x.etat == .pret { Button(L("Montrer à Bob")) { c.appareils.montrer(x) }; Button(L("Ouvrir la page")) { c.appareils.aller(x, c.aise.apppage ?? "") }; if x.simule { Button(L("Éteindre")) { c.appareils.eteindre(x) } } }
            else if x.etat == .arrete { Button(L("Démarrer")) { c.appareils.demarrer(x) } }
        }
    }
    var body: some View {
        let m = c.appareils
        PageReglage(L("Appareils et simulateurs"), L("Essayez votre projet sur un téléphone branché, un émulateur Android ou un simulateur iPhone, et montrez leur écran à Bob.")) {
            Section {
                TextField(text: Binding { c.aise.apppage ?? "" } set: { c.aise.apppage = $0.isEmpty ? nil : $0 }, prompt: Text(verbatim: "http://localhost:3000")) { Text(L("Page à ouvrir")); Text(L("L’adresse de votre site en cours d’essai.")) }
                RangBoutons(L("Ajouter un appareil du réseau"), L("Avec le débogage sans fil d’Android")) { Button(L("Relier")) { adresse = ""; reseau = true } }
                RangBoutons(L("Actualiser la liste")) { if m.cherche { ProgressView().controlSize(.small) }; Button(L("Chercher")) { Task { await m.chercher() } }.disabled(m.cherche) }
                Toggle(isOn: Binding { c.aise.appia == true } set: { c.aise.appia = $0 ? true : nil }) { Text(L("Laisser l’IA piloter un appareil Android")); Text(L("Elle lit l’écran, touche et écrit. L’ordinateur vous demande encore votre accord pour chaque appareil. Pour les IA reliées avec votre clé.")) }
            }
            if let l = m.l {
                let a = l.filter { $0.sorte != .ios }, i = l.filter { $0.sorte == .ios }
                Section { ForEach(a) { rang($0) }; if a.isEmpty { Text(m.adb ? L("Aucun téléphone branché, aucun émulateur. Sur le téléphone, activez le « débogage USB » dans les options pour les développeurs.") : L("Installez Android Studio pour utiliser un téléphone Android ou un émulateur.")).foregroundStyle(.secondary) } } header: { Text(verbatim: "Android") }
                Section(L("iPhone et iPad")) { ForEach(i) { rang($0) }; if i.isEmpty { Text(L("Installez Xcode pour utiliser ses simulateurs.")).foregroundStyle(.secondary) } }
            } else { Text(L("Je cherche…")).foregroundStyle(.secondary) }
        }
        .task { if m.l == nil { await m.chercher() } }
        .alert(L("Ajouter un appareil du réseau"), isPresented: $reseau) { TextField("192.168.1.20:37015", text: $adresse); Button(L("Relier")) { let a = adresse.trimmingCharacters(in: .whitespaces); Task { c.annonce = await m.relier(a) ?? L("Appareil relié") } }; Button(L("Annuler"), role: .cancel) {} } message: { Text(L("Sur le téléphone, dans les options pour les développeurs, ouvrez « Débogage sans fil ». Il affiche une adresse et un port.")) }
    }
}

struct DistantsVue: View {
    @Environment(Chantier.self) private var c
    @State private var change: Distant?
    @State private var voir: Distant?
    @State private var port = ""
    private func lancer(_ x: Distant, _ quoi: String = "") { if let k = x.commande(quoi) { c.accueillir(); c.auTerminal(k) } }
    var body: some View {
        let l = c.donnees.distants ?? []
        PageReglage(L("Environnements distants"), L("Vos autres machines, par SSH : un terminal, Claude Code ou Codex y travaillent comme ici, et leurs ports s’ouvrent dans votre navigateur.")) {
            Section(L("Cet ordinateur")) { Toggle(isOn: Binding { c.aise.sanslocal != true } set: { c.aise.sanslocal = $0 ? nil : true }) { Text(L("Commandes de Bob sur cet ordinateur")); Text(L("Coupé, Bob ne lance rien ici. Vos terminaux ne changent pas. Claude Code et Codex gardent leurs propres règles.")) } }
            if !l.isEmpty {
                Section(L("Autres machines")) {
                    ForEach(l) { x in
                        RangBoutons(x.nom, x.hote + (x.port.isEmpty ? "" : ":" + x.port) + (x.dossier.isEmpty ? "" : " · " + x.dossier)) {
                            Button(L("Terminal")) { lancer(x) }
                            Menu(L("Plus")) {
                                Button { lancer(x, "claude") } label: { Text(verbatim: "Claude Code") }; Button { lancer(x, "codex") } label: { Text(verbatim: "Codex") }; Button(L("Voir un port")) { port = ""; voir = x }; Divider()
                                Button(L("Modifier")) { change = x }
                                Button(L("Supprimer"), role: .destructive) { let avant = c.donnees.distants; c.donnees.distants?.removeAll { $0.id == x.id }; c.annonce = L("Environnement supprimé"); c.defaire = { c.donnees.distants = avant } }
                            }
                        }
                    }
                }
            }
            Section {
                RangBoutons(L("Ajouter un environnement")) { Button(L("Ajouter")) { change = Distant() } }
                RangBoutons(L("Travail de nuit"), L("Confier un travail et fermer l’ordinateur")) { Button(L("Ouvrir")) { c.rubrique = .nuit } }
            } footer: { Text(L("La connexion utilise les clés SSH de cet ordinateur. Aucun mot de passe n’est gardé ici.")) }
        }
        .sheet(item: $change) { DistantVue(x: $0) }
        .alert(L("Voir un port"), isPresented: Binding { voir != nil } set: { if !$0 { voir = nil } }, presenting: voir) { x in
            TextField("3000", text: $port); Button(L("Ouvrir")) { guard let n = Int(port), x.commande(String(n)) != nil else { return }; lancer(x, String(n)); Task { try? await Task.sleep(for: .seconds(4)); c.donnees.droite = true; c.volet = .navigateur; c.navigateur.aller("localhost:\(n)") } }; Button(L("Annuler"), role: .cancel) {}
        } message: { _ in Text(L("Un site qui tourne sur cette machine s’ouvre ici, à la même adresse localhost.")) }
    }
}
private struct DistantVue: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    @State var x: Distant
    @State private var faux = false
    private func un(_ t: String, _ b: Binding<String>, _ ex: String) -> some View { VStack(alignment: .leading, spacing: 4) { Text(t).bold(); TextField("", text: b, prompt: Text(verbatim: ex)).textFieldStyle(.plain).padding(.horizontal, 10).frame(height: 32).cadre(Palette.champ, coins: 8).accessibilityLabel(t) } }
    var body: some View {
        let neuf = c.donnees.distants?.contains { $0.id == x.id } != true
        Feuille(neuf ? L("Ajouter un environnement") : L("Modifier l’environnement")) {
            un(L("Nom"), $x.nom, L("Mon serveur")); un(L("Adresse"), $x.hote, "bob@203.0.113.10"); un(L("Port"), $x.port, "22"); un(L("Dossier du projet"), $x.dossier, "~/projet")
            if faux { Text(L("Vérifiez l’adresse, le port et le dossier : ni espace, ni guillemet.")).foregroundStyle(Palette.rouge) }
        } bas: {
            Button(L("Annuler")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            Button(L("Enregistrer")) {
                var y = x; y.nom = y.nom.trimmingCharacters(in: .whitespaces); y.hote = y.hote.trimmingCharacters(in: .whitespaces); y.port = y.port.trimmingCharacters(in: .whitespaces); y.dossier = y.dossier.trimmingCharacters(in: .whitespaces)
                guard y.commande() != nil else { faux = true; return }; if y.nom.isEmpty { y.nom = y.hote }
                var l = c.donnees.distants ?? []; if let i = l.firstIndex(where: { $0.id == y.id }) { l[i] = y } else { l.append(y) }; c.donnees.distants = l; fermer()
            }.buttonStyle(Premier())
        }
    }
}
#endif
