/**
 * Template-Konfiguration – identisch zu den editierbaren Feldern von `DocumentTemplate`.
 * Client-sicher (keine Prisma-Imports), damit Editor, Vorschau und später der PDF-Renderer
 * denselben Typ verwenden.
 */
export type LogoPosition = "LEFT" | "CENTER" | "RIGHT";
export type InfoBlockPosition = "RIGHT" | "BELOW";
export type TableDensity = "COMFORTABLE" | "COMPACT";
/** COLUMNS: Spalten mit Linie · EDITORIAL: Akzentbalken, Mono-Raster mit Kontakt oben, Steuer- und Bankdaten darunter */
export type FooterStyle = "COLUMNS" | "EDITORIAL";
/**
 * Seitenaufbau: CLASSIC (Infoblock rechts, Linie über der Fußzeile) · HORIZON (Metadaten-Leiste, GiroCode,
 * zentrierte Fußzeile) · COLOR_HEADER (vollflächiger Farbkopf, Logo-Kachel) · ACCENT_BANNER (farbiges Titel-Banner)
 */
export type TemplateLayout = "CLASSIC" | "HORIZON" | "COLOR_HEADER" | "ACCENT_BANNER";
export type TemplateFont = "Inter" | "Roboto" | "Merriweather" | "JetBrainsMono" | "RobotoMono";

export type TemplateConfig = {
  name: string;
  /** Bild-URL: `/api/files/logos/<datei>` oder, frisch hochgeladen und noch nicht gespeichert, eine Data-URL */
  logoUrl: string | null;
  logoPosition: LogoPosition;
  logoWidth: number;
  primaryColor: string;
  secondaryColor: string;
  fontFamily: TemplateFont;
  /** Zeilenabstand der Positionstabelle und des Summenblocks */
  tableDensity: TableDensity;
  layout: TemplateLayout;
  /** SEPA-GiroCode (EPC-QR) auf Rechnungen im Layout HORIZON */
  showGiroCode: boolean;

  showSenderLine: boolean;
  infoBlockPosition: InfoBlockPosition;
  infoShowCustomerNumber: boolean;
  infoShowServiceDate: boolean;
  infoShowDueDate: boolean;
  infoShowContact: boolean;
  showFoldMarks: boolean;

  showPositionNumber: boolean;
  showArticleNumber: boolean;
  showUnit: boolean;
  showUnitPrice: boolean;
  showDiscount: boolean;
  showTaxRate: boolean;
  showItemDescription: boolean;

  quoteIntroText: string | null;
  quoteClosingText: string | null;
  invoiceIntroText: string | null;
  invoiceClosingText: string | null;
  /** Englische Fassungen; null = eingebauter englischer Text */
  quoteIntroTextEn: string | null;
  quoteClosingTextEn: string | null;
  invoiceIntroTextEn: string | null;
  invoiceClosingTextEn: string | null;

  footerAutoFill: boolean;
  footerStyle: FooterStyle;
  footerColumnCount: 3 | 4;
  footerColumn1: string | null;
  footerColumn2: string | null;
  footerColumn3: string | null;
  footerColumn4: string | null;
};

export const TEMPLATE_DEFAULTS: TemplateConfig = {
  name: "Neue Vorlage",
  logoUrl: null,
  logoPosition: "RIGHT",
  logoWidth: 45,
  primaryColor: "#161616",
  secondaryColor: "#5C7A00",
  fontFamily: "Inter",
  tableDensity: "COMFORTABLE",
  layout: "CLASSIC",
  showGiroCode: true,
  showSenderLine: true,
  infoBlockPosition: "RIGHT",
  infoShowCustomerNumber: true,
  infoShowServiceDate: true,
  infoShowDueDate: true,
  infoShowContact: true,
  showFoldMarks: true,
  showPositionNumber: true,
  showArticleNumber: false,
  showUnit: true,
  showUnitPrice: true,
  showDiscount: false,
  showTaxRate: true,
  showItemDescription: true,
  quoteIntroText: "gerne unterbreite ich Ihnen folgendes Angebot:",
  quoteClosingText: "Ich freue mich auf Ihre Rückmeldung und die Zusammenarbeit.",
  invoiceIntroText: "vielen Dank für Ihren Auftrag. Hiermit berechne ich Ihnen folgende Leistungen:",
  invoiceClosingText:
    "Bitte überweisen Sie den Rechnungsbetrag unter Angabe der Rechnungsnummer bis zum Fälligkeitsdatum auf das unten genannte Konto.",
  quoteIntroTextEn: null,
  quoteClosingTextEn: null,
  invoiceIntroTextEn: null,
  invoiceClosingTextEn: null,
  footerAutoFill: true,
  footerStyle: "COLUMNS",
  footerColumnCount: 3,
  footerColumn1: null,
  footerColumn2: null,
  footerColumn3: null,
  footerColumn4: null,
};

