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

    init(_ c: Chantier, _ dossier: String?, commande: String? = nil, fini: @escaping () -> Void = {}) {
        super.init()
        if let dossier { titre = (dossier as NSString).lastPathComponent }
        vue.terminalDelegate = self
        vue.font = .monospacedSystemFont(ofSize: 12.5, weight: .regular)
        habiller()
        let t = vue.getTerminal(), l = (t.cols, t.rows)
        Task {
            do {
                let k = try await Liaison.commune.terminal(dossier: dossier, commande: commande, colonnes: l.0, lignes: l.1,
                    recu: { [weak self] d in guard let self else { return }; vue.feed(byteArray: ArraySlice(d)); Liaison.commune.dire(.lu(n, d.count)) },
                    fini: { [weak self] x in self?.fin = x; fini(); self?.vue.feed(text: "\r\n" + L("Terminal fermé.") + "\r\n") })
                n = k
                // La fenêtre a pu changer de taille et la personne a pu taper pendant l'ouverture.
                Liaison.commune.dire(.taille(k, vue.getTerminal().cols, vue.getTerminal().rows))
                for d in attente { Liaison.commune.dire(.taper(k, d)) }; attente = []
            } catch { fin = -1; vue.feed(text: Chantier.motif((error as? Atelier.Panne)?.code ?? "") + "\r\n") }
        }
    }
    func habiller() { vue.nativeBackgroundColor = NSColor(Palette.terminal); vue.nativeForegroundColor = NSColor(Palette.couleur(0xe4e8ee)); vue.caretColor = NSColor(Palette.couleur(0x8ab8ff)) }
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

extension NSResponder { var estTerminal: Bool { self is TerminalView } }
struct TerminalVue: NSViewRepresentable {
    let session: Session
    var teintes = Palette.t
    func makeNSView(context: Context) -> TerminalView { DispatchQueue.main.async { session.vue.window?.makeFirstResponder(session.vue) }; return session.vue }
    var taille = TeinteMac.commun.police.code
    func updateNSView(_ v: TerminalView, context: Context) { session.habiller(); let t = CGFloat(taille) - 0.5; if v.font.pointSize != t { v.font = .monospacedSystemFont(ofSize: t, weight: .regular) } }
}

/// Une commande lancée dans le projet, et ce qu'elle a dit.
@MainActor @Observable
final class Commande: Identifiable {
    let id = UUID(), ligne: String, deBob: Bool
    var texte = ""
    var fin: Int?
    @ObservationIgnored var n = 0
    /// L'adresse du site annoncé a déjà été ouverte.
    @ObservationIgnored var vu = false
    @ObservationIgnored private var reste = Data()
    /// Les clés que ce programme a reçues : elles ne se montrent pas dans ce qu'il dit.
    @ObservationIgnored var masque: Masque?
    init(_ l: String, _ b: Bool) { ligne = l; deBob = b }
    private static let couleurs = try! NSRegularExpression(pattern: "\u{1B}(?:\\[[0-?]*[ -/]*[@-~]|\\][^\u{07}\u{1B}]*(?:\u{07}|\u{1B}\\\\)|[@-Z\\\\-_])")
    func ajouter(_ d: Data) {
        // Une lettre accentuée peut arriver en deux morceaux.
        reste.append(d); var u = reste.count; while u > 0, reste.count - u < 4, String(validating: reste.prefix(u), as: UTF8.self) == nil { u -= 1 }
        if reste.count - u >= 4 || u == 0 && reste.count >= 4 { u = reste.count }
        let brut = String(decoding: reste.prefix(u), as: UTF8.self); reste = Data(reste.dropFirst(u))
        let t = Self.couleurs.stringByReplacingMatches(in: brut, range: NSRange(brut.startIndex..., in: brut), withTemplate: "").replacingOccurrences(of: "\r\n", with: "\n").replacingOccurrences(of: "\r", with: "\n")
        let y = texte + t; texte = String((masque?.tout(y) ?? y).suffix(200_000))
    }
}

extension Chantier {
    /// La fin de ce que montre le terminal se joint à la demande. Rien ne part avant que la personne envoie.
    func montrerTerminal(_ s: Session) {
        let t = s.texte.split(separator: "\n", omittingEmptySubsequences: false).map { String($0.replacingOccurrences(of: "\0", with: "").reversed().drop { $0 == " " }.reversed()) }.joined(separator: "\n").trimmingCharacters(in: .whitespacesAndNewlines).suffix(6000); guard !t.isEmpty else { return }
        Task { if !voixIci { accueillir(); try? await Task.sleep(for: .milliseconds(300)) }; NotificationCenter.default.post(name: .joindre, object: Jointe(nom: L("Terminal"), texte: String(t), image: nil)) }
    }
}

