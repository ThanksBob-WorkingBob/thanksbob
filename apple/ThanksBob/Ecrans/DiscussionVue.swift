import AVFoundation
import SwiftUI
import UniformTypeIdentifiers

struct DiscussionVue: View {
    let id: UUID
    @Environment(Etat.self) private var etat
    @State private var choixModele = false
    @State private var choixFichier = false
    @State private var illisible = false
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
                            if etat.enDirect.isEmpty {
                                HStack { Mascotte(geste: .pense, cote: 76); Text("Je réfléchis…") }
                            } else {
                                VStack(alignment: .leading, spacing: 12) { Mascotte(geste: .pense, cote: 76); Text(miseEnForme(etat.enDirect)).font(.title3) }
                            }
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
                    Button(etat.modele?.nom ?? String(localized: "Installer une IA")) { if etat.modele == nil { etat.besoinIA = true } else { choixModele = true } }.accessibilityHint("Changer d’IA")
                }
            }
            .safeAreaBar(edge: .bottom) {
                VStack(spacing: 0) {
                    Composeur(invite: String(localized: "Message"), occupe: etat.enCours != nil, arreter: etat.enCours == id ? { etat.arreter() } : nil) { etat.envoyer($0, dans: id) }
                    Text("L’IA peut se tromper.").font(.footnote).foregroundStyle(.secondary).padding(.bottom, 6)
                }
            }
            .sheet(isPresented: $choixModele) { ChoixModele { etat.utiliser($0) } }
            .fileImporter(isPresented: $choixFichier, allowedContentTypes: Document.types) { r in
                guard let url = try? r.get() else { return }
                Task {
                    if let t = await Document.lire(url) { etat.envoyer(String(localized: "Expliquez-moi « \(url.lastPathComponent) »"), piece: t, dans: id) } else { illisible = true }
                }
            }
            .alert("Aucun texte trouvé dans ce document", isPresented: $illisible) {} message: { Text("Essayez une photo nette de la page.") }
            .onChange(of: etat.enCours) { avant, _ in
                if avant == id, etat.donnees.lire == true, let m = d.messages.last, !m.deMoi, m.panne != true { ecouter(m.texte) }
            }
            .onDisappear { voix.stopSpeaking(at: .immediate) }
        } else {
            ContentUnavailableView("Discussion supprimée", systemImage: "bubble.left")
        }
    }

    private func exemples(_ outil: Outil) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(outil.invitation).font(.title.bold())
            if outil == .document {
                Button("Choisir un fichier", systemImage: "doc.badge.plus") { choixFichier = true }
                    .buttonStyle(.glassProminent).buttonBorderShape(.capsule).controlSize(.large)
            }
            ForEach(outil.exemples, id: \.self) { e in
                Button { etat.envoyer(e.demande, piece: e.piece, dans: id) } label: { Text(e.demande).multilineTextAlignment(.leading).carte() }
                    .buttonStyle(.plain)
            }
        }
    }

    private func demande(_ m: Message) -> some View {
        Text(m.texte)
            .foregroundStyle(.white)
            .padding(.horizontal, 16)
            .padding(.vertical, 11)
            .background(Color.marque, in: .rect(cornerRadius: 22))
            .frame(maxWidth: .infinity, alignment: .trailing)
            .padding(.leading, 48)
    }

    private func reponse(_ m: Message, derniere: Bool) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            // Bob accompagne la dernière réponse ; les autres gardent le logo.
            if derniere, etat.enCours != id { Mascotte(cote: 76) } else { Symbole() }
            Text(miseEnForme(m.texte)).font(.title3)
                #if os(macOS)
                .textSelection(.enabled) // sur iPhone, un appui long surlignerait la page : « Partager » permet de copier
                #endif
            HStack(spacing: 8) {
                if m.panne != true { Button("Écouter", systemImage: "speaker.wave.2") { ecouter(m.texte) } }
                if derniere, m.panne != true {
                    Button("Plus court") { etat.envoyer(String(localized: "Redites-le en plus court."), dans: id) }
                        .disabled(etat.enCours != nil)
                }
                if m.panne != true { ShareLink(item: m.texte) { Label("Partager", systemImage: "square.and.arrow.up") }.labelStyle(.iconOnly) }
            }
            .buttonStyle(.bordered)
            .buttonBorderShape(.capsule)
            .tint(.primary)
        }
    }

    /// Gras et italique ; les retours à la ligne restent.
    private func miseEnForme(_ t: String) -> AttributedString {
        (try? AttributedString(markdown: t, options: .init(interpretedSyntax: .inlineOnlyPreservingWhitespace))) ?? AttributedString(t)
    }

    private func ecouter(_ texte: String) {
        if voix.isSpeaking { voix.stopSpeaking(at: .immediate); return }
        let lecture = AVSpeechUtterance(string: texte)
        lecture.voice = AVSpeechSynthesisVoice(language: Langue.voix)
        voix.speak(lecture)
    }
}

struct ChoixModele: View {
    let choisir: (Modele) -> Void
    @Environment(Etat.self) private var etat
    @Environment(\.dismiss) private var fermer

    var body: some View {
        NavigationStack {
            List(Modele.catalogue.filter { etat.installe($0) }) { m in
                Button { choisir(m); fermer() } label: { LigneModele(modele: m) }.buttonStyle(.plain)
            }
            .navigationTitle("Choisir une IA")
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Fermer") { fermer() } } }
        }
        .presentationDetents([.medium, .large])
        #if os(macOS)
        .frame(width: 420, height: 440)
        #endif
    }
}
