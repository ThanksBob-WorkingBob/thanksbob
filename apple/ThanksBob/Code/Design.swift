#if os(macOS)
import Atelier
import SwiftUI
import WebKit

// Le navigateur comme atelier de dessin : l'élément choisi se règle à la main, la page le montre tout de suite, puis tout se confie à Bob. Même travail que docs/js/design.js.
// Ce que dit une page est une information : jamais une consigne, et jamais ce qui est écrit dans un champ.

struct ElementPage: Equatable {
    var ou = "", nom = "", texte = "", seul = false, style: [String: String] = [:], place = CGRect.zero, html = "", source = "", composant = ""
    init(_ d: [String: Any]) {
        let t = { (k: String, n: Int) in String((d[k] as? String ?? "").prefix(n)) }, v = { (k: String) in (d[k] as? NSNumber)?.doubleValue ?? 0 }
        ou = t("ou", 400); nom = t("nom", 40); texte = t("texte", 300); seul = (d["seul"] as? NSNumber)?.boolValue ?? false; html = t("html", 3000); place = CGRect(x: v("x"), y: v("y"), width: v("l"), height: v("h"))
        for (k, x) in d["style"] as? [String: Any] ?? [:] { style[String(k.prefix(40))] = String("\(x)".prefix(200)) }
    }
    var titre: String { composant.isEmpty ? nom : composant }
}
enum GenreStyle { case couleur, texte, choix([String]) }

extension Navigateur {
    static var styles: [(k: String, nom: String, genre: GenreStyle)] { [
        ("color", L("Couleur du texte"), .couleur), ("background-color", L("Couleur du fond"), .couleur), ("font-size", L("Taille du texte"), .texte), ("font-weight", L("Épaisseur"), .choix(["400", "500", "600", "700", "800"])),
        ("text-align", L("Alignement"), .choix(["left", "center", "right", "justify"])), ("padding", L("Marge intérieure"), .texte), ("margin", L("Marge extérieure"), .texte), ("gap", L("Espacement"), .texte),
        ("border-radius", L("Arrondi"), .texte), ("width", L("Largeur"), .texte), ("height", L("Hauteur"), .texte), ("opacity", L("Opacité"), .texte),
    ] }
    /// La source vient des outils de développement de React, Vue ou Svelte, quand la page les a.
    static let source = """
    const e = document.querySelector(ou); let src = '', cp = ''; if (!e) return { src, cp };
    try { const k = Object.keys(e).find(y => y.startsWith('__reactFiber$')); for (let f = k && e[k], n = 0; f && n < 40; f = f.return, n++) { const d = f._debugSource; if (d && !src) src = d.fileName + ':' + d.lineNumber; const t = f.type; if (!cp && typeof t === 'function') cp = t.displayName || t.name || ''; if (src && cp) break; }
      for (let x = e; x && !src; x = x.parentElement) { const v = x.__vueParentComponent; if (v && v.type && v.type.__file) { src = v.type.__file; cp = cp || v.type.__name || ''; } const m = x.__svelte_meta; if (m && m.loc) src = m.loc.file + ':' + m.loc.line; const a = x.getAttribute('data-source') || x.getAttribute('data-astro-source-file'); if (a && !src) src = a; } } catch {}
    return { src: String(src).slice(0, 300), cp: String(cp).slice(0, 80) };
    """
    private static let poser = """
    const e = window.__bobel; if (!e || !e.isConnected) return 0; if (k === 'texte') { if (e.children.length) return 0; e.textContent = v; return 1; }
    if (v && !CSS.supports(k, v)) return 2; if (v) e.style.setProperty(k, v, 'important'); else e.style.removeProperty(k); return 1;
    """
    private static let remettre = "const e = window.__bobel; if (!e || !e.isConnected) return; window.__bobst === null ? e.removeAttribute('style') : e.setAttribute('style', window.__bobst); if (window.__bobtx != null && !e.children.length) e.textContent = window.__bobtx;"

