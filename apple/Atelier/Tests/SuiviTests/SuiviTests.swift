import XCTest
@testable import Suivi

private let projet = "vous/boutique"
private let patch = "@@ -1,4 +1,4 @@\n // Prix avec la TVA\n export function prix(ht) {\n-  return ht * 1.25;\n+  return ht * 1.2;\n }\n\\ No newline at end of file"

/// Le téléphone face à un faux GitHub : les mêmes demandes, les mêmes réponses, sans Internet.
final class SuiviTests: XCTestCase {
    private func scene() -> (FauxGitHub, ProjetSuivi) {
        let f = FauxGitHub()
        f.projet(projet, prive: true)
        f.essais(projet, [("Essais", .reussis)])
        f.demande(projet, "Corriger la TVA", texte: "Elle était à 25 %.", essais: [("Essais", .reussis), ("Site", .reussis)], fichiers: [("src/prix.js", patch)], avis: [("bob", "C’est prêt.")])          // 1
        f.demande(projet, "Page de contact", ilYA: 60, essais: [("Essais", .enCours)])                                                                                                     // 2
        f.demande(projet, "Refaire le panier", brouillon: true, ilYA: 120)                                                                                                                  // 3
        f.demande(projet, "Changer la police", ilYA: 180, essais: [("Essais", .rates), ("Site", .reussis)])                                                                                 // 4
        f.demande(projet, "Mettre à jour les dépendances", conflit: true, ilYA: 240, essais: [("Essais", .reussis)])                                                                        // 5
        f.demande(projet, "Ajouter le logo", fusionnee: true, ilYA: 3600)                                                                                                                   // 6
        f.demande(projet, "Vieille demande", fusionnee: true, ilYA: 40 * 86400)                                                                                                             // 7
        f.ticket(projet, "Traduire la page d’accueil", ilYA: 300)                                                                                                                           // 8
        f.ticket(projet, "Ticket d’un visiteur", auteur: "quelquun", ilYA: 30)                                                                                                              // 9
        f.ticket(projet, "Corriger le pied de page", ferme: true, ilYA: 7200)                                                                                                               // 10
        return (f, ProjetSuivi(nom: projet, prive: true))
    }
    private func charger(_ f: FauxGitHub, _ p: ProjetSuivi) async throws -> [Travail] {
        try await f.github.tout([p], de: f.compte, depuis: Date().addingTimeInterval(-14 * 86400)).travaux
    }
    private func attendre<T>(_ panne: PanneGitHub, _ f: () async throws -> T, ligne: UInt = #line) async {
        do { _ = try await f(); XCTFail("aucune panne", line: ligne) } catch { XCTAssertEqual(error as? PanneGitHub, panne, line: ligne) }
    }

    // MARK: Suivre