export const TEMPLATE_FIELDS = Object.keys(TEMPLATE_DEFAULTS) as (keyof TemplateConfig)[];

/** Logos liegen in storage/uploads/logos und werden über /api/files ausgeliefert. */
export const LOGO_URL_PREFIX = "/api/files/logos/";

/** Standardwerte in Datenbank-Form: statt der URL steht dort der Dateiname (`logoPath`). */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const { logoUrl: _logoUrl, ...defaultsWithoutLogo } = TEMPLATE_DEFAULTS;
export const TEMPLATE_DB_DEFAULTS = { ...defaultsWithoutLogo, logoPath: null as string | null };

/** Prisma-Datensatz → TemplateConfig (nur editierbare Felder). */
export function toTemplateConfig(row: Record<string, unknown>): TemplateConfig {
  const out = { ...TEMPLATE_DEFAULTS } as Record<string, unknown>;
  for (const key of TEMPLATE_FIELDS) if (key in row) out[key] = row[key];
  const logo = typeof row.logoPath === "string" && row.logoPath ? row.logoPath : null;
  // Ältere Datensätze hatten das Logo als Data-URL direkt in der Spalte
  out.logoUrl = logo ? (logo.startsWith("data:") ? logo : `${LOGO_URL_PREFIX}${logo}`) : null;
  out.footerColumnCount = row.footerColumnCount === 4 ? 4 : 3;
  out.footerStyle = row.footerStyle === "EDITORIAL" ? "EDITORIAL" : "COLUMNS";
  out.layout = (["HORIZON", "COLOR_HEADER", "ACCENT_BANNER"] as const).find((l) => l === row.layout) ?? "CLASSIC";
  // Eine Schrift je Vorlage: unbekannte (z. B. die frühere Mischung „Roboto + Mono“) → Technical Mono
  if (!FONT_OPTIONS.some((f) => f.value === out.fontFamily)) out.fontFamily = "JetBrainsMono";
  return out as TemplateConfig;
}

export const FONT_OPTIONS: { value: TemplateFont; label: string; hint: string }[] = [
  { value: "Inter", label: "Modern Sans", hint: "Inter" },
  { value: "Merriweather", label: "Klassisch Serif", hint: "Merriweather" },
  { value: "JetBrainsMono", label: "Technical Mono", hint: "JetBrains Mono" },
  { value: "RobotoMono", label: "Roboto Mono", hint: "Roboto Mono" },
  { value: "Roboto", label: "Neutral Sans", hint: "Roboto" },
];

/**
 * Design-Varianten (Presets): setzen mit einem Klick Seitenaufbau, Schrift, Tabellenabstände und Fußzeile.
 * Farben, Logo, Texte und Spalten bleiben, wie sie sind – die Markenfarbe gilt in jeder Variante.
 * `colors` sind nur Startwerte für neu angelegte Vorlagen.
 */
