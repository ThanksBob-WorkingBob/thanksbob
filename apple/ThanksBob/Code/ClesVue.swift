#if os(macOS)
import AppKit
import Atelier
import SwiftUI

// Les clés que la personne voit : celles d'un dépôt dans « Environnement », la page « Clés » des réglages, la carte d'une IA qui en demande une, celles trouvées dans un fichier .env, et celle collée par erreur dans un message. Une clé enregistrée ne s'affiche jamais.

private func quand(_ d: Date) -> String {
    let k = Calendar.current, j = k.dateComponents([.day], from: k.startOfDay(for: d), to: k.startOfDay(for: Date())).day ?? 0
    return j <= 0 ? L("Aujourd’hui") : j == 1 ? L("Hier") : j < 30 ? L("Il y a \(String(j)) jours") : d.formatted(date: .long, time: .omitted)
}
private extension Coffre.Cle {
    var adresses: String { f.h.map { Cles.hote($0) }.joined(separator: ", ") }
    var nom: String { f.n.isEmpty ? v : f.n }
}

/// Le cadenas vert : pour les clés que l'ordinateur garde pour lui, jamais pour celles qu'un programme reçoit.
private struct Cadenas: View {
    var body: some View {
        HStack(alignment: .top, spacing: 10) {
            Image(systemName: "lock.fill").foregroundStyle(Palette.vert).accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) { Text(L("Chiffrées sur cet ordinateur")).fontWeight(.semibold); Text(L("L’IA ne lit pas vos clés et n’a pas le droit de les lire.")).font(.callout).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true) }
            Spacer(minLength: 0)
        }
        .padding(12).cadre(Palette.vert.opacity(0.2), coins: 12)
    }
}
private struct NoteProgramme: View { var body: some View { Text(L("Un programme que vous acceptez reçoit la vraie clé : il peut la lire, la garder ou l’envoyer.")).font(.callout).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true) } }

/// Les clés du dépôt ouvert, dans « Environnement ».
struct SectionCles: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    let l: LieuCles
    @State private var deplie = ""
    /// Une feuille ne s'ouvre pas au-dessus d'un menu encore là : il se ferme d'abord.
    private func ouvrir(_ x: ClesMac.Ouverte) { let k = c.cles; fermer(); Task { try? await Task.sleep(for: .milliseconds(250)); k.ouverte = x } }
    private func ligne(_ k: Coffre.Cle) -> some View {
        let partout = k.genre == "partout" ? " · " + L("Partout") : ""
        return VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 10) {
                LogoService(i: k.f.i, n: k.nom, cote: 28)
                VStack(alignment: .leading, spacing: 1) {
                    Text(k.nom).fontWeight(.semibold).lineLimit(1)
                    if k.nom != k.v { Text(k.v).font(.wb(size: 11, design: .monospaced)).foregroundStyle(Palette.doux).lineLimit(1) }
                    Text((k.f.donnee ? L("Donnée au programme, avec votre accord") : L("Ne part que vers \(k.adresses)")) + partout).font(.callout).foregroundStyle(k.f.donnee ? SigneVue.teinte("orange") : Palette.doux).fixedSize(horizontal: false, vertical: true)
                }
                Spacer(minLength: 0); Bouton("ellipsis", L("Options de \(k.nom)"), actif: deplie == k.place) { deplie = deplie == k.place ? "" : k.place }
            }
            if deplie == k.place { HStack { Button(L("Remplacer")) { ouvrir(.remplacer(k)) }.buttonStyle(Second()); Button(L("Supprimer")) { ouvrir(.supprimer(k)) }.buttonStyle(Second()) } }
        }
    }
    var body: some View {
        let toutes = c.cles.cles(l), http = toutes.filter { !$0.f.donnee }, prog = toutes.filter { $0.f.donnee }, ici = c.cles.ici(l)
        VStack(alignment: .leading, spacing: 12) {
            Trait()
            HStack { Text(l.fil ? L("Clés de cette discussion") : L("Clés du dépôt \(l.nom)")).font(.headline).lineLimit(2).accessibilityAddTraits(.isHeader); Spacer(minLength: 8); Button(L("Ajouter")) { ouvrir(.ajouter(l)) }.buttonStyle(Second()) }
            if !http.isEmpty || prog.isEmpty { Cadenas() }
            if !toutes.isEmpty {
                ScrollView {
                    VStack(alignment: .leading, spacing: 12) {
                        ForEach(http) { k in ligne(k) }
                        if !prog.isEmpty { Text(L("Données à un programme")).fontWeight(.semibold); ForEach(prog) { k in ligne(k) }; NoteProgramme() }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .frame(maxHeight: 260).fixedSize(horizontal: false, vertical: true)
            }
            Text(l.fil ? L("Cette discussion n’a pas de dépôt : ses clés ne servent qu’ici.") : L("Toutes les discussions et tous les worktrees de ce dépôt s’en servent. Rien d’autre à régler.")).font(.callout).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true)
            if !l.fil { Toggle(isOn: Binding { ici } set: { c.cles.ici(l, $0) }) { VStack(alignment: .leading, spacing: 1) { Text(L("Cet ordinateur")); Text(ici ? L("Allumé au départ") : L("Éteint : Bob ne se sert d’aucune clé ici")).font(.callout).foregroundStyle(Palette.doux) } }.toggleStyle(Bascule()).controlSize(.small) }
        }
    }
}

