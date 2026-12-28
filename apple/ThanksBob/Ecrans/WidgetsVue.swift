#if os(iOS)
import SwiftUI

/// Réglages > Widgets : ceux que la personne a créés pour son écran d'accueil.
struct WidgetsVue: View {
    @Environment(Etat.self) private var etat
    @State private var aSupprimer: WidgetCree?
    @State private var mail = CompteMail.lire()?.adresse

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 24) {
                if etat.widgets.isEmpty {
                    Text("Demandez ce que vous voulez : vos mails, un résultat, la météo, le prix d’une action…").foregroundStyle(.secondary)
                } else {
                    ForEach(etat.widgets) { w in
                        VStack(spacing: 10) {
                            Apercu(widget: w, contenu: etat.contenus[w.id], attente: etat.widgetEnCours == w.id ? String(localized: "Bob écrit…") : w.sorte.directe ? String(localized: "Pas encore d’information.") : String(localized: "Bob écrira ici."))
                            HStack {
                                Button("Actualiser", systemImage: "arrow.clockwise") { etat.rafraichir(w) }.disabled(!w.sorte.directe && (etat.widgetEnCours != nil || etat.enCours != nil))
                                Spacer()
                                Button("Supprimer", systemImage: "trash", role: .destructive) { aSupprimer = w }
                            }
                            .font(.subheadline)
                        }
                    }
                    VStack(alignment: .leading, spacing: 8) {
                        Text("Le poser sur l’écran d’accueil").font(.headline)
                        Text("1. Gardez le doigt sur l’écran d’accueil.")
                        Text("2. Touchez Modifier, puis Ajouter un widget.")
                        Text("3. Choisissez Thanks Bob, puis Mes widgets.")
                    }
                    .carte()
                }
                if let mail {
                    NavigationLink { RelierMail { self.mail = CompteMail.lire()?.adresse } } label: { LabeledContent("Boîte mail", value: mail).carte() }.buttonStyle(.plain)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .colonne()
        }
        .fondApp()
        .navigationTitle("Widgets")
        .onAppear { mail = CompteMail.lire()?.adresse; etat.rafraichirWidgets() }
        .safeAreaBar(edge: .bottom) {
            NavigationLink { CreerWidget() } label: { Text("Créer un widget").font(.title3.bold()).frame(maxWidth: 420).padding(.vertical, 4) }
                .buttonStyle(.glassProminent).controlSize(.large).padding(.horizontal, 20).padding(.bottom, 8)
        }
        .alert("Supprimer ce widget ?", isPresented: Binding { aSupprimer != nil } set: { if !$0 { aSupprimer = nil } }, presenting: aSupprimer) { w in
            Button("Supprimer", role: .destructive) { etat.supprimerWidget(w.id) }
            Button("Annuler", role: .cancel) {}
        } message: { Text($0.demande) }
    }
}

struct Apercu: View {
    let widget: WidgetCree
    var contenu: Contenu?
    var attente: String

    var body: some View {
        VueWidget(widget: widget, contenu: contenu, attente: attente)
            .padding(16)
            .frame(maxWidth: 364)
            .frame(height: 164)
            .background(widget.teinte.fond, in: .rect(cornerRadius: 26))
            .overlay { if widget.teinte == .clair { RoundedRectangle(cornerRadius: 26).strokeBorder(.black.opacity(0.1)) } }
            .frame(maxWidth: .infinity)
            .accessibilityElement(children: .combine)
    }
}

/// La personne écrit ce qu'elle veut. Bob choisit la source, montre le résultat, et tout reste modifiable.
struct CreerWidget: View {
    @Environment(Etat.self) private var etat
    @Environment(\.dismiss) private var fermer
    @State private var demande: String
    @State private var sorte: Sorte?
    @State private var sujet = ""
    @State private var jour = Calendar.current.date(byAdding: .month, value: 1, to: .now) ?? .now
    @State private var teinte = Teinte.bleu
    @State private var pret: (widget: WidgetCree, contenu: Contenu?)?
    @State private var panne: PanneSource?
    @State private var cherche = false
    @State private var ferme = false
    @State private var refus = false
    @State private var essais = 0
    private let idees = [String(localized: "Mes derniers mails"), String(localized: "Les derniers résultats du PSG"), String(localized: "La météo à Lyon"), String(localized: "Mes prochains rendez-vous")]

