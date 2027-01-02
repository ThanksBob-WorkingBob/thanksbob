#if os(macOS)
import Atelier
import Foundation
import Observation
import SwiftUI

// L'utilisation totale, même hors de Bob : les limites des abonnements, les journaux de Claude Code et de Codex, les comptes entiers. Même travail que docs/js/dehors.js.

/// Ce que les fournisseurs disent eux-mêmes, relu au plus toutes les cinq minutes.
@MainActor @Observable final class Dehors {
    struct Credit { var jour = 0.0, mois = 0.0, reste: Double? }
    struct Solde: Hashable { var n: Double, d: String }
    var en = false
    var lu = false
    var limites: [Abonnement: Limites] = [:]
    var comptes: [Usage.Compte: ReleveCompte] = [:]
    var pannes: [Usage.Compte: String] = [:]
    var credit: Credit?
    var soldes: [Solde] = []
    @ObservationIgnored var le = Date.distantPast
    @ObservationIgnored var sig = ""
    @ObservationIgnored var encore = false
    /// Pour les essais : de quoi répondre sans Internet.
    @ObservationIgnored var aller: GitHub.Envoi = ClientForge.internet
}
extension Chantier {
    var relies: [Abonnement] { abonnements.filter { $0.connecte != false && sertAbo($0.outil) }.map(\.outil) }
    private func cleReleve(_ o: Abonnement) -> String { o.rawValue + "|" + (aise.outils?[o.rawValue]?.dossier ?? "") }
    static func cleCompte(_ f: Usage.Compte) -> String { "compte-" + f.rawValue }

