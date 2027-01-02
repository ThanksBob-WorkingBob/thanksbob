#if os(macOS)
import AppKit
import Atelier
import SwiftUI

/// La zone d'écriture d'une demande. Elle grandit avec le texte, et montre le gras, le code et les listes si la personne le veut.
struct ChampTexte: View {
    @Binding var texte: String
    let vide: String
    var taille: CGFloat = 14, riche = false, haut: CGFloat = 0
    /// Change pour demander le curseur.
    var appel = 0
    /// Entrée, avec ou sans ⌘. Rend faux pour aller à la ligne.
    let entree: (_ avecCommande: Bool) -> Bool
    let majTab: () -> Void
    /// Ce que l'IA propose d'écrire, montré dans le champ vide. « Tab » le prend, rien ne part seul.
    var gris = ""
    var prendre: () -> Bool = { false }
    let coller: (NSImage) -> Void
    /// Des fichiers copiés dans le Finder.
    var collerFichiers: ([URL]) -> Void = { _ in }
    @State private var h: CGFloat = 20
    var body: some View {
        Zone(texte: $texte, h: $h, taille: taille, riche: riche, appel: appel, nom: vide, entree: entree, majTab: majTab, gris: gris, prendre: prendre, coller: coller, collerFichiers: collerFichiers)
            .frame(height: min(max(h, haut), max(haut, taille * 13)))
            .overlay(alignment: .topLeading) { if texte.isEmpty {
                HStack(alignment: .firstTextBaseline, spacing: 8) { Text(gris.isEmpty ? vide : gris).font(.wb(size: taille)).lineLimit(1); if !gris.isEmpty { Text(verbatim: "Tab").font(.wb(size: 11)).padding(.horizontal, 6).padding(.vertical, 1).background(Palette.touche, in: .rect(cornerRadius: 5, style: .continuous)) } }
                    .foregroundStyle(Palette.doux).allowsHitTesting(false).accessibilityHidden(true)
            } }
    }

    final class Texte: NSTextView {
        var entree: (Bool) -> Bool = { _ in false }, majTab: () -> Void = {}, prendre: () -> Bool = { false }, coller: (NSImage) -> Void = { _ in }, collerFichiers: ([URL]) -> Void = { _ in }, mesure: () -> Void = {}, veut = false
        private func estEntree(_ e: NSEvent) -> Bool { e.keyCode == 36 || e.keyCode == 76 }
        override func keyDown(with e: NSEvent) {
            // Un accent ou un mot japonais en cours d'écriture garde sa touche Entrée.
            if !hasMarkedText() {
                let m = e.modifierFlags.intersection([.command, .shift, .option, .control])
                if estEntree(e), m.isEmpty, entree(false) { return }
                if estEntree(e), !m.contains(.command) { insertText("\n", replacementRange: selectedRange()); return }
                if e.keyCode == 48 { if m.isEmpty, string.isEmpty, prendre() { return }; if m == .shift { majTab() } else { window?.selectNextKeyView(self) }; return }
            }
            super.keyDown(with: e)
        }
        override func performKeyEquivalent(with e: NSEvent) -> Bool {
            if window?.firstResponder === self, estEntree(e), e.modifierFlags.intersection([.command, .shift, .option, .control]) == .command { return entree(true) || super.performKeyEquivalent(with: e) }
            return super.performKeyEquivalent(with: e)
        }
        override func paste(_ s: Any?) {
            let p = NSPasteboard.general, l = p.readObjects(forClasses: [NSURL.self], options: [.urlReadingFileURLsOnly: true]) as? [URL] ?? []; if !l.isEmpty { return collerFichiers(l) }
            if p.string(forType: .string) == nil, let i = NSImage(pasteboard: p) { coller(i) } else { pasteAsPlainText(s) }
        }
        /// Un fichier déposé ici se joint au message : son chemin ne s'écrit pas dans le texte.
        override var acceptableDragTypes: [NSPasteboard.PasteboardType] { [.string] }
        override func setFrameSize(_ n: NSSize) { super.setFrameSize(n); mesure() }
        override func viewDidMoveToWindow() { super.viewDidMoveToWindow(); if veut, let w = window { veut = false; DispatchQueue.main.async { w.makeFirstResponder(self) } } }
    }
    private struct Zone: NSViewRepresentable {
        @Binding var texte: String
        @Binding var h: CGFloat
        let taille: CGFloat, riche: Bool, appel: Int, nom: String, entree: (Bool) -> Bool, majTab: () -> Void, gris: String, prendre: () -> Bool, coller: (NSImage) -> Void, collerFichiers: ([URL]) -> Void

