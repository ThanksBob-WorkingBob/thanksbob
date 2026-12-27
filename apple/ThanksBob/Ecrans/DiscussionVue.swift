import AVFoundation
import SwiftUI

struct DiscussionVue: View {
    let id: UUID
    @Environment(Etat.self) private var etat
    @State private var choixModele = false
    @State private var voix = AVSpeechSynthesizer()

    var body: some View {
        if let d = etat.discussion(id) {
            ScrollViewReader { defilement in
                ScrollView {
                    VStack(alignment: .leading, spacing: 18) {
                        if d.messages.isEmpty { exemples(d.outil) }
                        ForEach(d.messages) { m in
                            Group { if m.deMoi { demande(m) } else { reponse(m, derniere: m.id == d.messages.last?.id) } }
                                .id(m.id)
                        }
                        if etat.enCours == id {
                            HStack { Symbole(reflechit: true); Text("Je réfléchis…") }
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .colonne()
                }
                .fondApp()
                .onChange(of: d.messages.count) {
                    if let q = d.messages.last(where: { $0.deMoi }) { withAnimation { defilement.scrollTo(q.id, anchor: .top) } }
                }
            }
            .navigationTitle(d.outil.nom)
            #if os(iOS)
            .navigationBarTitleDisplayMode(.inline)
            .toolbarVisibility(.hidden, for: .tabBar)
            #endif
            .toolbar {
                ToolbarItem(placement: .primaryAction) {
                    Button(etat.modele.nom) { choixModele = true }.accessibilityHint("Changer de modèle")
                }
            }
            .safeAreaBar(edge: .bottom) {
                VStack(spacing: 0) {
                    Composeur(invite: "Message", occupe: etat.enCours != nil) { t in Task { await etat.envoyer(t, dans: id) } }
                    Text("L’IA peut se tromper.").font(.footnote).foregroundStyle(.secondary).padding(.bottom, 6)
                }
            }
            .sheet(isPresented: $choixModele) { ChoixModele { etat.utiliser($0) } }
            .onDisappear { voix.stopSpeaking(at: .immediate) }
        } else {
            ContentUnavailableView("Discussion supprimée", systemImage: "bubble.left")
        }
    }

    private func exemples(_ outil: Outil) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(outil.invitation).font(.title.bold())
            ForEach(outil.exemples, id: \.self) { e in
                Button { Task { await etat.envoyer(e.demande, dans: id) } } label: { Text(e.demande).multilineTextAlignment(.leading).carte() }
                    .buttonStyle(.plain)
            }
        }
    }

    private func demande(_ m: Message) -> some View {
        Text(m.texte)
            .foregroundStyle(Color.fond)
            .padding(.horizontal, 16)
            .padding(.vertical, 11)
            .background(.primary, in: .rect(cornerRadius: 22))
            .frame(maxWidth: .infinity, alignment: .trailing)
            .padding(.leading, 48)
    }

    private func reponse(_ m: Message, derniere: Bool) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Symbole()
            Text(m.texte).font(.title3).textSelection(.enabled)
            HStack(spacing: 8) {
                Button("Écouter", systemImage: "speaker.wave.2") { ecouter(m.texte) }
                if derniere, m.texte != Outil.inconnue {
                    Button("Plus court") { Task { await etat.envoyer("Plus court", dans: id, courte: true) } }
                        .disabled(etat.enCours != nil)
                }
                ShareLink(item: m.texte) { Label("Partager", systemImage: "square.and.arrow.up") }.labelStyle(.iconOnly)
            }
            .buttonStyle(.bordered)
            .buttonBorderShape(.capsule)
            .tint(.primary)
        }
    }

    private func ecouter(_ texte: String) {
        if voix.isSpeaking { voix.stopSpeaking(at: .immediate); return }
        let lecture = AVSpeechUtterance(string: texte)
        lecture.voice = AVSpeechSynthesisVoice(language: "fr-FR")
        voix.speak(lecture)
    }
}

struct ChoixModele: View {
    let choisir: (Modele) -> Void
    @Environment(Etat.self) private var etat
    @Environment(\.dismiss) private var fermer

    var body: some View {
        NavigationStack {
            List(Modele.catalogue.filter { etat.utilisable($0) }) { m in
                Button { choisir(m); fermer() } label: { LigneModele(modele: m) }.buttonStyle(.plain)
            }
            .navigationTitle("Choisir un modèle")
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Fermer") { fermer() } } }
        }
        .presentationDetents([.medium, .large])
        #if os(macOS)
        .frame(width: 420, height: 440)
        #endif
    }
}
