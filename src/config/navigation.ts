import {
  BarChart3,
  FileText,
  House,
  Laptop,
  Repeat,
  LayoutDashboard,
  LifeBuoy,
  Palette,
  Receipt,
  ScrollText,
  Settings,
  ArrowLeftRight,
  Car,
  FolderKanban,
  Timer,
  Users,
  type LucideIcon,
} from "lucide-react";

/** Welcher Zähler an einem Menüpunkt hängt (Werte liefert getNavCounts). */
export type NavBadgeKey = "overdue" | "inbox" | "bank";

export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  /** Tastenkürzel-Hinweis für die Befehlspalette */
  keywords?: string[];
  /** Zähler am Menüpunkt, nur wenn etwas zu tun ist */
  badge?: NavBadgeKey;
  /** Weitere Seiten ohne eigenen Menüpunkt, auf denen dieser Punkt als aktiv gilt (z. B. Fahrten unter Belege) */
  also?: string[];
  /** Bereich der Arbeitsweise (Entscheidung E5): ohne ihn ist der Punkt immer sichtbar */
  module?: WorkModule;
};

export type WorkModule = "time" | "projects" | "trips" | "recurring";
export type NavGroupConfig = { label: string; items: NavItem[] };

const dashboard: NavItem = { title: "Dashboard", href: "/", icon: LayoutDashboard, keywords: ["übersicht", "kpi", "heute"] };
const quotes: NavItem = { title: "Angebote", href: "/angebote", icon: ScrollText, keywords: ["quote", "kostenvoranschlag"] };
const invoices: NavItem = {
  title: "Rechnungen",
  href: "/rechnungen",
  icon: FileText,
  keywords: ["invoice", "xrechnung", "e-rechnung"],
  badge: "overdue",
};
const receipts: NavItem = { title: "Belege", href: "/belege", icon: Receipt, keywords: ["ausgaben", "ocr", "quittung", "fahrten"], badge: "inbox", also: ["/fahrten", "/homeoffice", "/anlagen"] };
const bank: NavItem = {
  title: "Bankabgleich",
  href: "/bankabgleich",
  icon: ArrowLeftRight,
  keywords: ["bank", "konto", "kontoauszug", "camt", "zahlungen", "umsätze"],
  badge: "bank",
};
const reports: NavItem = {
  title: "Berichte",
  href: "/berichte",
  icon: BarChart3,
  keywords: ["euer", "eür", "ustva", "umsatzsteuer", "voranmeldung", "elster", "gewinn", "kleinunternehmer", "steuer"],
};
const time: NavItem = {
  title: "Zeiterfassung",
  href: "/zeiterfassung",
  icon: Timer,
  keywords: ["zeit", "stunden", "stoppuhr", "tracking"],
  module: "time",
};
const projects: NavItem = { title: "Projekte", href: "/projekte", icon: FolderKanban, keywords: ["budget", "stundensatz", "aufwand"], module: "projects" };
const trips: NavItem = {
  title: "Fahrten",
  href: "/fahrten",
  icon: Car,
  keywords: ["kilometer", "km", "pauschale", "fahrtkosten", "eigenbeleg", "auto", "reisekosten"],
  module: "trips",
};
// Reiter ohne eigenen Menüpunkt (Entscheidung E3): über die Bereichsreiter und die Befehlspalette erreichbar
const assets: NavItem = { title: "Anlagen", href: "/anlagen", icon: Laptop, keywords: ["afa", "abschreibung", "gerät", "laptop", "einlage", "möbel"] };
const homeOffice: NavItem = { title: "Homeoffice", href: "/homeoffice", icon: House, keywords: ["tagespauschale", "arbeitszimmer", "zuhause", "zu hause", "pauschale", "nebenberuf"] };
const subscriptions: NavItem = { title: "Abos", href: "/rechnungen/abos", icon: Repeat, keywords: ["wiederkehrend", "retainer", "monatlich", "abo"], module: "recurring" };
const customers: NavItem = { title: "Kunden", href: "/kunden", icon: Users, keywords: ["kontakte", "debitoren"] };
const templates: NavItem = { title: "Layouts", href: "/vorlagen", icon: Palette, keywords: ["template", "vorlagen", "design", "aussehen"] };
const help: NavItem = {
  title: "Hilfe",
  href: "/hilfe",
  icon: LifeBuoy,
  keywords: ["begriffe", "erklärung", "regeln", "entscheidungen", "wie rechnet", "warum", "gobd", "steuer", "glossar"],
};
const settings: NavItem = { title: "Einstellungen", href: "/einstellungen", icon: Settings, keywords: ["firma", "bank", "steuer", "vorlagen"], also: ["/vorlagen"] };

/**
 * Menü nach Arbeitsablauf: Tagesgeschäft (was täglich anfällt, auch Zeiten), Geld, Stammdaten, Konfiguration.
 * Fahrten liegen als Reiter unter Belege, Vorlagen unter Einstellungen: weniger Punkte, klarere Gruppen.
 */