    /// Le journal de Bob, complété par tout ce qui est connu d'ailleurs, sans compter deux fois.
    var journalTotal: Journal {
        var j = donnees.journal; let non = aise.sansusage ?? []
        if donnees.lectureUsage == true { for o in relies where !non.contains(o.rawValue) { if let r = donnees.releves?[cleReleve(o)] { let f = "cli-" + o.rawValue; j = j.avec(f, r.mapValues { l in Dictionary(uniqueKeysWithValues: l.map { (f + "~" + $0.key, $0.value) }) }) } } }
        for (f, r) in dehors.comptes { j = j.avec(f.rawValue, r.jours) }
        return j
    }
    func releverDehors(force: Bool = false) async {
        let r = await reglagesOutils(), noms = [Fournisseur.openrouter.rawValue, Fournisseur.deepseek.rawValue] + Usage.Compte.allCases.map(Self.cleCompte)
        let cles = await Trousseau.aCote { noms.reduce(into: [String: String]()) { $0[$1] = Trousseau.lire($1) } }
        let d = dehors, l = relies, sig = l.map(cleReleve).joined(separator: " ") + (cles[Fournisseur.openrouter.rawValue] == nil ? "" : " o") + (cles[Fournisseur.deepseek.rawValue] == nil ? "" : " d")
        // Un relevé déjà parti finit d'abord ; ce qui a changé entre-temps se redemande après.
        if d.en { if force || sig != d.sig { d.encore = true }; return }
        guard force || sig != d.sig || Date().timeIntervalSince(d.le) > 300 else { return }
        // Un compte relié, retiré ou changé : les chiffres d'avant ne disent plus tout.
        if sig != d.sig { d.limites = [:] }; d.sig = sig; d.en = true; var t: [Task<Void, Never>] = []
        for o in l {
            t.append(Task { if let x: [Limites] = try? await Liaison.commune.faire(.limites(o, r[o.rawValue])), let y = x.first { d.limites[o] = y } })
            if donnees.lectureUsage == true { let k = cleReleve(o); t.append(Task { if let x: Releve = try? await Liaison.commune.faire(.journaux(o, r[o.rawValue])) { let y = Usage.cumuler(donnees.releves?[k], x); if y != donnees.releves?[k] { donnees.releves = (donnees.releves ?? [:]).merging([k: y]) { $1 } } } }) }
        }
        for f in Usage.Compte.allCases { if let cle = cles[Self.cleCompte(f)] { t.append(Task { do { d.comptes[f] = try await f.releve(cle, d.aller); d.pannes[f] = nil } catch { d.pannes[f] = Self.motifCompte(error) } }) } }
        if let cle = cles[Fournisseur.openrouter.rawValue] {
            t.append(Task { if let x = await Self.demandeCle("https://openrouter.ai/api/v1/key", cle, d.aller)?["data"] { d.credit = .init(jour: Self.montant(x["usage_daily"]) ?? 0, mois: Self.montant(x["usage_monthly"]) ?? 0, reste: Self.montant(x["limit_remaining"])) } })
        } else { d.credit = nil }
        if let cle = cles[Fournisseur.deepseek.rawValue] {
            t.append(Task { if let x = await Self.demandeCle("https://api.deepseek.com/user/balance", cle, d.aller)?["balance_infos"]?.array { d.soldes = x.map { .init(n: Self.montant($0["total_balance"]) ?? 0, d: $0["currency"]?.string ?? "USD") } } })
        } else { d.soldes = [] }
        for x in t { await x.value }
        d.le = Date(); d.en = false; d.lu = true
        if d.encore { d.encore = false; await releverDehors(force: true) }
    }
    /// Ce qu'une discussion a pris dans les limites de son abonnement : une estimation, d'après ses réponses et tout ce qui est connu de la même période. Rien si ce n'est pas sûr.
    func partDans(_ f: Fil) -> [(nom: String, pc: Double)] {
        var de: [String: Abonnement] = [:]; for x in ias { if let o = x.abo { de[x.nom] = o } }
        guard let o = f.messages.last(where: { !$0.deMoi && $0.compte != nil })?.modele.flatMap({ de[$0] }) else { return [] }
        func pese(_ f: Fil, _ d: Date) -> Double {
            var n = 0.0; for m in f.messages where !m.deMoi { if let q = m.quand, q >= d, let u = m.compte?.u, let i = m.modele, de[i] == o { n += Usage.pese(u) } }; return n
        }
        var r: [(nom: String, pc: Double)] = []
        for l in dehors.limites[o]?.l ?? [] {
            guard let d = Usage.debut(l) else { continue }
            let heures = l.minutes <= 1440, debut = heures ? Journal.heure(d) : Journal.jour(d); var autres = 0.0, bob = 0.0
            // Ce que l'outil a fait hors de Bob, si la personne a permis de le lire.
            if donnees.lectureUsage == true { for (k, x) in donnees.releves?[cleReleve(o)] ?? [:] where (k.count > 10) == heures && k >= debut { for y in x.values { autres += Usage.pese(y.u) } } }
            for x in donnees.fils { bob += pese(x, d) }
            if let p = Usage.part(l, moi: pese(f, d), tout: max(bob, autres)) { r.append((AbonnementsVue.duree(l.minutes), p)) }
        }
        return r
    }
    private static func montant(_ x: J?) -> Double? { switch x { case .nombre(let t)?, .texte(let t)?: Double(t); default: nil } }
    private static func demandeCle(_ u: String, _ cle: String, _ aller: GitHub.Envoi) async -> J? {
        var q = URLRequest(url: URL(string: u)!, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 15); q.setValue("Bearer " + cle, forHTTPHeaderField: "Authorization")
        guard let (n, d) = try? await aller(q), n == 200 else { return nil }; return J.lire(String(decoding: d, as: UTF8.self))
    }
    static func motifCompte(_ e: Error) -> String { (e as? Atelier.Panne)?.code == "comptecle" ? L("Le fournisseur refuse cette clé d’administration.") : L("Le fournisseur ne donne pas ces chiffres pour l’instant.") }
    /// Compter aussi ce que Claude Code et Codex font hors de Bob : la personne le permet d'abord.
    func compterReste() {
        demander(L("Compter toute votre utilisation de Claude Code et de Codex ?"), L("Working Bob lit les nombres de tokens dans leurs journaux, sur cet ordinateur, même pour ce que vous faites hors de Working Bob. Vos messages ne sont ni gardés ni envoyés."), oui: L("Compter")) { oui in
            guard oui else { return }; self.donnees.lectureUsage = true; Task { await self.releverDehors(force: true) }
        }
    }
    func neplusCompter() { donnees.lectureUsage = nil; donnees.releves = nil }
    /// Un compte entier : la clé est essayée, puis gardée dans le trousseau.
    func relierCompte(_ f: Usage.Compte, _ cle: String) async -> String? {
        guard f.forme(cle) else { return L("Ce n’est pas une clé d’administration. Chez Anthropic, elle commence par sk-ant-admin ; chez OpenAI, par sk-admin.") }
        do { dehors.comptes[f] = try await f.releve(cle, dehors.aller) } catch { return Self.motifCompte(error) }
        dehors.pannes[f] = nil; Trousseau.poser(Self.cleCompte(f), cle); annonce = L("\(f.nom) est relié"); return nil
    }
    func oublierCompte(_ f: Usage.Compte) { Trousseau.poser(Self.cleCompte(f), nil); dehors.comptes[f] = nil; dehors.pannes[f] = nil }
}

