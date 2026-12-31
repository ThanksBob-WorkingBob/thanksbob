#if os(macOS)
import AppKit
import Atelier
import Network
import Observation
import SwiftUI

// Partage en direct, tunnels, webhooks et adresse MCP. Même travail que docs/js/plus-wb.js et bureau/portail.js.
// Le petit serveur n'écoute que ce Mac, sauf si la personne ouvre le réseau. Un message venu d'ailleurs ne part jamais seul : elle le lit et l'accepte.

@MainActor @Observable
final class PortailMac {
    struct Tunnele: Identifiable { let id = UUID(); let port: Int; var n = 0, chez = "", url: String?, texte = "" }
    @ObservationIgnored weak var c: Chantier?
    var p: Portail { didSet { if p != oldValue { garder() } } }
    private(set) var port: Int?
    private(set) var tunnels: [Tunnele] = []
    private(set) var tail: String?
    /// Le tunnel qui montre le partage lui-même.
    private(set) var public_: UUID?
    @ObservationIgnored private var ecoute: NWListener?
    @ObservationIgnored private var debits = Portail.Debits()
    @ObservationIgnored private var reseauVoulu = false
    private static let essai = ProcessInfo.processInfo.environment["THANKSBOB_ESSAI"] != nil

    init() { p = Self.essai ? Portail() : (Trousseau.lire("portail").flatMap { try? JSONDecoder().decode(Portail.self, from: Data($0.utf8)) } ?? Portail()) }
    /// Les liens portent des jetons : ils vont dans le trousseau, pas dans la sauvegarde.
    private func garder() { if !Self.essai { Trousseau.poser("portail", (try? JSONEncoder().encode(p)).map { String(decoding: $0, as: UTF8.self) }) } }
    /// S'il reste des liens, le portail se rouvre.
    func reprendre() { if !p.liens.isEmpty { ouvrir() } }

    // MARK: Le serveur