/// La page « Clés » des réglages : toutes celles de ce Mac, où qu'elles servent.
struct ClesReglages: View {
    @Environment(Chantier.self) private var c
    private func ou(_ k: Coffre.Cle) -> String {
        switch k.genre {
        case "partout": return L("Partout")
        case "depot": return L("Dépôt \(k.f.d)")
        case "fil": return L("Une discussion")
        case "cli": return L("Outil de votre abonnement")
        default: let i = k.place.split(separator: "/"); return c.serveurs.liste.first { i.count > 1 && $0.id.uuidString == String(i[1]) }?.nom ?? L("Serveur MCP")
        }
    }
    private func ligne(_ k: Coffre.Cle) -> some View {
        HStack(spacing: 12) {
            LogoService(i: k.f.i, n: k.nom)
            VStack(alignment: .leading, spacing: 1) {
                HStack(spacing: 6) { Text(k.nom).fontWeight(.semibold).lineLimit(1); if k.nom != k.v { Text(k.v).font(.wb(size: 11.5, design: .monospaced)).foregroundStyle(Palette.doux).lineLimit(1) } }
                Text((k.f.donnee ? L("Donnée au programme") : k.adresses) + " · " + ou(k)).font(.callout).foregroundStyle(k.f.donnee ? SigneVue.teinte("orange") : Palette.doux).lineLimit(2)
            }
            Spacer(minLength: 8); Text(quand(k.f.le)).font(.callout).foregroundStyle(Palette.doux)
            Button(L("Remplacer")) { c.cles.ouverte = .remplacer(k) }.buttonStyle(Second()).accessibilityLabel(L("Remplacer la clé \(k.nom)")); Button(L("Supprimer")) { c.cles.ouverte = .supprimer(k) }.buttonStyle(Second()).accessibilityLabel(L("Supprimer la clé \(k.nom)"))
        }
        .padding(.vertical, 5)
    }
    /// Une clé donnée ailleurs se gère là où elle a été donnée.
    private func gere(_ i: String, _ n: String, _ ou: String, _ f: @escaping () -> Void) -> some View {
        HStack(spacing: 12) { LogoService(i: i, n: n); VStack(alignment: .leading, spacing: 1) { Text(n).fontWeight(.semibold); Text(ou).font(.callout).foregroundStyle(Palette.doux) }; Spacer(minLength: 8); Button(L("Gérer")) { f() }.buttonStyle(Second()).accessibilityLabel(L("Gérer la clé \(n)")) }.padding(.vertical, 5)
    }
    var body: some View {
        let l = c.cles.liste().sorted { $0.f.le > $1.f.le }, http = l.filter { !$0.f.donnee }, prog = l.filter { $0.f.donnee }
        let ias = Fournisseur.allCases.filter { !(c.donnees.ouvertes[$0.rawValue] ?? []).isEmpty }, rien = http.isEmpty && ias.isEmpty && !c.github.relie && c.donnees.serveur == nil
        ScrollView {
            VStack(alignment: .leading, spacing: 10) {
                HStack { Text(L("Clés")).font(.wb(size: 20, weight: .semibold)).accessibilityAddTraits(.isHeader); Spacer(); Button(L("Ajouter")) { c.cles.ouverte = .ajouter(nil) }.buttonStyle(Premier()) }
                if !rien || prog.isEmpty { Cadenas() }
                if rien { Text(L("Aucune clé pour l’instant.")).foregroundStyle(Palette.doux) }
                ForEach(http) { k in ligne(k) }
                ForEach(ias, id: \.rawValue) { f in gere(f.rawValue, f.nom, L("IA et voix")) { c.relier = f } }
                if c.github.relie { gere("github", "GitHub", L("Pull requests et tickets")) { c.page = .github } }
                if c.donnees.serveur != nil { gere("", L("Serveur d’IA"), c.donnees.serveur?.url ?? "") { c.rubrique = .fournisseurs } }
                if !prog.isEmpty { Text(L("Données à un programme")).font(.headline).padding(.top, 10).accessibilityAddTraits(.isHeader); ForEach(prog) { k in ligne(k) }; NoteProgramme() }
                Text(L("Une clé enregistrée ne se relit pas, même par vous. Elle se remplace ou se supprime.")).foregroundStyle(Palette.doux).padding(.top, 6)
            }
            .frame(maxWidth: 760, alignment: .leading).padding(20).frame(maxWidth: .infinity)
        }
        .onAppear { CoffreMac.demenager() }
    }
}

