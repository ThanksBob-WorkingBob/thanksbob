#if os(macOS)
import Atelier
import Charts
import SwiftUI

/// La page Utilisation : coût, tokens et limite, jour par jour et IA par IA. Même travail que docs/js/conso.js.
struct Utilisation: View {
    @Environment(Chantier.self) private var c
    enum Montre: String, CaseIterable, Identifiable { case cout, tokens, limites; var id: String { rawValue }; var nom: String { switch self { case .cout: L("Coût"); case .tokens: L("Tokens"); case .limites: L("Limites") } } }
    @State private var montre = Montre.cout
    private var periode: BilanUsage.Periode { c.periode }
    @State private var de: String?
    @State private var parJour = false
    @State private var dessus: Date?
    @State private var limite = ""

    var body: some View {
        @Bindable var c = c
        let j = c.journalTotal, ici = Set(c.ias.filter(\.surCeMac).map(\.id)), b = BilanUsage(j, periode, de: de, ici: ici)
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                Text(L("Utilisation")).font(.title.bold())
                HStack(spacing: 10) {
                    Picker(L("Fournisseur"), selection: $de) { Text(L("Tous les fournisseurs")).tag(String?.none); ForEach(chez(j, ici), id: \.self) { Text(Self.nom($0)).tag(Optional($0)) } }.labelsHidden().fixedSize()
                    Spacer(minLength: 0)
                    if montre != .limites { Picker(L("Période"), selection: $c.periode) { Text(L("24 h")).tag(BilanUsage.Periode.jour); Text(L("7 jours")).tag(BilanUsage.Periode.semaine); Text(L("30 jours")).tag(BilanUsage.Periode.mois); Text(L("90 jours")).tag(BilanUsage.Periode.trimestre) }.pickerStyle(.segmented).labelsHidden().fixedSize() }
                    Picker(L("Ce qui est montré"), selection: $montre) { ForEach(Montre.allCases) { Text($0.nom).tag($0) } }.pickerStyle(.segmented).labelsHidden().fixedSize()
                }.repere(.usage)
                AbonnementsVue()
                if montre == .limites { duMois; ComptesVue(); prix } else { HorsDeBobVue(); detail(b) }
            }
            .frame(maxWidth: 860).padding(28).frame(maxWidth: .infinity)
        }
        .onAppear { limite = c.donnees.limite.map { $0.formatted(.number.grouping(.never)) } ?? "" }
    }

    // MARK: Les noms et les couleurs

    private static let ordre = Fournisseur.allCases.map(\.rawValue) + Abonnement.allCases.map { "cli-" + $0.rawValue } + ["ici", "autre"]
    /// Les fournisseurs reliés, et ceux du journal.
    private func chez(_ j: Journal, _ ici: Set<String>) -> [String] { let l = Set(j.jours.values.flatMap(\.keys).map { BilanUsage.chezQui($0, ici: ici) } + c.ias.compactMap { $0.chez?.rawValue } + c.relies.map { "cli-" + $0.rawValue }); return Self.ordre.filter(l.contains) }
    private static func nom(_ f: String) -> String { if let a = abonnement(f) { return L("\(a.chez), abonnement") }; return Fournisseur(rawValue: f)?.nom ?? (f == "ici" ? L("Sur cet appareil") : L("Autres IA")) }
    private static func abonnement(_ f: String) -> Abonnement? { f.hasPrefix("cli-") ? Abonnement(rawValue: String(f.dropFirst(4))) : nil }
    private static func logo(_ f: String) -> String { abonnement(f)?.chez ?? Fournisseur(rawValue: f)?.famille ?? nom(f) }
    private static func teinte(_ f: String) -> Color {
        // Les mêmes que sur PC (docs/style.css) : claire, sombre.
        let x: (UInt32, UInt32) = switch f { case "google": (0x257de0, 0x338ced); case "anthropic": (0xf47230, 0xe76624); case "openai": (0x00b894, 0x00a888); case "mistral": (0xf2a600, 0xd28e05); case "xai": (0xee7fac, 0xe24d8b); case "openrouter": (0x008a17, 0x0aac23); case "deepseek": (0x6a4ce2, 0x9887ef); case "groq": (0xec4647, 0xeb6263); case "cli-claude": (0xb0461c, 0xf7a27c); case "cli-codex": (0x00695c, 0x62d9c6); case "ici": (0x4f6b80, 0x93acc0); default: (0x777777, 0x9c9c9c) }
        return Palette.couleur(Palette.t.clair ? x.0 : x.1)
    }
    private func nomIA(_ id: String) -> String {
        if let a = Abonnement.allCases.first(where: { id.hasPrefix("cli-\($0.rawValue)") }) { let m = id.split(separator: "~", maxSplits: 1).dropFirst().first.map(String.init) ?? ""; return m.isEmpty ? L("Modèle choisi par \(a.chez)") : "\(m) · " + L("abonnement") }
        return c.ias.first { ($0.api.map(Prix.sansDate) ?? $0.id) == id }?.nom ?? Modele.trouver(id)?.nom ?? id.split(separator: "~").last.map(String.init) ?? id
    }
    private func dit(_ x: BilanUsage.Somme, _ f: String?) -> String {
        if montre == .tokens { return Chiffres.nombre(x.tokens) }; if let f, Self.abonnement(f) != nil { return L("Compris") }
        return !x.connu ? x.dollars > 0 ? Chiffres.argent(x.dollars) + " + ?" : L("Prix inconnu") : Chiffres.argent(x.dollars)
    }
    private func valeur(_ x: BilanUsage.Somme) -> Double { montre == .tokens ? Double(x.tokens) : x.dollars }
    private func part(_ x: BilanUsage.Somme, _ b: BilanUsage) -> Double { let t = valeur(b.tout); return t > 0 ? valeur(x) / t : 0 }
    private static func pour(_ p: Double) -> String { p.formatted(.percent.precision(.fractionLength(1))) }
    private func court(_ d: Date) -> String { periode == .jour ? Heures.heure(d) : d.formatted(.dateTime.day().month()) }
    private func discussions(_ b: BilanUsage) -> String { let d = (periode == .jour ? b.cases[0].le : Calendar.current.startOfDay(for: b.cases[0].le)), n = c.donnees.fils.filter { ($0.dernierAppel ?? .distantPast) >= d && $0.messages.contains { $0.compte != nil } }.count; return n == 1 ? L("1 discussion dans Bob") : L("\(String(n)) discussions dans Bob") }

    // MARK: Le détail

    @ViewBuilder private func detail(_ b: BilanUsage) -> some View {
        let fs = Self.ordre.filter { b.chez[$0] != nil }
        HStack(alignment: .top, spacing: 24) {
            VStack(alignment: .leading, spacing: 14) {
                VStack(alignment: .leading, spacing: 2) { Text(montre == .tokens ? Chiffres.nombre(b.tout.tokens) : Chiffres.argent(b.tout.dollars)).font(.wb(size: 34, weight: .bold)).monospacedDigit(); Text((de == nil ? discussions(b) + " · " : "") + L("estimation")).foregroundStyle(Palette.doux) }
                ForEach(fs.sorted { valeur(b.chez[$0]!) > valeur(b.chez[$1]!) }, id: \.self) { f in let x = b.chez[f]!
                    VStack(alignment: .leading, spacing: 2) {
                        HStack(spacing: 8) { Circle().fill(Self.teinte(f)).frame(width: 8, height: 8); LogoIA(nom: Self.logo(f), cote: 20); Text(Self.nom(f)).bold().lineLimit(1); Spacer(minLength: 6); Text(dit(x, f)).bold().monospacedDigit() }
                        Text((montre == .cout && Self.abonnement(f) != nil ? L("Avec votre abonnement") : montre == .tokens ? L("\(Self.pour(part(x, b))) des tokens") : L("\(Self.pour(part(x, b))) du coût")) + " · " + L("\(Chiffres.nombre(x.tokens)) tokens")).font(.callout).foregroundStyle(Palette.doux).padding(.leading, 16)
                    }
                }
            }
            .frame(width: 270, alignment: .leading)
            graphe(b, fs)
        }
        .padding(18).frame(maxWidth: .infinity, alignment: .leading).cadre()
        if b.tout.tokens == 0 { Text(L("Rien pour cette période.")).foregroundStyle(Palette.doux) } else {
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 150), spacing: 10)], spacing: 10) {
                chiffre(L("Tokens traités"), Chiffres.nombre(b.tout.tokens)); chiffre(L("Entrée en cache"), Chiffres.nombre(b.parType[1])); chiffre(L("Entrée hors cache"), Chiffres.nombre(b.parType[0] + b.parType[2])); chiffre(L("Sortie"), Chiffres.nombre(b.parType[3])); chiffre(L("Économies du cache"), Chiffres.argent(max(0, b.economie)))
            }
            types(b); repartition(b)
        }
        parClasseur
        Text((b.tout.connu ? "" : L("Le prix d’une IA n’est pas connu : son coût n’est pas compté.") + " ") + L("Coûts estimés avec les prix publiés le \(Self.releve), hors taxes. Seule la facture de votre fournisseur fait foi. ≈ : tokens estimés.")).font(.callout).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true)
    }
    private static var releve: String { (try? Date(Prix.releve, strategy: .iso8601.year().month().day())).map { $0.formatted(date: .numeric, time: .omitted) } ?? Prix.releve }
    private func graphe(_ b: BilanUsage, _ fs: [String]) -> some View {
        let vus = fs.filter { montre == .tokens || b.chez[$0]!.dollars > 0 }, choisi = dessus.flatMap { d in b.cases.min { abs($0.le.timeIntervalSince(d)) < abs($1.le.timeIntervalSince(d)) } }
        return VStack(alignment: .leading, spacing: 10) {
            Text(montre == .tokens ? periode == .jour ? L("Tokens par heure") : L("Tokens par jour") : periode == .jour ? L("Coût par heure") : L("Coût par jour")).font(.headline)
            Chart {
                ForEach(vus, id: \.self) { f in courbe(f, b.cases) }
                if let x = choisi { trait(x, vus) }
            }
            .chartXSelection(value: $dessus)
            .chartXAxis { AxisMarks(values: [b.cases.first!.le, b.cases[b.cases.count / 2].le, b.cases.last!.le]) { v in AxisValueLabel(anchor: v.index == 0 ? .topLeading : v.index == 2 ? .topTrailing : .top) { if let d = v.as(Date.self) { Text(court(d)).foregroundStyle(Palette.doux) } } } }
            .chartYAxis { AxisMarks(position: .leading, values: .automatic(desiredCount: 4)) { v in AxisGridLine().foregroundStyle(Palette.trait); AxisValueLabel { if let n = v.as(Double.self) { Text(montre == .tokens ? Chiffres.nombre(Int(n)) : Chiffres.argent(n)).foregroundStyle(Palette.doux) } } } }
            .frame(height: 220).accessibilityLabel(L("Le détail est dans Répartition, Jour."))
        }
        .frame(maxWidth: .infinity)
    }
    /// La courbe d'un fournisseur. Coupée en morceaux : d'un seul tenant, Xcode renonce à la vérifier.
    @ChartContentBuilder private func courbe(_ f: String, _ cases: [BilanUsage.Case]) -> some ChartContent {
        let t = Self.teinte(f)
        ForEach(cases) { x in
            let y: Double = valeur(x.par[f] ?? .init())
            AreaMark(x: .value("", x.le), y: .value("", y), series: .value("", f), stacking: .unstacked).foregroundStyle(t.opacity(0.16)).interpolationMethod(.monotone)
            LineMark(x: .value("", x.le), y: .value("", y), series: .value("", f)).foregroundStyle(t).lineStyle(StrokeStyle(lineWidth: 2)).interpolationMethod(.monotone)
        }
    }
    private func trait(_ x: BilanUsage.Case, _ vus: [String]) -> some ChartContent {
        RuleMark(x: .value("", x.le)).foregroundStyle(Palette.doux.opacity(0.5))
            .annotation(position: .top, overflowResolution: .init(x: .fit(to: .chart), y: .fit(to: .chart))) { bulle(x, vus) }
    }
    private func bulle(_ x: BilanUsage.Case, _ vus: [String]) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(periode == .jour ? court(x.le) : x.le.formatted(.dateTime.weekday().day().month())).foregroundStyle(Palette.doux)
            ForEach(vus, id: \.self) { f in HStack(spacing: 6) { Circle().fill(Self.teinte(f)).frame(width: 7, height: 7); Text(Self.nom(f)); Text(dit(x.par[f] ?? .init(), nil)).bold().monospacedDigit() } }
        }
        .font(.callout).padding(9).background(Palette.carte, in: .rect(cornerRadius: 10, style: .continuous)).shadow(radius: 8)
    }
    private static let sortes = [Color.blue, .teal, .purple, .orange]
    @ViewBuilder private func types(_ b: BilanUsage) -> some View {
        let v = montre == .tokens ? b.parType.map(Double.init) : b.coutType, t = v.reduce(0, +), noms = [L("Nouvelle entrée"), L("Lecture du cache"), L("Écriture du cache"), L("Sortie")]
        if t > 0 { VStack(alignment: .leading, spacing: 12) {
            Text(montre == .tokens ? L("Tokens par type") : L("Coût par type")).font(.headline)
            GeometryReader { g in HStack(spacing: 0) { ForEach(0..<4) { i in Self.sortes[i].frame(width: g.size.width * v[i] / t) } } }.frame(height: 10).clipShape(.capsule).accessibilityHidden(true)
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 190), spacing: 10, alignment: .leading)], alignment: .leading) { ForEach(0..<4) { i in HStack(spacing: 7) { Circle().fill(Self.sortes[i]).frame(width: 8, height: 8); Text(noms[i]); Text(montre == .tokens ? Chiffres.nombre(b.parType[i]) : Chiffres.argent(b.coutType[i])).bold().monospacedDigit() } } }
        }.padding(16).frame(maxWidth: .infinity, alignment: .leading).cadre() }
    }
    private func repartition(_ b: BilanUsage) -> some View {
        let ici = Set(c.ias.filter(\.surCeMac).map(\.id))
        let l: [(id: String, nom: String, f: String?, x: BilanUsage.Somme)] = parJour ? b.cases.filter { $0.tout.tokens > 0 }.reversed().map { ($0.id, periode == .jour ? court($0.le) : $0.le.formatted(.dateTime.weekday(.wide).day().month(.wide)), nil, $0.tout) } : b.ia.sorted { valeur($0.value) != valeur($1.value) ? valeur($0.value) > valeur($1.value) : $0.value.tokens > $1.value.tokens }.map { ($0.key, nomIA($0.key), BilanUsage.chezQui($0.key, ici: ici), $0.value) }
        return VStack(alignment: .leading, spacing: 12) {
            HStack { Text(L("Répartition")).font(.headline); Spacer(); Picker(L("Répartition"), selection: $parJour) { Text(L("Modèle")).tag(false); Text(periode == .jour ? L("Heure") : L("Jour")).tag(true) }.pickerStyle(.segmented).labelsHidden().fixedSize() }
            Grid(alignment: .trailing, horizontalSpacing: 16, verticalSpacing: 11) {
                GridRow { Text(parJour ? periode == .jour ? L("Heure") : L("Jour") : L("Modèle")).gridColumnAlignment(.leading).frame(maxWidth: .infinity, alignment: .leading); Text(L("Coût")); Text(L("Part")); Text(L("Tokens")) }.font(.callout).foregroundStyle(Palette.doux)
                ForEach(l, id: \.id) { x in GridRow {
                    VStack(alignment: .leading, spacing: 5) { HStack(spacing: 8) { if let f = x.f { LogoIA(nom: Self.logo(f), cote: 20) }; Text(x.nom).lineLimit(1) }; GeometryReader { g in Capsule().fill(x.f.map(Self.teinte) ?? Palette.accent).frame(width: max(3, g.size.width * part(x.x, b))) }.frame(height: 3).accessibilityHidden(true) }
                    Text(x.f.flatMap(Self.abonnement) != nil ? L("Compris") : x.x.connu ? Chiffres.argent(x.x.dollars) : x.x.dollars > 0 ? Chiffres.argent(x.x.dollars) + " + ?" : L("Prix inconnu")); Text(Self.pour(part(x.x, b))); Text((x.x.estime ? "≈ " : "") + Chiffres.nombre(x.x.tokens))
                }.monospacedDigit() }
            }
        }
        .padding(16).frame(maxWidth: .infinity, alignment: .leading).cadre()
    }
    /// Ce que chaque classeur a utilisé ce mois-ci, du plus gros au plus petit.
    @ViewBuilder private var parClasseur: some View {
        let l = (c.donnees.classeurs ?? []).map { ($0, $0.depense()) }.filter { $0.1.tokens > 0 }.sorted { $0.1.dollars != $1.1.dollars ? $0.1.dollars > $1.1.dollars : $0.1.tokens > $1.1.tokens }
        if !l.isEmpty { VStack(alignment: .leading, spacing: 10) { Text(L("Par classeur, ce mois-ci")).font(.headline); ForEach(l, id: \.0.id) { k, x in HStack { Text(k.nom).lineLimit(1); Spacer(); Text(L("\(Chiffres.nombre(x.tokens)) tokens") + " · " + Chiffres.argent(x.dollars) + (x.flou == true ? " + ?" : "")).monospacedDigit().foregroundStyle(Palette.doux) } } }.padding(16).frame(maxWidth: .infinity, alignment: .leading).cadre() }
    }

    // MARK: Les limites

    @ViewBuilder private var duMois: some View {
        let mois = c.donnees.journal.depense, m = c.donnees.limite, u = m.map { min(1, mois / max($0, 0.01)) } ?? 0, reste = c.aise.reste == true
        VStack(alignment: .leading, spacing: 10) {
            Text(L("Limite du mois") + " · " + L("dans Bob seulement")).font(.headline)
            Text(Chiffres.argent(mois)).font(.wb(size: 30, weight: .bold)).monospacedDigit()
            Text((m.map { L("sur \(Chiffres.argent($0))") } ?? L("Dépenses du mois")) + " · " + L("estimation")).foregroundStyle(Palette.doux)
            if m != nil {
                let p = (reste ? 1 - u : u).formatted(.percent.precision(.fractionLength(0)))
                ProgressView(value: reste ? 1 - u : u).tint(c.reste ? Palette.accent : Palette.rouge)
                Text(u >= 1 ? L("Limite atteinte : les IA branchées sont en pause.") : u >= 0.8 ? L("Vous approchez de votre limite.") : reste ? L("\(p) restants. Retour à zéro le 1er du mois.") : L("\(p) utilisés. Retour à zéro le 1er du mois.")).foregroundStyle(Palette.doux)
            }
            Text(L("Bob s’arrête avant d’envoyer une nouvelle demande quand l’estimation atteint ce montant.")).foregroundStyle(Palette.doux)
            HStack {
                TextField(L("Montant en dollars"), text: $limite).textFieldStyle(.plain).padding(.horizontal, 10).frame(width: 170, height: 34).cadre(Palette.champ, coins: 8).onSubmit(poser)
                Button(L("Enregistrer"), action: poser).buttonStyle(Premier()).disabled(montant == nil)
                if m != nil { Button(L("Retirer la limite")) { c.donnees.limite = nil; limite = "" }.buttonStyle(Second()) }
            }
            Text(L("C’est une estimation faite sur cet appareil. Fixez aussi une limite chez votre fournisseur.")).font(.callout).foregroundStyle(Palette.doux)
        }
        .padding(16).frame(maxWidth: .infinity, alignment: .leading).cadre()
    }
    private var prix: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(L("Prix pour un million de tokens")).font(.headline)
            ForEach(c.ias.filter { $0.api != nil }) { x in HStack { Text(x.nom); Spacer(); Text(Prix.de(x.api!).map { "\(Chiffres.argent($0.envoyes)) / \(Chiffres.argent($0.relus)) / \(Chiffres.argent($0.recus))" } ?? L("Prix inconnu")).monospacedDigit().foregroundStyle(Palette.doux) } }
            Text(L("Envoyés, relus, reçus. Relevé le \(Prix.releve). Les IA installées sont gratuites.")).font(.callout).foregroundStyle(Palette.doux)
        }
        .padding(16).frame(maxWidth: .infinity, alignment: .leading).cadre()
    }
    private var montant: Double? { Double(limite.replacingOccurrences(of: ",", with: ".")).flatMap { $0 > 0 ? $0 : nil } }
    private func poser() { if let montant { c.donnees.limite = (montant * 100).rounded() / 100 } }
    private func chiffre(_ t: String, _ v: String) -> some View { VStack(alignment: .leading, spacing: 4) { Text(t).font(.callout).foregroundStyle(Palette.doux).lineLimit(1); Text(v).font(.title3.bold()).monospacedDigit() }.padding(13).frame(maxWidth: .infinity, alignment: .leading).cadre() }
}