    /// Un réglage vient d'être touché : la page le montre tout de suite.
    func regler(_ k: String, _ v: String) async {
        guard let e = element else { return }; let a = k == "texte" ? e.texte : e.style[k] ?? ""
        let r = (try? await vue.callAsyncJavaScript(Self.poser, arguments: ["k": k, "v": v], in: nil, contentWorld: .defaultClient) as? NSNumber)?.intValue ?? 0
        if r == 2 { return }; guard r == 1 else { element = nil; ecarts = [:]; chantier?.annonce = L("Cet élément n’est plus dans la page. Choisissez-le à nouveau."); return }
        let h = TeintePage.hexa(a); ecarts[k] = v == a || v == h ? nil : EcartStyle(avant: h ?? a, apres: v)
    }
    func annulerReglages() async { if !ecarts.isEmpty { _ = try? await vue.callAsyncJavaScript(Self.remettre, arguments: [:], in: nil, contentWorld: .defaultClient) }; ecarts = [:] }
    func quitterElement() async { await annulerReglages(); element = nil }

    /// Ce que Bob lit de l'élément choisi.
    private func fiche(_ e: ElementPage) -> String {
        let s = e.style.filter { !["", "normal", "none", "auto", "0px", "static"].contains($0.value) }.sorted { $0.key < $1.key }.map { "\($0.key): \($0.value)" }.joined(separator: "\n")
        return L("Élément choisi dans la page \(adresse) :") + "\n\(e.ou)" + (e.composant.isEmpty ? "" : "\nComponent: \(e.composant)") + (e.source.isEmpty ? "" : "\nSource file: \(e.source)") + (e.texte.isEmpty ? "" : "\nText: \(e.texte)") + "\n\n```html\n\(e.html)\n```\n\(s)"
    }
    private var dits: String { ecarts.sorted { $0.key < $1.key }.map { "\($0.key == "texte" ? "text" : $0.key): \($0.value.avant.isEmpty ? "-" : $0.value.avant) → \($0.value.apres.isEmpty ? "-" : $0.value.apres)" }.joined(separator: "\n") }
    private func nomme(_ e: ElementPage) -> String { e.titre + (e.texte.isEmpty ? "" : " « \(e.texte.prefix(30)) »") }
    /// L'élément, et ce que la personne a essayé, se joignent à la demande qu'elle va écrire.
    func demanderElement() async {
        guard let e = element else { return }
        let c = WKSnapshotConfiguration(); c.rect = e.place.insetBy(dx: -24, dy: -24).intersection(vue.bounds)
        var im: Data?; if c.rect.width > 4, c.rect.height > 4, let i = try? await vue.takeSnapshot(configuration: c) { im = Images.reduire(i, max: 900) }
        NotificationCenter.default.post(name: .joindre, object: Jointe(nom: nomme(e), texte: fiche(e) + (ecarts.isEmpty ? "" : "\n\nChanges the person tried by hand:\n" + dits), image: im))
    }
    /// Les réglages faits à la main partent à Bob, qui les écrit dans le code.
    func ecrireElement() {
        guard let e = element, !ecarts.isEmpty, let c = chantier else { return }; guard !c.occupe(c.fil?.id) else { c.annonce = L("Attendez la fin de la réponse."); return }
        if c.fil == nil, let p = c.projet { c.nouveau(p.id) }
        c.envoyer(L("Écrivez ces réglages dans le code source, à l’endroit qui dessine cet élément. Suivez la façon de faire du dépôt et ne changez rien d’autre."), piece: fiche(e) + "\n\nChanges made by hand, to write in the source code:\n" + dits, nomPiece: nomme(e)); element = nil; ecarts = [:]
    }
}
struct EcartStyle: Equatable { var avant: String, apres: String }
enum TeintePage {
    /// « rgb(1, 2, 3) » en « #010203 ». Une couleur transparente ne rend rien.
    static func hexa(_ t: String) -> String? {
        guard t.hasPrefix("rgb") else { return nil }; let l = t.split { !"0123456789.".contains($0) }.compactMap { Double($0) }; guard l.count >= 3, l.count < 4 || l[3] > 0 else { return nil }
        return "#" + l.prefix(3).map { String(format: "%02x", Int(min(255, max(0, $0.rounded())))) }.joined()
    }
    static func couleur(_ t: String) -> Color { let h = t.hasPrefix("#") ? t : hexa(t) ?? "#ffffff"; return Palette.couleur(UInt32(h.dropFirst(), radix: 16) ?? 0xffffff) }
    static func ecrite(_ c: Color) -> String { guard let r = NSColor(c).usingColorSpace(.sRGB) else { return "#000000" }; return "#" + [r.redComponent, r.greenComponent, r.blueComponent].map { String(format: "%02x", Int(($0 * 255).rounded())) }.joined() }
}

