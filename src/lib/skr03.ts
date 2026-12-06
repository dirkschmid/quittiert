import type { SupplierHistorySuggestion } from "./supplier-history";

/**
 * Kategorien für Ausgaben, hinterlegt mit SKR03-Konten (für Export und Steuerberatung).
 * In der App heißen sie alltagsnah („Software & Abos“), die Kontonummer bleibt im Hintergrund.
 *
 * - `common`: eine der rund 12 Kategorien, die die Auswahl zuerst zeigt; der Rest liegt unter „Weitere“.
 * - `example`: ein kurzer Beispielsatz, damit man sich wiederfindet.
 * - `keywords`: Erkennung aus Lieferant und Belegtext. Die Reihenfolge der Liste ist die Priorität.
 * - `legacy`: nicht mehr auswählbar, nur damit ältere Belege ihren Namen behalten.
 */
export type ExpenseAccount = {
  code: string;
  label: string;
  example?: string;
  group: string;
  common?: boolean;
  vat?: number;
  keywords?: RegExp;
  legacy?: boolean;
};

/** Geschenke an Geschäftspartner: absetzbar nur bis 50 € je Empfänger und Jahr (§ 4 Abs. 5 Nr. 1 EStG). */
export const GIFT_LIMIT = 50;
export const GIFT_ACCOUNT = "4630";

/** Grenze für geringwertige Wirtschaftsgüter (§ 6 Abs. 2 EStG): bis 800 € netto sofort als Ausgabe. */
export const GWG_LIMIT = 800;
export const GWG_ACCOUNT = "0480";

export const EXPENSE_ACCOUNTS: ExpenseAccount[] = [
  { code: "4930", label: "Büromaterial", example: "Papier, Druckerpatronen, Ordner", group: "Büro", common: true, vat: 19, keywords: /büro|papier|ordner|toner|druckerpatrone|schreibwaren|staples|böttcher|viking|kugelschreiber/i },
  { code: "4920", label: "Telefon & Internet", example: "Handy, DSL, Hosting, Domains", group: "Büro", common: true, vat: 19, keywords: /telekom|vodafone|\bo2\b|telefónica|1&1|congstar|hetzner|ionos|strato|all-inkl|internet|mobilfunk|dsl|hosting|server|domain/i },
  { code: "4964", label: "Software & Abos", example: "Adobe, Figma, Fonts, Cloud-Speicher", group: "Büro", common: true, vat: 19, keywords: /adobe|microsoft|software|lizenz|license|subscription|abonnement|github|jetbrains|figma|notion|slack|atlassian|google workspace|dropbox|saas|canva|envato|shutterstock|monotype|myfonts|icloud|app store/i },
  { code: "4940", label: "Fachliteratur", example: "Fachbücher, Fachzeitschriften", group: "Büro", vat: 7, keywords: /buchhandlung|thalia|hugendubel|fachbuch|zeitschrift|abo.*zeitung/i },
  { code: "4980", label: "Betriebsbedarf", example: "Kleinteile, Reinigung, Werkzeug", group: "Büro", vat: 19, keywords: /amazon|bauhaus|obi\b|hornbach|ikea|reinigung|werkzeug/i },
  { code: "4955", label: "Steuerberatung & Buchhaltung", example: "Steuerberater, Lohnbuchhaltung", group: "Beratung", common: true, vat: 19, keywords: /steuerberat|buchhaltung|lohnbuchhaltung|datev/i },
  { code: "4950", label: "Rechts- & Beratungskosten", example: "Anwalt, Notar, Unternehmensberatung", group: "Beratung", vat: 19, keywords: /rechtsanwalt|kanzlei|notar|beratung/i },
  { code: "4650", label: "Geschäftsessen", example: "Essen mit Kunden; Anlass und Gäste notieren", group: "Reisen & Essen", common: true, vat: 7, keywords: /restaurant|trattoria|ristorante|pizzeria|gasthaus|gasthof|bistro|café|cafe|bewirtung|speisen|getränke|brauhaus/i },
  { code: "4670", label: "Reisen: Hotel & Flug", example: "Übernachtung, Flug zum Kundentermin", group: "Reisen & Essen", common: true, vat: 19, keywords: /hotel|übernachtung|booking\.com|airbnb|flug|lufthansa|eurowings/i },
  { code: "4673", label: "Fahrtkosten", example: "Bahn, Taxi, Nahverkehr; eigenes Auto unter Fahrten", group: "Reisen & Essen", common: true, vat: 7, keywords: /deutsche bahn|db fernverkehr|\bice\b|bahncard|fahrkarte|taxi|uber|bvg|mvv|hvv|flixbus/i },
  { code: "4530", label: "Kfz-Kosten (Firmenwagen)", example: "Tanken, Werkstatt für ein betriebliches Auto", group: "Fahrzeug", vat: 19, keywords: /tankstelle|aral|shell|esso|total ?energies|jet\b|diesel|super e10|benzin|kraftstoff/i },
  { code: "4210", label: "Miete & Coworking", example: "Büro, Atelier, Coworking-Platz", group: "Räume", common: true, vat: 19, keywords: /miete|coworking|wework|büroraum/i },
  { code: "4360", label: "Betriebliche Versicherungen", example: "Berufshaftpflicht, Inhaltsversicherung Büro", group: "Räume", vat: 0, keywords: /versicherung|haftpflicht|allianz|axa|hiscox/i },
  { code: "4600", label: "Werbung & Marketing", example: "Anzeigen, Visitenkarten, Social-Media-Werbung", group: "Marketing", common: true, vat: 19, keywords: /werbung|anzeige|google ads|meta ads|facebook ads|linkedin|flyer|druckerei|visitenkarten/i },
  { code: "4630", label: "Geschenke an Kunden", example: "Präsente bis 50 € je Person und Jahr", group: "Marketing", vat: 19, keywords: /geschenk|präsentkorb|weihnachtspräsent|kundenpräsent/i },
  { code: "4945", label: "Weiterbildung", example: "Kurse, Workshops, Konferenzen", group: "Marketing", common: true, vat: 19, keywords: /seminar|schulung|konferenz|workshop|fortbildung|udemy|kurs/i },
  { code: "4806", label: "Wartung & Reparatur", example: "Reparatur von Geräten, Wartungsverträge", group: "Büro", vat: 19, keywords: /wartung|reparatur|service-vertrag/i },
  { code: "4970", label: "Bankgebühren", example: "Kontoführung, PayPal- und Stripe-Gebühren", group: "Geld", common: true, vat: 0, keywords: /kontoführung|bankgebühr|paypal gebühr|stripe fee/i },
  { code: "0480", label: "Geräte bis 800 €", example: "Monitor, Tablet, Drucker bis 800 € netto", group: "Geräte", common: true, vat: 19, keywords: /macbook|imac|ipad|monitor|bildschirm|notebook|laptop|tablet|grafiktablett|wacom|drucker\b|kamera/i },
  { code: "3400", label: "Wareneinkauf 19 %", example: "Ware, die du weiterverkaufst", group: "Ware", vat: 19 },
  { code: "3300", label: "Wareneinkauf 7 %", example: "Ware zu 7 %, die du weiterverkaufst", group: "Ware", vat: 7 },
  { code: "4900", label: "Sonstige Ausgaben", example: "Was sonst nirgends passt", group: "Sonstiges", vat: 19 },
  // 4925 ist mit 4920 zusammengelegt: nicht mehr auswählbar, ältere Belege behalten ihren Namen
  { code: "4925", label: "Telefon & Internet", group: "Büro", vat: 19, legacy: true },
];