/// « ElevenLabs demande une clé » : la clé tapée ici va au coffre, jamais dans la discussion.
struct CarteCle: View {
    @Environment(Chantier.self) private var c
    let x: ClesMac.Demande
    @State private var v = ""
    @FocusState private var ecrit: Bool
    private func repondre(_ oui: Bool) { let t = v.trimmingCharacters(in: .whitespacesAndNewlines); if oui, t.isEmpty { ecrit = true; return }; c.cles.repondre(x, oui ? t : nil) }
    var body: some View {
        let d = x.d, prog = d.hote.isEmpty, orange = SigneVue.teinte("orange")
        VStack(alignment: .leading, spacing: 6) {
            VStack(alignment: .leading, spacing: 11) {
                HStack(alignment: .top, spacing: 12) {
                    LogoService(i: d.logo, n: d.service, cote: 36)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(L("\(d.service) demande une clé")).fontWeight(.semibold)
                        if !d.pourquoi.isEmpty { Text(d.pourquoi).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true) }
                        Text(prog ? L("Elle est donnée au programme, avec votre accord à chaque fois.") : L("Elle ne part que vers \(d.hote).")).foregroundStyle(prog ? orange : Palette.doux).fixedSize(horizontal: false, vertical: true)
                    }
                }
                if !d.connu { Text(L("Working Bob ne connaît pas cette adresse. Vérifiez que c’est bien celle du service.")).foregroundStyle(orange).fixedSize(horizontal: false, vertical: true) }
                SecureField(d.deja ? L("Votre nouvelle clé") : L("Votre clé"), text: $v).textFieldStyle(.plain).focused($ecrit).padding(.horizontal, 12).frame(height: 36).background(Palette.touche, in: .rect(cornerRadius: 10, style: .continuous)).onSubmit { repondre(true) }
                Label(prog ? L("Chiffrée sur cet ordinateur. Un programme que vous acceptez pourra la lire.") : L("Chiffrée sur cet ordinateur. L’IA ne la verra pas."), systemImage: "lock.fill").font(.callout).foregroundStyle(prog ? orange : Palette.vert)
                HStack(spacing: 10) { Button(L("Enregistrer")) { repondre(true) }.buttonStyle(Premier()); Button(L("Pas maintenant")) { repondre(false) }.buttonStyle(Second()); if let u = URL(string: d.ou), !d.ou.isEmpty { Link(L("Où la trouver ?"), destination: u).foregroundStyle(Palette.accent) } }
            }
            .padding(14).frame(maxWidth: .infinity, alignment: .leading).verre(18, plein: 0.55).accessibilityElement(children: .contain).accessibilityLabel(L("\(d.service) demande une clé"))
            Text(L("La clé n’entre jamais dans la discussion. Bob reprend dès qu’elle est enregistrée.")).font(.callout).foregroundStyle(Palette.doux)
        }
        .font(.wb(size: 13.5)).id(x.id).onAppear { AccessibilityNotification.Announcement(L("\(d.service) demande une clé")).post() }
    }
}

/// « 3 clés trouvées dans ce dépôt ».
struct CarteEnv: View {
    @Environment(Chantier.self) private var c
    let p: Projet, vu: EnvVu
    var body: some View {
        let l = c.cles.noms(vu), un = l.count == 1
        VStack(alignment: .leading, spacing: 10) {
            Text(un ? L("Une clé trouvée dans ce dépôt") : L("\(String(l.count)) clés trouvées dans ce dépôt")).fontWeight(.semibold)
            Text(un ? L("L’application l’a repérée seule, sans IA. Au coffre, elle sera chiffrée.") : L("L’application les a repérées seule, sans IA. Au coffre, elles seront chiffrées.")).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true)
            Text(l.prefix(12).joined(separator: "   ") + (l.count > 12 ? "   + " + String(l.count - 12) : "")).font(.wb(size: 11.5, design: .monospaced)).fixedSize(horizontal: false, vertical: true)
            HStack(spacing: 10) { Button(L("Mettre au coffre")) { c.cles.ranger(p) }.buttonStyle(Premier()); Button(L("Laisser comme ça")) { c.cles.laisser(p) }.buttonStyle(Second()) }
        }
        .font(.wb(size: 13.5)).padding(14).frame(maxWidth: .infinity, alignment: .leading).verre(18, plein: 0.55).accessibilityElement(children: .contain)
    }
}