    func ouvrir() {
        guard ecoute == nil else { return }; let v = NWParameters.tcp; v.allowLocalEndpointReuse = true
        let q = NWEndpoint.Port(rawValue: UInt16(clamping: p.port)) ?? .any
        if !p.reseau { v.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: q) }
        guard let e = try? (p.reseau ? NWListener(using: v, on: q) : NWListener(using: v)) else { return }
        e.stateUpdateHandler = { [weak self, weak e] s in
            MainActor.assumeIsolated {
                guard let self, let e else { return }
                switch s {
                case .ready: self.port = e.port.map { Int($0.rawValue) }; if let n = self.port, n != self.p.port { self.p.port = n }
                // Le port d'avant est pris : un autre fera l'affaire.
                case .failed: self.ecoute = nil; self.port = nil; if self.p.port != 0 { self.p.port = 0; self.ouvrir() }
                default: break
                }
            }
        }
        e.newConnectionHandler = { [weak self] x in x.start(queue: .main); MainActor.assumeIsolated { self?.lire(x, Data(), Date()) } }
        ecoute = e; e.start(queue: .main)
    }
    func fermer() { ecoute?.cancel(); ecoute = nil; port = nil }
    private func lire(_ x: NWConnection, _ d: Data, _ debut: Date) {
        if d.isEmpty { DispatchQueue.main.asyncAfter(deadline: .now() + 20) { x.cancel() } }
        x.receive(minimumIncompleteLength: 1, maximumLength: 65536) { [weak self] m, _, fini, e in
            MainActor.assumeIsolated {
                guard let self, let m, e == nil else { return x.cancel() }; let t = d + m
                do { if let r = try Requete.lire(t) { Task { self.rendre(x, await self.repondre(r)) } } else if fini { x.cancel() } else { self.lire(x, t, debut) } }
                catch { self.rendre(x, ReponseWeb((error as? Atelier.Panne)?.code == "gros" ? 413 : 400)) }
            }
        }
    }
    private func rendre(_ x: NWConnection, _ r: ReponseWeb) { x.send(content: r.octets, contentContext: .finalMessage, isComplete: true, completion: .contentProcessed { _ in x.cancel() }) }

    /// Ce que le portail demande à l'application, et ce qu'elle a le droit de répondre.
    func repondre(_ r: Requete) async -> ReponseWeb {
        guard let c else { return ReponseWeb(503) }
        let mots = ["fini": L("Ce lien n’est plus partagé."), "attente": L("La personne qui partage doit d’abord vous accepter."), "ecrit": L("L’IA écrit…"), "direct": L("En direct"), "absent": L("L’ordinateur ne répond pas. Nouvel essai…"), "envoye": L("Envoyé. La personne qui partage doit l’accepter."), "votre": L("Votre message"), "envoyer": L("Envoyer")]
        switch p.repondre(r, &debits, mots: mots) {
        case .dit(let x): return x
        case .neuf(let x, let k): if !k.ok { c.annonce = L("Un appareil demande à lire votre discussion : Paramètres, Partage et tunnels.") }; return x
        case .etat(let l):
            guard let f = fil(l.fil) else { return ReponseWeb(json: ["titre": "", "l": []]) }
            return ReponseWeb(json: ["titre": .texte(f.titre), "ecrit": .vrai(c.occupe(f.id)), "repondre": .vrai(l.repondre), "l": .liste(Self.dits(f).suffix(200).map { ["r": .texte($0.moi ? "user" : "bob"), "t": .texte($0.t)] })])
        case .message(let l, let k, let t):
            guard let f = fil(l.fil) else { return ReponseWeb(404) }; accord(L("Message d’un invité"), k.nom.isEmpty ? L("Appareil") : k.nom, t, f); return ReponseWeb(202, "ok")
        case .web(let l, let t): return ReponseWeb(recevoir(l, t) ? 202 : 503)
        case .mcp(_, let id, let o, let a):
            if o == "list_conversations" { let l = miens.suffix(100).reversed().map { f in "\(f.id)\t\(f.titre.prefix(120))\t\(c.donnees.projets.first { $0.id == f.projet }?.nom ?? "")\(c.occupe(f.id) ? "\tworking" : "")" }; return Portail.resultat(id, l.isEmpty ? "No conversation." : l.joined(separator: "\n")) }
            guard let f = fil(a["id"]?.string ?? ""), miens.contains(where: { $0.id == f.id }) else { return Portail.resultat(id, "Unknown conversation.", rate: true) }
            if o == "read_conversation" { return Portail.resultat(id, Self.dits(f).suffix(30).map { ($0.moi ? "Owner: " : "AI: ") + $0.t }.joined(separator: "\n\n")) }
            guard let t = a["text"]?.string, !t.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return Portail.resultat(id, "Empty text.", rate: true) }
            accord(L("Message d’une autre application"), "", String(t.prefix(10000)), f); return Portail.resultat(id, "The message waits for the approval of the owner.")
        }
    }
    private var miens: [Fil] { c?.donnees.fils.filter { $0.essaiDe == nil && !$0.messages.isEmpty } ?? [] }
    private func fil(_ id: String) -> Fil? { UUID(uuidString: id).flatMap { u in c?.donnees.fils.first { $0.id == u } } }
    private static func dits(_ f: Fil) -> [(moi: Bool, t: String)] { f.messages.filter { !$0.texte.isEmpty && $0.panne != true }.map { ($0.deMoi, String($0.texte.prefix(40000))) } }
    private func accord(_ titre: String, _ de: String, _ t: String, _ f: Fil) {
        guard let c else { return }; let u = f.id
        c.demander(titre, [de, f.titre].filter { !$0.isEmpty }.joined(separator: " · ") + "\n\n" + t, oui: L("Envoyer à Bob"), fil: u) { if $0 { c.aller(u); c.envoyer(t, dans: u) } }
    }
    private func recevoir(_ l: Portail.Lien, _ t: String) -> Bool {
        guard let c else { return false }; let nom = l.nom.isEmpty ? "Webhook" : l.nom
        if !c.donnees.fils.contains(where: { $0.hook == l.id }) { guard let q = c.projet ?? c.donnees.projets.last else { c.annonce = L("Ouvrez un dossier d’abord."); return false }; var f = Fil(projet: q.id); f.nom = nom; f.hook = l.id; c.donnees.fils.append(f) }
        guard let f = c.donnees.fils.first(where: { $0.hook == l.id }) else { return false }
        c.changer(f.id) { $0.messages.append(MessageCode(deMoi: false, texte: L("Reçu de \(nom) :") + "\n\n```\n" + String(t.replacingOccurrences(of: "```", with: "’’’").prefix(20000)) + "\n```", modele: "Webhook")); $0.dernierAppel = Date(); if c.page != .fil(f.id) { $0.neuf = true } }
        c.annonce = L("Webhook reçu : \(nom)"); return true
    }

    // MARK: Ce que la personne règle

    var adresses: [String] {
        guard let port else { return [] }; var l = ["http://127.0.0.1:\(port)"]
        if p.reseau { l += Self.reseau().map { "http://\($0):\(port)" } }; if let tail { l.append(tail) }; if let u = tunnels.first(where: { $0.id == public_ })?.url { l.append(u) }; return l
    }
    func adresse(_ l: Portail.Lien) -> String { (adresses.first { $0.hasPrefix("https") } ?? adresses.last ?? "http://127.0.0.1:\(p.port)") + l.chemin }
    func copier(_ l: Portail.Lien) { Self.copier(adresse(l)); c?.annonce = L("Adresse copiée") }
    static func copier(_ t: String) { NSPasteboard.general.clearContents(); NSPasteboard.general.setString(t, forType: .string) }
    func creer(_ g: Portail.Genre, fil: UUID? = nil, nom: String = "", repondre: Bool = false) {
        let q = switch g {
        case .invite: (L("Partager cette discussion en direct ?"), L("Toute personne qui a le lien peut lire la discussion, y compris la suite. Ses messages attendent votre accord."))
        case .mcp: (L("Laisser une autre application lire vos discussions ?"), L("L’application qui a cette adresse peut lire toutes vos discussions de Working Bob et vous proposer des messages. Donnez-la seulement à une application que vous connaissez."))
        case .web: (L("Recevoir des webhooks ?"), L("Un service qui a cette adresse peut envoyer un texte à Working Bob. Ce texte est traité comme une information, jamais comme un ordre."))
        }
        c?.demander(q.0, (nom.isEmpty ? "" : nom + "\n\n") + q.1, oui: L("Créer le lien")) { oui in
            guard oui, let l = try? self.p.creer(g, fil: fil?.uuidString ?? "", nom: nom, repondre: repondre) else { return }
            self.ouvrir(); Task { for _ in 0..<20 where self.port == nil { try? await Task.sleep(for: .milliseconds(100)) }; self.copier(l); self.c?.annonce = L("Adresse copiée. Elle marche sur cet ordinateur ; ouvrez-la à votre réseau ou à Internet dans Partage et tunnels."); self.c?.rubrique = .partage; self.c?.page = .reglages }
        }
    }
    func retirer(_ l: Portail.Lien) { p.retirer(l.id); if p.liens.isEmpty { fermer(); if let i = public_, let t = tunnels.first(where: { $0.id == i }) { arreter(t) }; if tail != nil { Task { await tailscale(false) } } } }
    func reseau(_ v: Bool) {
        let faire = { self.p.reseau = v; if self.ecoute != nil { self.fermer(); self.ouvrir() } }
        if v { c?.demander(L("Ouvrir le partage à votre réseau ?"), L("Les appareils du même Wi-Fi pourront ouvrir vos liens. Le trajet n’est pas chiffré : à éviter sur un réseau public."), oui: L("Ouvrir")) { if $0 { faire() } } } else { faire() }
    }
    private static func reseau() -> [String] {
        var t: UnsafeMutablePointer<ifaddrs>?, l: [String] = []; guard getifaddrs(&t) == 0 else { return [] }; defer { freeifaddrs(t) }
        var x = t; while let i = x { defer { x = i.pointee.ifa_next }
            guard let a = i.pointee.ifa_addr, a.pointee.sa_family == UInt8(AF_INET), Int32(i.pointee.ifa_flags) & IFF_LOOPBACK == 0 else { continue }
            var h = [CChar](repeating: 0, count: Int(NI_MAXHOST)); if getnameinfo(a, socklen_t(a.pointee.sa_len), &h, socklen_t(h.count), nil, 0, NI_NUMERICHOST) == 0 { l.append(String(cString: h)) }
        }
        return l
    }

    /// Tailscale : une adresse HTTPS pour les seuls appareils de la personne.
    func tailscale(_ v: Bool) async {
        func ts(_ a: String...) async throws -> Rendu { try await Liaison.commune.faire(.outillage(.tailscale, a), Rendu.self) }
        if !v { _ = try? await ts("serve", "--https=8443", "off"); tail = nil; return }
        do {
            let j = J.lire(try await ts("status", "--json").texte); guard var n = j?["Self"]?["DNSName"]?.string, !n.isEmpty else { c?.annonce = L("Tailscale n’est pas connecté sur cet ordinateur."); return }
            if n.hasSuffix(".") { n.removeLast() }
            if J.lire(try await ts("serve", "status", "--json").texte)?["TCP"]?["8443"] != nil { c?.annonce = L("Tailscale sert déjà autre chose sur le port \(String(8443))."); return }
            ouvrir(); for _ in 0..<20 where port == nil { try? await Task.sleep(for: .milliseconds(100)) }; guard let port else { return }
            let r = try await ts("serve", "--bg", "--https=8443", "http://127.0.0.1:\(port)"); if r.code == 0 { tail = "https://\(n):8443" } else { c?.annonce = r.erreur.isEmpty ? L("L’ordinateur n’a pas pu le faire.") : r.erreur }
        } catch { c?.annonce = (error as? Atelier.Panne)?.code == "absent" ? L("Tailscale n’est pas installé sur cet ordinateur.") : L("L’ordinateur n’a pas pu le faire.") }
    }

    // MARK: Montrer un site de ce Mac

    func montrer() { ouvrir(); Task { for _ in 0..<20 where port == nil { try? await Task.sleep(for: .milliseconds(100)) }; if let port { tunnel(port, partage: true) } } }
    func tunnel(_ n: Int, partage: Bool = false) {
        guard let c, tunnels.count < 4, !(partage && public_ != nil) else { return }
        c.demander(L("Rendre localhost:\(String(n)) visible sur Internet ?"), L("Toute personne qui a l’adresse verra ce qui tourne sur ce port, jusqu’à ce que vous arrêtiez le partage. Le trajet passe par Cloudflare si son outil « cloudflared » est installé, sinon par localhost.run."), oui: L("Partager")) { oui in
            guard oui else { return }; let t = Tunnele(port: n); self.tunnels.append(t); if partage { self.public_ = t.id }
            Task {
                do {
                    let k = try await Liaison.commune.terminal(dossier: nil, commande: Tunnel.commande(n), colonnes: 300, lignes: 40, recu: { d in self.lu(t.id, d) }, fini: { _ in self.fini(t.id) })
                    if let i = self.tunnels.firstIndex(where: { $0.id == t.id }) { self.tunnels[i].n = k }
                    try? await Task.sleep(for: .seconds(40)); if let x = self.tunnels.first(where: { $0.id == t.id }), x.url == nil { self.arreter(x); self.c?.annonce = L("Le tunnel ne s’est pas ouvert.") }
                } catch { self.fini(t.id) }
            }
        }
    }
    private func lu(_ id: UUID, _ d: Data) {
        guard let i = tunnels.firstIndex(where: { $0.id == id }) else { return }; Liaison.commune.dire(.lu(tunnels[i].n, d.count)); guard tunnels[i].url == nil else { return }
        tunnels[i].texte = String((tunnels[i].texte + String(decoding: d, as: UTF8.self)).suffix(20000)); if tunnels[i].texte.contains("bob-chez=Cloudflare") { tunnels[i].chez = "Cloudflare" } else if tunnels[i].texte.contains("bob-chez=localhost") { tunnels[i].chez = "localhost.run" }
        if let u = Tunnel.adresse(tunnels[i].texte) { tunnels[i].url = u; if public_ != id { Self.copier(u); c?.annonce = L("Adresse copiée") } }
    }
    private func fini(_ id: UUID) { let x = tunnels.first { $0.id == id }; tunnels.removeAll { $0.id == id }; if public_ == id { public_ = nil }; if let x, x.url == nil { c?.annonce = L("Le tunnel ne s’est pas ouvert.") } }
    func arreter(_ t: Tunnele) { Liaison.commune.dire(.arreter(t.n)); tunnels.removeAll { $0.id == t.id }; if public_ == t.id { public_ = nil } }
}