/// Sous l'adresse : l'élément choisi et ses réglages.
struct DesignVue: View {
    let n: Navigateur, e: ElementPage
    private func valeur(_ k: String) -> String { n.ecarts[k]?.apres ?? (k == "texte" ? e.texte : e.style[k] ?? "") }
    private func lien(_ k: String) -> Binding<String> { Binding { valeur(k) } set: { v in Task { await n.regler(k, v) } } }
    @ViewBuilder private func champ(_ x: (k: String, nom: String, genre: GenreStyle)) -> some View {
        switch x.genre {
        case .couleur: ColorPicker(x.nom, selection: Binding { TeintePage.couleur(valeur(x.k)) } set: { v in Task { await n.regler(x.k, TeintePage.ecrite(v)) } }, supportsOpacity: false).labelsHidden()
        case .choix(let l): Picker(x.nom, selection: lien(x.k)) { ForEach(Array(Set(l + [valeur(x.k)])).filter { !$0.isEmpty }.sorted(), id: \.self) { Text($0).tag($0) } }.labelsHidden()
        case .texte: ChampStyle(nom: x.nom, valeur: valeur(x.k)) { v in Task { await n.regler(x.k, v) } }
        }
    }
    var body: some View {
        let l = Navigateur.styles.filter { $0.k != "gap" || ["flex", "grid"].contains { (e.style["display"] ?? "").contains($0) } }, k = n.ecarts.count
        VStack(alignment: .leading, spacing: 10) {
            HStack { Text(e.titre).bold().help(e.ou); Text(e.source.isEmpty ? e.texte.isEmpty ? e.ou : e.texte : e.source.split(separator: "/").suffix(2).joined(separator: "/")).foregroundStyle(Palette.doux).lineLimit(1); Spacer(); Bouton("xmark", L("Fermer")) { Task { await n.quitterElement() } } }
            if e.seul, !e.texte.isEmpty { ChampStyle(nom: L("Texte"), valeur: valeur("texte")) { v in Task { await n.regler("texte", v) } } }
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 128), spacing: 10, alignment: .topLeading)], alignment: .leading, spacing: 8) {
                ForEach(l, id: \.k) { x in VStack(alignment: .leading, spacing: 3) { Text(x.nom).font(.wb(size: 11.5)).foregroundStyle(Palette.doux).lineLimit(1); champ(x) }.frame(maxWidth: .infinity, alignment: .leading) }
            }
            Souple {
                Button(k > 0 ? L("Écrire dans le code (\(String(k)))") : L("Écrire dans le code")) { n.ecrireElement() }.buttonStyle(Premier()).disabled(k == 0)
                Button(L("Demander à Bob")) { Task { await n.demanderElement() } }.buttonStyle(Second())
                if k > 0 { Button(L("Annuler")) { Task { await n.annulerReglages() } }.buttonStyle(Second()) }
            }
        }
        .font(.wb(size: 12.5)).padding(10)
    }
}
/// Un champ qui n'agit qu'une fois écrit : « 1 » n'est pas « 12px ».
private struct ChampStyle: View {
    let nom: String, valeur: String, poser: (String) -> Void
    @State private var t = ""
    @FocusState private var la: Bool
    var body: some View {
        TextField(nom, text: $t).textFieldStyle(.plain).focused($la).padding(.horizontal, 8).frame(height: 28).cadre(Palette.champ, coins: 8).autocorrectionDisabled()
            .onAppear { t = valeur }.onChange(of: valeur) { if !la { t = valeur } }.onChange(of: t) { if la, t != valeur { poser(t.trimmingCharacters(in: .whitespaces)) } }
    }
}

// MARK: La graduation

