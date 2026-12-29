import SwiftUI

/// Une nouvelle session : la demande d'abord, puis le projet, la branche de départ, l'IA et la machine, déjà remplis.
struct Nouveau: View {
    @Environment(Maquette.self) private var maquette
    @State private var texte: String
    @State private var projet = Exemples.projets[0]
    @State private var branche = "main"
    @State private var outil = Outil.auto
    @State private var lieu = Lieu.serveur
    @State private var plan = true
    let fini: (UUID) -> Void

    init(texte: String, fini: @escaping (UUID) -> Void) { _texte = State(initialValue: texte); self.fini = fini }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Pas.xl) {
                VStack(alignment: .leading, spacing: Pas.m) {
                    TextField("Que doit faire Bob ?", text: $texte, axis: .vertical)
                        .lineLimit(4...8).font(.body).foregroundStyle(Theme.encre)
                    HStack(spacing: Pas.s) {
                        Button("Dicter", systemImage: "mic") {}.buttonStyle(Creux(petit: true))
                        Button("Joindre", systemImage: "paperclip") {}.buttonStyle(Creux(petit: true))
                        Spacer(minLength: 0)
                        Button {
                            let id = maquette.lancer(texte, projet: projet, outil: outil, lieu: lieu, plan: plan)
                            texte = ""
                            fini(id)
                        } label: {
                            Image(systemName: "arrow.up").font(.subheadline.weight(.bold)).foregroundStyle(.black).frame(width: 36, height: 36)
                                .background(Color.white.opacity(texte.isEmpty ? 0.25 : 1), in: .circle)
                        }
                        .buttonStyle(.plain).disabled(texte.isEmpty).accessibilityLabel("Lancer la session")
                    }
                }
                .padding(Pas.l).background(Theme.carte, in: .rect(cornerRadius: 20))
                .overlay(RoundedRectangle(cornerRadius: 20).strokeBorder(Theme.trait))

                VStack(spacing: 0) {
                    choix("Projet", "folder", projet, code: true) {
                        Picker("Projet", selection: $projet) { ForEach(Exemples.projets, id: \.self) { Text($0).tag($0) } }
                    }
                    Trait(retrait: Pas.l + 30)
                    choix("Branche de départ", "arrow.triangle.branch", branche, code: true) {
                        Picker("Branche de départ", selection: $branche) { ForEach(["main", "develop", "feat/paiement-carte"], id: \.self) { Text($0).tag($0) } }
                    }
                    Trait(retrait: Pas.l + 30)
                    choix("IA", "sparkles", outil.nom, code: false) {
                        Picker("IA", selection: $outil) { ForEach(Outil.allCases) { Text(reste($0)).tag($0) } }
                    }
                    Text(note).font(.caption).foregroundStyle(Theme.eteint).fixedSize(horizontal: false, vertical: true)
                        .frame(maxWidth: .infinity, alignment: .leading).padding(.leading, Pas.l + 30).padding(.trailing, Pas.l).padding(.bottom, Pas.m)
                    Trait(retrait: Pas.l + 30)
                    choix("Machine", lieu.image, lieu.nom, code: false) {
                        Picker("Machine", selection: $lieu) {
                            Text(Lieu.serveur.nom).tag(Lieu.serveur)
                            Text(Lieu.enLigne.nom).tag(Lieu.enLigne)
                        }
                        Section("Mon ordinateur est éteint") {}
                    }
                    Trait(retrait: Pas.l + 30)
                    Toggle(isOn: $plan) {
                        HStack(spacing: Pas.m) {
                            Image(systemName: "list.bullet.clipboard").font(.footnote).foregroundStyle(Theme.doux).frame(width: 18)
                            VStack(alignment: .leading, spacing: 2) {
                                Text("Plan d’abord").font(.subheadline).foregroundStyle(Theme.encre)
                                Text("Bob propose un plan. Il n’écrit qu’après votre accord.").font(.caption).foregroundStyle(Theme.eteint)
                            }
                        }
                    }
                    .tint(Theme.bleu).padding(.horizontal, Pas.l).padding(.vertical, Pas.m)
                }
                .background(Theme.carte, in: .rect(cornerRadius: 20))

                VStack(alignment: .leading, spacing: Pas.s) {
                    Rubrique("Partir d’un ticket")
                    VStack(spacing: 0) {
                        ForEach(Array(maquette.tickets.enumerated()), id: \.element.id) { i, t in
                            if i > 0 { Trait(retrait: Pas.l) }
                            Button { texte = "Règle le ticket #\(t.numero) : \(t.titre)."; projet = t.projet } label: {
                                HStack(spacing: Pas.m) {
                                    Text(verbatim: "#\(t.numero)").font(.code(12)).foregroundStyle(Theme.eteint)
                                    Text(t.titre).font(.subheadline).foregroundStyle(Theme.encre).lineLimit(2).multilineTextAlignment(.leading)
                                    Spacer(minLength: 0)
                                }
                                .padding(.horizontal, Pas.l).padding(.vertical, Pas.m).frame(minHeight: 46).contentShape(.rect)
                            }
                            .buttonStyle(.plain)
                        }
                    }
                    .background(Theme.carte, in: .rect(cornerRadius: 20))
                }
            }
            .padding(.horizontal, Pas.bord).padding(.bottom, Pas.xl)
        }
        .scrollDismissesKeyboard(.interactively)
        .background(Theme.fond)
        .safeAreaInset(edge: .top, spacing: 0) { Entete(boutons: false) { Text("Nouvelle session") } }
    }

    /// Le nom de l'IA dans le menu, avec ce qu'il lui reste.
    private func reste(_ o: Outil) -> String {
        if let a = Exemples.abonnements.first(where: { $0.outil == o }) { return "\(o.nom) · \(a.pourcent) % restant" }
        return o == .libre ? o.nom + " · sans limite, sur le serveur" : o.nom
    }
    /// Sous le choix : pourquoi cette IA, ou ce qu'il lui reste.
    private var note: String {
        switch outil {
        case .auto: return "Auto prendra Claude Code : il reste 13 % à Codex cette semaine."
        case .libre: return "IA libre, sur le serveur de Paris. Aucune limite d’abonnement."
        default:
            guard let a = Exemples.abonnements.first(where: { $0.outil == outil }) else { return "" }
            return "\(a.pourcent) % restant · " + a.repartSemaine.lowercased() + " · " + a.rythme
        }
    }

    private func choix<M: View>(_ titre: String, _ image: String, _ valeur: String, code: Bool, @ViewBuilder menu: () -> M) -> some View {
        Menu { menu() } label: {
            HStack(spacing: Pas.m) {
                Image(systemName: image).font(.footnote).foregroundStyle(Theme.doux).frame(width: 18)
                Text(titre).font(.subheadline).foregroundStyle(Theme.encre)
                Spacer(minLength: Pas.s)
                Text(valeur).font(code ? Font.code(13) : Font.subheadline).foregroundStyle(Theme.doux).lineLimit(1)
                Image(systemName: "chevron.up.chevron.down").font(.caption2.weight(.semibold)).foregroundStyle(Theme.eteint)
            }
            .padding(.horizontal, Pas.l).frame(height: 50).contentShape(.rect)
        }
        .buttonStyle(.plain)
    }
}
