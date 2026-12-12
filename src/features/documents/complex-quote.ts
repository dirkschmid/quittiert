import { EMPTY_STRUCTURE, newPart, newSection, type DocumentStructure, type QuoteSection } from "./structure";

export type ComplexQuoteLine = {
  section: string;
  title: string;
  quantity: number;
  quantityMax?: number;
  unitCode: string;
  unitPrice: number;
  taxRate: number;
  /** Richtwert, Option und laufende Kosten zählen nicht zur Angebotssumme */
  estimate?: boolean;
};

/**
 * Mehrteiliges Angebot mit allen Abschnittsarten, für die Demo (Bürgerportal) und die Tests der Umwandlung:
 * A Konzeption: A1 Stunden (16 h), A2 Stunden (44 h)
 * B Gestaltung: B1 Tagessatz (4 Tage), B2 Pauschale aus zwei Positionen (16 h → 1 Position), B3 Richtwert 8 bis 12 h
 * C Einführung: C1 Option (Schulung), C2 laufende Kosten (Betreuung je Monat)
 * Angebotssumme netto (ohne Richtwert, Option, laufend): 60 h × Satz + 4 000 € + 16 h × Satz.
 */
export function complexQuote(hourlyRate: number): { structure: DocumentStructure; lines: ComplexQuoteLine[] } {
  const sec = (key: string, title: string, extra: Partial<QuoteSection> = {}): QuoteSection => ({ ...newSection(key), title, ...extra });
  const h = hourlyRate;
  return {
    structure: {
      ...EMPTY_STRUCTURE,
      parts: [
        { ...newPart("A"), title: "Konzeption", sections: [sec("A1", "Anforderungen und Workshops", { mode: "hours" }), sec("A2", "Nutzerflüsse und Barrierefreiheit", { mode: "hours" })] },
        {
          ...newPart("B"),
          title: "Gestaltung und Prototyp",
          sections: [
            sec("B1", "Klickbarer Prototyp", { mode: "days" }),
            sec("B2", "Barrierefreiheitsgutachten", { mode: "flat" }),
            sec("B3", "Nutzertests", { estimate: true, condition: "Verbindlich nach Abschluss des Prototyps" }),
          ],
        },
        { ...newPart("C"), title: "Einführung und Betrieb", sections: [sec("C1", "Schulung des Fachamts", { option: true }), sec("C2", "Betreuung", { cycle: "MONTH" })] },
      ],
    },
    lines: [
      { section: "A1", title: "Anforderungsworkshops mit dem Fachamt", quantity: 12, unitCode: "HUR", unitPrice: h, taxRate: 19 },
      { section: "A1", title: "Auswertung und Protokolle", quantity: 4, unitCode: "HUR", unitPrice: h, taxRate: 19 },
      { section: "A2", title: "Nutzerflüsse der Antragsstrecke", quantity: 30, unitCode: "HUR", unitPrice: h, taxRate: 19 },
      { section: "A2", title: "Prüfung nach BITV 2.0", quantity: 14, unitCode: "HUR", unitPrice: h, taxRate: 19 },
      { section: "B1", title: "Prototyp der Antragsstrecke", quantity: 4, unitCode: "DAY", unitPrice: 1000, taxRate: 19 },
      { section: "B2", title: "Prüfung durch Expertinnen", quantity: 10, unitCode: "HUR", unitPrice: h, taxRate: 19 },
      { section: "B2", title: "Gutachten mit Maßnahmenliste", quantity: 6, unitCode: "HUR", unitPrice: h, taxRate: 19 },
      { section: "B3", title: "Nutzertests mit fünf Personen", quantity: 8, quantityMax: 12, unitCode: "HUR", unitPrice: h, taxRate: 19, estimate: true },
      { section: "C1", title: "Schulung (halber Tag)", quantity: 1, unitCode: "LS", unitPrice: 900, taxRate: 19, estimate: true },
      { section: "C2", title: "Betreuung und kleine Änderungen", quantity: 1, unitCode: "LS", unitPrice: 350, taxRate: 19, estimate: true },
    ],
  };
}