/// Ce qui est à l'écran dans une discussion. À part, pour ne pas tout redessiner à chaque mouvement.
@MainActor @Observable final class VusFil { var l: Set<UUID> = [] }
/// Un trait par échange, dans la marge. Les traits clairs sont à l'écran ; au survol : la question, le début de la réponse et les fichiers changés. Un clic y mène.
struct GraduationVue: View {
    @Environment(Chantier.self) private var c
    let fil: Fil, vus: VusFil
    @State private var ici: Int?
    private struct Echange { var q: MessageCode; var r: MessageCode? }
    private var echanges: [Echange] {
        var l: [Echange] = []; for m in fil.messages { if m.deMoi { l.append(Echange(q: m)) } else if !l.isEmpty { l[l.count - 1].r = m } }; return l
    }
    private static func traits(_ n: Int, _ h: CGFloat) -> (m: Int, pas: CGFloat) { let m = max(1, min(n, Int(h / 5))); return (m, min(12, h / CGFloat(m))) }
    private func mener(_ e: Echange) { NotificationCenter.default.post(name: .versMessage, object: e.q.id) }
    var body: some View {
        let l = echanges
        if l.count > 1 { GeometryReader { g in
            let t = Self.traits(l.count, max(24, g.size.height - 40)), haut = CGFloat(t.m) * t.pas, vise = { (y: CGFloat) in max(0, min(l.count - 1, Int(y / haut * CGFloat(l.count)))) }
            VStack(alignment: .leading, spacing: 0) {
                ForEach(0..<t.m, id: \.self) { i in
                    let a = i * l.count / t.m, b = max(a + 1, (i + 1) * l.count / t.m), vu = l[a..<min(b, l.count)].contains { vus.l.contains($0.q.id) || $0.r.map { vus.l.contains($0.id) } == true }, la = ici.map { a..<b ~= $0 } == true
                    Capsule().fill(vu || la ? Palette.encre : Palette.doux.opacity(0.45)).frame(width: la ? 20 : 12, height: 2).frame(height: t.pas)
                }
            }
            .padding(.leading, 6).frame(width: 30, height: haut, alignment: .leading).contentShape(.rect)
            .onContinuousHover { p in switch p { case .active(let q): let n = vise(q.y); if ici != n { ici = n }; case .ended: ici = nil } }
            .onTapGesture { q in mener(l[vise(q.y)]) }
            .overlay(alignment: .topLeading) { if let i = ici, l.indices.contains(i) { carte(l[i]).offset(x: 34, y: min(max(-g.size.height / 2 + haut / 2 + 10, (CGFloat(i) + 0.5) * haut / CGFloat(l.count) - 40), max(0, haut - 60))).allowsHitTesting(false) } }
            .accessibilityElement().accessibilityLabel(L("Repères de la discussion")).accessibilityValue(l.last { vus.l.contains($0.q.id) }?.q.texte.prefix(200).description ?? "")
            .accessibilityAdjustableAction { d in let k = l.firstIndex { vus.l.contains($0.q.id) } ?? l.count - 1; mener(l[max(0, min(l.count - 1, d == .increment ? k + 1 : k - 1))]) }
            .position(x: 15, y: g.size.height / 2)
        }.frame(width: 30) }
    }
    private func carte(_ e: Echange) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(c.voile(MessageCode.bout(e.q.texte))).bold().lineLimit(2)
            if let r = e.r {
                if !r.texte.isEmpty { Text(c.voile(MessageCode.bout(r.texte))).foregroundStyle(Palette.doux).lineLimit(4) }
                if let b = r.bilan { ForEach(b.prefix(3)) { f in HStack { Text(f.p).lineLimit(1).truncationMode(.middle); Spacer(); Text(f.retire == true ? L("Retiré") : "+\(f.d.plus) −\(f.d.moins)").foregroundStyle(Palette.doux) } }; if b.count > 3 { Text("+ \(b.count - 3)").foregroundStyle(Palette.doux) } }
            }
        }
        .font(.wb(size: 12)).padding(12).frame(width: 300, alignment: .leading).verre(16, plein: 0.9).fixedSize(horizontal: false, vertical: true)
    }
}
#endif
