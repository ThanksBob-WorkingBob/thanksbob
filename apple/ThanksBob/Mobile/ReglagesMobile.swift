#if os(iOS)
import Suivi
import SwiftUI

/// Les réglages de Working Bob sur téléphone : le mode, GitHub, être prévenu. Le reste se règle sur l'ordinateur.
struct ReglagesMobile: View {
    @Environment(Etat.self) private var etat
    @Environment(SuiviMobile.self) private var suivi
    @State private var question: Question?
    /// Pour les photos d'essai : la page « Relier GitHub », ouverte.
    @State private var relier = EssaiMobile.ecran == "relier"

    var body: some View {
        Form {
            Section { Bascule(working: Binding { etat.donnees.workingBob == true } set: { etat.passer(working: $0, reglages: true) }) }
            Section {
                if suivi.exemple {
                    LabeledContent(L("Compte"), value: L("Exemple"))
                    NavigationLink(L("Relier GitHub")) { RelierGitHub() }
                    Button(L("Quitter l’exemple")) { suivi.oublier() }
                } else if suivi.relie {
                    LabeledContent(L("Compte"), value: suivi.garde.compte ?? "")
                    LabeledContent(L("Projets suivis"), value: String(suivi.garde.projets.count))
                    NavigationLink(L("Changer de clé")) { RelierGitHub() }
                    Button(L("Retirer GitHub de cet iPhone"), role: .destructive) {
                        question = Question(titre: L("Retirer GitHub de cet iPhone ?"), dit: L("La clé est effacée de cet iPhone. Vos projets ne changent pas."), oui: L("Retirer"), danger: true) { suivi.oublier() }
                    }
                } else {
                    NavigationLink(L("Relier GitHub")) { RelierGitHub() }
                    Button(L("Voir un exemple")) { suivi.voirExemple() }
                }
            } header: {
                Text(verbatim: "GitHub")
            } footer: {
                Text(L("Le téléphone parle directement à GitHub. Votre clé reste dans le trousseau de cet iPhone."))
            }
            Section {
                Toggle(L("Me prévenir"), isOn: Binding { suivi.garde.prevenir == true } set: { prevenir($0) }).disabled(!suivi.relie || suivi.exemple)
            } footer: {
                Text(L("Quand Bob a fini ou attend votre accord. L’iPhone regarde GitHub de temps en temps, même fermé : c’est lui qui choisit le moment. Rien ne passe par un autre serveur."))
            }
            Section {
                Text(L("L’éditeur, le terminal, le navigateur et les IA pour coder restent sur l’ordinateur. Ici, vous suivez, vous décidez, vous confiez.")).foregroundStyle(.secondary)
            } header: {
                Text(L("Sur l’ordinateur"))
            }
            Section { ChoixLogo() } header: { Text(L("Logo de l’application")) } footer: {
                Text(verbatim: "Working Bob \(Version.ici)").font(.footnote).frame(maxWidth: .infinity).padding(.top, 20)
            }
        }
        .formStyle(.grouped)
        .fondMobile()
        .navigationTitle(L("Réglages"))
        .navigationDestination(isPresented: $relier) { RelierGitHub() }
        .question($question)
    }

    private func prevenir(_ oui: Bool) {
        guard oui else { suivi.garde.prevenir = false; Prevenir.oublier(); Prevenir.pastille(0); return }
        Task {
            guard await Prevenir.demander() else { suivi.annonce = L("Autorisez les notifications pour Thanks Bob, dans les réglages de l’iPhone."); return }
            suivi.garde.prevenir = true
            Prevenir.prevoir(); Prevenir.pastille(suivi.partie(.decider).count)
        }
    }
}

/// Relier GitHub : une clé que la personne crée elle-même, pour ses projets seulement.
struct RelierGitHub: View {
    @Environment(SuiviMobile.self) private var suivi
    @Environment(\.dismiss) private var fermer
    @State private var cle = ""
    @State private var envoi = false

    var body: some View {
        Form {
            Section {
                Text(L("La page de GitHub s’ouvre déjà remplie. Choisissez vos projets, puis touchez « Generate token » tout en bas."))
                Link(destination: URL(string: GitHub.pageCle)!) { Label(L("Créer ma clé sur GitHub"), systemImage: "arrow.up.right.square") }
            } header: {
                Text(L("1. Créez votre clé"))
            }
            Section {
                SecureField(L("Clé GitHub"), text: $cle).textInputAutocapitalization(.never).autocorrectionDisabled().textContentType(.password).onSubmit(relier)
                PasteButton(payloadType: String.self) { if let c = $0.first { cle = c.trimmingCharacters(in: .whitespacesAndNewlines) } }
            } header: {
                Text(L("2. Collez-la ici"))
            } footer: {
                Text(L("Elle permet de lire vos projets, de fusionner, de commenter, d’écrire des tickets et d’arrêter des essais. Elle ne sert qu’entre cet iPhone et GitHub."))
            }
            Section {
                Button(action: relier) {
                    HStack { Text(L("Relier GitHub")).font(.headline); if envoi { Spacer(); ProgressView() } }
                }
                .disabled(cle.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || envoi)
            }
        }
        .formStyle(.grouped)
        .fondMobile()
        .navigationTitle(L("Relier GitHub"))
        .navigationBarTitleDisplayMode(.inline)
    }

    private func relier() {
        guard !envoi else { return }
        envoi = true
        Task {
            if await suivi.relier(cle) { cle = ""; fermer() }
            envoi = false
        }
    }
}

/// Pour les photos d'essai : l'application s'ouvre sur l'exemple, au bon onglet.
///   THANKSBOB_ESSAI=mobile THANKSBOB_ECRAN=projets
enum EssaiMobile {
    static let actif = ProcessInfo.processInfo.environment["THANKSBOB_ESSAI"] == "mobile"
    static let ecran = actif ? ProcessInfo.processInfo.environment["THANKSBOB_ECRAN"] ?? "" : ""
    static var onglet: NavigationMobile.Onglet? { ecran == "projets" ? .projets : ecran == "reglages" || ecran == "relier" ? .reglages : nil }

    @MainActor static func preparer(_ etat: Etat) {
        guard actif else { return }
        etat.donnees.bienvenueVue = true; etat.donnees.workingBob = ecran == "accueil" ? nil : true
        if ecran == "relier" || ecran == "accueil" { SuiviMobile.commun.oublier() } else { SuiviMobile.commun.voirExemple() }
        print("ESSAI mobile, écran \(ecran.isEmpty ? "travaux" : ecran), langue \(Locale.current.language.languageCode?.identifier ?? "?")")
        guard SuiviMobile.commun.exemple else { return }
        // L'exemple passe par le même code que GitHub : s'il se range en trois parties ici, le vrai le fera aussi.
        Task {
            let s = SuiviMobile.commun
            for _ in 0..<50 where s.copie.maj == nil { try? await Task.sleep(for: .milliseconds(200)) }
            let n = [Travail.Rang.decider, .enCours, .termine].map { s.partie($0).count }
            print("ESSAI mobile : \(n[0]) à décider, \(n[1]) en cours, \(n[2]) terminés\(n.contains(0) ? " RATÉ" : "")")
        }
    }
}
#endif