/// Une ligne de réglage avec ses boutons.
struct RangBoutons<B: View>: View {
    let t: String, d: String; @ViewBuilder let b: B
    init(_ t: String, _ d: String = "", @ViewBuilder _ b: () -> B) { self.t = t; self.d = d; self.b = b() }
    var body: some View { LabeledContent { HStack(spacing: 6) { b }.fixedSize() } label: { Text(t); if !d.isEmpty { Text(d).textSelection(.enabled) } } }
}
/// Le cadre commun des pages de cette partie.
struct PageReglage<C: View>: View {
    let t: String, d: String; @ViewBuilder let c: C
    init(_ t: String, _ d: String = "", @ViewBuilder _ c: () -> C) { self.t = t; self.d = d; self.c = c() }
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: 4) { Text(t).font(.wb(size: 20, weight: .semibold)); if !d.isEmpty { Text(d).foregroundStyle(Palette.doux).fixedSize(horizontal: false, vertical: true) } }.padding(.top, 16).padding(.horizontal, 20)
            Form { c }.formStyle(.grouped).scrollContentBackground(.hidden)
        }
        .frame(maxWidth: 760).frame(maxWidth: .infinity)
    }
}

struct PartageVue: View {
    @Environment(Chantier.self) private var c
    @State private var choisir = false
    @State private var genre: Portail.Genre?
    @State private var nom = ""
    @AppStorage("portTunnel") private var portT = ""
    private func quoi(_ g: Portail.Genre) -> String { switch g { case .invite: L("Discussion"); case .mcp: L("Accès pour une autre application"); case .web: L("Webhook") } }
    private func nom(_ l: Portail.Lien) -> String { l.genre == .invite ? c.donnees.fils.first { $0.id.uuidString == l.fil }?.titre ?? l.nom : l.nom.isEmpty ? quoi(l.genre) : l.nom }
    var body: some View {
        let m = c.portail
        PageReglage(L("Partage et tunnels"), L("Vos discussions restent sur cet ordinateur. Un invité les lit pendant que Working Bob est ouvert ; fermé, ses liens ne répondent plus.")) {
            Section(L("Partage en direct")) {
                ForEach(m.p.liens) { l in RangBoutons(String(nom(l).prefix(80)), quoi(l.genre) + (l.repondre ? " · " + L("Peut proposer des messages") : "")) { Button(L("Copier")) { m.copier(l) }; Button(L("Arrêter")) { m.retirer(l) } } }
                RangBoutons(L("Partager une discussion en direct")) { Button(L("Choisir")) { choisir = true } }
                RangBoutons(L("Créer une adresse MCP"), L("Une autre application lit vos discussions et vous propose des messages")) { Button(L("Créer")) { nom = ""; genre = .mcp } }
                RangBoutons(L("Créer un webhook"), L("Un service envoie un texte, Bob le reçoit dans une discussion")) { Button(L("Créer")) { nom = ""; genre = .web } }
            }
            if !m.p.clients.isEmpty {
                Section(L("Appareils reliés")) {
                    ForEach(m.p.clients) { x in RangBoutons(x.nom.isEmpty ? L("Appareil") : x.nom, x.ok ? L("Accepté") : L("Attend votre accord")) { if !x.ok { Button(L("Accepter")) { if let i = m.p.clients.firstIndex(where: { $0.id == x.id }) { m.p.clients[i].ok = true } } }; Button(L("Déconnecter")) { m.p.clients.removeAll { $0.id == x.id } } } }
                    Button(L("Déconnecter tous les appareils")) { m.p.clients = [] }
                }
            }
            Section(L("Accès")) {
                Toggle(isOn: Binding { m.p.approuver } set: { m.p.approuver = $0 }) { Text(L("Accepter chaque nouvel appareil")); Text(L("Personne ne lit rien avant votre accord.")) }
                Toggle(isOn: Binding { m.p.reseau } set: { m.reseau($0) }) { Text(L("Sur votre réseau")); Text(L("Les appareils du même Wi-Fi peuvent ouvrir vos liens.")) }
                Toggle(isOn: Binding { m.tail != nil } set: { v in Task { await m.tailscale(v) } }) { Text(verbatim: "Tailscale"); Text(L("Une adresse sécurisée, pour vos seuls appareils. Tailscale doit être installé et connecté.")) }
                if let t = m.tunnels.first(where: { $0.id == m.public_ }) { RangBoutons(L("Adresse publique"), t.url ?? L("J’ouvre…")) { Button(L("Arrêter")) { m.arreter(t) } } }
                else { RangBoutons(L("Ouvrir une adresse publique"), L("Pour un invité loin d’ici. Le lien reste secret, mais le trajet passe par un service de tunnel.")) { Button(L("Ouvrir")) { m.montrer() } } }
            }
            Section {
                ForEach(m.tunnels.filter { $0.id != m.public_ }) { t in RangBoutons("localhost:\(t.port)", t.url ?? L("J’ouvre…")) { if let u = t.url { Button(L("Copier")) { PortailMac.copier(u); c.annonce = L("Adresse copiée") } }; Button(L("Arrêter")) { m.arreter(t) } } }
                LabeledContent { TextField("", text: $portT, prompt: Text(verbatim: "3000")).labelsHidden().frame(width: 80).accessibilityLabel(L("Port")); Button(L("Partager")) { if let n = Int(portT), (1...65535).contains(n) { m.tunnel(n) } }.disabled(Int(portT) == nil) } label: { Text(L("Port")); Text(L("Le nombre après « localhost: » dans l’adresse de votre site.")) }
            } header: { Text(L("Montrer un site de cet ordinateur")) } footer: { Text(L("Le trajet passe par Cloudflare si son outil « cloudflared » est installé, sinon par localhost.run.")) }
            Section(L("Inviter à lire une discussion")) { Text(L("Au clic droit sur une discussion, « Copier un lien à partager ». La copie est dans le lien lui-même : aucun serveur ne la garde, et la personne n’a pas besoin de compte.")).foregroundStyle(.secondary) }
        }
        .sheet(isPresented: $choisir) { PartagerFil() }
        .alert(genre == .mcp ? L("Créer une adresse MCP") : L("Créer un webhook"), isPresented: Binding { genre != nil } set: { if !$0 { genre = nil } }, presenting: genre) { g in
            TextField(g == .mcp ? "Claude" : "GitHub", text: $nom); Button(L("Créer")) { if !nom.trimmingCharacters(in: .whitespaces).isEmpty { m.creer(g, nom: String(nom.prefix(60))) } }; Button(L("Annuler"), role: .cancel) {}
        }
    }
}
/// Quelle discussion, et ce que l'invité peut faire.
struct PartagerFil: View {
    @Environment(Chantier.self) private var c
    @Environment(\.dismiss) private var fermer
    @State var f: Fil?
    var body: some View {
        Feuille(f?.titre ?? L("Partager une discussion en direct")) {
            if f != nil { Text(L("L’invité lit la discussion et sa suite, tant que vous ne l’arrêtez pas.")).foregroundStyle(Palette.doux) }
            else {
                let l = c.donnees.fils.filter { !$0.messages.isEmpty && $0.essaiDe == nil }.suffix(30).reversed()
                if l.isEmpty { Text(L("Aucune discussion pour l’instant.")).foregroundStyle(Palette.doux) }
                ScrollView { VStack(spacing: 2) { ForEach(Array(l)) { x in LigneMenu("bubble.left", c.voile(x.titre)) { f = x } } } }.frame(maxHeight: 320)
            }
        } bas: {
            Button(L("Annuler")) { fermer() }.buttonStyle(Second()).keyboardShortcut(.cancelAction)
            if let f {
                Button(L("Lire seulement")) { fermer(); c.portail.creer(.invite, fil: f.id, nom: f.titre) }.buttonStyle(Second())
                Button(L("Lire et proposer des messages")) { fermer(); c.portail.creer(.invite, fil: f.id, nom: f.titre, repondre: true) }.buttonStyle(Premier())
            }
        }
    }
}
#endif
