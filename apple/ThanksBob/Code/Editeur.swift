#if os(macOS)
import AppKit
import Atelier
import SwiftUI

/// L'éditeur : couleurs, numéros de ligne, annuler et rechercher du Mac.
struct Editeur: NSViewRepresentable {
    var couleurs = Habit.commun.couleurs
    let nom: String
    @Binding var texte: String
    let choix: (Int, Int, String) -> Void
    let enregistrer: () -> Void

    final class Zone: NSTextView {
        var enregistrer: () -> Void = {}
        override func performKeyEquivalent(with e: NSEvent) -> Bool {
            if e.modifierFlags.intersection(.deviceIndependentFlagsMask) == .command, e.charactersIgnoringModifiers == "s", window?.firstResponder === self { enregistrer(); return true }
            return super.performKeyEquivalent(with: e)
        }
        // Une nouvelle ligne garde le décalage de celle d'avant.
        override func insertNewline(_ s: Any?) {
            let t = string as NSString, l = t.lineRange(for: NSRange(location: selectedRange().location, length: 0)), debut = t.substring(with: l).prefix { $0 == " " || $0 == "\t" }
            super.insertNewline(s); if !debut.isEmpty { insertText(String(debut), replacementRange: selectedRange()) }
        }
        override func insertTab(_ s: Any?) { insertText(string.contains("\n\t") ? "\t" : "  ", replacementRange: selectedRange()) }
    }
    /// Les numéros de ligne.
    final class Regle: NSRulerView {
        weak var zone: Zone?
        init(_ z: Zone, _ s: NSScrollView) { zone = z; super.init(scrollView: s, orientation: .verticalRuler); clientView = z; ruleThickness = 46; clipsToBounds = true }
        @available(*, unavailable) required init(coder: NSCoder) { fatalError() }
        override func draw(_ r: NSRect) { NSColor(Palette.fond).setFill(); r.fill(); drawHashMarksAndLabels(in: r) }
        override func drawHashMarksAndLabels(in r: NSRect) {
            guard let z = zone, let m = z.layoutManager, let c = z.textContainer else { return }
            let t = z.string as NSString, vu = m.characterRange(forGlyphRange: m.glyphRange(forBoundingRect: z.visibleRect, in: c), actualGlyphRange: nil)
            let haut = convert(NSPoint.zero, from: z).y + z.textContainerOrigin.y, f: [NSAttributedString.Key: Any] = [.font: NSFont.monospacedDigitSystemFont(ofSize: 11, weight: .regular), .foregroundColor: NSColor(Palette.doux).withAlphaComponent(0.7)]
            var i = t.lineRange(for: NSRange(location: vu.location, length: 0)).location, n = 1
            t.enumerateSubstrings(in: NSRange(location: 0, length: i), options: [.byLines, .substringNotRequired]) { _, _, _, _ in n += 1 }
            func ecrire(_ n: Int, _ y: CGFloat, _ h: CGFloat) { let s = NSAttributedString(string: "\(n)", attributes: f), b = s.size(); s.draw(at: NSPoint(x: ruleThickness - b.width - 10, y: haut + y + (h - b.height) / 2)) }
            while i < t.length, i <= vu.upperBound {
                let l = t.lineRange(for: NSRange(location: i, length: 0)), q = m.lineFragmentRect(forGlyphAt: m.glyphIndexForCharacter(at: i), effectiveRange: nil)
                ecrire(n, q.minY, q.height); n += 1; i = l.upperBound
            }
            if i == t.length, m.extraLineFragmentRect.height > 0 { ecrire(n, m.extraLineFragmentRect.minY, m.extraLineFragmentRect.height) }
        }
    }

    @MainActor final class Suivi: NSObject, NSTextViewDelegate {
        var e: Editeur, plan: Task<Void, Never>?
        /// Le texte n'est gardé par personne d'autre.
        var stock: NSTextStorage?
        weak var regle: Regle?
        private var posees: Couleurs?
        init(_ e: Editeur) { self.e = e }
        /// Pose les couleurs du thème, au début puis à chaque changement.
        func habiller(_ z: Zone, _ s: NSScrollView) {
            guard posees != e.couleurs else { return }
            posees = e.couleurs
            z.textColor = NSColor(Palette.encre); z.backgroundColor = NSColor(Palette.fond); z.insertionPointColor = NSColor(Palette.accent); z.selectedTextAttributes = [.backgroundColor: NSColor(Palette.survol)]
            z.typingAttributes[.foregroundColor] = NSColor(Palette.encre); s.backgroundColor = NSColor(Palette.fond)
            colorer(z); regle?.needsDisplay = true
        }
        func colorer(_ z: Zone) {
            guard let s = z.textStorage, s.length < 400_000 else { return }
            let tout = NSRange(location: 0, length: s.length)
            s.beginEditing(); s.addAttribute(.foregroundColor, value: NSColor(Palette.encre), range: tout)
            for (r, g) in Coloration.genres(z.string, nom: (e.nom as NSString).lastPathComponent) where r.upperBound <= s.length { s.addAttribute(.foregroundColor, value: Palette.code(g), range: r) }
            s.endEditing()
        }
        func textDidChange(_ n: Notification) {
            guard let z = n.object as? Zone else { return }
            e.texte = z.string; regle?.needsDisplay = true
            plan?.cancel(); plan = Task { try? await Task.sleep(for: .milliseconds(z.string.utf16.count > 60000 ? 400 : 60)); if !Task.isCancelled { colorer(z) } }
        }
        func textViewDidChangeSelection(_ n: Notification) {
            guard let z = n.object as? Zone else { return }
            let r = z.selectedRange(), t = z.string as NSString; guard r.length > 0, r.upperBound <= t.length else { return e.choix(0, 0, "") }
            let a = t.substring(to: r.location).components(separatedBy: "\n").count, s = t.substring(with: r)
            e.choix(a, a + s.components(separatedBy: "\n").count - 1, s)
        }
        @objc func defile() { regle?.needsDisplay = true }
    }
    func makeCoordinator() -> Suivi { Suivi(self) }