/// Un message qui contient une clé : il attend le choix de la personne.
struct Collee: Identifiable { let id = UUID(); let l: [CleVue], inverse: Bool }
struct ColleeVue: View {
    @Environment(\.dismiss) private var fermer
    let x: Collee, ranger: () -> Void, oter: () -> Void, envoyer: () -> Void
    var body: some View {
        var noms: [String] = []; for y in x.l { let n = y.s.n.isEmpty ? L("une clé privée") : y.s.n; if !noms.contains(n) { noms.append(n) } }
        let range = x.l.allSatisfy { !$0.s.v.isEmpty }
        return VStack(alignment: .leading, spacing: 12) {
            Text(x.l.count > 1 ? L("Ce message contient \(String(x.l.count)) clés") : L("Ce message contient une clé")).font(.title3.bold())
            Text(L("Reconnu : \(noms.joined(separator: ", ")). Envoyée ainsi, elle part chez l’IA et reste dans la discussion.")).fixedSize(horizontal: false, vertical: true)
            if range { Text(L("Au coffre, elle est chiffrée, et le message ne garde que son nom.")).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true); Button(L("Mettre au coffre")) { fermer(); ranger() }.buttonStyle(Premier()) }
            Button(L("La retirer du message")) { fermer(); oter() }.buttonStyle(Second()); Button(L("Envoyer quand même")) { fermer(); envoyer() }.buttonStyle(Second())
            HStack { Spacer(); Button(L("Fermer")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction) }
        }
        .environment(\.surVerre, true).padding(22).frame(width: 440, alignment: .leading).foregroundStyle(Palette.encre).preferredColorScheme(Palette.schema)
    }
}