    private let depuisDiscussion: Bool

    init(demande: String = "") { _demande = State(initialValue: demande); depuisDiscussion = !demande.isEmpty }

    private var propre: String { demande.trimmingCharacters(in: .whitespacesAndNewlines) }
    private var voulu: WidgetCree { WidgetCree(demande: propre, teinte: teinte, sorte: sorte ?? .texte, sujet: sujet, jour: sorte == .jours ? jour : nil) }
    private var montre: WidgetCree { var w = pret?.widget ?? voulu; w.teinte = teinte; if w.demande.isEmpty { w.demande = String(localized: "Votre widget") }; return w }
    private var question: LocalizedStringKey? {
        switch sorte {
        case .scores: "Équipe"
        case .meteo: "Ville"
        case .bourse: "Action, indice ou crypto"
        case .actus: "Thème ou site"
        case .jours: "Événement"
        default: nil
        }
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                Apercu(widget: montre, contenu: pret?.contenu, attente: cherche ? String(localized: "Je cherche…") : panne?.dire ?? (sorte == nil ? String(localized: "L’aperçu s’affiche ici.") : String(localized: "Bob écrira ici.")))
                Text("Que doit-il montrer ?").font(.headline)
                TextField("Les derniers résultats du PSG", text: $demande, axis: .vertical)
                    .textFieldStyle(.plain)
                    .lineLimit(1...3)
                    .carte()
                if sorte == nil {
                    VStack(spacing: 8) {
                        ForEach(idees, id: \.self) { i in Button { demande = i } label: { Text(i).carte() }.buttonStyle(.plain) }
                    }
                } else {
                    reglages
                }
            }
            .colonne()
        }
        .scrollDismissesKeyboard(.interactively)
        .fondApp()
        .navigationTitle("Créer un widget")
        .task(id: propre) {
            guard !propre.isEmpty else { sorte = nil; pret = nil; panne = nil; return }
            try? await Task.sleep(for: .milliseconds(700))
            guard !Task.isCancelled else { return }
            let d = Comprendre.deviner(propre)
            sorte = d.sorte; sujet = d.sujet; ferme = d.ferme; essais += 1
        }
        .task(id: "\(essais) \(sorte?.rawValue ?? "") \(sujet) \(jour.timeIntervalSince1970)") { await essayer() }
        .safeAreaBar(edge: .bottom) {
            Button { if etat.creerWidget(montre, pret?.contenu) { fermer(); if depuisDiscussion { etat.ouvreWidgets = true } } else { refus = true } } label: { Text("Créer").font(.title3.bold()).frame(maxWidth: 420).padding(.vertical, 4) }
                .buttonStyle(.glassProminent).controlSize(.large).disabled(pret == nil || propre.isEmpty).padding(.horizontal, 20).padding(.bottom, 8)
        }
        .alert("Le widget n’a pas pu être enregistré", isPresented: $refus) { Button("Fermer", role: .cancel) {} } message: { Text("Dans Xcode, ajoutez App Groups dans Signing & Capabilities, puis réinstallez l’application.") }
    }

    @ViewBuilder private var reglages: some View {
        if ferme { Text("L’iPhone ne laisse aucune application lire cette information.").foregroundStyle(.red) }
        VStack(spacing: 0) {
            Picker("Source", selection: Binding { sorte ?? .texte } set: { sorte = $0; ferme = false }) { ForEach(Sorte.allCases) { Text($0.nom).tag($0) } }
                .pickerStyle(.navigationLink)
                .padding(.vertical, 12)
            if let question {
                Divider()
                HStack { Text(question); TextField(question, text: $sujet).labelsHidden().multilineTextAlignment(.trailing).foregroundStyle(.secondary) }.padding(.vertical, 12)
            }
            if sorte == .jours {
                Divider()
                DatePicker("Date", selection: $jour, displayedComponents: .date).padding(.vertical, 8)
            }
        }
        .padding(.horizontal, 16)
        .background(Color.carte, in: .rect(cornerRadius: 24))
        if sorte == .mails, panne == .compte || panne == .motDePasse {
            NavigationLink { RelierMail { essais += 1 } } label: { Text("Relier ma boîte mail").font(.headline).frame(maxWidth: .infinity).padding(.vertical, 4) }.buttonStyle(.glass).controlSize(.large)
        }
        if sorte == .recherche || sorte == .texte { Text("Mis à jour quand vous ouvrez Thanks Bob.").font(.footnote).foregroundStyle(.secondary) }
        Picker("Couleur", selection: $teinte) {
            Text("Bleu").tag(Teinte.bleu)
            Text("Clair").tag(Teinte.clair)
            Text("Nuit").tag(Teinte.nuit)
        }
        .pickerStyle(.segmented)
    }

    private func essayer() async {
        guard sorte != nil else { return }
        pret = nil; panne = nil; cherche = true
        try? await Task.sleep(for: .milliseconds(500))
        guard !Task.isCancelled else { return }
        do {
            let r = try await etat.essayer(voulu)
            guard !Task.isCancelled else { return }
            pret = r
        } catch {
            guard !Task.isCancelled else { return }
            panne = error as? PanneSource ?? .reseau
        }
        cherche = false
    }
}