    func makeNSView(context: Context) -> NSScrollView {
        let s = NSScrollView(), stock = NSTextStorage(), m = NSLayoutManager(), c = NSTextContainer(size: NSSize(width: CGFloat.greatestFiniteMagnitude, height: .greatestFiniteMagnitude))
        context.coordinator.stock = stock; stock.addLayoutManager(m); m.addTextContainer(c); m.allowsNonContiguousLayout = true
        let z = Zone(frame: .zero, textContainer: c)
        z.isRichText = false; z.allowsUndo = true; z.usesFindBar = true; z.isIncrementalSearchingEnabled = true
        z.isAutomaticQuoteSubstitutionEnabled = false; z.isAutomaticDashSubstitutionEnabled = false; z.isAutomaticTextReplacementEnabled = false; z.isAutomaticSpellingCorrectionEnabled = false; z.isContinuousSpellCheckingEnabled = false; z.isAutomaticLinkDetectionEnabled = false
        z.font = .monospacedSystemFont(ofSize: 13, weight: .regular)
        let p = NSMutableParagraphStyle(); p.lineHeightMultiple = 1.25; z.defaultParagraphStyle = p; z.typingAttributes = [.font: z.font!, .foregroundColor: NSColor(Palette.encre), .paragraphStyle: p]
        z.isHorizontallyResizable = true; z.isVerticallyResizable = true; z.maxSize = NSSize(width: CGFloat.greatestFiniteMagnitude, height: .greatestFiniteMagnitude); z.autoresizingMask = [.width]
        c.widthTracksTextView = false; c.lineFragmentPadding = 8; z.textContainerInset = NSSize(width: 0, height: 8)
        z.delegate = context.coordinator; z.enregistrer = enregistrer; z.setAccessibilityLabel(nom)
        z.string = texte
        s.documentView = z; s.hasVerticalScroller = true; s.hasHorizontalScroller = true; s.autohidesScrollers = true; s.scrollerStyle = .overlay; s.drawsBackground = true
        let r = Regle(z, s); s.verticalRulerView = r; s.hasVerticalRuler = true; s.rulersVisible = true; context.coordinator.regle = r
        context.coordinator.habiller(z, s)
        s.contentView.postsBoundsChangedNotifications = true
        NotificationCenter.default.addObserver(context.coordinator, selector: #selector(Suivi.defile), name: NSView.boundsDidChangeNotification, object: s.contentView)
        return s
    }
    func updateNSView(_ s: NSScrollView, context: Context) {
        context.coordinator.e = self
        guard let z = s.documentView as? Zone else { return }
        z.enregistrer = enregistrer; context.coordinator.habiller(z, s)
        if z.string != texte { let r = z.selectedRange(); z.string = texte; context.coordinator.colorer(z); z.setSelectedRange(NSRange(location: min(r.location, (texte as NSString).length), length: 0)); context.coordinator.regle?.needsDisplay = true }
    }
}

/// Lignes ajoutées en vert, lignes retirées en rouge, avec un signe pour ne pas dépendre de la couleur.
struct DifferencesVue: View {
    let d: Depot.Differences
    var body: some View {
        LazyVStack(alignment: .leading, spacing: 0) {
            ForEach(Array(d.l.enumerated()), id: \.offset) { _, l in
                HStack(alignment: .top, spacing: 8) {
                    Text(l.g == "-" ? "−" : l.g).frame(width: 12).foregroundStyle(l.g == "+" ? Palette.vert : l.g == "-" ? Palette.rouge : Palette.doux)
                    Text(l.t.isEmpty ? " " : l.t).foregroundStyle(l.g == " " ? Palette.doux : Palette.encre).fixedSize(horizontal: false, vertical: true)
                    Spacer(minLength: 0)
                }
                .font(.system(size: 12, design: .monospaced)).padding(.horizontal, 10).padding(.vertical, 1.5)
                .background(l.g == "+" ? Palette.plus : l.g == "-" ? Palette.moins : .clear)
            }
        }
        .textSelection(.enabled)
    }
}
#endif
