import Foundation

// Louer un serveur à Paris, chez Scaleway, sur le compte de la personne : c'est elle que Scaleway facture. Mêmes règles que bureau/hebergeur.js.

public struct OffreServeur: Hashable, Sendable, Identifiable { public var id: String { type }; public var type: String, zone: String, image: String, disque: Int, genre: String, ram: Int, coeurs: Int, heure: Double
    /// En Go, comme dans la page.
    public var go: Int { Int((Double(ram) / 1.05e9).rounded()) }
    public var disqueGo: Int { Int((Double(disque) / 1e9).rounded()) }
    public init(type: String, zone: String, image: String, disque: Int, genre: String, ram: Int, coeurs: Int, heure: Double) { self.type = type; self.zone = zone; self.image = image; self.disque = disque; self.genre = genre; self.ram = ram; self.coeurs = coeurs; self.heure = heure }
}
public struct ServeurLoue: Hashable, Sendable, Identifiable { public var id: String, zone: String, etat: String, type: String, le: Date?, ip: String }

public enum Hebergeur {
    public static let zones = ["fr-par-1", "fr-par-2"], etiquette = "working-bob"
    static let uuid = #"[\da-fA-F]{8}(-[\da-fA-F]{4}){3}-[\da-fA-F]{12}"#
    public static func identifiant(_ t: String) -> Bool { Appareils.bon(uuid, t) }
    public static func acces(_ t: String) -> Bool { Appareils.bon(#"SCW[A-Z\d]{10,30}"#, t) }
    /// Trois tailles au plus : la moins chère d'au moins 4, 8 et 16 Go.
    public static func trois(_ l: [OffreServeur]) -> [OffreServeur] {
        var r: [OffreServeur] = []; for go in [4.0, 8, 16] { if let x = l.filter({ Double($0.ram) >= go * 0.92e9 && Double($0.ram) < go * 4e9 }).min(by: { $0.heure < $1.heure }), !r.contains(x) { r.append(x) } }; return r
    }
    /// Ce que le serveur prépare seul à son premier démarrage : un utilisateur sans droit d'administrateur, ouvert par notre clé seulement, et les outils courants.
    public static func preparation(_ cle: String) -> String {
        "#cloud-config\nusers:\n  - name: bob\n    shell: /bin/bash\n    lock_passwd: true\n    ssh_authorized_keys:\n      - \(cle.trimmingCharacters(in: .whitespacesAndNewlines))\nssh_pwauth: false\npackage_update: true\npackages: [git, curl, ca-certificates, build-essential, python3, python3-venv, nodejs, npm, unattended-upgrades]\n"
    }
    /// Les types qu'on peut louer tout de suite dans une zone, avec leur image.
    public static func offres(zone z: String, types: J, dispo: J, local: [J], bloc: [J]) -> [OffreServeur] {
        guard case .objet(let l) = types else { return [] }
        return l.compactMap { type, t in
            let ram = Int(nombre(t["ram"])), prix = nombre(t["hourly_price"])
            guard t["arch"]?.string == "x86_64", nombre(t["gpu"]) == 0, t["end_of_service"]?.bool != true, prix > 0, ["available", "scarce"].contains(dispo[type]?["availability"]?.string ?? "") else { return nil }
            let sien = { (i: [J]) in i.first { $0["compatible_commercial_types"]?.array?.contains { $0.string == type } == true }?["id"]?.string }
            // Un disque dans le serveur part avec lui. À défaut, un disque à part, que la suppression efface aussi.
            let v = nombre(t["volumes_constraint"]?["max_size"]), par = nombre(t["per_volume_constraint"]?["l_ssd"]?["max_size"]), max = par > 0 ? min(v, par) : v, a = max >= 2e10 ? sien(local) : nil
            guard let image = a ?? sien(bloc), identifiant(image) else { return nil }
            let disque = a == nil ? 4e10 : Swift.max(nombre(t["volumes_constraint"]?["min_size"]), min(max, 8e10))
            return OffreServeur(type: type, zone: z, image: image, disque: Int(disque), genre: a == nil ? "sbs_volume" : "l_ssd", ram: ram, coeurs: Int(nombre(t["ncpus"])), heure: prix)
        }
    }
    static func nombre(_ j: J?) -> Double { if case .nombre(let n)? = j { Double(n) ?? 0 } else { 0 } }
    public static func serveur(_ s: J, zone: String) -> ServeurLoue? {
        guard s["tags"]?.array?.contains(where: { $0.string == etiquette }) == true, let id = s["id"]?.string, identifiant(id) else { return nil }
        let f = ISO8601DateFormatter(); f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]; let q = s["creation_date"]?.string ?? ""
        let ip = ((s["public_ips"]?.array ?? []) + [s["public_ip"] ?? .nul]).compactMap { $0["address"]?.string }.first { Appareils.bon(#"[\d.]{7,15}"#, $0) }
        return ServeurLoue(id: id, zone: zone, etat: s["state"]?.string ?? "", type: s["commercial_type"]?.string ?? "", le: f.date(from: q) ?? ISO8601DateFormatter().date(from: q), ip: ip ?? "")
    }
}

#if os(macOS) || os(Linux)
/// La clé SSH du serveur loué, à part de celles de la personne.
enum Loue {
    static let dossier = NSHomeDirectory() + "/Library/Application Support/ThanksBob/serveur-loue"
    private static func f(_ n: String) -> String { dossier + "/" + n }
    static func oublier() { for n in ["cle", "cle.pub", "connus", "ssh.conf", "adresse"] { try? FileManager.default.removeItem(atPath: f(n)) } }
    static func paire() throws -> String {
        oublier(); try FileManager.default.createDirectory(atPath: dossier, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
        let p = Process(); p.executableURL = URL(fileURLWithPath: "/usr/bin/ssh-keygen"); p.arguments = ["-q", "-t", "ed25519", "-N", "", "-C", "working-bob", "-f", f("cle")]; p.standardInput = FileHandle.nullDevice
        do { try p.run() } catch { throw Panne("sansssh") }; p.waitUntilExit(); guard p.terminationStatus == 0 else { throw Panne("machine") }
        let c = "Host *\n  IdentityFile \"\(f("cle"))\"\n  IdentitiesOnly yes\n  UserKnownHostsFile \"\(f("connus"))\"\n  StrictHostKeyChecking accept-new\n"
        try c.write(toFile: f("ssh.conf"), atomically: true, encoding: .utf8); return try String(contentsOfFile: f("cle.pub"), encoding: .utf8)
    }
    static func adresse(_ ip: String) throws { guard Appareils.bon(#"[\d.]{7,15}"#, ip) else { throw Panne("adresse") }; if FileManager.default.fileExists(atPath: f("ssh.conf")) { try ip.write(toFile: f("adresse"), atomically: true, encoding: .utf8) } }
    /// Les réglages SSH du serveur loué ici, pour cette adresse seulement.
    static func conf(_ h: String) -> String? { guard let ip = try? String(contentsOfFile: f("adresse"), encoding: .utf8), !ip.isEmpty, h == "bob@" + ip, FileManager.default.fileExists(atPath: f("ssh.conf")) else { return nil }; return f("ssh.conf") }
}
extension Machine {
    /// Un long message, pour une commande qui le lit : il ne passe pas par la ligne du terminal. Rend son fichier.
    static func message(_ t: String) throws -> String {
        guard t.utf8.count <= 80_000 else { throw Panne("gros") }
        let u = FileManager.default.temporaryDirectory.appendingPathComponent("bob-tache-" + UUID().uuidString), p = u.path
        guard FileManager.default.createFile(atPath: p, contents: Data(t.utf8), attributes: [.posixPermissions: 0o600]) else { throw Panne("ecriture") }; return p
    }
}
#endif