/// Le bas de l'écran : les commandes du projet, puis un onglet par terminal.
struct PanneauBas: View {
    @Environment(Chantier.self) private var c
    @State private var saisie = ""
    private var onglets: some View {
        HStack(spacing: 4) {
            Onglet(titre: L("Commandes"), actif: c.session == nil) { c.session = nil }
            ForEach(c.sessions) { s in Onglet(titre: s.titre, actif: c.session == s.id, fermer: { c.fermer(s) }) { c.session = s.id } }
        }
    }

    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 4) {
                // Beaucoup de terminaux : les onglets défilent, la discussion garde sa place.
                ViewThatFits(in: .horizontal) { onglets; ScrollView(.horizontal) { onglets }.scrollIndicators(.never) }.fixedSize(horizontal: false, vertical: true).layoutPriority(1)
                Bouton("plus", L("Nouveau terminal")) { c.terminal() }
                if c.sessions.count > 1 { Bouton("rectangle.split.2x1", L("Terminaux côte à côte"), actif: c.aise.termcote == true) { c.faire("cote") } }
                Spacer(minLength: 0)
                if let s = c.sessions.first(where: { $0.id == c.session }) { Bouton("text.bubble", L("Montrer à Bob")) { c.montrerTerminal(s) } }
                if c.session == nil, !c.commandes.isEmpty { Bouton("trash", L("Effacer")) { c.commandes.removeAll { $0.fin != nil } } }
                Bouton("xmark", L("Fermer")) { c.donnees.bas = false }
            }
            .padding(.horizontal, 10).frame(height: 44)
            if c.aise.termcote == true, c.session != nil, c.sessions.count > 1 {
                HStack(spacing: 1) { ForEach(c.sessions.suffix(3)) { s in TerminalVue(session: s).id(s.id).padding(8).background(Palette.terminal).overlay(alignment: .top) { if c.session == s.id { Rectangle().fill(Palette.accent).frame(height: 2) } } } }
            } else if let s = c.sessions.first(where: { $0.id == c.session }) { TerminalVue(session: s).id(s.id).padding(8).background(Palette.terminal) } else { commandes }
        }
        .clipShape(.rect(cornerRadius: 22, style: .continuous)).verre(22).padding(8)
        .onAppear { if c.sessions.isEmpty, c.commandes.isEmpty { c.terminal() } }
    }

    private var commandes: some View {
        VStack(spacing: 0) {
            ScrollView {
                VStack(alignment: .leading, spacing: 10) {
                    if c.commandes.isEmpty { Text(L("Les commandes lancées dans ce dépôt s’affichent ici.")).foregroundStyle(Palette.doux) }
                    ForEach(c.commandes) { k in
                        VStack(alignment: .leading, spacing: 4) {
                            HStack { Text("❯ " + k.ligne).bold(); if k.deBob { Text(L("demandé par Bob")).foregroundStyle(Palette.doux) } }
                            if !k.texte.isEmpty { Text(c.voile(k.texte.trimmingCharacters(in: .newlines))).textSelection(.enabled) }
                            switch k.fin {
                            case nil: HStack { ProgressView().controlSize(.small); Button(L("Arrêter")) { Liaison.commune.dire(.arreter(k.n)) }.buttonStyle(Second()) }
                            case 0: Text(L("Terminée")).foregroundStyle(Palette.doux)
                            case let f?:
                                HStack {
                                    Text(L("Arrêtée avec une erreur (\(String(f)))")).foregroundStyle(Palette.rouge)
                                    Button(L("Demander à Bob de corriger")) { c.reparer(k) }.buttonStyle(Second()).disabled(c.projet == nil)
                                }
                            }
                        }
                    }
                }
                .font(.wb(size: 12, design: .monospaced)).frame(maxWidth: .infinity, alignment: .leading).padding(12)
            }
            .defaultScrollAnchor(.bottom)
            Trait()
            HStack {
                Text("❯").foregroundStyle(Palette.accent)
                TextField(L("Tapez une commande, puis Entrée"), text: $saisie).textFieldStyle(.plain).onSubmit {
                    let t = saisie; guard let d = c.projet?.dossier, Machine.commandeSure(t) else { return }
                    saisie = ""; Task { _ = try? await c.lancer(t, dossier: d) }
                }
                .disabled(c.projet?.dossier == nil)
            }
            .font(.wb(size: 12, design: .monospaced)).padding(.horizontal, 12).frame(height: 40)
        }
    }
}
#endif
