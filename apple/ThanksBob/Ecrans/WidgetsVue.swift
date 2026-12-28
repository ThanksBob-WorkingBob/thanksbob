#if os(iOS)
import SwiftUI

/// Réglages > Widgets : ceux que la personne a créés pour son écran d'accueil.
struct WidgetsVue: View {
    @Environment(Etat.self) private var etat
    @State private var aSupprimer: WidgetCree?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 24) {
                if etat.widgets.isEmpty {
                    Text("Dites ce que vous voulez voir sur votre écran d’accueil. Bob l’écrit.").foregroundStyle(.secondary)
                } else {
                    ForEach(etat.widgets) { w in
                        VStack(spacing: 10) {
                            Apercu(widget: w, ecrit: etat.widgetEnCours == w.id)
                            HStack {
                                Button("Réécrire", systemImage: "arrow.clockwise") { etat.remplir(w.id) }.disabled(etat.widgetEnCours != nil || etat.enCours != nil)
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
                    Text("Bob réécrit vos widgets une fois par jour, quand vous ouvrez Thanks Bob.").font(.footnote).foregroundStyle(.secondary)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .colonne()
        }
        .fondApp()
        .navigationTitle("Widgets")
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
    var ecrit = false

    var body: some View {
        VueWidget(widget: widget, attente: ecrit ? "Bob écrit…" : "Bob écrira ici.")
            .padding(16)
            .frame(maxWidth: 364)
            .frame(height: 164)
            .background(widget.teinte.fond, in: .rect(cornerRadius: 26))
            .frame(maxWidth: .infinity)
            .accessibilityElement(children: .combine)
    }
}

struct CreerWidget: View {
    @Environment(Etat.self) private var etat
    @Environment(\.dismiss) private var fermer
    @State private var demande = ""
    @State private var teinte = Teinte.bleu
    @State private var refus = false
    private let idees = [String(localized: "Une idée de repas pour ce soir"), String(localized: "Un mot d’anglais par jour"), String(localized: "Une pensée pour bien commencer")]

    private var propre: String { demande.trimmingCharacters(in: .whitespacesAndNewlines) }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                Apercu(widget: WidgetCree(demande: propre.isEmpty ? String(localized: "Votre widget") : propre, teinte: teinte))
                Text("Que doit-il montrer ?").font(.headline)
                TextField("Une idée de repas pour ce soir", text: $demande, axis: .vertical)
                    .textFieldStyle(.plain)
                    .lineLimit(1...3)
                    .carte()
                VStack(spacing: 8) {
                    ForEach(idees, id: \.self) { i in Button { demande = i } label: { Text(i).carte() }.buttonStyle(.plain) }
                }
                Text("Couleur").font(.headline)
                Picker("Couleur", selection: $teinte) {
                    Text("Bleu").tag(Teinte.bleu)
                    Text("Clair").tag(Teinte.clair)
                    Text("Nuit").tag(Teinte.nuit)
                }
                .pickerStyle(.segmented)
            }
            .colonne()
        }
        .scrollDismissesKeyboard(.interactively)
        .fondApp()
        .navigationTitle("Créer un widget")
        .safeAreaBar(edge: .bottom) {
            Button { if etat.creerWidget(propre, teinte) { fermer() } else { refus = true } } label: { Text("Créer").font(.title3.bold()).frame(maxWidth: 420).padding(.vertical, 4) }
                .buttonStyle(.glassProminent).controlSize(.large).disabled(propre.isEmpty).padding(.horizontal, 20).padding(.bottom, 8)
        }
        .alert("Le widget n’a pas pu être enregistré", isPresented: $refus) { Button("Fermer", role: .cancel) {} } message: { Text("Dans Xcode, ajoutez App Groups dans Signing & Capabilities, puis réinstallez l’application.") }
    }
}
#endif
