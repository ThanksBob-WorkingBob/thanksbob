#if os(macOS)
import Atelier
import SwiftUI

/// Choisir l'IA : les fournisseurs à gauche, les IA au milieu, la réflexion à droite.
struct ChoixIA: View {
    @Environment(Chantier.self) private var c
    let fermer: () -> Void
    @State private var groupe = "favoris"
    @State private var cherche = ""
    @FocusState private var saisie: Bool

    private func lieu(_ x: IA) -> String { x.abo != nil ? "abo" : x.serveur ? "serveur" : x.chez?.rawValue ?? "ici" }
    /// Les favoris de la personne. Sans favori : l'IA actuelle, puis la meilleure de chaque fournisseur.
    private var favoris: [IA] {
        let l = c.ias, f = c.donnees.favoris.compactMap { id in l.first { $0.id == id } }; if !f.isEmpty { return f }
        var t = c.ia.map { [$0] } ?? [], vus = Set(t.map(lieu))
        for f in Fournisseur.allCases where !vus.contains(f.rawValue) { let k = l.filter { $0.chez == f }; if let a = Prix.conseillee(k.compactMap(\.api)), let x = k.first(where: { $0.api == a }) { t.append(x); vus.insert(f.rawValue) } }
        if !vus.contains("ici"), let x = l.last(where: \.surCeMac) { t.append(x) }
        if let x = l.first(where: \.serveur), !t.contains(x) { t.append(x) }
        for o in Abonnement.allCases { if let x = l.first(where: { $0.abo == o }), !t.contains(x) { t.append(x) } }
        return t
    }
    private var liste: [IA] {
        let q = cherche.trimmingCharacters(in: .whitespaces)
        return q.isEmpty ? groupe == "favoris" ? favoris : c.ias.filter { lieu($0) == groupe } : c.ias.filter { $0.nom.localizedCaseInsensitiveContains(q) }
    }
    private var montreAuto: Bool { c.ias.count > 1 && (cherche.isEmpty ? groupe == "favoris" : "auto".hasPrefix(cherche.lowercased())) }
    private func prendre(_ id: String) { c.donnees.modele = id; fermer() }

