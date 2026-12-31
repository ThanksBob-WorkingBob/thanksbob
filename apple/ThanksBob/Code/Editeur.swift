#if os(macOS)
import AppKit
import Atelier
import SwiftUI

/// L'éditeur : couleurs, numéros de ligne, annuler et rechercher du Mac.
struct Editeur: NSViewRepresentable {
    let nom: String
    @Binding var texte: String
    var teintes = Palette.t, police = TeinteMac.commun.police
    /// Les longues lignes reviennent à la ligne.
    var retour = false
    /// Les erreurs à souligner : ligne et texte. La ligne à montrer, une fois.
    var fautes: [Proposer.Faute] = []
    var ligne: Int?
    let choix: (Int, Int, String) -> Void
    var rang: (NSRange, String) -> Void = { _, _ in }
    let enregistrer: () -> Void
    var retoucher: (NSRange, String) -> Void = { _, _ in }
    /// La suite proposée au curseur, ou rien. Absente : la personne ne l'a pas demandée.
    var suite: ((String, Int) async -> String?)?

    final class Zone: NSTextView {
        var enregistrer: () -> Void = {}
        var retoucher: (NSRange, String) -> Void = { _, _ in }
        /// Le texte proposé au curseur, en gris. Tab le garde, Échap l'enlève.
        var fantome: String? { didSet { if fantome != oldValue { needsDisplay = true } } }
        override func draw(_ r: NSRect) {
            super.draw(r); guard let f = fantome, let m = layoutManager, let c = textContainer else { return }
            let t = string as NSString, p = selectedRange().location; guard p <= t.length else { return }
            let q = firstRect(p, m, c), a: [NSAttributedString.Key: Any] = [.font: font ?? .monospacedSystemFont(ofSize: 13, weight: .regular), .foregroundColor: NSColor(Palette.doux)]
            let fin = t.lineRange(for: NSRange(location: p, length: 0)).upperBound, reste = t.substring(with: NSRange(location: p, length: max(0, fin - p))).trimmingCharacters(in: .whitespacesAndNewlines), s = NSAttributedString(string: f, attributes: a)
            if reste.isEmpty, !f.contains("\n") { s.draw(at: q.origin); return }
            // Plusieurs lignes, ou du texte après le curseur : une petite carte dessous, pour ne rien cacher.
            let b = s.size(), k = NSRect(x: q.minX - 6, y: q.maxY + 2, width: b.width + 12, height: b.height + 8), o = NSBezierPath(roundedRect: k, xRadius: 7, yRadius: 7)
            NSColor(Palette.nuit).setFill(); o.fill(); NSColor(Palette.trait).setStroke(); o.stroke(); s.draw(at: NSPoint(x: k.minX + 6, y: k.minY + 4))
        }
        private func firstRect(_ p: Int, _ m: NSLayoutManager, _ c: NSTextContainer) -> NSRect {
            let o = textContainerOrigin, t = string as NSString
            if p == t.length, m.extraLineFragmentRect.height > 0 { return m.extraLineFragmentRect.offsetBy(dx: o.x + c.lineFragmentPadding, dy: o.y) }
            let g = m.glyphRange(forCharacterRange: NSRange(location: p == t.length ? max(0, p - 1) : p, length: t.length == 0 ? 0 : 1), actualCharacterRange: nil), r = m.boundingRect(forGlyphRange: g, in: c); return NSRect(x: (p == t.length ? r.maxX : r.minX) + o.x, y: r.minY + o.y, width: 1, height: max(r.height, 16))
        }
        override func cancelOperation(_ s: Any?) { if fantome != nil { fantome = nil } else { super.cancelOperation(s) } }
        override func performKeyEquivalent(with e: NSEvent) -> Bool {
            if e.modifierFlags.intersection(.deviceIndependentFlagsMask) == .command, e.charactersIgnoringModifiers == "s", window?.firstResponder === self { enregistrer(); return true }
            // ⌘I : modifier sur place ce qui est choisi.
            if e.modifierFlags.intersection(.deviceIndependentFlagsMask) == .command, e.charactersIgnoringModifiers == "i", window?.firstResponder === self { retoucher(selectedRange(), (string as NSString).substring(with: selectedRange())); return true }
            return super.performKeyEquivalent(with: e)
        }
        // Une nouvelle ligne garde le décalage de celle d'avant.
        override func insertNewline(_ s: Any?) {
            let t = string as NSString, l = t.lineRange(for: NSRange(location: selectedRange().location, length: 0)), debut = t.substring(with: l).prefix { $0 == " " || $0 == "\t" }
            super.insertNewline(s); if !debut.isEmpty { insertText(String(debut), replacementRange: selectedRange()) }
        }
        override func insertTab(_ s: Any?) { if let f = fantome { fantome = nil; insertText(f, replacementRange: selectedRange()); return }; insertText(string.contains("\n\t") ? "\t" : "  ", replacementRange: selectedRange()) }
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
        var e: Editeur, teintes: Teintes?, police: Police?, retour = false, plan: Task<Void, Never>?, attente: Task<Void, Never>?, soulignees: [Proposer.Faute] = []
        /// Le texte n'est gardé par personne d'autre.
        var stock: NSTextStorage?
        weak var regle: Regle?
        init(_ e: Editeur) { self.e = e }
        func colorer(_ z: Zone) {
            guard let s = z.textStorage, s.length < 400_000 else { return }
            let tout = NSRange(location: 0, length: s.length)
            s.beginEditing(); s.addAttribute(.foregroundColor, value: NSColor(Palette.encre), range: tout)
            for (r, g) in Coloration.genres(z.string, nom: (e.nom as NSString).lastPathComponent) where r.upperBound <= s.length { s.addAttribute(.foregroundColor, value: Palette.code(g), range: r) }
            s.endEditing()
        }
        func textDidChange(_ n: Notification) {
            guard let z = n.object as? Zone else { return }
            e.texte = z.string; regle?.needsDisplay = true; proposer(z)
            plan?.cancel(); plan = Task { try? await Task.sleep(for: .milliseconds(z.string.utf16.count > 60000 ? 400 : 60)); if !Task.isCancelled { colorer(z) } }
        }
        func textViewDidChangeSelection(_ n: Notification) {
            guard let z = n.object as? Zone else { return }; z.fantome = nil
            let r = z.selectedRange(), t = z.string as NSString; guard r.length > 0, r.upperBound <= t.length else { e.rang(r, ""); return e.choix(0, 0, "") }
            e.rang(r, t.substring(with: r))
            let a = t.substring(to: r.location).components(separatedBy: "\n").count, s = t.substring(with: r)
            e.choix(a, a + s.components(separatedBy: "\n").count - 1, s)
        }
        /// Une demi-seconde sans écrire, puis la suite se propose. Un geste de la personne l'enlève.
        private func proposer(_ z: Zone) {
            attente?.cancel(); z.fantome = nil; guard let f = e.suite else { return }
            attente = Task { [weak z] in
                try? await Task.sleep(for: .milliseconds(550)); guard let z, !Task.isCancelled, z.selectedRange().length == 0 else { return }
                let t = z.string, p = z.selectedRange().location, r = await f(t, p)
                if !Task.isCancelled, let r, z.string == t, z.selectedRange() == NSRange(location: p, length: 0) { z.fantome = r }
            }
        }
        func souligner(_ z: Zone) {
            guard let m = z.layoutManager else { return }; soulignees = e.fautes; let t = z.string as NSString, tout = NSRange(location: 0, length: t.length)
            for k in [NSAttributedString.Key.underlineStyle, .underlineColor] { m.removeTemporaryAttribute(k, forCharacterRange: tout) }
            for f in e.fautes { if let r = Self.rang(t, f.l) { m.addTemporaryAttributes([.underlineStyle: NSUnderlineStyle.thick.rawValue | NSUnderlineStyle.patternDot.rawValue, .underlineColor: f.avis ? NSColor.systemOrange : NSColor(Palette.rouge)], forCharacterRange: r) } }
        }
        /// Une ligne, sans son décalage ni sa fin.
        static func rang(_ t: NSString, _ n: Int) -> NSRange? {
            var i = 0, k = 1; while k < n, i < t.length { i = t.lineRange(for: NSRange(location: i, length: 0)).upperBound; k += 1 }; guard k == n, i < t.length else { return nil }
            let l = t.lineRange(for: NSRange(location: i, length: 0)), s = t.substring(with: l), a = s.prefix { $0 == " " || $0 == "\t" }.utf16.count, b = s.trimmingCharacters(in: .newlines).utf16.count; return NSRange(location: i + a, length: max(0, b - a))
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
        z.font = Police.nsCode(CGFloat(police.code))
        let p = NSMutableParagraphStyle(); p.lineHeightMultiple = 1.25; z.defaultParagraphStyle = p; z.typingAttributes = [.font: z.font!, .foregroundColor: NSColor(Palette.encre), .paragraphStyle: p]
        z.isVerticallyResizable = true; z.maxSize = NSSize(width: CGFloat.greatestFiniteMagnitude, height: .greatestFiniteMagnitude); z.autoresizingMask = [.width]
        plier(z); c.lineFragmentPadding = 8; z.textContainerInset = NSSize(width: 0, height: 8)
        z.delegate = context.coordinator; z.enregistrer = enregistrer; z.retoucher = retoucher; z.setAccessibilityLabel(nom)
        z.string = texte; habiller(z, s, context.coordinator)
        s.documentView = z; s.hasVerticalScroller = true; s.hasHorizontalScroller = true; s.autohidesScrollers = true; s.scrollerStyle = .overlay; s.drawsBackground = true
        let r = Regle(z, s); s.verticalRulerView = r; s.hasVerticalRuler = true; s.rulersVisible = true; context.coordinator.regle = r
        s.contentView.postsBoundsChangedNotifications = true
        NotificationCenter.default.addObserver(context.coordinator, selector: #selector(Suivi.defile), name: NSView.boundsDidChangeNotification, object: s.contentView)
        return s
    }
    private func plier(_ z: Zone) {
        guard let c = z.textContainer else { return }; let l = z.enclosingScrollView?.contentSize.width ?? 600
        z.isHorizontallyResizable = !retour; c.widthTracksTextView = retour; c.size = NSSize(width: retour ? l : .greatestFiniteMagnitude, height: .greatestFiniteMagnitude); if retour { z.setFrameSize(NSSize(width: l, height: z.frame.height)) }
    }
    /// La police choisie, quand elle change.
    private func ecrire(_ z: Zone, _ q: Suivi) {
        q.police = police; let f = Police.nsCode(CGFloat(police.code)); z.font = f; z.typingAttributes[.font] = f; q.colorer(z); q.regle?.needsDisplay = true
    }
    /// Les couleurs du thème, posées à l'ouverture puis à chaque changement.
    private func habiller(_ z: Zone, _ s: NSScrollView, _ q: Suivi) {
        q.teintes = teintes; z.backgroundColor = NSColor(Palette.fond); s.backgroundColor = NSColor(Palette.fond); z.insertionPointColor = NSColor(Palette.accent)
        z.selectedTextAttributes = [.backgroundColor: NSColor(Palette.survol)]; z.typingAttributes[.foregroundColor] = NSColor(Palette.encre)
        q.colorer(z); q.regle?.needsDisplay = true
    }
    func updateNSView(_ s: NSScrollView, context: Context) {
        context.coordinator.e = self
        guard let z = s.documentView as? Zone else { return }
        z.enregistrer = enregistrer; z.retoucher = retoucher
        if suite == nil { z.fantome = nil }
        if let p = context.coordinator.police, p != police { ecrire(z, context.coordinator) } else { context.coordinator.police = police }
        if context.coordinator.retour != retour { context.coordinator.retour = retour; plier(z); context.coordinator.regle?.needsDisplay = true }
        if context.coordinator.teintes != teintes { habiller(z, s, context.coordinator) }
        if z.string != texte { let r = z.selectedRange(); z.string = texte; context.coordinator.colorer(z); z.setSelectedRange(NSRange(location: min(r.location, (texte as NSString).length), length: 0)); context.coordinator.regle?.needsDisplay = true; context.coordinator.soulignees = [] }
        if context.coordinator.soulignees != fautes { context.coordinator.souligner(z) }
        if let n = ligne, let r = Suivi.rang(z.string as NSString, n) { DispatchQueue.main.async { z.setSelectedRange(NSRange(location: r.location, length: 0)); z.scrollRangeToVisible(r); z.showFindIndicator(for: r) } }
    }
}

/// Lignes ajoutées en vert, lignes retirées en rouge, avec un signe pour ne pas dépendre de la couleur. Les réglages changent les couleurs et la disposition.
struct DifferencesVue: View {
    let d: Depot.Differences
    @Environment(\.confort) private var a
    private var ajoute: Color { a.difcoul == "bo" ? .blue : Palette.vert }
    private var retire: Color { a.difcoul == "bo" ? .orange : Palette.rouge }
    private func fond(_ g: String) -> Color { g == "+" ? (a.difcoul == "bo" ? Color.blue.opacity(0.16) : Palette.plus) : g == "-" ? (a.difcoul == "bo" ? Color.orange.opacity(0.17) : Palette.moins) : .clear }
    var body: some View {
        let l = a.difesp == true ? Depot.sansEspaces(d.l) : d.l
        LazyVStack(alignment: .leading, spacing: 0) {
            if a.difcote == true { ForEach(Array(Depot.cote(l).enumerated()), id: \.offset) { _, x in HStack(alignment: .top, spacing: 1) { moitie(x.a); moitie(x.b) } } }
            else { ForEach(Array(l.enumerated()), id: \.offset) { _, x in ligne(x) } }
        }
        .textSelection(.enabled)
    }
    @ViewBuilder private func moitie(_ l: Depot.Ligne?) -> some View { if let l { ligne(l).frame(maxWidth: .infinity, alignment: .leading) } else { Rectangle().fill(Palette.touche.opacity(0.3)).frame(maxWidth: .infinity, maxHeight: .infinity) } }
    private func ligne(_ l: Depot.Ligne) -> some View {
        HStack(alignment: .top, spacing: 8) {
            Text(l.g == "-" ? "−" : l.g).frame(width: 12).foregroundStyle(l.g == "+" ? ajoute : l.g == "-" ? retire : Palette.doux)
            Text(l.t.isEmpty ? " " : l.t).foregroundStyle(l.g == " " ? Palette.doux : Palette.encre).fixedSize(horizontal: false, vertical: true)
            Spacer(minLength: 0)
        }
        .font(.wb(size: CGFloat(a.tcode ?? 13) - 1, design: .monospaced)).padding(.horizontal, 10).padding(.vertical, 1.5).background(fond(l.g))
    }
}
#endif