/// Les limites des abonnements et les crédits, tous appareils confondus.
struct AbonnementsVue: View {
    @Environment(Chantier.self) private var c
    var body: some View {
        let d = c.dehors
        LazyVGrid(columns: [GridItem(.adaptive(minimum: 290), spacing: 10, alignment: .top)], alignment: .leading, spacing: 10) {
            ForEach(c.relies) { o in
                let x = d.limites[o]
                carte(o.chez, (x?.plan).map { $0.prefix(1).uppercased() + $0.dropFirst() } ?? "") {
                    if let x { ForEach(Array(x.l.enumerated()), id: \.offset) { _, y in jauge(y) } } else {
                        Text(d.en || !d.lu ? L("Je demande à \(o.chez)…") : L("\(o.chez) ne donne pas ses limites ici.")).foregroundStyle(Palette.doux)
                        Link(L("Voir sur son site"), destination: URL(string: o == .claude ? "https://claude.ai/settings/usage" : "https://chatgpt.com/codex/settings/usage")!).foregroundStyle(Palette.accent)
                    }
                }
            }
            if let x = d.credit { carte("OpenRouter", L("Toute la clé")) { rang(L("Aujourd’hui"), Chiffres.argent(x.jour)); rang(L("Ce mois-ci"), Chiffres.argent(x.mois)); if let r = x.reste { rang(L("Reste"), Chiffres.argent(r)) } } }
            if !d.soldes.isEmpty { carte("DeepSeek", L("Tout le compte")) { ForEach(d.soldes, id: \.self) { rang(L("Solde"), $0.n.formatted(.currency(code: $0.d))) } } }
            ForEach(Usage.Compte.allCases) { f in if let x = d.comptes[f] { carte(f.nom, L("Tout le compte")) { rang(L("Facturé ce mois-ci"), Chiffres.argent(x.mois)) } } }
        }
        .task(id: c.relies) { await c.releverDehors() }
    }
    private func carte<V: View>(_ nom: String, _ petit: String, @ViewBuilder _ v: () -> V) -> some View {
        VStack(alignment: .leading, spacing: 9) { HStack(spacing: 9) { LogoIA(nom: nom); Text(nom).font(.headline); Spacer(); Text(petit).font(.callout).foregroundStyle(Palette.doux) }; v() }
            .padding(14).frame(maxWidth: .infinity, alignment: .topLeading).cadre()
    }
    private func rang(_ t: String, _ v: String) -> some View { HStack { Text(t); Spacer(); Text(v).monospacedDigit().bold() } }
    private func jauge(_ y: Limites.Une) -> some View {
        let passe = y.fin.map { $0 < Date() } ?? false, u = passe ? 0 : max(0, y.pc) / 100, v = c.aise.reste == true ? max(0, 1 - u) : u, p = v.formatted(.percent.precision(.fractionLength(0)))
        return VStack(alignment: .leading, spacing: 4) {
            HStack { Text(Self.duree(y.minutes) + (y.nom.isEmpty ? "" : " · " + y.nom)); Spacer(); Text(c.aise.reste == true ? L("\(p) restants") : L("\(p) utilisés")).monospacedDigit().bold() }
            ProgressView(value: min(1, v)).tint(u >= 0.9 ? Palette.rouge : Palette.accent)
            if let f = y.fin, !passe { Text(Self.quand(f)).font(.callout).foregroundStyle(Palette.doux) }
        }
    }
    static func duree(_ m: Int) -> String {
        guard m > 0 else { return L("Limite") }; if m % 1440 != 0 { return L("\((m + 30) / 60) heures") }
        let j = m / 1440; return j == 7 ? L("Semaine") : 28...31 ~= j ? L("Mois") : L("\(j) jours")
    }
    static func quand(_ d: Date) -> String { let h = Heures.heure(d); return d.timeIntervalSinceNow < 86400 ? L("Remise à zéro à \(h)") : L("Remise à zéro \(d.formatted(.dateTime.weekday(.wide).day())) à \(h)") }
}
/// D'où viennent les chiffres, et ce qu'il reste à autoriser.
struct HorsDeBobVue: View {
    @Environment(Chantier.self) private var c
    var body: some View {
        let l = c.relies.map(\.nom).formatted(.list(type: .and))
        if !c.relies.isEmpty {
            HStack(alignment: .firstTextBaseline, spacing: 14) {
                if c.donnees.lectureUsage == true {
                    Text(L("Compté : tout ce que \(l) fait sur cet ordinateur, même hors de Bob. Les pourcentages comptent aussi le site, le téléphone et vos autres ordinateurs.")).foregroundStyle(Palette.doux); Spacer(minLength: 0)
                    Button(L("Ne plus compter le reste")) { c.neplusCompter() }.buttonStyle(.plain).foregroundStyle(Palette.accent)
                } else {
                    Text(L("Les tokens ci-dessous viennent de Bob seulement. Working Bob peut aussi compter ce que \(l) fait en dehors.")); Spacer(minLength: 0)
                    Button(L("Compter aussi le reste")) { c.compterReste() }.buttonStyle(Premier())
                }
            }
            .fixedSize(horizontal: false, vertical: true)
        }
    }
}
struct ComptesVue: View {
    @Environment(Chantier.self) private var c
    @State private var ouvert: Usage.Compte?
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(L("Compter un compte entier")).font(.headline)
            ForEach(Usage.Compte.allCases) { f in
                let la = c.dehors.comptes[f] != nil || c.dehors.pannes[f] != nil
                HStack { VStack(alignment: .leading, spacing: 2) { Text(f.nom).bold(); Text(c.dehors.pannes[f] ?? (la ? L("Relié : tout est compté") : L("Avec une clé d’administration"))).font(.callout).foregroundStyle(Palette.doux) }; Spacer(); Button(la ? L("Modifier") : L("Relier")) { ouvert = f }.buttonStyle(Second()) }
            }
            Text(L("Google, Mistral, xAI et Groq ne donnent pas leurs chiffres aux applications : pour eux, seul ce qui passe par Bob est compté.")).font(.callout).foregroundStyle(Palette.doux)
        }
        .padding(16).frame(maxWidth: .infinity, alignment: .leading).cadre().sheet(item: $ouvert) { CompteCle(f: $0) }
    }
}
private struct CompteCle: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    let f: Usage.Compte
    @State private var cle = ""
    @State private var panne: String?
    @State private var attend = false
    var body: some View {
        Feuille(L("Compte \(f.nom) entier"), large: 460) {
            Text(L("Pour compter tout ce que vos clés \(f.nom) consomment, même dans d’autres applications, \(f.nom) demande une clé d’administration."))
            Text(L("Cette clé peut gérer votre compte. Working Bob s’en sert seulement pour lire les chiffres d’utilisation. Elle reste sur cet ordinateur, chiffrée.")).foregroundStyle(Palette.doux)
            if f == .anthropic { Text(L("Anthropic la réserve aux comptes qui ont créé une organisation.")).foregroundStyle(Palette.doux) }
            Link(L("Créer la clé chez \(f.nom)"), destination: f.page).foregroundStyle(Palette.accent)
            SecureField(L("Collez votre clé"), text: $cle).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 38).cadre(Palette.champ).onSubmit(relier)
            if let panne { Text(panne).foregroundStyle(Palette.rouge) }
            if c.dehors.comptes[f] != nil || c.dehors.pannes[f] != nil { Button(L("Ne plus compter ce compte")) { c.oublierCompte(f); fermer() }.buttonStyle(.plain).foregroundStyle(Palette.rouge) }
        } bas: {
            Button(L("Fermer")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            Button(attend ? L("Connexion…") : L("Relier"), action: relier).buttonStyle(Premier()).disabled(attend || cle.isEmpty)
        }
    }
    private func relier() { attend = true; panne = nil; Task { panne = await c.relierCompte(f, cle.trimmingCharacters(in: .whitespacesAndNewlines)); attend = false; if panne == nil { fermer() } } }
}
#endif