    var body: some View {
        HStack(spacing: 0) {
            ScrollView { VStack(spacing: 6) {
                rail("favoris", L("Favoris")) { Image(systemName: "star") }
                rail("ici", L("Sur cet appareil")) { Image(systemName: "laptopcomputer") }
                if c.ias.contains(where: { $0.abo != nil }) { rail("abo", L("Avec votre abonnement")) { Image(systemName: "person.crop.circle.badge.checkmark") } }
                if c.ias.contains(where: \.serveur) { rail("serveur", L("Votre serveur")) { Image(systemName: "server.rack") } }
                ForEach(Fournisseur.allCases) { f in rail(f.rawValue, f.famille) { LogoIA(nom: f.famille, cote: 24) } }
            }
            .font(.wb(size: 16)).padding(.vertical, 10).frame(width: 60) }.scrollIndicators(.never).frame(width: 60)
            Trait(debout: true)
            VStack(spacing: 0) {
                HStack { Image(systemName: "magnifyingglass").foregroundStyle(Palette.doux); TextField(L("Rechercher une IA"), text: $cherche).textFieldStyle(.plain).focused($saisie).onSubmit { if montreAuto, cherche.isEmpty == false { prendre("auto") } else if let x = liste.first { prendre(x.id) } } }.padding(.horizontal, 14).frame(height: 50)
                Trait()
                ScrollView { milieu.padding(8) }
            }
            Trait(debout: true)
            droite.frame(width: 215)
        }
        .environment(\.surVerre, true).frame(width: 700, height: 420).foregroundStyle(Palette.encre).preferredColorScheme(Palette.schema)
        .onAppear { saisie = true }
    }
    private func rail(_ k: String, _ nom: String, @ViewBuilder _ i: () -> some View) -> some View {
        Button { groupe = k; cherche = "" } label: { i().frame(width: 42, height: 42).background(groupe == k && cherche.isEmpty ? Palette.touche : .clear, in: .rect(cornerRadius: 10)).contentShape(.rect) }.buttonStyle(.plain).help(nom).accessibilityLabel(nom)
    }
    @ViewBuilder private var milieu: some View {
        VStack(alignment: .leading, spacing: 2) {
            if montreAuto {
                ligne(choisie: c.auto, touche: "0") { prendre("auto") } contenu: {
                    Image(systemName: "wand.and.sparkles").frame(width: 26, height: 26)
                    VStack(alignment: .leading, spacing: 1) { Text(L("Auto")).bold(); Text(L("L’IA la moins chère qui suffit, à chaque demande")).font(.wb(size: 11.5)).foregroundStyle(Palette.doux) }
                }
            }
            ForEach(Array(liste.enumerated()), id: \.element.id) { i, x in
                HStack(spacing: 0) {
                    ligne(choisie: !c.auto && c.ia?.id == x.id, touche: i < 9 ? "\(i + 1)" : nil) { prendre(x.id) } contenu: { LogoIA(nom: x.nom); Text(x.nom).bold().lineLimit(1) }
                    let f = c.donnees.favoris.contains(x.id)
                    Bouton(f ? "star.fill" : "star", f ? L("Retirer \(x.nom) des favoris") : L("Mettre \(x.nom) en favori")) { if f { c.donnees.favoris.removeAll { $0 == x.id } } else { c.donnees.favoris.append(x.id) } }
                }
            }
            if liste.isEmpty {
                VStack(alignment: .leading, spacing: 12) {
                    if cherche.isEmpty, let f = Fournisseur(rawValue: groupe) {
                        Text(L("\(f.famille) répond avec votre compte \(f.nom)."))
                        Button(L("Relier \(f.nom)")) { fermer(); c.relier = f }.buttonStyle(Premier())
                    } else if cherche.isEmpty {
                        Text(L("Aucune IA installée."))
                        Button(L("Installer une IA")) { fermer(); c.etat.besoinIA = true }.buttonStyle(Premier())
                    } else { Text(L("Aucune IA ne porte ce nom.")) }
                }
                .foregroundStyle(Palette.doux).padding(10)
            } else if cherche.isEmpty, let f = Fournisseur(rawValue: groupe) {
                Button(L("Retirer la clé \(f.nom)")) { c.demander(L("Retirer la clé \(f.nom) ?"), L("Elle sera effacée de ce Mac. Votre compte ne change pas."), oui: L("Retirer"), danger: true) { if $0 { c.debrancher(f) } }; fermer() }.buttonStyle(Second()).padding(10)
            }
        }
    }
    private func ligne(choisie: Bool, touche: String?, _ a: @escaping () -> Void, @ViewBuilder contenu: () -> some View) -> some View {
        Button(action: a) {
            HStack(spacing: 11) { contenu(); Spacer(minLength: 0); if let touche { Text("⌘" + touche).font(.wb(size: 11)).foregroundStyle(Palette.doux) } }
                .font(.wb(size: 13.5)).padding(.horizontal, 9).frame(minHeight: 44).background(choisie ? Palette.touche : .clear, in: .rect(cornerRadius: 9)).contentShape(.rect)
        }
        .buttonStyle(.plain).keyboardShortcut(touche.map { KeyboardShortcut(KeyEquivalent(Character($0)), modifiers: .command) }).accessibilityAddTraits(choisie ? .isSelected : [])
    }
    private func note(_ t: String) -> some View { Text(t).font(.wb(size: 11.5)).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true) }
    private func niveau(_ t: String, _ oui: Bool, _ a: @escaping () -> Void) -> some View {
        Button(action: a) { HStack { Text(t); Spacer(); if oui { Image(systemName: "checkmark") } }.padding(.horizontal, 9).frame(height: 32).background(oui ? Palette.touche : .clear, in: .rect(cornerRadius: 8)).contentShape(.rect) }.buttonStyle(.plain).accessibilityAddTraits(oui ? .isSelected : [])
    }
    private var droite: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack { Text(c.auto ? L("Auto") : L("Réflexion")).bold().fixedSize(); Spacer(); if !c.auto { Text(c.ia?.nom ?? "").foregroundStyle(Palette.doux).lineLimit(1) } }.frame(height: 40)
            Trait().padding(.bottom, 6)
            if c.auto {
                ForEach(0..<3, id: \.self) { n in
                    if let x = c.autoPrend(n) {
                        VStack(alignment: .leading, spacing: 4) { Text(Auto.niveaux[n]).font(.wb(size: 11.5)).foregroundStyle(Palette.doux); HStack { LogoIA(nom: x.nom, cote: 22); Text(x.nom).lineLimit(1) } }.padding(.bottom, 8)
                    }
                }
                Text(L("Bob classe votre demande sur cet appareil, sans dépenser de token. Il compare ensuite les prix.")).font(.wb(size: 11.5)).foregroundStyle(Palette.doux)
                Button(L("Choisir l’IA de chaque niveau")) { fermer(); c.rubrique = .auto; c.page = .reglages }.buttonStyle(Second()).padding(.top, 6)
            } else if let x = c.ia {
                let l = c.efforts(x), ici = x.abo == nil ? c.effort(x) : c.effortVoulu(x)
                if x.abo != nil, !l.isEmpty { niveau(L("Celle de l’outil"), ici == nil) { c.donnees.efforts[x.id] = nil } }
                ForEach(l) { e in niveau(e.nom, ici == e) { c.donnees.efforts[x.id] = e } }
                if l.isEmpty { note(L("Cette IA n’a pas de réglage de réflexion.")) } else if !x.ultra { note(L("Plus elle réfléchit, plus la réponse prend de temps et de tokens.")) }
                if x.ultra {
                    let oui = c.donnees.ultra == true
                    Button { c.donnees.ultra = oui ? nil : true } label: {
                        HStack(alignment: .top) { VStack(alignment: .leading, spacing: 2) { Text("Ultracode").bold(); note(L("Plusieurs Claude se partagent le travail. Pour les gros chantiers : votre limite part bien plus vite.")) }; Spacer(minLength: 0); if oui { Image(systemName: "checkmark") } }
                            .multilineTextAlignment(.leading).padding(.horizontal, 9).padding(.vertical, 8).background(oui ? Palette.touche : .clear, in: .rect(cornerRadius: 8)).contentShape(.rect)
                    }
                    .buttonStyle(.plain).padding(.top, 4).accessibilityAddTraits(oui ? .isSelected : [])
                }
            }
            Spacer()
        }
        .font(.wb(size: 13.5)).padding(.horizontal, 13).padding(.vertical, 5)
    }
}