    func testTroisParties() async throws {
        let (f, p) = scene(), l = try await charger(f, p)
        XCTAssertEqual(l.rang(.decider).map(\.numero), [1, 4, 5])
        XCTAssertEqual(l.rang(.enCours).map(\.numero), [2, 3, 8])                // le ticket du visiteur n'est pas un travail confié
        XCTAssertEqual(l.rang(.termine).map(\.numero), [6, 10])                  // la vieille demande est sortie de l'écran
        let n = { (x: Int) in l.first(where: { $0.numero == x })! }
        XCTAssertEqual(n(1).essais, .reussis); XCTAssertEqual(n(1).actions, [.fusionner, .refuser])
        XCTAssertEqual(n(2).essais, .enCours); XCTAssertEqual(n(2).actions, [.arreter])
        XCTAssertEqual(n(3).actions, [])
        XCTAssertEqual(n(4).essais, .rates); XCTAssertEqual(n(4).actions, [.changer, .refuser]); XCTAssertTrue(n(4).fusionnable)
        XCTAssertTrue(n(5).conflit); XCTAssertEqual(n(5).actions, [.changer, .refuser]); XCTAssertFalse(n(5).fusionnable)
        XCTAssertTrue(n(6).fusionne); XCTAssertEqual(n(8).sorte, .ticket); XCTAssertEqual(n(1).branche, "bob/travail"); XCTAssertEqual(n(1).base, "main")
        XCTAssertEqual(n(1).id, "vous/boutique#1"); XCTAssertEqual(n(1).adresse, "https://github.com/vous/boutique/pull/1")
    }
    func testProjets() async throws {
        let (f, p) = scene()
        let d = try await f.github.depots()
        XCTAssertEqual(d, [p]); XCTAssertEqual(d[0].court, "boutique")
        let nom = try await f.github.compte(); XCTAssertEqual(nom, "vous")
        let r = try await f.github.tout([p, ProjetSuivi(nom: "vous/disparu")], de: "vous", depuis: .distantPast)
        XCTAssertEqual(r.perdus, ["vous/disparu"]); XCTAssertEqual(r.branches, [projet: .reussis]); XCTAssertEqual(r.travaux.count, 9)
        let k = try await f.github.tickets(projet); XCTAssertEqual(k.map(\.numero), [9, 8])   // la page du projet montre tous les tickets ouverts
    }
    func testDetail() async throws {
        let (f, p) = scene(), l = try await charger(f, p)
        let d = try await f.github.detail(l.first(where: { $0.numero == 1 })!)
        XCTAssertEqual(d.texte, "Elle était à 25 %."); XCTAssertEqual([d.ajouts, d.retraits, d.fichiersChanges], [1, 1, 1])
        XCTAssertEqual(d.fichiers.map(\.nom), ["src/prix.js"]); XCTAssertEqual(d.fichiers[0].sorte, .change)
        XCTAssertEqual(d.fichiers[0].lignes.map(\.genre), [.repere, .contexte, .contexte, .retrait, .ajout, .contexte])
        XCTAssertEqual(d.fichiers[0].lignes[4].texte, "  return ht * 1.2;")
        XCTAssertEqual(d.commentaires.map(\.texte), ["C’est prêt."]); XCTAssertEqual(d.travail.lancers.map(\.nom), ["Essais", "Site"])
        let k = try await f.github.detail(l.first(where: { $0.numero == 8 })!)
        XCTAssertEqual(k.travail.titre, "Traduire la page d’accueil"); XCTAssertTrue(k.fichiers.isEmpty)
    }

    // MARK: Décider, confier

    func testFusionner() async throws {
        let (f, p) = scene()
        var l = try await charger(f, p)
        try await f.github.fusionner(l.first(where: { $0.numero == 1 })!)
        XCTAssertTrue(f.journal.contains("PUT /repos/vous/boutique/pulls/1/merge"))
        await attendre(.refus("Pull Request is not mergeable")) { try await f.github.fusionner(l.first(where: { $0.numero == 5 })!) }   // conflit
        var vieux = l.first(where: { $0.numero == 4 })!; vieux.tete = "autre"
        await attendre(.refus("Head branch was modified. Review and try the merge again.")) { try await f.github.fusionner(vieux) }   // la branche a bougé depuis la relecture
        l = try await charger(f, p)
        XCTAssertEqual(l.rang(.decider).map(\.numero), [4, 5]); XCTAssertEqual(l.rang(.termine).first?.numero, 1); XCTAssertTrue(l.rang(.termine)[0].fusionne)
    }
    func testRefuserArreterRelancer() async throws {
        let (f, p) = scene()
        var l = try await charger(f, p)
        let n = { (x: Int) in l.first(where: { $0.numero == x })! }
        try await f.github.fermer(n(5))
        try await f.github.arreter(n(2))
        try await f.github.arreter(n(1))          // rien ne tourne : rien n'est demandé
        XCTAssertEqual(f.journal.filter { $0.hasSuffix("/cancel") }.count, 1)
        try await f.github.relancer(n(4))
        l = try await charger(f, p)
        XCTAssertFalse(n(5).ouvert); XCTAssertFalse(n(5).fusionne); XCTAssertEqual(n(5).rang, .termine)
        XCTAssertEqual(n(2).essais, .arretes); XCTAssertEqual(n(2).rang, .decider); XCTAssertEqual(n(2).actions, [.changer, .refuser])
        XCTAssertEqual(n(4).essais, .enCours); XCTAssertEqual(n(4).rang, .enCours)
        f.finir(projet, 4, essais: .reussis)
        l = try await charger(f, p)
        XCTAssertEqual(n(4).actions, [.fusionner, .refuser])
    }
    func testConfierCommenter() async throws {
        let (f, p) = scene()
        let t = try await f.github.confier("Ajoute une page « Livraison » avec les délais et les prix. Mets un lien dans le pied de page, et traduis-la en anglais.", a: projet)
        XCTAssertEqual(t.titre, "Ajoute une page « Livraison » avec les délais et les prix"); XCTAssertEqual(t.sorte, .ticket); XCTAssertEqual(t.rang, .enCours); XCTAssertEqual(t.auteur, "vous")
        try await f.github.commenter(t, "En bleu, s’il vous plaît.")
        var d = try await f.github.detail(t)
        XCTAssertTrue(d.texte.hasSuffix("traduis-la en anglais.")); XCTAssertEqual(d.commentaires.map(\.texte), ["En bleu, s’il vous plaît."])
        try await f.github.fermer(t)
        d = try await f.github.detail(t); XCTAssertFalse(d.travail.ouvert)
        try await f.github.fermer(t, ouvert: true)
        let l = try await charger(f, p); XCTAssertEqual(l.rang(.enCours).first?.numero, t.numero)
    }
    func testPannes() async throws {
        let (f, p) = scene()
        await attendre(.cle) { try await GitHub(cle: "", porteur: f.porteur).compte() }
        await attendre(.cle) { try await GitHub(cle: "mauvaise", porteur: f.porteur).compte() }
        await attendre(.introuvable) { try await f.github.fusionner(Travail(projet: "vous/disparu", numero: 1, sorte: .demande, titre: "")) }
        f.panne = 403; await attendre(.droit) { try await self.charger(f, p) }
        f.panne = 500; await attendre(.reseau) { try await self.charger(f, p) }
    }

