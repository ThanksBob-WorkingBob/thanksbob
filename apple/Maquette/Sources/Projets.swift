import SwiftUI

/// Pull requests et tickets de tous les projets. Ce qui demande un geste est en haut, avec son bouton : pas besoin d'ouvrir pour agir.
struct Projets: View {
    @Environment(Maquette.self) private var maquette
    @State private var tickets: Bool
    @State private var projet = ""

    init(tickets: Bool = false) { _tickets = State(initialValue: tickets) }

    var body: some View {
        let demandes = maquette.demandes.filter { projet.isEmpty || $0.projet == projet }
        let aVous = demandes.filter { $0.etat == .prete || $0.etat == .conflit }
        let attente = demandes.filter { $0.etat == .essais || $0.etat == .brouillon }
        let lesTickets = maquette.tickets.filter { projet.isEmpty || $0.projet == projet }
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 24) {
                    Picker("Voir", selection: $tickets) {
                        Text("Pull requests").tag(false)
                        Text("Tickets").tag(true)
                    }
                    .pickerStyle(.segmented)
                    if tickets {
                        VStack(alignment: .leading, spacing: 12) {
                            Titre("Ouverts", nombre: lesTickets.count)
                            ForEach(lesTickets) { LigneTicket(ticket: $0) }
                        }
                    } else {
                        if !aVous.isEmpty {
                            VStack(alignment: .leading, spacing: 12) {
                                Titre("À vous", nombre: aVous.count)
                                ForEach(aVous) { LigneDemande(demande: $0) }
                            }
                        }
                        if !attente.isEmpty {
                            VStack(alignment: .leading, spacing: 12) {
                                Titre("En attente", nombre: attente.count)
                                ForEach(attente) { LigneDemande(demande: $0) }
                            }
                        }
                    }
                }
                .padding(16)
            }
            .background(Palette.fond)
            .navigationTitle("Projets")
            .toolbar {
                ToolbarItem(placement: .primaryAction) {
                    Menu {
                        Picker("Projet", selection: $projet) {
                            Text("Tous les projets").tag("")
                            ForEach(Exemples.projets, id: \.self) { Text($0).tag($0) }
                        }
                    } label: { Label("Filtrer", systemImage: projet.isEmpty ? "line.3.horizontal.decrease" : "line.3.horizontal.decrease.circle.fill") }
                }
            }
        }
    }
}

struct LigneDemande: View {
    @Environment(Maquette.self) private var maquette
    let demande: Demande

    private var etat: Etiquette {
        switch demande.etat {
        case .prete: Etiquette("Prête à fusionner · essais réussis", "checkmark.circle.fill", Palette.vert)
        case .conflit: Etiquette("En conflit avec main", "exclamationmark.triangle.fill", Palette.rouge)
        case .essais: Etiquette("Essais en cours", "clock", Palette.ambre)
        case .brouillon: Etiquette("Brouillon", "pencil", Palette.doux)
        }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 8) {
                Text(verbatim: "\(demande.projet) #\(demande.numero) · \(demande.age)").font(.footnote).foregroundStyle(Palette.doux)
                Spacer(minLength: 8)
                Compte(plus: demande.plus, moins: demande.moins)
            }
            Text(demande.titre).font(.headline).foregroundStyle(Palette.encre)
            etat
            if demande.etat == .prete {
                Button("Fusionner") { maquette.fusionner(demande) }.buttonStyle(Premier()).padding(.top, 2)
            } else if demande.etat == .conflit {
                Button("Demander à Bob de régler le conflit") { maquette.regler(demande) }.buttonStyle(Second()).padding(.top, 2)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading).padding(16).carte()
    }
}

struct LigneTicket: View {
    @Environment(Maquette.self) private var maquette
    let ticket: Ticket

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(verbatim: "\(ticket.projet) #\(ticket.numero) · \(ticket.age)").font(.footnote).foregroundStyle(Palette.doux)
            Text(ticket.titre).font(.headline).foregroundStyle(Palette.encre)
            Etiquette(ticket.reponses == 0 ? "Sans réponse" : ticket.reponses == 1 ? "1 réponse" : "\(ticket.reponses) réponses", "bubble.left", Palette.doux)
            Button("Confier à Bob") { maquette.confier(ticket) }.buttonStyle(Second()).padding(.top, 2)
        }
        .frame(maxWidth: .infinity, alignment: .leading).padding(16).carte()
    }
}