/// Brancher un fournisseur avec sa propre clé.
struct RelierVue: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    @State var chez: Fournisseur
    @State private var cle = ""
    @State private var panne: String?
    @State private var attend = false
    @State private var attendue: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 118), spacing: 6)], alignment: .leading, spacing: 6) { ForEach(Fournisseur.allCases) { f in Button { chez = f; panne = nil } label: { HStack { LogoIA(nom: f.famille, cote: 22); Text(f.nom) }.padding(.horizontal, 10).frame(height: 38).background(chez == f ? Palette.touche : .clear, in: .capsule) }.buttonStyle(.plain).accessibilityAddTraits(chez == f ? .isSelected : []) } }
            Text(L("Relier \(chez.nom)")).font(.title2.bold())
            if let o: Abonnement = chez == .anthropic ? .claude : chez == .openai ? .codex : nil { abonnement(o); Text(L("Ou avec une clé, payée au token :")).bold() }
            Link(L("1. Créez une clé chez \(chez.nom)"), destination: chez.pageCles).foregroundStyle(Palette.accent).simultaneousGesture(TapGesture().onEnded { attendue = chez.rawValue })
            Text(L("2. Copiez-la, puis revenez ici : Bob la prend tout seul."))
            SecureField(L("Clé \(chez.nom)"), text: $cle).textFieldStyle(.plain).padding(.horizontal, 12).frame(height: 38).cadre(Palette.champ).onSubmit(relier)
            if let panne { Text(panne).foregroundStyle(Palette.rouge) }
            Text(chez != .anthropic && chez != .openai ? L("\(chez.nom) reçoit vos messages et les fichiers utiles, et compte ce que vous utilisez selon ses prix. La clé reste dans le trousseau de ce Mac.") : chez == .anthropic ? L("Anthropic reçoit vos messages et les fichiers utiles, et vous facture au token. Un abonnement Claude ne suffit pas : la clé a son propre crédit. Elle reste dans le trousseau de ce Mac.") : L("OpenAI reçoit vos messages et les fichiers utiles, et vous facture au token. Un abonnement ChatGPT ne suffit pas : la clé a son propre crédit. Elle reste dans le trousseau de ce Mac.")).font(.callout).foregroundStyle(Palette.doux)
            HStack { Spacer(); Button(L("Fermer")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction); Button(attend ? L("Connexion…") : L("Relier"), action: relier).buttonStyle(Premier()).disabled(attend || cle.isEmpty) }
        }
        .fixedSize(horizontal: false, vertical: true).environment(\.surVerre, true).padding(22).frame(width: 440).foregroundStyle(Palette.encre).preferredColorScheme(Palette.schema)
        .modifier(PrendCle(attendue: $attendue) { t in if let f = Fournisseur.deviner(t).flatMap(Fournisseur.init(rawValue:)), f == chez { cle = t; relier() } })
    }
    /// L'abonnement passe par l'outil officiel de l'éditeur, lancé sur ce Mac.
    private func abonnement(_ o: Abonnement) -> some View {
        let e = c.abonnements.first { $0.outil == o }
        return HStack {
            VStack(alignment: .leading, spacing: 3) {
                Text(L("Avec votre abonnement \(o.chez)")).bold()
                Text(e == nil ? L("Installez \(o.nom), l’outil officiel. Il répond ici, sans clé.") : e!.connecte == false ? L("\(o.nom) est installé. Connectez-le à votre compte.") : L("Prêt. Choisissez \(o.nom) dans la liste des IA.")).font(.callout).foregroundStyle(Palette.doux)
            }
            Spacer()
            if e == nil { Button(L("Installer")) { fermer(); c.auTerminal(o.installer) }.buttonStyle(Premier()) } else if e!.connecte == false { Button(L("Se connecter")) { fermer(); c.auTerminal(o.connecter) }.buttonStyle(Premier()) } else { Image(systemName: "checkmark.circle.fill").foregroundStyle(Palette.vert) }
        }
        .padding(12).cadre().task { await c.chercherAbonnements() }
    }
    private func relier() {
        guard !attend else { return }; attend = true; panne = nil
        Task { panne = await c.brancher(chez, cle.trimmingCharacters(in: .whitespacesAndNewlines)); attend = false; if panne == nil { fermer() } }
    }
}
#endif