    // MARK: Prévenir

    func testAnnonces() async throws {
        let (f, p) = scene()
        var l = try await charger(f, p)
        XCTAssertEqual(Annonce.entre(nil, l), [])                                   // premier regard : on ne dit rien
        var vus = Annonce.marques(l)
        XCTAssertEqual(Annonce.entre(vus, l), [])
        f.finir(projet, 2, essais: .reussis); f.finir(projet, 1, essais: .rates); f.terminer(projet, 8); f.fusionner(projet, 5)
        let n = f.demande(projet, "Nouvelle demande de Bob", essais: [("Essais", .reussis)])
        l = try await charger(f, p)
        let a = Annonce.entre(vus, l)
        XCTAssertEqual(Set(a.map { "\($0.sorte.rawValue) \($0.travail.numero)" }), ["accord 2", "rates 1", "fini 8", "fini 5", "accord \(n)"])
        vus = Annonce.marques(l)
        // Ce que la personne fait elle-même ne la prévient pas : ses marques sont mises à jour aussitôt.
        try await f.github.fusionner(l.first(where: { $0.numero == 2 })!); try await f.github.fermer(l.first(where: { $0.numero == 4 })!)
        l = try await charger(f, p)
        XCTAssertEqual(Annonce.entre(vus, l).map(\.travail.numero), [2])            // sans mise à jour, la fusion serait annoncée…
        XCTAssertEqual(Annonce.entre(Annonce.marques(l), l), [])                     // …avec, non. Une demande refusée ne l'est jamais.
    }

    // MARK: Sans GitHub

