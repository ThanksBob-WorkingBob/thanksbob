#if os(macOS)
import AppKit
import Atelier
import Observation
import SwiftTerm
import SwiftUI

/// Un vrai terminal, celui de l'ordinateur. Ce que la personne y tape n'est jamais envoyé à une IA.
@MainActor @Observable
final class Session: NSObject, Identifiable, @preconcurrency TerminalViewDelegate {
    let id = UUID()
    var titre = L("Terminal")
    var fin: Int?
    @ObservationIgnored let vue = TerminalView(frame: CGRect(x: 0, y: 0, width: 700, height: 240))
    @ObservationIgnored private var n = 0
    @ObservationIgnored private var attente: [Data] = []

    init(_ c: Chantier, _ dossier: String?) {
        super.init()
        if let dossier { titre = (dossier as NSString).lastPathComponent }
        vue.terminalDelegate = self
        vue.font = .monospacedSystemFont(ofSize: 12.5, weight: .regular)
        habiller(Habit.commun.couleurs)
        let t = vue.getTerminal(), l = (t.cols, t.rows)
        Task {
            do {
                let k = try await Liaison.commune.terminal(dossier: dossier, commande: nil, colonnes: l.0, lignes: l.1,
                    recu: { [weak self] d in guard let self else { return }; vue.feed(byteArray: ArraySlice(d)); Liaison.commune.dire(.lu(n, d.count)) },
                    fini: { [weak self] x in self?.fin = x; self?.vue.feed(text: "\r\n" + L("Terminal fermé.") + "\r\n") })
                n = k
                // La fenêtre a pu changer de taille et la personne a pu taper pendant l'ouverture.
                Liaison.commune.dire(.taille(k, vue.getTerminal().cols, vue.getTerminal().rows))
                for d in attente { Liaison.commune.dire(.taper(k, d)) }; attente = []
            } catch { fin = -1; vue.feed(text: Chantier.motif((error as? Atelier.Panne)?.code ?? "") + "\r\n") }
        }
    }
    /// Les seize couleurs des programmes, lisibles sur fond sombre puis sur fond clair : noir, rouge, vert, jaune, bleu, violet, cyan, blanc, puis les vives.
    private static let nuit: [UInt32] = [0x141820, 0xFF9B94, 0x86E0AC, 0xF0C96A, 0x86B4FF, 0xC69AFF, 0x6FD0DD, 0xD5DBE4, 0x8D98A7, 0xFFB8B2, 0xA9ECC5, 0xF8DD97, 0xAECBFF, 0xDABFFF, 0x9BE4ED, 0xFFFFFF]
    private static let jour: [UInt32] = [0x1F1F1E, 0xA3160F, 0x0B5C33, 0x7A4B00, 0x1A4CB0, 0x7A2AA8, 0x0B5563, 0x4A4A48, 0x5C5C59, 0xB3261E, 0x146C3F, 0x8A5600, 0x2438C4, 0x8E3CBE, 0x0F6675, 0x000000]
    @ObservationIgnored private var posees: Couleurs?
    func habiller(_ c: Couleurs) {
        guard posees != c else { return }
        posees = c
        vue.nativeBackgroundColor = NSColor(Palette.c(c.cote)); vue.nativeForegroundColor = NSColor(Palette.c(c.encre)); vue.caretColor = NSColor(Palette.c(c.accent))
        let sombre = c.encre == 0xFFFF_FFFF
        vue.installColors((sombre ? Self.nuit : Self.jour).map { SwiftTerm.Color(red: UInt16($0 >> 16 & 255) * 257, green: UInt16($0 >> 8 & 255) * 257, blue: UInt16($0 & 255) * 257) })
    }
    func arreter() { if n > 0, fin == nil { Liaison.commune.dire(.arreter(n)) } }
    func taper(_ d: Data) { if n > 0 { Liaison.commune.dire(.taper(n, d)) } else { attente.append(d) } }
    /// Tout le texte affiché, pour les essais.
    var texte: String { String(decoding: vue.getTerminal().getBufferAsData(), as: UTF8.self) }

    func send(source: TerminalView, data: ArraySlice<UInt8>) { taper(Data(data)) }
    func sizeChanged(source: TerminalView, newCols: Int, newRows: Int) { if n > 0 { Liaison.commune.dire(.taille(n, newCols, newRows)) } }
    func setTerminalTitle(source: TerminalView, title: String) { if !title.isEmpty { titre = String(title.prefix(40)) } }
    func hostCurrentDirectoryUpdate(source: TerminalView, directory: String?) {}
    func scrolled(source: TerminalView, position: Double) {}
    func rangeChanged(source: TerminalView, startY: Int, endY: Int) {}
    func clipboardCopy(source: TerminalView, content: Data) {}
    /// Un programme ne peut ouvrir que des pages Internet.
    func requestOpenLink(source: TerminalView, link: String, params: [String: String]) { if let u = URL(string: link), ["http", "https"].contains(u.scheme ?? "") { NSWorkspace.shared.open(u) } }
}

