#if os(macOS)
import Atelier
import SwiftUI

/// Ce que Bob peut faire de plus, réglé à un seul endroit.
struct OutilsVue: View {
    /// Une seule partie, pour les réglages.
    var seule: Partie?
    @Environment(Chantier.self) private var c
    enum Partie: String, CaseIterable { case regles, voix, docs, mcp, flux, taches, nuit, reprendre
        var nom: String { switch self { case .regles: L("Règles"); case .voix: L("Voix et yap"); case .docs: L("Savoir"); case .mcp: L("Serveurs MCP"); case .flux: L("Suites"); case .taches: L("Programmé"); case .nuit: L("Travail de nuit"); case .reprendre: L("Reprendre") } }
    }
    var body: some View {
        let partie = seule ?? c.partieOutils
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text(seule?.nom ?? L("Outils de Bob")).font(.title.bold())
                if seule == nil { HStack(spacing: 2) { ForEach(Partie.allCases, id: \.self) { p in Onglet(titre: p.nom, actif: partie == p) { c.partieOutils = p } } } }
                switch partie { case .regles: ReglesVue(); case .voix: VoixVue(); case .docs: SavoirVue(); case .mcp: McpVue(); case .flux: FluxVue(); case .taches: TachesVue(); case .nuit: NuitVue(); case .reprendre: ReprendreVue() }
                if seule == .regles { SavoirVue() }
            }
            .frame(maxWidth: 760, alignment: .leading).padding(28).frame(maxWidth: .infinity)
        }
    }
}
struct Zone: View {
    let vide: String; @Binding var t: String; var haut: CGFloat = 180
    var body: some View {
        TextEditor(text: $t).font(.wb(size: 13)).scrollContentBackground(.hidden).padding(8).frame(height: haut).cadre(Palette.champ)
            .overlay(alignment: .topLeading) { if t.isEmpty { Text(vide).font(.wb(size: 13)).foregroundStyle(Palette.doux).padding(.horizontal, 13).padding(.vertical, 8).allowsHitTesting(false) } }
    }
}
private struct ReglesVue: View {
    @Environment(Chantier.self) private var c
    var body: some View {
        @Bindable var c = c
        Text(L("Bob suit ces règles dans toutes ses réponses. Il lit aussi celles que chaque dépôt écrit pour les IA (AGENTS.md, CLAUDE.md).")).foregroundStyle(Palette.doux)
        Zone(vide: L("Exemple : écris toujours un essai avec une nouvelle fonction."), t: Binding { c.donnees.regles ?? "" } set: { c.donnees.regles = $0.isEmpty ? nil : $0 })
        VStack(alignment: .leading, spacing: 12) {
            Toggle(isOn: Binding { c.donnees.completion == true } set: { c.donnees.completion = $0 }) { Text(L("Proposer la suite dans l’éditeur")); Text(L("Pendant que vous écrivez, l’IA propose la suite. Tab la garde. Chaque proposition consomme quelques tokens.")) }
            if c.ias.count > 1 { Picker(selection: Binding { c.donnees.petite ?? "" } set: { c.donnees.petite = $0.isEmpty ? nil : $0 }) { Text(L("La moins chère")).tag(""); ForEach(c.ias) { Text($0.nom).tag($0.id) } } label: { Text(L("IA des petites demandes")); Text(L("La suite dans l’éditeur.")) } }
        }
        .toggleStyle(.switch).padding(16).frame(maxWidth: .infinity, alignment: .leading).cadre()
    }
}
private struct VoixVue: View {
    @Environment(Chantier.self) private var c
    private func un(_ k: WritableKeyPath<ReglagesVoix, Bool>) -> Binding<Bool> { Binding { (c.donnees.voix ?? ReglagesVoix())[keyPath: k] } set: { var r = c.donnees.voix ?? ReglagesVoix(); r[keyPath: k] = $0; c.donnees.voix = r } }
    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            Toggle(isOn: un(\.barre)) { Text(L("Barre de voix")).frame(maxWidth: .infinity, alignment: .leading); Text(L("Une barre de boutons à gauche de la discussion. Parlez sans vous arrêter : le texte s’écrit, et vous relisez avant d’envoyer.")) }
            if c.donnees.voix?.barre != false {
                Toggle(isOn: un(\.appel)) { Text(L("Appeler Bob")).frame(maxWidth: .infinity, alignment: .leading); Text(L("Vous parlez, il répond à voix haute, puis il écoute de nouveau.")) }
                Toggle(isOn: un(\.raconte)) { Text(L("Raconte-moi")).frame(maxWidth: .infinity, alignment: .leading); Text(L("Bob lit sa dernière réponse à voix haute, avec les fichiers changés.")) }
            }
            Toggle(isOn: un(\.yaps)) { Text(L("Mes yaps")).frame(maxWidth: .infinity, alignment: .leading); Text(L("Garde sur cet appareil le texte de chaque yap, pour le reprendre plus tard.")) }
            Toggle(isOn: un(\.ordres)) { Text(L("Commander à la voix")).frame(maxWidth: .infinity, alignment: .leading); Text(L("Dites « Bob, nouvelle discussion dans le dépôt boutique sur la branche main ». Dépôts, branches, IA et écrans. Un accord reste toujours un clic.")) }
            if c.donnees.voix?.ordres != false { Button(L("Ce que vous pouvez dire")) { Voix.commune.aide = true }.buttonStyle(Second()) }
            Toggle(isOn: Binding { c.donnees.voixHaute == true } set: { c.donnees.voixHaute = $0; if !$0 { Voix.commune.taire() } }) { Text(L("Lire les réponses à voix haute")).frame(maxWidth: .infinity, alignment: .leading); Text(L("La voix est celle de votre Mac.")) }
        }
        .toggleStyle(.switch).padding(16).frame(maxWidth: .infinity, alignment: .leading).cadre()
        DicteeVue()
    }
}
private struct SavoirVue: View {
    @Environment(Chantier.self) private var c
    @State private var competences: [(c: Savoir.Competence, dit: String)] = []
    var body: some View {
        Text(L("Documentations")).font(.headline)
        Text(L("Une par ligne : un nom, puis son adresse. Bob y cherche les réponses au lieu de deviner.")).foregroundStyle(Palette.doux)
        Zone(vide: "React https://react.dev/reference/react/", t: Binding { c.donnees.docs ?? "" } set: { c.donnees.docs = $0.isEmpty ? nil : $0 }, haut: 110)
        Text(L("Compétences")).font(.headline).padding(.top, 8)
        Text(L("Des façons de faire écrites dans le dépôt, comme .claude/skills. Bob les lit quand la tâche s’y prête.")).foregroundStyle(Palette.doux)
        VStack(alignment: .leading, spacing: 0) {
            if competences.isEmpty { Text(L("Aucune dans le dépôt ouvert.")).foregroundStyle(Palette.doux).padding(14) }
            ForEach(competences, id: \.c) { x in VStack(alignment: .leading, spacing: 2) { Text(x.c.nom).bold(); if !x.dit.isEmpty { Text(x.dit).font(.callout).foregroundStyle(Palette.doux) } }.padding(12); if x.c != competences.last?.c { Trait() } }
        }
        .frame(maxWidth: .infinity, alignment: .leading).cadre()
        .task { if let p = c.donnees.fils.last(where: { !$0.messages.isEmpty }) ?? c.donnees.projets.last.map({ Fil(projet: $0.id) }) { competences = await c.competences(p) } }
        Text(L("Chercher par le sens")).font(.headline).padding(.top, 8)
        Text(L("Bob retrouve un passage par ce qu’il fait, même sans connaître son nom. L’index se calcule sur ce Mac et ne part nulle part.")).foregroundStyle(Palette.doux)
    }
}
private struct McpVue: View {
    @Environment(Chantier.self) private var c
    @State private var saisie = ""
    @State private var ouvert: UUID?
    @State private var cles: [UUID: String] = [:]
    var body: some View {
        let m = c.serveurs
        Text(L("Un serveur MCP donne de nouveaux outils à Bob : vos notes, vos tickets, votre base de données. Bob demande votre accord avant de s’en servir.")).foregroundStyle(Palette.doux)
        HStack {
            TextField(L("Une adresse, une commande, ou une configuration JSON"), text: $saisie, axis: .vertical).textFieldStyle(.plain).lineLimit(1...6).padding(10).cadre(Palette.champ).onSubmit(ajouter)
            Button(L("Ajouter"), action: ajouter).buttonStyle(Premier()).disabled(saisie.isEmpty)
        }
        if !m.liste.isEmpty {
            VStack(spacing: 0) {
                ForEach(m.liste) { s in
                    VStack(alignment: .leading, spacing: 8) {
                        HStack {
                            Button { ouvert = ouvert == s.id ? nil : s.id } label: { HStack { Image(systemName: ouvert == s.id ? "chevron.down" : "chevron.right").font(.wb(size: 10)); Text(s.nom).bold(); etat(s) }.contentShape(.rect) }.buttonStyle(.plain)
                            Spacer()
                            if m.etats[s.id] == .connexion { Button(L("Se connecter")) { Task { await m.connecter(s) } }.buttonStyle(Premier()) } else if case .panne = m.etats[s.id] { Button(L("Réessayer")) { Task { await m.ouvrir(s) } }.buttonStyle(Second()) }
                            Bouton("trash", L("Retirer \(s.nom)")) { m.retirer(s) }
                        }
                        if m.etats[s.id] == .connexion { HStack { SecureField(L("ou collez une clé"), text: Binding { cles[s.id] ?? "" } set: { cles[s.id] = $0 }).textFieldStyle(.plain).padding(.horizontal, 10).frame(height: 32).cadre(Palette.champ, coins: 8); Button(L("Enregistrer")) { m.poserCle(s, cles[s.id] ?? ""); cles[s.id] = nil }.buttonStyle(Second()).disabled((cles[s.id] ?? "").isEmpty) } }
                        if ouvert == s.id {
                            Text(s.url ?? s.commande ?? "").font(.wb(size: 12, design: .monospaced)).foregroundStyle(Palette.doux).textSelection(.enabled)
                            Toggle(L("Laisser Bob s’en servir sans demander"), isOn: Binding { s.libre == true } set: { v in m.changer(s) { $0.libre = v ? true : nil } }).toggleStyle(.switch).controlSize(.small)
                            ForEach(m.outils[s.id] ?? []) { o in Toggle(isOn: Binding { !(s.coupes ?? []).contains(o.nom) } set: { v in m.changer(s) { x in var l = (x.coupes ?? []).filter { $0 != o.nom }; if !v { l.append(o.nom) }; x.coupes = l.isEmpty ? nil : l } }) { Text(o.nom); if !o.dit.isEmpty { Text(o.dit).lineLimit(2) } }.toggleStyle(.checkbox) }
                        }
                    }
                    .padding(12)
                    if s.id != m.liste.last?.id { Trait() }
                }
            }
            .cadre().task { await m.toutOuvrir() }
        }
        let reste = ServeursMac.connus.filter { x in !m.liste.contains { $0.url == x.url } }
        if !reste.isEmpty {
            Text(L("Services connus")).font(.headline).padding(.top, 8)
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 210), spacing: 10)], spacing: 10) { ForEach(reste, id: \.url) { x in Button { m.ajouter(ServeurMCP(nom: x.nom, url: x.url), cle: nil) } label: { VStack(alignment: .leading, spacing: 2) { Text(x.nom).bold(); Text(x.dit).font(.callout).foregroundStyle(Palette.doux) }.frame(maxWidth: .infinity, alignment: .leading).padding(12).cadre().contentShape(.rect) }.buttonStyle(.plain) } }
        }
    }
    private func ajouter() { let l = ServeurMCP.lire(saisie); guard !l.isEmpty else { c.annonce = L("Collez une adresse en https, une commande comme « npx … », ou une configuration JSON."); return }; for x in l { c.serveurs.ajouter(x.s, cle: x.cle) }; saisie = "" }
    @ViewBuilder private func etat(_ s: ServeurMCP) -> some View {
        switch c.serveurs.etats[s.id] {
        case .pret: Text(L("\(String(c.serveurs.outils[s.id]?.count ?? 0)) outils")).foregroundStyle(Palette.vert)
        case .connexion: Text(L("Connexion nécessaire")).foregroundStyle(Palette.doux)
        case .panne(let t): Text(t).foregroundStyle(Palette.rouge).lineLimit(1)
        case .attend, nil: ProgressView().controlSize(.mini)
        }
    }
}
struct TachesVue: View {
    @Environment(Chantier.self) private var c
    /// Le classeur dont on montre les tâches. Rien : toutes.
    var classeur: UUID? = nil
    @State private var dans: UUID?
    @State private var nomTache = ""
    @State private var demande = ""
    @State private var projet: UUID?
    @State private var rythme = Tache.Rythme.jour
    @State private var quand = Calendar.current.date(bySettingHour: 9, minute: 0, second: 0, of: Date()) ?? Date()
    @State private var heures = 6
    /// La tâche en train d'être modifiée.
    @State private var change: UUID?
    private func nom(_ r: Tache.Rythme) -> String { switch r { case .une: L("Une fois"); case .jour: L("Chaque jour"); case .semaine: L("Du lundi au vendredi"); case .heures: L("Toutes les… heures") } }
    var body: some View {
        Text(L("Bob fait ce travail tout seul, à l’heure choisie. Working Bob doit être ouvert et le Mac allumé ; il ne s’endort pas pendant que Bob travaille. Une demande manquée part à la prochaine ouverture.")).foregroundStyle(Palette.doux)
        VStack(alignment: .leading, spacing: 12) {
            Zone(vide: L("Exemple : lance les essais et corrige ce qui échoue."), t: $demande, haut: 80)
            HStack {
                TextField(L("Nom, si vous voulez"), text: $nomTache).textFieldStyle(.plain).padding(.horizontal, 10).frame(height: 32).cadre(Palette.champ, coins: 8)
                if classeur == nil, !c.classeurs.isEmpty { Picker(L("Classeur"), selection: $dans) { Text(L("Sans classeur")).tag(UUID?.none); ForEach(c.classeurs) { Text($0.nom).tag(Optional($0.id)) } }.fixedSize() }
            }
            HStack {
                Picker(L("Dépôt"), selection: $projet) { ForEach(c.donnees.projets.reversed()) { Text($0.nom).tag(Optional($0.id)) } }.fixedSize()
                Picker("", selection: $rythme) { ForEach(Tache.Rythme.allCases, id: \.self) { Text(nom($0)).tag($0) } }.labelsHidden().fixedSize()
                if rythme == .heures { Stepper(L("\(String(heures)) h"), value: $heures, in: 1...168).fixedSize() } else { DatePicker("", selection: $quand, displayedComponents: .hourAndMinute).labelsHidden() }
                Spacer()
                if change != nil { Button(L("Annuler")) { change = nil; demande = "" }.buttonStyle(Second()) }
                Button(change == nil ? L("Programmer") : L("Enregistrer"), action: ajouter).buttonStyle(Premier()).disabled(projet == nil || demande.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
            }
        }
        .padding(14).cadre().onAppear { projet = projet ?? c.classeur(classeur)?.depots.first ?? c.donnees.projets.last?.id }
        let l = (c.donnees.taches ?? []).filter { classeur == nil || $0.classeur == classeur }
        if l.isEmpty, classeur != nil { Text(L("Pas encore de tâche planifiée dans ce classeur.")).foregroundStyle(Palette.doux) }
        if !l.isEmpty {
            VStack(spacing: 0) {
                ForEach(l) { t in
                    HStack {
                        VStack(alignment: .leading, spacing: 2) { if let n = t.nom { Text(n).bold() }; Text(t.demande).lineLimit(2); Text([classeur == nil ? c.classeur(t.classeur)?.nom ?? "" : "", c.donnees.projets.first { $0.id == t.projet }?.nom ?? "", nom(t.rythme), t.prochain.map { L("prochaine fois : \($0.formatted(date: .abbreviated, time: .shortened))") } ?? L("terminée")].filter { !$0.isEmpty }.joined(separator: " · ")).font(.callout).foregroundStyle(Palette.doux) }
                        Spacer()
                        if t.prochain != nil { Toggle("", isOn: Binding { t.active } set: { v in if let i = c.donnees.taches?.firstIndex(where: { $0.id == t.id }) { c.donnees.taches![i].active = v; if v { c.donnees.taches![i].prochain = t.suivant(apres: Date()) } } }).labelsHidden().toggleStyle(.switch).controlSize(.small).accessibilityLabel(L("Active")) }
                        Bouton("play", L("Lancer")) { c.lancerTache(t) }
                        Bouton("pencil", L("Modifier")) { change = t.id; demande = t.demande; nomTache = t.nom ?? ""; dans = t.classeur; projet = t.projet; rythme = t.rythme; heures = t.toutes ?? 6; quand = Calendar.current.date(bySettingHour: t.heure, minute: t.minute, second: 0, of: Date()) ?? quand }
                        Bouton("trash", L("Supprimer")) { c.donnees.taches?.removeAll { $0.id == t.id }; if change == t.id { change = nil; demande = "" } }
                    }
                    .padding(12)
                    if t.id != l.last?.id { Trait() }
                }
            }
            .cadre()
        }
        Text(L("Partir d’un exemple")).font(.headline)
        VStack(spacing: 0) {
            ForEach(Array(Self.exemples.enumerated()), id: \.offset) { i, x in
                HStack { VStack(alignment: .leading, spacing: 2) { Text(x.nom).bold(); Text(x.rythme == .heures ? L("Toutes les \(String(6)) heures") : "\(nom(x.rythme)), \(x.heure) h").font(.callout).foregroundStyle(Palette.doux) }; Spacer(); Button(L("Choisir")) { change = nil; demande = x.demande; rythme = x.rythme; heures = 6; quand = Calendar.current.date(bySettingHour: x.heure, minute: 0, second: 0, of: Date()) ?? quand }.buttonStyle(Second()) }.padding(12)
                if i < 2 { Trait() }
            }
        }
        .cadre()
    }
    private static var exemples: [(nom: String, demande: String, rythme: Tache.Rythme, heure: Int)] { [
        (L("Résumé du matin"), L("Résumez ce qui a changé dans ce dépôt depuis hier et proposez la suite."), .semaine, 9),
        (L("Vérifier les dépendances"), L("Vérifiez si des dépendances de ce dépôt ont une version plus récente, et dites-moi lesquelles mettre à jour."), .jour, 18),
        (L("Lancer les essais"), L("Lancez les essais du dépôt et dites-moi ceux qui échouent."), .heures, 9),
    ] }
    private func ajouter() {
        guard let projet else { return }; let d = Calendar.current.dateComponents([.hour, .minute], from: quand)
        var t = Tache(projet: projet, demande: demande.trimmingCharacters(in: .whitespacesAndNewlines), rythme: rythme, heure: d.hour ?? 9, minute: d.minute ?? 0, toutes: rythme == .heures ? heures : nil); let n = nomTache.trimmingCharacters(in: .whitespacesAndNewlines); t.nom = n.isEmpty ? nil : String(n.prefix(60)); t.classeur = classeur ?? dans; t.prochain = t.suivant(apres: Date())
        if let k = change, let i = c.donnees.taches?.firstIndex(where: { $0.id == k }) { t.id = k; t.active = c.donnees.taches![i].active; t.dernier = c.donnees.taches![i].dernier; c.donnees.taches![i] = t } else { c.donnees.taches = (c.donnees.taches ?? []) + [t] }; demande = ""; nomTache = ""; change = nil
    }
}
private struct NuitVue: View {
    @Environment(Chantier.self) private var c
    @State private var vu: ServeurNuit?
    @State private var panne: String?
    @State private var attend = false
    @State private var occupe: String?
    @State private var demande = ""
    @State private var projet: UUID?
    /// « s » : sur le serveur de la personne ; « l » : chez Claude ou ChatGPT.
    @State private var qui = "l-claude"
    private var hote: String { (c.donnees.nuitHote ?? "").trimmingCharacters(in: .whitespaces) }
    private var port: String? { let p = (c.donnees.nuitPort ?? "").trimmingCharacters(in: .whitespaces); return p.isEmpty ? nil : p }
    var body: some View {
        Text(L("Confiez un travail à une machine en ligne et fermez l’ordinateur : elle continue. Au matin, vous reprenez le résultat dans votre dépôt.")).foregroundStyle(Palette.doux)
        if let l = c.donnees.nuit, !l.isEmpty {
            VStack(spacing: 0) {
                ForEach(l) { t in
                    HStack {
                        VStack(alignment: .leading, spacing: 2) { Text(t.demande).lineLimit(2); Text("\(c.donnees.projets.first { $0.id == t.projet }?.nom ?? "") · \(t.outil.nom) · \(etat(t))").font(.callout).foregroundStyle(Palette.doux).lineLimit(2) }
                        Spacer()
                        if t.etape != .marche, t.change || !t.reponse.isEmpty { Button(L("Reprendre")) { faire(t.id) { await c.reprendreNuit(t) } }.buttonStyle(Premier()).disabled(occupe != nil) }
                        Button(t.etape == .marche ? L("Arrêter") : L("Retirer")) { faire(t.id) { await c.retirerNuit(t) } }.buttonStyle(Second()).disabled(occupe != nil)
                    }
                    .padding(12)
                    if t.id != l.last?.id { Trait() }
                }
            }
            .cadre()
        }
        LouerVue()
        VStack(alignment: .leading, spacing: 10) {
            Text(L("Votre serveur")).bold()
            Text(L("Un serveur Linux avec au moins 4 Go de mémoire, ouvert par une clé SSH. Votre dépôt reste entre ce Mac, votre serveur et l’IA que vous choisissez.")).font(.callout).foregroundStyle(Palette.doux)
            HStack {
                TextField("bob@203.0.113.10", text: Binding { c.donnees.nuitHote ?? "" } set: { c.donnees.nuitHote = $0; vu = nil }).textFieldStyle(.plain).padding(.horizontal, 10).frame(height: 32).cadre(Palette.champ, coins: 8).onSubmit(verifier).accessibilityLabel(L("Adresse"))
                TextField("22", text: Binding { c.donnees.nuitPort ?? "" } set: { c.donnees.nuitPort = $0; vu = nil }).textFieldStyle(.plain).padding(.horizontal, 10).frame(width: 70, height: 32).cadre(Palette.champ, coins: 8).accessibilityLabel(L("Port"))
                Button(attend ? L("Un instant…") : L("Vérifier"), action: verifier).buttonStyle(Second()).disabled(hote.isEmpty || attend)
            }
            if let panne { Text(panne).foregroundStyle(Palette.rouge) }
            if let v = vu {
                Text(L("Connecté à \(v.nom)") + (v.memoire > 0 && v.memoire < 3_600_000 ? " · " + L("moins de 4 Go de mémoire, l’IA peut s’arrêter") : "")).foregroundStyle(Palette.vert)
                if !v.git { Text(L("Git n’est pas installé sur ce serveur : il en faut un.")).foregroundStyle(Palette.rouge) }
                ForEach(Abonnement.allCases) { o in
                    HStack {
                        Text(o.nom); Spacer()
                        switch v.prets[o] {
                        case true?: Label(L("Prêt"), systemImage: "checkmark.circle.fill").foregroundStyle(Palette.vert)
                        case false?: Button(L("Se connecter")) { aDistance(o == .claude ? "~/.local/bin/claude auth login || claude auth login" : "PATH=$HOME/.local/bin:$PATH codex login --device-auth") }.buttonStyle(Second())
                        case nil: Button(L("Installer")) { aDistance(o == .claude ? "curl -fsSL https://claude.ai/install.sh | bash" : "npm install -g --prefix ~/.local @openai/codex") }.buttonStyle(Second())
                        }
                    }
                }
            }
        }
        .padding(14).frame(maxWidth: .infinity, alignment: .leading).cadre()
        VStack(alignment: .leading, spacing: 12) {
            Text(L("Confier un travail")).font(.headline)
            Zone(vide: L("Exemple : lance les essais et corrige ce qui échoue."), t: $demande, haut: 90)
            HStack {
                Picker(L("Dépôt"), selection: $projet) { ForEach(c.donnees.projets.reversed()) { Text($0.nom).tag(Optional($0.id)) } }.fixedSize()
                Picker("", selection: $qui) {
                    ForEach(Abonnement.allCases.filter { vu?.git == true && vu?.prets[$0] == true }) { Text(L("Votre serveur, avec \($0.nom)")).tag("s-" + $0.rawValue) }
                    Text(L("Claude en ligne")).tag("l-claude"); Text(L("ChatGPT en ligne")).tag("l-codex")
                }.labelsHidden().accessibilityLabel(L("Qui travaille")).fixedSize()
                Spacer()
                Button(attend ? L("Envoi…") : L("Confier")) { confier() }.buttonStyle(Premier()).disabled(attend || projet == nil || demande.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
            }
            Text(qui.hasPrefix("s") ? L("Une copie du dépôt part sur votre serveur, sans les fichiers de mots de passe. L’IA y travaille sans demander, douze heures au plus.") : L("Le travail tourne chez Claude ou ChatGPT. Working Bob l’envoie avec Claude Code ou Codex, installé sur cet ordinateur. Vous le suivez ensuite chez eux, même depuis le téléphone. Le mieux est un dépôt rangé sur GitHub et relié à leur service.")).font(.callout).foregroundStyle(Palette.doux)
        }
        .padding(14).cadre().onAppear { projet = projet ?? c.donnees.projets.last?.id }
        .onChange(of: vu) { _, v in if let o = Abonnement.allCases.first(where: { v?.prets[$0] == true }), v?.git == true { qui = "s-" + o.rawValue } else if qui.hasPrefix("s") { qui = "l-claude" } }
        Color.clear.frame(height: 0).task { while !Task.isCancelled { await c.suivreNuit(); try? await Task.sleep(for: .seconds(60)) } }
    }
    private func etat(_ t: Travail) -> String {
        switch t.etape {
        case .marche: L("Bob travaille depuis \(Heures.heure(t.le))") + (t.geste.isEmpty ? "" : " · " + t.geste)
        case .fini: t.change ? L("Terminé, à reprendre") : L("Terminé, aucun fichier changé")
        case .absent: L("Le serveur n’a plus ce travail")
        case .rate, .coupe: L("Arrêté avant la fin") + (t.erreur.isEmpty ? "" : " : " + t.erreur)
        }
    }
    private func faire(_ id: String, _ f: @escaping () async -> Void) { occupe = id; Task { await f(); occupe = nil } }
    private func verifier() { guard !hote.isEmpty, !attend else { return }; attend = true; panne = nil; Task { do { vu = try await Liaison.commune.faire(.nuitVoir(hote, port)) } catch { vu = nil; panne = Chantier.motifNuit(error) }; attend = false } }
    private func aDistance(_ k: String) {
        guard let a = try? Nuit.adresse(hote, port) else { return }; let h = hote
        Task { let f: String = (try? await Liaison.commune.faire(.loueConf(h), String.self)) ?? ""; c.auTerminal("ssh " + (f.isEmpty ? "" : "-F \"\(f)\" ") + "-t " + a.joined(separator: " ") + " '" + k + "'") }
    }
    private func confier() {
        guard let projet, let outil = Abonnement(rawValue: String(qui.dropFirst(2))) else { return }; attend = true; panne = nil; let m = demande.trimmingCharacters(in: .whitespacesAndNewlines)
        if qui.hasPrefix("l") { return void { panne = await c.enLigne(m, outil, projet); if panne == nil { demande = "" }; attend = false } }
        let t = Travail(demande: m, outil: outil, projet: projet, hote: hote, port: port); void { panne = await c.confier(t); if panne == nil { demande = "" }; attend = false }
    }
    private func void(_ f: @escaping () async -> Void) { Task { await f() } }
}
private struct ReprendreVue: View {
    @Environment(Chantier.self) private var c
    @State private var attend = false
    var body: some View {
        Text(L("Retrouvez ce que vous avez déjà dans Claude Code, Codex, VS Code ou Cursor. Bob lit leurs fichiers et n’y change rien.")).foregroundStyle(Palette.doux)
        if let r = c.reprises {
            if r.discussions.isEmpty, r.dossiers.isEmpty, r.serveurs.isEmpty { Text(L("Rien trouvé sur ce Mac.")).foregroundStyle(Palette.doux) }
            if !r.dossiers.isEmpty { titre(L("Dossiers")); liste(r.dossiers.prefix(12).map { d in ((d.chemin as NSString).lastPathComponent, d.source + " · " + (d.chemin as NSString).abbreviatingWithTildeInPath, L("Ouvrir"), { ouvrir(d.chemin) }) }) }
            if !r.discussions.isEmpty { titre(L("Discussions")); liste(r.discussions.prefix(20).map { d in (d.titre, "\(d.source) · \((d.dossier as NSString).lastPathComponent) · \(d.le.formatted(date: .abbreviated, time: .shortened))", L("Reprendre"), { reprendre(d) }) }) }
            let s = r.serveurs.filter { x in !c.serveurs.liste.contains { $0.nom == x.s.nom && $0.url == x.s.url && $0.commande == x.s.commande } }
            if !s.isEmpty { titre(L("Serveurs MCP")); liste(s.map { x in (x.s.nom, x.source + " · " + (x.s.url ?? x.s.commande ?? ""), L("Ajouter"), { c.serveurs.ajouter(x.s, cle: x.cle) }) }) }
        } else {
            Button(attend ? L("Recherche…") : L("Chercher sur ce Mac")) { attend = true; Task { await c.chercherReprises(); attend = false } }.buttonStyle(Premier()).disabled(attend)
        }
    }
    private func ouvrir(_ d: String) { Task { await c.ouvrir(dossier: d) } }
    private func reprendre(_ d: Reprises.Discussion) { Task { await c.reprendre(d) } }
    private func titre(_ t: String) -> some View { Text(t).font(.headline).padding(.top, 6) }
    private func liste(_ l: [(String, String, String, () -> Void)]) -> some View {
        VStack(spacing: 0) { ForEach(Array(l.enumerated()), id: \.offset) { i, x in HStack { VStack(alignment: .leading, spacing: 2) { Text(x.0).bold().lineLimit(1); Text(x.1).font(.callout).foregroundStyle(Palette.doux).lineLimit(1).truncationMode(.middle) }; Spacer(); Button(x.2, action: x.3).buttonStyle(Second()) }.padding(12); if i < l.count - 1 { Trait() } } }.cadre()
    }
}

/// Les gestes courants dans la barre des menus du Mac. Les touches montrées sont celles choisies dans Réglages, Raccourcis clavier.
struct MenusBob: Commands {
    let c: Chantier
    var body: some Commands {
        CommandGroup(replacing: .newItem) { b("neuve"); b("dossier"); b("vscode") }
        CommandGroup(replacing: .saveItem) { b("enregistrer").disabled(c.actif == nil); b("fermer").disabled(c.actif == nil) }
        CommandGroup(replacing: .appSettings) { b("param") }
        CommandGroup(after: .toolbar) { b("palette"); b("menu"); b("droite"); b("zoomplus"); b("zoommoins"); b("zoomzero"); b("jeu"); Divider() }
        CommandMenu(L("Discussion")) {
            Group {
                b("arreter").disabled(!c.occupe(c.fil?.id)); b("refaire").disabled(vide || c.occupe(c.fil?.id))
                Button(L("Écrire dans les fichiers")) { if let f = c.fil { Task { await c.accepter(f.id) } } }.keyboardShortcut(.return, modifiers: [.command, .shift]).disabled(c.fil?.attente.isEmpty != false)
                b("relire").disabled(c.fil?.attente.isEmpty != false); b("mode"); b("concours").disabled(c.projet == nil || c.occupe(c.fil?.id))
            }
            Divider()
            Group { b("dictee").disabled(!c.voixIci); b("appel").disabled(!c.voixIci || c.donnees.voix?.barre == false); b("raconte").disabled(!c.voixIci); b("yaps"); b("capture"); b("video") }
            Divider()
            Group { b("renommer").disabled(c.fil == nil); b("epingler").disabled(c.fil == nil); b("archiver").disabled(vide || c.occupe(c.fil?.id)); b("inviter").disabled(vide); b("details").disabled(c.fil == nil); b("prec"); b("suiv") }
        }
        CommandMenu(L("Dépôt")) {
            Group { b("fichier").disabled(c.fil == nil); b("modifs").disabled(c.fil == nil); b("nav").disabled(c.fil == nil); b("surplace").disabled(c.actif == nil) }
            Divider()
            Group { b("terminal"); b("neufterm") }
            Divider()
            Group { b("prs"); b("tickets"); Button(L("Outils de Bob")) { c.page = .outils }; b("usage") }
        }
    }
    private var vide: Bool { c.fil?.messages.isEmpty != false }
    private func b(_ id: String) -> some View { Button(Raccourci.tous.first { $0.id == id }?.nom ?? id) { c.faire(id) }.touche(c, id) }
}
#endif