/// Ce que l'IA avait en tête à sa dernière réponse.
struct ContexteVue: View {
    @Environment(Chantier.self) private var c
    let fil: Fil
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(L("Contexte")).font(.headline)
            if let x = fil.contexte {
                let libre = max(0, x.max - x.pris - x.reserve), l = parts(x, libre), p = x.part.formatted(.percent.precision(.fractionLength(0)))
                Text(L("Ce que l’IA avait en tête à sa dernière réponse, environ.")).foregroundStyle(Palette.doux)
                HStack { Text(L("\(p) utilisés")).bold(); Spacer(); Text("\(Chiffres.nombre(x.pris)) / \(Chiffres.nombre(x.max))") }.monospacedDigit()
                GeometryReader { g in HStack(spacing: 0) { ForEach(l, id: \.0) { _, n, k in k.frame(width: g.size.width * Double(n) / Double(max(1, l.reduce(0) { $0 + $1.1 }))) } } }.frame(height: 9).clipShape(.capsule).accessibilityHidden(true)
                ForEach(l, id: \.0) { t, n, k in HStack { Circle().fill(k).frame(width: 8, height: 8); Text(t); Spacer(); Text(Chiffres.nombre(n)).monospacedDigit() } }
                let pris = c.partDans(fil)
                if !pris.isEmpty {
                    Text(L("Votre abonnement")).font(.headline).padding(.top, 4); Text(L("Ce que cette discussion a pris dans vos limites. C’est une estimation.")).font(.callout).foregroundStyle(Palette.doux)
                    ForEach(pris, id: \.0) { x in HStack { Text(x.nom); Spacer(); Text(Self.environ(x.pc)).monospacedDigit() } }
                }
                if fil.messages.count > 3 { Button(L("Résumer la discussion")) { c.compacter(fil.id) }.buttonStyle(Second()).disabled(c.occupe(fil.id)); Text(L("L’IA garde un résumé. Les demandes suivantes coûtent moins.")).font(.callout).foregroundStyle(Palette.doux) }
                Toggle(isOn: Binding { c.aise.resume == true } set: { c.aise.resume = $0 ? true : nil }) { VStack(alignment: .leading, spacing: 2) { Text(L("Résumer toute seule une discussion presque pleine")); Text(L("À 80 % de ce que l’IA peut garder en tête, Bob résume le début avant de répondre. Cela coûte une petite demande de plus.")).font(.callout).foregroundStyle(Palette.doux) } }.toggleStyle(Bascule()).controlSize(.small)
            } else { Text(L("Posez d’abord une question.")).foregroundStyle(Palette.doux) }
        }
        .font(.wb(size: 13)).padding(16).environment(\.surVerre, true).frame(width: 330).foregroundStyle(Palette.encre).preferredColorScheme(Palette.schema)
    }
    private static func environ(_ p: Double) -> String { if p < 1 { let un = "1 %"; return L("moins de \(un)") }; let n = "\(Int(p.rounded())) %"; return L("environ \(n)") }
    /// Un abonnement ne dit pas la part de ses consignes : elles comptent avec les fichiers.
    private func parts(_ x: Fil.Contexte, _ libre: Int) -> [(String, Int, Color)] {
        var l: [(String, Int, Color)] = [(L("Discussion et demande"), x.discussion, Palette.accent), (x.outil == nil ? L("Fichiers et outils") : L("Fichiers, outils et instructions"), x.fichiers, Palette.vert)]
        if x.outil == nil { l.append((L("Instructions de Bob"), x.consignes, Palette.sens(.orange))); l.append((L("Place gardée pour la réponse"), x.reserve, Palette.doux)) }
        l.append((L("Libre"), libre, Palette.survol)); return l
    }
}
struct CompteVue: View {
    let nom: String, k: MessageCode.Compte
    var body: some View {
        VStack(alignment: .leading, spacing: 9) {
            Text(L("Cette réponse")).font(.headline)
            rang(L("IA"), nom); rang(L("Tokens envoyés"), (k.u.i + k.u.w).formatted()); if k.u.c > 0 { rang(L("Tokens relus, moins chers"), k.u.c.formatted()) }; rang(L("Tokens reçus"), k.u.o.formatted())
            rang(L("Coût estimé"), k.dollars.map { $0 == 0 ? L("Gratuit") : Chiffres.argent($0) } ?? L("Prix inconnu"))
            if k.estime { Text(L("Cette IA ne donne pas ses chiffres : ils sont estimés d’après la longueur du texte.")).font(.callout).foregroundStyle(Palette.doux) }
        }
        .font(.wb(size: 13)).padding(16).frame(width: 300).foregroundStyle(Palette.encre).preferredColorScheme(Palette.schema)
    }
    private func rang(_ t: String, _ v: String) -> some View { HStack { Text(t).foregroundStyle(Palette.doux); Spacer(); Text(v).monospacedDigit() } }
}
#endif
