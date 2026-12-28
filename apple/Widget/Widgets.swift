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
    private var tous: [Choix] { Coffre.lire().reversed().map { Choix(id: $0.id.uuidString, nom: $0.demande) } }
    func entities(for ids: [String]) async throws -> [Choix] { tous.filter { ids.contains($0.id) } }
    func suggestedEntities() async throws -> [Choix] { tous }
    /// Le dernier créé : poser le widget suffit, sans rien régler.
    func defaultResult() async -> Choix? { tous.first }
}

struct Reglage: WidgetConfigurationIntent {
    static let title: LocalizedStringResource = "Mes widgets"
    @Parameter(title: "Widget") var widget: Choix?
}

struct Page: TimelineEntry { let date: Date; let widget: WidgetCree? }

struct Lecture: AppIntentTimelineProvider {
    private func page(_ r: Reglage) -> Page {
        let l = Coffre.lire()
        return Page(date: .now, widget: r.widget.map { c in l.first { $0.id.uuidString == c.id } } ?? l.last)
    }
    func placeholder(in context: Context) -> Page { Page(date: .now, widget: nil) }
    func snapshot(for r: Reglage, in context: Context) async -> Page { page(r) }
    /// L'application prévient quand le texte change.
    func timeline(for r: Reglage, in context: Context) async -> Timeline<Page> { Timeline(entries: [page(r)], policy: .never) }
}

struct MonWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "mien", intent: Reglage.self, provider: Lecture()) { p in
            let w = p.widget ?? WidgetCree(demande: "Thanks Bob")
            VueWidget(widget: w, attente: p.widget == nil ? "Créez votre widget dans Thanks Bob, Réglages, Widgets." : "Ouvrez Thanks Bob pour le remplir.")
                .containerBackground(w.teinte.fond, for: .widget)
                .widgetURL(p.widget?.adresse ?? URL(string: "thanksbob://widgets")!)
        }
        .configurationDisplayName("Mes widgets")
        .description("Ceux que vous avez créés avec Bob.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    }
}