struct RelierMail: View {
    var fait: () -> Void = {}
    @Environment(\.dismiss) private var fermer
    @State private var adresse = CompteMail.lire()?.adresse ?? ""
    @State private var motDePasse = ""
    @State private var serveur = CompteMail.lire()?.serveur ?? ""
    @State private var panne: String?
    @State private var essaie = false
    @State private var retirer = false
    private let deja = CompteMail.lire() != nil

    var body: some View {
        Form {
            Section {
                TextField("Adresse mail", text: $adresse).textContentType(.emailAddress).keyboardType(.emailAddress)
                SecureField("Mot de passe", text: $motDePasse).textContentType(.password)
                if CompteMail.aide(pour: adresse) == nil, adresse.contains("@"), !CompteMail.refuse(adresse) { TextField("Serveur", text: $serveur).keyboardType(.URL) }
            } footer: {
                VStack(alignment: .leading, spacing: 8) {
                    if CompteMail.refuse(adresse) {
                        Text("Outlook et Hotmail ne permettent pas cette connexion.").foregroundStyle(.red)
                    } else if let u = CompteMail.aide(pour: adresse) {
                        Text("Votre fournisseur demande un mot de passe créé exprès pour Thanks Bob, à la place de l’habituel.")
                        Link("Créer ce mot de passe", destination: u)
                    }
                    if let panne { Text(panne).foregroundStyle(.red) }
                    Text("Bob lit seulement l’expéditeur, l’objet et la date. Le mot de passe reste sur cet iPhone.")
                }
            }
            if deja { Button("Retirer cette boîte mail", role: .destructive) { retirer = true } }
        }
        .textInputAutocapitalization(.never)
        .autocorrectionDisabled()
        .fondApp()
        .navigationTitle("Boîte mail")
        .onChange(of: adresse) { serveur = CompteMail.serveur(pour: adresse) }
        .safeAreaBar(edge: .bottom) {
            Button { relier() } label: { Text(essaie ? "Je vérifie…" : "Relier").font(.title3.bold()).frame(maxWidth: 420).padding(.vertical, 4) }
                .buttonStyle(.glassProminent).controlSize(.large).disabled(essaie || motDePasse.isEmpty || serveur.isEmpty || CompteMail.refuse(adresse)).padding(.horizontal, 20).padding(.bottom, 8)
        }
        .alert("Retirer cette boîte mail ?", isPresented: $retirer) {
            Button("Retirer", role: .destructive) { CompteMail.garder(nil); fait(); fermer() }
            Button("Annuler", role: .cancel) {}
        }
    }

    private func relier() {
        essaie = true; panne = nil
        let a = adresse.trimmingCharacters(in: .whitespacesAndNewlines)
        // Google et Apple affichent ces mots de passe avec des espaces ou des tirets : Google veut les espaces retirés.
        let m = CompteMail.aide(pour: a) == nil ? motDePasse : motDePasse.replacingOccurrences(of: " ", with: "")
        let c = CompteMail(adresse: a, serveur: serveur.trimmingCharacters(in: .whitespacesAndNewlines), motDePasse: m)
        Task {
            do {
                _ = try await Imap.derniers(c, combien: 1)
                if CompteMail.garder(c) { fait(); fermer() } else { panne = String(localized: "Le mot de passe n’a pas pu être enregistré.") }
            } catch { panne = (error as? PanneSource ?? .reseau).dire }
            essaie = false
        }
    }
}
#endif
