#if os(macOS)
import Atelier
import SwiftUI

/// Tokens et dépenses, sans rien cacher.
struct Utilisation: View {
    @Environment(Chantier.self) private var c
    @State private var limite = ""

    var body: some View {
        @Bindable var c = c
        let t = c.journalTotal.total(c.periode)
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                HStack { Text(L("Utilisation")).font(.title.bold()); Spacer(); Picker("", selection: $c.periode) { Text(L("Jour")).tag(Journal.Periode.jour); Text(L("Semaine")).tag(Journal.Periode.semaine); Text(L("Mois")).tag(Journal.Periode.mois) }.pickerStyle(.segmented).labelsHidden().fixedSize() }
                AbonnementsVue()
                HorsDeBobVue()
                HStack(spacing: 10) {
                    chiffre(L("Dépense estimée"), (t.tout.connu ? "" : "≥ ") + Chiffres.argent(t.tout.dollars)); chiffre(L("Tokens envoyés"), Chiffres.nombre(t.tout.u.i + t.tout.u.w))
                    chiffre(L("Tokens relus"), Chiffres.nombre(t.tout.u.c)); chiffre(L("Tokens reçus"), Chiffres.nombre(t.tout.u.o))
                }.repere(.usage)
                VStack(spacing: 0) {
                    if t.ia.isEmpty { Text(L("Rien pour l’instant.")).foregroundStyle(Palette.doux).padding(16) }
                    ForEach(t.ia, id: \.id) { id, l in
                        let nom = c.ias.first { ($0.api.map(Prix.sansDate) ?? $0.id) == id }?.nom ?? Modele.trouver(id)?.nom ?? Abonnement.allCases.first { id.hasPrefix("cli-\($0.rawValue)~") }.map { let m = id.dropFirst("cli-\($0.rawValue)~".count); return m.isEmpty ? $0.nom : "\($0.nom) · \(m)" } ?? id
                        HStack(spacing: 11) {
                            LogoIA(nom: nom)
                            VStack(alignment: .leading, spacing: 2) { Text(nom).bold(); Text(L("\(Chiffres.nombre(l.u.i + l.u.w)) envoyés, \(Chiffres.nombre(l.u.c)) relus, \(Chiffres.nombre(l.u.o)) reçus") + (l.estime ? " · " + L("estimé") : "")).font(.callout).foregroundStyle(Palette.doux) }
                            Spacer()
                            Text(id.hasPrefix("cli-") ? L("Compris") : !l.connu ? L("Prix inconnu") : l.dollars == 0 ? L("Gratuit") : Chiffres.argent(l.dollars)).monospacedDigit()
                        }
                        .padding(12)
                        if id != t.ia.last?.id { Trait() }
                    }
                }
                .frame(maxWidth: .infinity).cadre()
                VStack(alignment: .leading, spacing: 10) {
                    Text(L("Limite du mois") + " · " + L("dans Bob seulement")).font(.headline)
                    if let m = c.donnees.limite { ProgressView(value: c.aise.reste == true ? max(0, 1 - c.donnees.journal.depense / max(m, 0.01)) : min(1, c.donnees.journal.depense / max(m, 0.01))) { Text("\(Chiffres.argent(c.donnees.journal.depense)) / \(Chiffres.argent(m))").monospacedDigit() }.tint(c.reste ? Palette.accent : Palette.rouge) }
                    Text(L("Bob s’arrête avant d’envoyer une nouvelle demande quand l’estimation atteint ce montant.")).foregroundStyle(Palette.doux)
                    HStack {
                        TextField(L("Montant en dollars"), text: $limite).textFieldStyle(.plain).padding(.horizontal, 10).frame(width: 170, height: 34).cadre(Palette.champ, coins: 8).onSubmit(poser)
                        Button(L("Enregistrer"), action: poser).buttonStyle(Premier()).disabled(montant == nil)
                        if c.donnees.limite != nil { Button(L("Retirer la limite")) { c.donnees.limite = nil; limite = "" }.buttonStyle(Second()) }
                    }
                    Text(L("C’est une estimation faite sur cet appareil. Fixez aussi une limite chez votre fournisseur.")).font(.callout).foregroundStyle(Palette.doux)
                }
                .padding(16).frame(maxWidth: .infinity, alignment: .leading).cadre()
                ComptesVue()
                VStack(alignment: .leading, spacing: 8) {
                    Text(L("Prix pour un million de tokens")).font(.headline)
                    ForEach(c.ias.filter { $0.api != nil }) { x in HStack { Text(x.nom); Spacer(); Text(Prix.de(x.api!).map { "\(Chiffres.argent($0.envoyes)) / \(Chiffres.argent($0.relus)) / \(Chiffres.argent($0.recus))" } ?? L("Prix inconnu")).monospacedDigit().foregroundStyle(Palette.doux) } }
                    Text(L("Envoyés, relus, reçus. Relevé le \(Prix.releve). Les IA installées sont gratuites.")).font(.callout).foregroundStyle(Palette.doux)
                }
                .padding(16).frame(maxWidth: .infinity, alignment: .leading).cadre()
            }
            .frame(maxWidth: 760).padding(28).frame(maxWidth: .infinity)
        }
        .onAppear { limite = c.donnees.limite.map { $0.formatted(.number.grouping(.never)) } ?? "" }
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
                if fil.messages.count > 3 { Button(L("Résumer la discussion")) { c.compacter(fil.id) }.buttonStyle(Second()).disabled(c.occupe(fil.id)); Text(L("L’IA garde un résumé. Les demandes suivantes coûtent moins.")).font(.callout).foregroundStyle(Palette.doux) }
                Toggle(isOn: Binding { c.aise.resume == true } set: { c.aise.resume = $0 ? true : nil }) { VStack(alignment: .leading, spacing: 2) { Text(L("Résumer toute seule une discussion presque pleine")); Text(L("À 80 % de ce que l’IA peut garder en tête, Bob résume le début avant de répondre. Cela coûte une petite demande de plus.")).font(.callout).foregroundStyle(Palette.doux) } }.toggleStyle(.switch).controlSize(.small)
            } else { Text(L("Posez d’abord une question.")).foregroundStyle(Palette.doux) }
        }
        .font(.wb(size: 13)).padding(16).environment(\.surVerre, true).frame(width: 330).foregroundStyle(Palette.encre).preferredColorScheme(Palette.schema)
    }
    /// Un abonnement ne dit pas la part de ses consignes : elles comptent avec les fichiers.
    private func parts(_ x: Fil.Contexte, _ libre: Int) -> [(String, Int, Color)] {
        var l: [(String, Int, Color)] = [(L("Discussion et demande"), x.discussion, Palette.accent), (x.outil == nil ? L("Fichiers et outils") : L("Fichiers, outils et instructions"), x.fichiers, Palette.vert)]
        if x.outil == nil { l.append((L("Instructions de Bob"), x.consignes, Color.orange)); l.append((L("Place gardée pour la réponse"), x.reserve, Palette.doux)) }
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