    func testEssais() {
        let l = { (e: [Essais]) in e.enumerated().map { Lancer(id: $0.offset, nom: "", etat: $0.element, quand: .now) } }
        XCTAssertEqual(Essais.bilan([]), .aucun); XCTAssertEqual(Essais.bilan(l([.reussis, .reussis])), .reussis)
        XCTAssertEqual(Essais.bilan(l([.reussis, .rates, .arretes])), .rates); XCTAssertEqual(Essais.bilan(l([.rates, .enCours])), .enCours); XCTAssertEqual(Essais.bilan(l([.reussis, .arretes])), .arretes)
        XCTAssertEqual(Essais.lu(etat: "queued", fin: nil), .enCours); XCTAssertEqual(Essais.lu(etat: "completed", fin: "success"), .reussis); XCTAssertEqual(Essais.lu(etat: "completed", fin: "skipped"), .reussis)
        XCTAssertEqual(Essais.lu(etat: "completed", fin: "failure"), .rates); XCTAssertEqual(Essais.lu(etat: "completed", fin: "timed_out"), .rates); XCTAssertEqual(Essais.lu(etat: "completed", fin: "cancelled"), .arretes)
    }
    func testTitre() {
        XCTAssertTrue(Demande.couper("Corrige le bouton Payer") == ("Corrige le bouton Payer", ""))
        XCTAssertTrue(Demande.couper("  Corrige le bouton Payer.\n") == ("Corrige le bouton Payer", ""))
        XCTAssertTrue(Demande.couper("Corrige le bouton.\nIl est trop petit sur téléphone.") == ("Corrige le bouton", "Corrige le bouton.\nIl est trop petit sur téléphone."))
        let long = "Le panier oublie les articles quand on revient sur le site le lendemain et les clients doivent tout recommencer depuis le début"
        let (t, s) = Demande.couper(long)
        XCTAssertEqual(t, "Le panier oublie les articles quand on revient sur le site le lendemain…"); XCTAssertLessThanOrEqual(t.count, 72); XCTAssertEqual(s, long)
        XCTAssertEqual(Demande.couper(String(repeating: "a", count: 200)).titre.count, 72)
        XCTAssertEqual(Demande.couper("Oui. Et ensuite il faut revoir toute la page des prix, qui est fausse depuis lundi dernier.").titre, "Oui. Et ensuite il faut revoir toute la page des prix, qui est fausse…")
    }
    func testDiff() {
        XCTAssertTrue(LigneDiff.lire(nil).lignes.isEmpty)       // une image : GitHub ne donne pas de diff
        let (l, coupe) = LigneDiff.lire(patch, max: 3)
        XCTAssertEqual(l.map(\.genre), [.repere, .contexte, .contexte]); XCTAssertTrue(coupe); XCTAssertEqual(l[1].texte, "// Prix avec la TVA")
        XCTAssertFalse(LigneDiff.lire(patch).coupe)
    }

    // MARK: De vraies réponses de GitHub, relevées en décembre 2026