/// Ajouter, remplacer, supprimer, effacer du fichier : une feuille chacune, au-dessus de la fenêtre.
struct FenetresCles: ViewModifier {
    @Environment(Chantier.self) private var c
    func body(content: Content) -> some View {
        content.sheet(item: Binding { c.cles.ouverte } set: { c.cles.ouverte = $0 }) { x in
            switch x {
            case .ajouter(let l): AjouterCle(l: l)
            case .remplacer(let k): RemplacerCle(k: k)
            case .supprimer(let k): SupprimerCle(k: k)
            case .effacer(let r): EffacerEnv(r: r)
            }
        }
    }
}
private struct AjouterCle: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    let l: LieuCles?
    @State private var nom = ""
    @State private var cle = ""
    @State private var adresse = ""
    /// L'adresse a été tapée par la personne : elle ne se remplit plus seule.
    @State private var tapee = false
    @State private var partout = false
    @State private var panne = ""
    private func champ(_ t: String) -> some View { Text(t).fontWeight(.semibold) }
    private func remplir(_ s: CleConnue?) { if let s, !tapee { adresse = s.hote } }
    private func garder() {
        let v = Catalogue.variable(nom.trimmingCharacters(in: .whitespaces))
        do { try c.cles.ajouter(partout ? nil : l, nom: v.v, service: v.n, logo: v.i, cle: cle, adresse: adresse); c.annonce = L("Clé enregistrée"); fermer() } catch { panne = ClesMac.motif(error) }
    }
    var body: some View {
        Feuille(L("Ajouter une clé"), large: 460) {
            champ(L("Service ou nom de la variable"))
            HStack {
                TextField("ElevenLabs", text: $nom).textFieldStyle(.plain).accessibilityLabel(L("Service ou nom de la variable"))
                Menu { ForEach(Catalogue.d.cles.filter { !$0.n.isEmpty }, id: \.self) { s in Button(s.n) { nom = s.n } } } label: { Image(systemName: "chevron.down") }.menuStyle(.button).buttonStyle(.plain).menuIndicator(.hidden).fixedSize().accessibilityLabel(L("Services connus"))
            }.padding(.horizontal, 12).frame(height: 36).cadre(Palette.champ, coins: 10)
            champ(L("Votre clé")); SecureField("", text: $cle).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 36).cadre(Palette.champ, coins: 10).accessibilityLabel(L("Votre clé"))
            champ(L("La seule adresse où elle part"))
            TextField("api.elevenlabs.io", text: Binding { adresse } set: { if $0 != adresse { tapee = true }; adresse = $0 }).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 36).cadre(Palette.champ, coins: 10).accessibilityLabel(L("La seule adresse où elle part"))
            Text(L("Laissez l’adresse vide si c’est un programme qui a besoin de la clé, comme un mot de passe de base de données. Il la recevra avec votre accord.")).font(.callout).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true)
            if let l { Picker(L("Où elle sert"), selection: $partout) { Text(l.fil ? L("Dans cette discussion") : L("Dans ce dépôt")).tag(false); Text(L("Partout")).tag(true) } } else { Text(L("Elle servira partout. Pour un seul dépôt, ajoutez-la depuis « Environnement ».")).font(.callout).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true) }
            if !panne.isEmpty { Text(panne).foregroundStyle(Palette.rouge) }
        } bas: {
            Button(L("Annuler")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            Button(L("Enregistrer"), action: garder).buttonStyle(Premier()).disabled(nom.trimmingCharacters(in: .whitespaces).isEmpty || cle.isEmpty)
        }
        .onChange(of: nom) { remplir(Catalogue.parService(nom) ?? Catalogue.parNom(nom)) }
        .onChange(of: cle) { if let s = Catalogue.trouver(cle).first?.s { if nom.isEmpty, !s.n.isEmpty { nom = s.n }; remplir(s) } }
    }
}
private struct RemplacerCle: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    let k: Coffre.Cle
    @State private var v = ""
    @State private var panne = ""
    private func garder() { guard !v.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return }; do { try c.cles.remplacer(k, v); c.annonce = L("Clé remplacée"); fermer() } catch { panne = ClesMac.motif(error) } }
    var body: some View {
        Feuille(L("Remplacer la clé \(k.nom)"), large: 440) {
            Text(k.f.donnee ? L("Donnée au programme, avec votre accord") : L("Ne part que vers \(k.adresses)")).foregroundStyle(Palette.doux)
            SecureField(L("Votre nouvelle clé"), text: $v).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 36).cadre(Palette.champ, coins: 10).onSubmit(garder)
            if !panne.isEmpty { Text(panne).foregroundStyle(Palette.rouge) }
        } bas: { Button(L("Annuler")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction); Button(L("Enregistrer"), action: garder).buttonStyle(Premier()).disabled(v.isEmpty) }
    }
}
private struct SupprimerCle: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    let k: Coffre.Cle
    var body: some View {
        Feuille(L("Supprimer la clé \(k.nom) ?"), large: 440) { Text(L("Elle s’efface de cet ordinateur. Elle marche encore chez \(k.nom) tant que vous ne la retirez pas là-bas.")).fixedSize(horizontal: false, vertical: true) } bas: {
            Button(L("Annuler")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction); Button(L("Supprimer")) { c.cles.retirer(k.place); fermer() }.buttonStyle(Premier())
        }
    }
}
private struct EffacerEnv: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    let r: ClesMac.Rangees
    private func petit(_ t: String) -> some View { Text(t).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true) }
    var body: some View {
        let n = r.faits.count, f = r.f.joined(separator: ", ")
        Feuille(n > 1 ? L("\(String(n)) clés sont au coffre") : L("La clé est au coffre"), large: 480) {
            Text(n > 1 ? L("Elles sont encore écrites dans \(f), sans être chiffrées. Voulez-vous les effacer de ce fichier ?") : L("Elle est encore écrite dans \(f), sans être chiffrée. Voulez-vous l’effacer de ce fichier ?")).fixedSize(horizontal: false, vertical: true)
            petit(L("Le nom y reste, sans la valeur. Une clé du coffre ne se relit pas : gardez-la ailleurs si vous en avez besoin. Un programme qui lit ce fichier tout seul ne trouvera plus la clé."))
            if !r.suivis.isEmpty { petit(L("Git suit ce fichier : ses anciennes versions contiennent encore les clés. Le plus sûr est de les changer chez le service.")) }
            if !r.autres.isEmpty { petit(L("Une valeur différente dans un autre fichier reste où elle est : \(r.autres.joined(separator: ", ")).")) }
        } bas: {
            Button(L("Laisser dans le fichier")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            Button(L("Effacer du fichier")) { let x = r, k = c.cles; fermer(); Task { await k.effacer(x) } }.buttonStyle(Premier())
        }
    }
}
#endif