export type TemplateStyle = Pick<TemplateConfig, "layout" | "fontFamily" | "tableDensity" | "footerStyle">;
type PresetColors = Pick<TemplateConfig, "primaryColor" | "secondaryColor">;
export const TEMPLATE_PRESETS = {
  studio: {
    label: "Studio Clean",
    hint: "Luftig, Infoblock rechts",
    style: { layout: "CLASSIC", fontFamily: "Inter", tableDensity: "COMFORTABLE", footerStyle: "COLUMNS" },
    colors: { primaryColor: "#161616", secondaryColor: "#5C7A00" },
  },
  editorial: {
    label: "Editorial Mono",
    hint: "Technical Mono, Akzentbalken in der Fußzeile",
    style: { layout: "CLASSIC", fontFamily: "JetBrainsMono", tableDensity: "COMFORTABLE", footerStyle: "EDITORIAL" },
    colors: { primaryColor: "#0F172A", secondaryColor: "#0F172A" },
  },
  horizon: {
    label: "Leiste",
    hint: "Angaben in einer getönten Leiste, GiroCode neben der Summe",
    style: { layout: "HORIZON", fontFamily: "Roboto", tableDensity: "COMFORTABLE", footerStyle: "COLUMNS" },
    colors: { primaryColor: "#0F172A", secondaryColor: "#0F172A" },
  },
  colorHeader: {
    label: "Kopfband",
    hint: "Farbband mit Logo, Gesamtbetrag farbig hinterlegt",
    style: { layout: "COLOR_HEADER", fontFamily: "Inter", tableDensity: "COMFORTABLE", footerStyle: "COLUMNS" },
    colors: { primaryColor: "#0F4C5C", secondaryColor: "#C2410C" },
  },
  accentBanner: {
    label: "Akzent",
    hint: "Großer Titel mit Akzentstrich, ruhige Fußzeile",
    style: { layout: "ACCENT_BANNER", fontFamily: "Inter", tableDensity: "COMFORTABLE", footerStyle: "COLUMNS" },
    colors: { primaryColor: "#1E3A5F", secondaryColor: "#946200" },
  },
} as const satisfies Record<string, { label: string; hint: string; style: TemplateStyle; colors: PresetColors }>;
export type TemplatePreset = keyof typeof TEMPLATE_PRESETS;

/** Maße in mm, die Vorschau und PDF gemeinsam aus der Dichte ableiten. */
export const tableSpacing = (density: TableDensity) =>
  density === "COMPACT" ? { rowY: 0.8, descriptionGap: 0.2, totalsY: 0.3, totalsTop: 2.5 } : { rowY: 1.6, descriptionGap: 0.5, totalsY: 0.6, totalsTop: 4 };

/**
 * Farbschemata: im Druck klar unterscheidbar, beide Farben erreichen als Text mindestens 4,5 : 1 auf Weiß
 * (geprüft in types.test.ts). Die Primärfarbe trägt Kopf, Titel und Linien, die Akzentfarbe den Gesamtbetrag.
 */
export const COLOR_PRESETS: { name: string; primary: string; accent: string }[] = [
  // Die Farben von quittiert; Limette selbst ist auf Weiß als Schrift zu hell, daher das dunkle Limettengrün
  { name: "Schwarz & Limette", primary: "#161616", accent: "#5C7A00" },
  { name: "Schiefer & Smaragd", primary: "#0F172A", accent: "#047857" },
  { name: "Marine & Messing", primary: "#1E3A5F", accent: "#946200" },
  { name: "Petrol & Rost", primary: "#0F4C5C", accent: "#C2410C" },
  { name: "Bordeaux & Kupfer", primary: "#5B1A2E", accent: "#9A4E1F" },
  { name: "Indigo & Himmel", primary: "#312E81", accent: "#0369A1" },
  { name: "Aubergine & Rosé", primary: "#4A1D4F", accent: "#BE185D" },
  { name: "Wald & Moos", primary: "#1F3D2B", accent: "#4D7C0F" },
  { name: "Schwarz", primary: "#111111", accent: "#111111" },
];

/** Welche Design-Variante eine Vorlage hat (für Picker und Auswahllisten) – Seitenaufbau und Fußzeile entscheiden */
export function presetOf(t: Pick<TemplateConfig, "layout" | "footerStyle">): TemplatePreset {
  if (t.layout === "HORIZON") return "horizon";
  if (t.layout === "COLOR_HEADER") return "colorHeader";
  if (t.layout === "ACCENT_BANNER") return "accentBanner";
  return t.footerStyle === "EDITORIAL" ? "editorial" : "studio";
}