/** Auswählbare Kategorien: zuerst die häufigen, dann „Weitere“. */
export const COMMON_ACCOUNTS = EXPENSE_ACCOUNTS.filter((a) => a.common && !a.legacy);
export const MORE_ACCOUNTS = EXPENSE_ACCOUNTS.filter((a) => !a.common && !a.legacy);

/** Zusammengelegte Konten für Auswertungen: 4925 zählt als 4920 (Telefon & Internet). Gespeicherte Belege bleiben unverändert. */
const MERGED: Record<string, string> = { "4925": "4920" };
export const canonicalAccount = (code: string) => MERGED[code] ?? code;

export const findAccount = (code: string | null | undefined) => (code ? EXPENSE_ACCOUNTS.find((a) => a.code === code) : undefined);

export const accountLabel = (code: string | null | undefined) => (code ? (findAccount(code)?.label ?? `Konto ${code}`) : null);

/** Private Policen, die nie Betriebsausgabe sind (Kranken-, Renten-, Lebens-, Berufsunfähigkeits-, Hausrat-, Privathaftpflicht). */
export const PRIVATE_INSURANCE = /kranken(versicherung|kasse)?|pflegeversicherung|renten(versicherung)?|lebensversicherung|berufsunfähig|\bbu[- ]versicherung|hausrat|privathaftpflicht|private haftpflicht/i;

export type AccountSuggestion = {
  code: string;
  /** Das Wort, das den Vorschlag ausgelöst hat (so wie es im Beleg steht); bei „history“ der Lieferant */
  term: string;
  /** Frühere Belege desselben Lieferanten, Lieferantenname oder Belegtext */
  source: "history" | "supplier" | "text";
  /** Nur bei „history“: Anzahl passender und betrachteter Belege */
  count?: number;
  total?: number;
};

/**
 * Kontovorschlag mit Begründung anhand von Lieferant und Belegtext.
 * `cost` ist der Betrag, der als Ausgabe zählt (netto, bei Kleinunternehmern brutto): Über 800 € kommt kein
 * GWG-Vorschlag, weil dann abgeschrieben werden muss. Private Versicherungen bekommen keinen Vorschlag.
 */
export function suggestAccountWithReason(text: string, supplier?: string | null, cost?: number | null, history?: SupplierHistorySuggestion | null): AccountSuggestion | null {
  // Zuerst: Wie hast du diesen Lieferanten bisher zugeordnet? Deine eigene Entscheidung schlägt jedes Schlagwort.
  if (history) return { code: history.code, term: supplier?.trim() ?? "", source: "history", count: history.count, total: history.total };
  const haystack = `${supplier ?? ""}\n${text}`;
  // Lieferantenname zuerst (präziser), dann Volltext
  for (const [source, value] of [["supplier", supplier ?? ""], ["text", haystack]] as const) {
    if (!value) continue;
    for (const a of EXPENSE_ACCOUNTS) {
      const m = a.keywords?.exec(value);
      if (!m) continue;
      if (a.code === GWG_ACCOUNT && cost != null && cost > GWG_LIMIT) continue;
      if (a.code === "4360" && PRIVATE_INSURANCE.test(haystack)) continue;
      return { code: a.code, term: m[0].trim(), source };
    }
  }
  return null;
}

/** Nur das Konto (für Parser und Analyse). */
export function suggestAccount(text: string, supplier?: string | null, cost?: number | null, history?: SupplierHistorySuggestion | null): string | null {
  return suggestAccountWithReason(text, supplier, cost, history)?.code ?? null;
}