struct TerminalVue: NSViewRepresentable {
    var couleurs = Habit.commun.couleurs
    let session: Session
    func makeNSView(context: Context) -> TerminalView { DispatchQueue.main.async { session.vue.window?.makeFirstResponder(session.vue) }; return session.vue }
    func updateNSView(_ v: TerminalView, context: Context) { session.habiller(couleurs) }
}

/// Une commande lancée dans le projet, et ce qu'elle a dit.
@MainActor @Observable
final class Commande: Identifiable {
    let id = UUID(), ligne: String, deBob: Bool
    var texte = ""
    var fin: Int?
    @ObservationIgnored var n = 0
    @ObservationIgnored private var reste = Data()
    init(_ l: String, _ b: Bool) { ligne = l; deBob = b }
    private static let couleurs = try! NSRegularExpression(pattern: "\u{1B}(?:\\[[0-?]*[ -/]*[@-~]|\\][^\u{07}\u{1B}]*(?:\u{07}|\u{1B}\\\\)|[@-Z\\\\-_])")
    func ajouter(_ d: Data) {
        // Une lettre accentuée peut arriver en deux morceaux.
        reste.append(d); var u = reste.count; while u > 0, reste.count - u < 4, String(validating: reste.prefix(u), as: UTF8.self) == nil { u -= 1 }
        if reste.count - u >= 4 || u == 0 && reste.count >= 4 { u = reste.count }
        let brut = String(decoding: reste.prefix(u), as: UTF8.self); reste = Data(reste.dropFirst(u))
        let t = Self.couleurs.stringByReplacingMatches(in: brut, range: NSRange(brut.startIndex..., in: brut), withTemplate: "").replacingOccurrences(of: "\r\n", with: "\n").replacingOccurrences(of: "\r", with: "\n")
        texte = String((texte + t).suffix(200_000))
    }
}

/// Le bas de l'écran : les commandes du projet, puis un onglet par terminal.
struct PanneauBas: View {
    @Environment(Chantier.self) private var c
    @State private var saisie = ""

    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 4) {
                Onglet(titre: L("Commandes"), actif: c.session == nil) { c.session = nil }
                ForEach(c.sessions) { s in Onglet(titre: s.titre, actif: c.session == s.id, fermer: { c.fermer(s) }) { c.session = s.id } }
                Bouton("plus", L("Nouveau terminal")) { c.terminal() }
                Spacer()
                if c.session == nil, !c.commandes.isEmpty { Bouton("trash", L("Effacer")) { c.commandes.removeAll { $0.fin != nil } } }
                Bouton("xmark", L("Fermer")) { c.donnees.bas = false }
            }
            .padding(.horizontal, 10).frame(height: 42)
            Trait()
            if let s = c.sessions.first(where: { $0.id == c.session }) { TerminalVue(session: s).id(s.id).padding(8).background(Palette.nuit) } else { commandes }
        }
        .background(Palette.nuit)
        .onAppear { if c.sessions.isEmpty, c.commandes.isEmpty { c.terminal() } }
    }

    private var commandes: some View {
        VStack(spacing: 0) {
            ScrollView {
                VStack(alignment: .leading, spacing: 10) {
                    if c.commandes.isEmpty { Text(L("Les commandes lancées dans ce projet s’affichent ici.")).foregroundStyle(Palette.doux) }
                    ForEach(c.commandes) { k in
                        VStack(alignment: .leading, spacing: 4) {
                            HStack { Text("❯ " + k.ligne).bold(); if k.deBob { Text(L("demandé par Bob")).foregroundStyle(Palette.doux) } }
                            if !k.texte.isEmpty { Text(k.texte.trimmingCharacters(in: .newlines)).textSelection(.enabled) }
                            switch k.fin {
                            case nil: HStack { ProgressView().controlSize(.small); Button(L("Arrêter")) { Liaison.commune.dire(.arreter(k.n)) }.buttonStyle(Second()) }
                            case 0: Text(L("Terminée")).foregroundStyle(Palette.doux)
                            case let f?:
                                HStack {
                                    Text(L("Arrêtée avec une erreur (\(String(f)))")).foregroundStyle(Palette.rouge)
                                    Button(L("Demander à Bob de corriger")) { c.envoyer(L("Cette commande échoue. Trouve pourquoi et corrige :") + "\n\n\(k.ligne)\n\n```\n\(k.texte.suffix(4000))\n```") }.buttonStyle(Second()).disabled(c.enCours != nil || c.projet == nil)
                                }
                            }
                        }
                    }
                }
                .font(.system(size: 12, design: .monospaced)).frame(maxWidth: .infinity, alignment: .leading).padding(12)
            }
            .defaultScrollAnchor(.bottom)
            Trait()
            HStack {
                Text("❯").foregroundStyle(Palette.accent)
                TextField(L("Tapez une commande, puis Entrée"), text: $saisie).textFieldStyle(.plain).onSubmit {
                    let t = saisie; guard let p = c.projet, Machine.commandeSure(t) else { return }
                    saisie = ""; Task { _ = try? await c.lancer(t, dossier: p.chemin) }
                }
                .disabled(c.projet == nil)
            }
            .font(.system(size: 12, design: .monospaced)).padding(.horizontal, 12).frame(height: 40)
        }
    }
}
#endif