export const navGroups: NavGroupConfig[] = [
  { label: "Tagesgeschäft", items: [dashboard, quotes, invoices, receipts, time] },
  { label: "Geld", items: [bank, reports] },
  { label: "Stammdaten", items: [customers, projects] },
  { label: "Konfiguration", items: [settings, help] },
];

/** Belege und Fahrten gehören zusammen (Fahrten erzeugen Eigenbelege): Umschalter im Seitentitel beider Seiten. */
export const RECEIPT_SECTIONS = [
  { href: "/belege", label: "Belege" },
  { href: "/fahrten", label: "Fahrten", module: "trips" as WorkModule },
  { href: "/homeoffice", label: "Homeoffice" },
  { href: "/anlagen", label: "Anlagen" },
];
export const RECEIPT_SECTIONS_LABEL = "Belege, Fahrten, Homeoffice und Anlagen";

/** Bereichsreiter der Rechnungen: Abos gehören dazu, statt nur als Link erreichbar zu sein (Entscheidung E3) */
export const INVOICE_SECTIONS = [
  { href: "/rechnungen", label: "Rechnungen" },
  { href: "/rechnungen/abos", label: "Abos", module: "recurring" as WorkModule },
];

/** Alles, was die Befehlspalette findet: das Menü plus Seiten ohne eigenen Menüpunkt. */
export const allNav: NavItem[] = [...navGroups.flatMap((g) => g.items), trips, homeOffice, assets, subscriptions, templates];

/** Gilt ein Menüpunkt auf dieser Seite als aktiv? Startseite nur exakt, sonst auch Unterseiten und `also`. */
export function isNavActive(pathname: string, item: Pick<NavItem, "href" | "also">) {
  if (item.href === "/") return pathname === "/";
  return [item.href, ...(item.also ?? [])].some((h) => pathname === h || pathname.startsWith(`${h}/`));
}

/**
 * Handy: diese drei liegen als Tabs in der unteren Leiste, alles andere unter „Mehr“. Belege entstehen unterwegs meist
 * über „+“ › „Beleg hochladen“; die Liste liegt unter „Mehr“, das einen Punkt zeigt, sobald dort etwas wartet.
 */
export const mobileTabs: { item: NavItem; label: string }[] = [
  { item: dashboard, label: "Dashboard" },
  { item: quotes, label: "Angebote" },
  { item: invoices, label: "Rechnungen" },
];
const tabHrefs = new Set(mobileTabs.map((t) => t.item.href));
export const moreNavGroups: NavGroupConfig[] = navGroups
  .map((g) => ({ ...g, items: g.items.filter((i) => !tabHrefs.has(i.href)) }))
  .filter((g) => g.items.length > 0);

/** Segment-Labels für Breadcrumbs (Unterseiten kommen in späteren Phasen hinzu). */
export const segmentLabels: Record<string, string> = {
  angebote: "Angebote",
  rechnungen: "Rechnungen",
  belege: "Belege",
  kunden: "Kunden",
  vorlagen: "Layouts",
  einstellungen: "Einstellungen",
  regeln: "Wie die App rechnet",
  hilfe: "Hilfe",
  "wie-die-app-rechnet": "Wie die App rechnet",
  "so-gehts": "So geht’s",
  altbeleg: "Altbeleg importieren",
  neu: "Neu",
  steuern: "Steuern",
  dokumente: "Dokumente & Nummern",
  arbeitsweise: "Wie du arbeitest",
  leistungen: "Leistungskatalog",
  textbausteine: "Textbausteine",
  kalender: "Kalender",
  bankprofile: "Bankprofile",
  jahresabschluss: "Jahresabschluss",
  steuererklaerung: "Steuererklärung",
  "ki-assistenten": "KI-Assistenten",
  system: "Datensicherung & System",
  bankabgleich: "Bankabgleich",
  berichte: "Berichte",
  anlagen: "Anlagen",
  abos: "Abos",
  zeiterfassung: "Zeiterfassung",
  fahrten: "Fahrten",
  homeoffice: "Homeoffice",
  projekte: "Projekte",
};

export type CreateAction = { title: string; href: string; icon: NavItem["icon"]; shortcut: string; module?: WorkModule };
export const createActions: CreateAction[] = [
  { title: "Rechnung", href: "/rechnungen/neu", icon: FileText, shortcut: "R" },
  { title: "Angebot", href: "/angebote/neu", icon: ScrollText, shortcut: "A" },
  { title: "Beleg hochladen", href: "/belege/neu", icon: Receipt, shortcut: "B" },
  { title: "Fahrt", href: "/fahrten?neu", icon: Car, shortcut: "F", module: "trips" },
  { title: "Zeit erfassen", href: "/zeiterfassung", icon: Timer, shortcut: "Z", module: "time" },
  { title: "Kunde", href: "/kunden?neu", icon: Users, shortcut: "K" },
  { title: "Projekt", href: "/projekte?neu", icon: FolderKanban, shortcut: "P", module: "projects" },
];