        @MainActor final class Suivi: NSObject, NSTextViewDelegate {
            var z: Zone, appel = 0, stock: NSTextStorage?, dit: (CGFloat, Bool, Teintes, Police)?
            init(_ z: Zone) { self.z = z }
            func textDidChange(_ n: Notification) { guard let t = n.object as? Texte else { return }; z.texte = t.string; colorer(t); mesurer(t) }
            func mesurer(_ t: Texte) {
                guard let m = t.layoutManager, let c = t.textContainer else { return }; m.ensureLayout(for: c)
                let v = ceil(max(m.usedRect(for: c).height, z.taille * 1.35)); if abs(v - z.h) > 0.5 { let b = z.$h; DispatchQueue.main.async { b.wrappedValue = v } }
            }
            /// Exactement les mêmes caractères, avec leurs couleurs : rien n'est ajouté ni caché.
            func colorer(_ t: Texte) {
                guard let s = t.textStorage else { return }; let tout = NSRange(location: 0, length: s.length), f = Police.nsTexte(z.taille)
                s.beginEditing(); s.setAttributes([.font: f, .foregroundColor: NSColor(Palette.encre)], range: tout)
                if z.riche, s.length < 20000 {
                    let mono = Police.nsCode(z.taille - 0.5), gras = NSFontManager.shared.convert(f, toHaveTrait: .boldFontMask), acc = NSColor(Palette.accent)
                    func poser(_ r: String, _ a: [NSAttributedString.Key: Any]) { for m in (try? NSRegularExpression(pattern: r, options: [.anchorsMatchLines]))?.matches(in: s.string, range: tout) ?? [] { s.addAttributes(a, range: m.range(at: m.numberOfRanges > 1 ? 1 : 0)) } }
                    poser(#"^#{1,6}\s.*$"#, [.font: gras]); poser(#"\*\*[^*\n]+\*\*"#, [.font: gras]); poser(#"^\s*([-*•]|\d+[.)])\s"#, [.foregroundColor: acc]); poser(#"https?://[^\s<]+"#, [.underlineStyle: NSUnderlineStyle.single.rawValue])
                    poser(#"`[^`\n]+`"#, [.font: mono, .foregroundColor: acc]); poser(#"^```[\s\S]*?(?:^```|\z)"#, [.font: mono, .foregroundColor: acc])
                }
                s.endEditing(); t.typingAttributes = [.font: f, .foregroundColor: NSColor(Palette.encre)]
            }
        }
        func makeCoordinator() -> Suivi { Suivi(self) }
        func makeNSView(context: Context) -> NSScrollView {
            let s = NSScrollView(), stock = NSTextStorage(), m = NSLayoutManager(), c = NSTextContainer(size: NSSize(width: 100, height: CGFloat.greatestFiniteMagnitude))
            stock.addLayoutManager(m); m.addTextContainer(c); context.coordinator.stock = stock
            let t = Texte(frame: .zero, textContainer: c); t.delegate = context.coordinator; t.isRichText = false; t.importsGraphics = false; t.allowsUndo = true; t.drawsBackground = false
            for k in [\Texte.isAutomaticQuoteSubstitutionEnabled, \.isAutomaticDashSubstitutionEnabled, \.isAutomaticTextReplacementEnabled, \.isAutomaticSpellingCorrectionEnabled] as [ReferenceWritableKeyPath<Texte, Bool>] { t[keyPath: k] = false }
            t.isVerticallyResizable = true; t.isHorizontallyResizable = false; t.autoresizingMask = [.width]; t.maxSize = NSSize(width: CGFloat.greatestFiniteMagnitude, height: .greatestFiniteMagnitude)
            c.widthTracksTextView = true; c.lineFragmentPadding = 0; t.textContainerInset = .zero; t.setAccessibilityLabel(nom)
            t.mesure = { [weak t, weak q = context.coordinator] in if let t { q?.mesurer(t) } }
            s.documentView = t; s.drawsBackground = false; s.hasVerticalScroller = true; s.autohidesScrollers = true; s.scrollerStyle = .overlay
            return s
        }
        func updateNSView(_ s: NSScrollView, context: Context) {
            guard let t = s.documentView as? Texte else { return }; let q = context.coordinator; q.z = self
            t.entree = entree; t.majTab = majTab; t.prendre = prendre; t.setAccessibilityPlaceholderValue(gris.isEmpty ? nom : gris); t.setAccessibilityHelp(gris.isEmpty ? nil : "Tab"); t.coller = coller; t.collerFichiers = collerFichiers; t.insertionPointColor = NSColor(Palette.accent)
            let dit = (taille, riche, Palette.t, TeinteMac.commun.police), neuf = q.dit.map { $0.0 != dit.0 || $0.1 != dit.1 || $0.2 != dit.2 || $0.3 != dit.3 } ?? true
            if t.string != texte { t.string = texte; t.setSelectedRange(NSRange(location: (texte as NSString).length, length: 0)); q.dit = dit; q.colorer(t); q.mesurer(t); t.scrollRangeToVisible(t.selectedRange()) } else if neuf { q.dit = dit; q.colorer(t); q.mesurer(t) }
            if q.appel != appel { q.appel = appel; if let w = t.window { DispatchQueue.main.async { w.makeFirstResponder(t) } } else { t.veut = true } }
        }
    }
}

/// Le bord d'une section : on le tire pour changer sa taille.
struct Poignee: View {
    var debout = true
    /// La taille au début du geste, puis la nouvelle.
    let taille: Double, sens: Double, nom: String, poser: (Double) -> Void
    @State private var debut: Double?
    @State private var dessus = false
    var body: some View {
        Rectangle().fill(dessus || debut != nil ? Palette.accent.opacity(0.7) : .clear).frame(width: debout ? 2 : nil, height: debout ? nil : 2)
            .frame(width: debout ? 8 : nil, height: debout ? nil : 8).frame(maxWidth: debout ? nil : .infinity, maxHeight: debout ? .infinity : nil).contentShape(.rect)
            .pointerStyle(debout ? .columnResize : .rowResize).onHover { dessus = $0 }
            .gesture(DragGesture(minimumDistance: 1, coordinateSpace: .global).onChanged { g in let d = debut ?? taille; debut = d; poser(d + sens * Double(debout ? g.translation.width : g.translation.height)) }.onEnded { _ in debut = nil })
            .accessibilityElement().accessibilityLabel(nom).accessibilityValue("\(Int(taille))").accessibilityAdjustableAction { poser(taille + ($0 == .increment ? 20 : -20)) }
    }
}
#endif
