import Foundation

/// Les couleurs qui veulent dire quelque chose (demande du propriétaire), les mêmes que docs/couleurs.css : bleu, le bouton à presser ; orange, Bob a besoin de la personne ; violet, Bob travaille ;
/// vert, réussi ou gardé ; rouge, refusé, raté ou effacé. Une couleur va toujours avec un mot ou un signe, et ce qui ne demande pas d'attention reste gris.
public enum Sens: String, CaseIterable, Sendable {
    case vert, rouge, orange, violet
    /// Les points du menu : petits, donc plus vifs que les mots.
    case pointOrange, pointVert, pointRouge
    /// La demande d'accord : son fond, son texte second, le fond d'une commande, son signe ; puis la partie qui efface.
    case accord, accordTexte, accordCode, accordSigne, efface, effaceTexte
    /// Garder ou refuser, et un interrupteur allumé.
    case garde, refus, allume
    /// Le mot cherché, l'accès de Bob, et la lueur de l'étape en cours.
    case trouve, surTrouve, auto, autoTexte, complet, completTexte, lueur
    /// Ce que la personne cite : un skill, un fichier.
    case skill, skillTexte, fichier, fichierTexte
    public func valeur(clair: Bool) -> UInt32 {
        let (c, s): (UInt32, UInt32) = switch self {
        case .vert: (0x0e5f28, 0x56cf6a); case .rouge: (0xa3160f, 0xff8f86); case .orange: (0x7d3f00, 0xf5a524); case .violet: (0x7a4fd6, 0xa78bfa)
        case .pointOrange: (0xb85c00, 0xf59e0b); case .pointVert: (0x1a7f37, 0x3fb950); case .pointRouge: (0xc62828, 0xf85149)
        case .accord: (0xfdf0d5, 0x3a2d17); case .accordTexte: (0x5a4518, 0xd8cdb8); case .accordCode: (0xfff9ec, 0x241c0f); case .accordSigne: (0xa35400, 0xf5a524); case .efface: (0xfbd3cf, 0x5a1f1c); case .effaceTexte: (0x86120c, 0xffb3ad)
        case .garde: (0x1a7f37, 0x1a7f37); case .refus: (0xb62324, 0xb62324); case .allume: (0x2ea043, 0x2ea043)
        case .trouve: (0xffd84d, 0xffd84d); case .surTrouve: (0x1a1a1a, 0x1a1a1a); case .auto: (0xd9f2e0, 0x1e3324); case .autoTexte: (0x0e5429, 0x7ee2a0); case .complet: (0xfde8c6, 0x3a2d17); case .completTexte: (0x713900, 0xffc36b); case .lueur: (0x6b2fd6, 0xb794ff)
        case .skill: (0xe9e0ff, 0x3b2f5e); case .skillTexte: (0x4a2f9a, 0xd3c4ff); case .fichier: (0xdce5ff, 0x20325f); case .fichierTexte: (0x1f3a9e, 0xbccbff)
        }
        return clair ? c : s
    }
}
public extension Teintes { subscript(_ s: Sens) -> UInt32 { s.valeur(clair: clair) } }
