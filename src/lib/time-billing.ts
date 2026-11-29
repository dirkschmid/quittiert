import { minutesToInvoiceHours } from "./duration";
import type { DocLang } from "./doc-i18n";

/**
 * Zeiteinträge → Rechnungspositionen (Einheit HUR).
 * Gruppierung nach Leistung oder Projekt – innerhalb einer Gruppe zusätzlich nach Stundensatz getrennt,
 * damit Menge × Einzelpreis immer exakt der erfassten Leistung entspricht.
 */

export type BillableEntry = {
  id: string;
  description: string;
  date: string; // YYYY-MM-DD
  durationMinutes: number;
  hourlyRate: number;
  projectName?: string | null;
  serviceTitle?: string | null;
  serviceTaxRate?: number | null;
};

export type Grouping = "service" | "project" | "single";

export type BillingLine = {
  title: string;
  description: string;
  minutes: number;
  quantity: number; // Stunden, 2 Nachkommastellen
  unitPrice: number;
  taxRate: number;
  entryIds: string[];
};

/** Texte der Positionen in der Sprache des Dokuments; Datum wie auf dem Dokument (13.11.2026 bzw. 13/11/2026) */
const TEXTS = {
  DE: { service: "Leistung", other: "Sonstige Leistungen", noProject: "Ohne Projekt", period: "Leistungszeitraum", on: "am", more: (n: number) => ` u. a. (${n} Tätigkeiten)`, day: (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.` },
  EN: { service: "Services", other: "Other services", noProject: "No project", period: "Service period", on: "on", more: (n: number) => ` and more (${n} activities)`, day: (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/` },
} as const;

export function groupEntries(entries: BillableEntry[], grouping: Grouping, defaultTaxRate = 19, lang: DocLang = "DE"): BillingLine[] {
  const T = TEXTS[lang];
  const dateDe = T.day;
  if (grouping === "single") {
    return [...entries]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((e) => ({
        title: e.description || e.serviceTitle || T.service,
        description: [dateDe(e.date) + e.date.slice(0, 4), e.projectName, e.serviceTitle].filter(Boolean).join(" · "),
        minutes: e.durationMinutes,
        quantity: minutesToInvoiceHours(e.durationMinutes),
        unitPrice: e.hourlyRate,
        taxRate: e.serviceTaxRate ?? defaultTaxRate,
        entryIds: [e.id],
      }));
  }

  const groups = new Map<string, { title: string; rate: number; tax: number; items: BillableEntry[] }>();
  for (const e of entries) {
    const label = grouping === "service" ? (e.serviceTitle ?? T.other) : (e.projectName ?? T.noProject);
    const key = `${label}|${e.hourlyRate}|${e.serviceTaxRate ?? defaultTaxRate}`;
    if (!groups.has(key)) groups.set(key, { title: label, rate: e.hourlyRate, tax: e.serviceTaxRate ?? defaultTaxRate, items: [] });
    groups.get(key)!.items.push(e);
  }

  return [...groups.values()].map((g) => {
    const sorted = [...g.items].sort((a, b) => a.date.localeCompare(b.date));
    const minutes = sorted.reduce((s, e) => s + e.durationMinutes, 0);
    const from = sorted[0].date;
    const to = sorted.at(-1)!.date;
    const period = from === to ? `${T.on} ${dateDe(from)}${from.slice(0, 4)}` : `${dateDe(from)} – ${dateDe(to)}${to.slice(0, 4)}`;
    // Detailtext: Zeitraum + bis zu 6 Tätigkeiten (Duplikate zusammengefasst)
    const tasks = [...new Set(sorted.map((e) => e.description).filter(Boolean))];
    const shown = tasks.slice(0, 6).join(", ") + (tasks.length > 6 ? T.more(tasks.length) : "");
    return {
      title: g.title,
      description: `${T.period} ${period}${shown ? `\n${shown}` : ""}`,
      minutes,
      quantity: minutesToInvoiceHours(minutes),
      unitPrice: g.rate,
      taxRate: g.tax,
      entryIds: sorted.map((e) => e.id),
    };
  });
}
