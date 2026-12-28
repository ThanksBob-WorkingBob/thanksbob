import AppIntents
import SwiftUI
import WidgetKit

@main
struct WidgetsBob: WidgetBundle {
    var body: some Widget {
        DemanderABob()
        MonWidget()
    }
}

private func outil(_ nom: String) -> URL { URL(string: "thanksbob://outil/\(nom)")! }

// MARK: Demander à Bob : toujours là, sans rien créer

struct Instant: TimelineEntry { let date: Date }

struct Fixe: TimelineProvider {
    func placeholder(in context: Context) -> Instant { Instant(date: .now) }
    func getSnapshot(in context: Context, completion: @escaping (Instant) -> Void) { completion(Instant(date: .now)) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Instant>) -> Void) { completion(Timeline(entries: [Instant(date: .now)], policy: .never)) }
}

struct DemanderABob: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "demander", provider: Fixe()) { _ in SelonTaille().containerBackground(Color(.systemBackground), for: .widget) }
            .configurationDisplayName("Demander à Bob")
            .description("Posez une question ou ouvrez un outil.")
            .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular])
    }
}

struct SelonTaille: View {
    @Environment(\.widgetFamily) private var famille
    var body: some View { VueDemander(famille: famille) }
}

struct VueDemander: View {
    let famille: WidgetFamily
    private let outils: [(id: String, icone: String, nom: LocalizedStringKey)] = [
        ("ecrire", "pencil", "Écrire"), ("document", "doc.text", "Expliquer un document"), ("traduire", "character.bubble", "Traduire"), ("arnaque", "exclamationmark.shield", "Repérer une arnaque"),
    ]

    var body: some View {
        switch famille {
        case .accessoryCircular:
            ZStack { AccessoryWidgetBackground(); Image(systemName: "bubble.left.fill").font(.title2) }
                .accessibilityLabel("Demander à Bob")
                .widgetURL(outil("question"))
        case .accessoryRectangular:
            Label("Demander à Bob", systemImage: "bubble.left.fill").font(.headline).widgetURL(outil("question"))
        case .systemMedium:
            VStack(spacing: 14) {
                Link(destination: outil("question")) {
                    HStack(spacing: 10) {
                        bob(34)
                        Text("Demander à Bob").font(.headline)
                        Spacer(minLength: 0)
                    }
                    .padding(.horizontal, 14)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(.fill.tertiary, in: .capsule)
                }
                HStack(spacing: 10) {
                    ForEach(outils, id: \.id) { o in
                        Link(destination: outil(o.id)) {
                            Image(systemName: o.icone)
                                .font(.title3.weight(.semibold))
                                .frame(maxWidth: .infinity, maxHeight: .infinity)
                                .background(.fill.tertiary, in: .capsule)
                        }
                        .accessibilityLabel(o.nom)
                    }
                }
            }
            .foregroundStyle(.primary)
        default:
            VStack(alignment: .leading) {
                bob(64)
                Spacer(minLength: 0)
                Text("Demander à Bob").font(.headline)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
            .widgetURL(outil("question"))
        }
    }

    private func bob(_ cote: CGFloat) -> some View {
        Image("Bob").resizable().widgetAccentedRenderingMode(.fullColor).scaledToFit().frame(width: cote, height: cote).accessibilityHidden(true)
    }
}

// MARK: Mes widgets : ceux créés dans l'application

struct Choix: AppEntity {
    let id: String
    let nom: String
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Widget"
    static let defaultQuery = Recherche()
    var displayRepresentation: DisplayRepresentation { DisplayRepresentation(title: "\(nom)") }
}

struct Recherche: EntityQuery {
    private var tous: [Choix] { Coffre.widgets().reversed().map { Choix(id: $0.id.uuidString, nom: $0.demande) } }
    func entities(for ids: [String]) async throws -> [Choix] { tous.filter { ids.contains($0.id) } }
    func suggestedEntities() async throws -> [Choix] { tous }
    /// Le dernier créé : poser le widget suffit, sans rien régler.
    func defaultResult() async -> Choix? { tous.first }
}

struct Reglage: WidgetConfigurationIntent {
    static let title: LocalizedStringResource = "Mes widgets"
    @Parameter(title: "Widget") var widget: Choix?
}

struct Page: TimelineEntry {
    let date: Date
    var widget: WidgetCree?
    var contenu: Contenu?
    var panne: PanneSource?
}

struct Lecture: AppIntentTimelineProvider {
    private func choisi(_ r: Reglage) -> WidgetCree? {
        let l = Coffre.widgets()
        return r.widget.map { c in l.first { $0.id.uuidString == c.id } } ?? l.last
    }

    func placeholder(in context: Context) -> Page { Page(date: .now) }
    func snapshot(for r: Reglage, in context: Context) async -> Page { let w = choisi(r); return Page(date: .now, widget: w, contenu: w.flatMap { Coffre.contenu($0.id) }) }

    /// Le widget va chercher ses informations lui-même. iOS décide du moment exact.
    func timeline(for r: Reglage, in context: Context) async -> Timeline<Page> {
        guard let w = choisi(r) else { return Timeline(entries: [Page(date: .now)], policy: .never) }
        let garde = Coffre.contenu(w.id)
        guard w.sorte.directe else { return Timeline(entries: [Page(date: .now, widget: w, contenu: garde)], policy: .never) }
        if w.sorte == .jours {
            let demain = Calendar.current.startOfDay(for: .now.addingTimeInterval(86400))
            return Timeline(entries: [Page(date: .now, widget: w, contenu: try? await Source.charger(w))], policy: .after(demain))
        }
        // L'application vient de le remplir : inutile de redemander.
        if let garde, garde.date.timeIntervalSinceNow > -120 { return Timeline(entries: [Page(date: .now, widget: w, contenu: garde)], policy: .after(.now.addingTimeInterval(w.sorte.delai))) }
        do {
            let c = try await avecDelai(20) { try await Source.charger(w) }
            Coffre.garder(c, w.id)
            return Timeline(entries: [Page(date: .now, widget: w, contenu: c)], policy: .after(.now.addingTimeInterval(w.sorte.delai)))
        } catch {
            return Timeline(entries: [Page(date: .now, widget: w, contenu: garde, panne: error as? PanneSource ?? .reseau)], policy: .after(.now.addingTimeInterval(900)))
        }
    }
}

struct MonWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "mien", intent: Reglage.self, provider: Lecture()) { VuePage(page: $0) }
            .configurationDisplayName("Mes widgets")
            .description("Ceux que vous avez créés avec Bob.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    }
}

struct VuePage: View {
    let page: Page
    @Environment(\.widgetFamily) private var famille

    var body: some View {
        let w = page.widget ?? WidgetCree(demande: "Thanks Bob")
        let attente = page.widget == nil ? String(localized: "Créez votre widget dans Thanks Bob, Réglages, Widgets.") : page.panne?.dire ?? String(localized: "Ouvrez Thanks Bob pour le remplir.")
        VueWidget(widget: w, contenu: page.contenu, taille: famille == .systemSmall ? .petit : famille == .systemLarge ? .grand : .moyen, attente: attente, touchable: true)
            .containerBackground(w.teinte.fond, for: .widget)
            .widgetURL(page.widget?.adresse ?? URL(string: "thanksbob://widgets")!)
    }
}