    func testVraiesReponses() throws {
        let lire = { (t: String) in Data(t.utf8) }
        let pulls = try GitHub.lecteur.decode([RDemande].self, from: lire(Self.pulls)), t = pulls[0].travail("a/b")
        XCTAssertEqual(t.numero, 40); XCTAssertEqual(t.branche, "claude/sleepy-volta-m17x7e"); XCTAssertEqual(t.base, "main"); XCTAssertEqual(t.tete?.count, 40); XCTAssertEqual(t.auteur, "mcofirty")
        let pull = try GitHub.lecteur.decode(RDemande.self, from: lire(Self.pull))
        XCTAssertEqual(pull.additions, 69); XCTAssertEqual(pull.changedFiles, 39); XCTAssertNil(pull.mergeable); XCTAssertTrue(pull.travail("a/b").fusionne); XCTAssertNotNil(pull.travail("a/b").fin)
        let issues = try GitHub.lecteur.decode([RTicket].self, from: lire(Self.issues))
        XCTAssertNotNil(issues[0].pullRequest)                                       // GitHub range les pull requests parmi les tickets
        let runs = try GitHub.lecteur.decode(RLancers.self, from: lire(Self.runs))
        XCTAssertEqual(runs.workflowRuns.count, 2); XCTAssertGreaterThan(runs.workflowRuns[0].id, 4_294_967_296); XCTAssertEqual(runs.workflowRuns[0].headSha.count, 40)
        let files = try GitHub.lecteur.decode([RFichier].self, from: lire(Self.files))
        XCTAssertFalse(files.isEmpty); XCTAssertFalse(LigneDiff.lire(files[0].patch).lignes.isEmpty)
        let repo = try GitHub.lecteur.decode(RDepot.self, from: lire(Self.repo))
        XCTAssertEqual(repo.fullName, "mcofirty/thanksbob"); XCTAssertEqual(repo.defaultBranch, "main"); XCTAssertEqual(repo.allowSquashMerge, true); XCTAssertFalse(repo.private)
        XCTAssertEqual(GitHub.message(lire(#"{"message":"Bad credentials","documentation_url":"https://docs.github.com/rest","status":"401"}"#)), "Bad credentials")
    }
    static let pulls = #"""
    [{"active_lock_reason":null,"assignee":null,"assignees":[],"author_association":"OWNER","auto_merge":null,"base":{"label":"mcofirty:main","ref":"main","sha":"6e816762137e579956a870d5e7afd18574d35508","user":{"id":272966276,"login":"mcofirty","type":"User"}},"body":"La version Mac à installer ne se fabrique plus à chaque vers","closed_at":null,"created_at":"2026-12-29T02:45:09Z","draft":false,"head":{"label":"mcofirty:claude/sleepy-volta-m17x7e","ref":"claude/sleepy-volta-m17x7e","sha":"32f8063ac0664eda48cf9439f9a79404b6235e7e","user":{"id":272966276,"login":"mcofirty","type":"User"}},"html_url":"https://github.com/mcofirty/thanksbob/pull/40","id":6111629904,"labels":[],"locked":false,"merge_commit_sha":"7add739e844cd3c3c8ad79771a24f14d9b0e6d90","merged_at":null,"milestone":null,"number":40,"requested_reviewers":[],"requested_teams":[],"state":"open","title":"La version Mac à installer est en pause","updated_at":"2026-12-29T02:45:09Z","url":"https://api.github.com/repos/mcofirty/thanksbob/pulls/40","user":{"id":272966276,"login":"mcofirty","type":"User"}}]
    """#
    static let pull = #"""
    {"active_lock_reason":null,"additions":69,"assignee":null,"assignees":[],"author_association":"OWNER","auto_merge":null,"base":{"label":"mcofirty:main","ref":"main","sha":"6e816762137e579956a870d5e7afd18574d35508","user":{"id":272966276,"login":"mcofirty","type":"User"}},"body":"Demande du propriétaire : le nouveau logo de Working Bob, le","changed_files":39,"closed_at":"2026-12-29T02:48:20Z","comments":0,"commits":2,"created_at":"2026-12-29T02:32:28Z","deletions":97,"draft":false,"head":{"label":"mcofirty:claude/logo-yeux","ref":"claude/logo-yeux","sha":"c5d2fbc34bcafcb09bd8d84d6ff3f2ab39ade8ca","user":{"id":272966276,"login":"mcofirty","type":"User"}},"html_url":"https://github.com/mcofirty/thanksbob/pull/39","id":6111474613,"labels":[],"locked":false,"maintainer_can_modify":false,"merge_commit_sha":"d250034f1739c5a353b2e1355726b812b6d0e43d","mergeable":null,"mergeable_state":"unknown","merged":true,"merged_at":"2026-12-29T02:48:19Z","milestone":null,"number":39,"rebaseable":null,"requested_reviewers":[],"requested_teams":[],"review_comments":0,"state":"closed","title":"Le logo de Working Bob : les yeux et la bouche seuls, partout (2.4.0)","updated_at":"2026-12-29T02:48:20Z","url":"https://api.github.com/repos/mcofirty/thanksbob/pulls/39","user":{"id":272966276,"login":"mcofirty","type":"User"}}
    """#
    static let issues = #"""
    [{"active_lock_reason":null,"assignee":null,"assignees":[],"author_association":"OWNER","body":"La version Mac à installer ne se fabrique plus à chaque vers","closed_at":null,"closed_by":null,"comments":0,"created_at":"2026-12-29T02:45:09Z","draft":false,"html_url":"https://github.com/mcofirty/thanksbob/pull/40","id":7348496744,"issue_field_values":[],"labels":[],"locked":false,"milestone":null,"number":40,"pull_request":{"html_url":"https://github.com/mcofirty/thanksbob/pull/40","merged_at":null,"url":"https://api.github.com/repos/mcofirty/thanksbob/pulls/40"},"state":"open","state_reason":null,"title":"La version Mac à installer est en pause","type":null,"updated_at":"2026-12-29T02:45:09Z","url":"https://api.github.com/repos/mcofirty/thanksbob/issues/40","user":{"id":272966276,"login":"mcofirty","type":"User"}}]
    """#
    static let runs = #"""
    {"total_count":644,"workflow_runs":[{"check_suite_id":141793646438,"check_suite_node_id":"CS_kwDOWiwS_s8AAAAhA49XZg","conclusion":null,"created_at":"2026-12-29T02:48:22Z","display_title":"Le logo de Working Bob : les yeux et la bouche seuls, partout (2.4.0)…","event":"push","head_branch":"main","head_sha":"d250034f1739c5a353b2e1355726b812b6d0e43d","html_url":"https://github.com/mcofirty/thanksbob/actions/runs/52435916924","id":52435916924,"name":"Essais","path":".github/workflows/essais.yml","run_attempt":1,"run_number":250,"run_started_at":"2026-12-29T02:48:22Z","status":"in_progress","updated_at":"2026-12-29T02:48:29Z","url":"https://api.github.com/repos/mcofirty/thanksbob/actions/runs/52435916924","workflow_id":470790482},{"check_suite_id":141793646304,"check_suite_node_id":"CS_kwDOWiwS_s8AAAAhA49W4A","conclusion":null,"created_at":"2026-12-29T02:48:22Z","display_title":"Le logo de Working Bob : les yeux et la bouche seuls, partout (2.4.0)…","event":"push","head_branch":"main","head_sha":"d250034f1739c5a353b2e1355726b812b6d0e43d","html_url":"https://github.com/mcofirty/thanksbob/actions/runs/52435916900","id":52435916900,"name":"iPhone","path":".github/workflows/xcode.yml","run_attempt":1,"run_number":170,"run_started_at":"2026-12-29T02:48:22Z","status":"queued","updated_at":"2026-12-29T02:48:22Z","url":"https://api.github.com/repos/mcofirty/thanksbob/actions/runs/52435916900","workflow_id":469434316}]}
    """#
    static let files = #"""
    [{"additions":6,"changes":12,"deletions":6,"filename":"apple/ThanksBob.xcodeproj/project.pbxproj","patch":"@@ -61,7 +61,7 @@\n \t\t\t\tENABLE_APP_SANDBOX = NO;\n \t\t\t\tGENERATE_INFOPLIST_FILE = YES;\n \t\t\t\tINFOPLIST_FILE = \"Service-Info.plist\";\n-\t\t\t\tMARKETING_VERSION = 2.3.0;\n","sha":"aa809709467f51f57c25933ad5ea689b6fd6f0bf","status":"modified"},{"additions":0,"changes":0,"deletions":0,"filename":"apple/ThanksBob/Assets.xcassets/AppIconWorking.appiconset/icone.png","patch":null,"sha":"182a7931957d5bdea73bff22038145ba9c221159","status":"modified"}]
    """#
    static let repo = #"""
    {"allow_auto_merge":false,"allow_forking":true,"allow_merge_commit":true,"allow_rebase_merge":true,"allow_squash_merge":true,"allow_update_branch":false,"archived":false,"created_at":"2026-12-26T17:41:30Z","default_branch":"main","delete_branch_on_merge":false,"description":"application qui donne accès à l'IA opensource au grand public ","disabled":false,"fork":false,"forks":0,"forks_count":0,"full_name":"mcofirty/thanksbob","has_discussions":false,"has_downloads":false,"has_issues":true,"has_pages":true,"has_projects":true,"has_pull_requests":true,"has_wiki":true,"homepage":null,"id":1512837886,"is_template":false,"language":"Swift","merge_commit_message":"PR_TITLE","merge_commit_title":"MERGE_MESSAGE","name":"thanksbob","network_count":0,"open_issues":1,"open_issues_count":1,"permissions":{"admin":true,"maintain":true,"pull":true,"push":true,"triage":true},"private":false,"pull_request_creation_policy":"all","pushed_at":"2026-12-29T02:48:19Z","security_and_analysis":{"dependabot_security_updates":{"status":"disabled"},"secret_scanning":{"status":"enabled"},"secret_scanning_non_provider_patterns":{"status":"disabled"},"secret_scanning_push_protection":{"status":"enabled"},"secret_scanning_validity_checks":{"status":"disabled"}},"size":42002,"squash_merge_commit_message":"COMMIT_MESSAGES","squash_merge_commit_title":"COMMIT_OR_PR_TITLE","stargazers_count":0,"subscribers_count":0,"topics":[],"updated_at":"2026-12-28T21:00:35Z","url":"https://api.github.com/repos/mcofirty/thanksbob","use_squash_pr_title_as_default":false,"visibility":"public","watchers":0,"watchers_count":0,"web_commit_signoff_required":false}
    """#
}
