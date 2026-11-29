/**
 * Lieferanten-Gedächtnis: Wie hast du diesen Lieferanten bisher zugeordnet?
 *
 * - Namen werden normalisiert verglichen: Groß/klein, Leer- und Satzzeichen und Rechtsformen (GmbH, Ltd, Limited …)
 *   spielen keine Rolle. So treffen OCR-Varianten wie „ADOBE SYSTEMS SOFTWARE IRELAND LIMITED“ den früheren Beleg.
 * - Schon ein verbuchter Beleg zählt. Bei gemischter Historie gewinnt die häufigste Kategorie der letzten 10,
 *   bei Gleichstand die jüngste.
 * - Steuersatz und Anlass sind nur Vorschläge: Der Satz greift nur, wenn der Beleg selbst keinen hat; der Anlass
 *   eines Geschäftsessens wird nie automatisch eingetragen.
 */

const LEGAL_FORMS = new Set([
  "gmbh", "mbh", "ag", "kg", "kgaa", "ohg", "gbr", "ug", "haftungsbeschrankt", "ek", "ev", "eg", "se", "co",
  "ltd", "limited", "inc", "llc", "plc", "corp", "corporation", "company", "sarl", "sas", "bv", "nv", "srl", "spa", "ab", "as", "oy",
]);

/** Vergleichbarer Schlüssel eines Lieferantennamens, leer wenn nichts Unterscheidendes übrig bleibt. */
export function supplierKey(name: string | null | undefined): string {
  if (!name) return "";
  const words = name
    .toLocaleLowerCase("de")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // Umlaute → Grundbuchstabe, damit „Büro“ und „Buro“ gleich sind
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((w) => w && !LEGAL_FORMS.has(w));
  return words.join(" ");
}

export type SupplierHistoryEntry = {
  account: string;
  /** Steuersatz des Belegs (bei mehreren Sätzen null) */
  taxRate: number | null;
  /** Anlass, nur bei Geschäftsessen */
  occasion: string | null;
  /** Belegdatum JJJJ-MM-TT, für „jüngste zuerst“ */
  date: string;
};

export type SupplierHistorySuggestion = {
  code: string;
  /** Wie viele der betrachteten Belege diese Kategorie hatten */
  count: number;
  /** Wie viele Belege betrachtet wurden (höchstens 10) */
  total: number;
  /** Häufigster Steuersatz bei dieser Kategorie (null, wenn uneinheitlich unbekannt) */
  taxRate: number | null;
  /** Zuletzt genutzter Anlass bei Geschäftsessen */
  lastOccasion: string | null;
};

export const HISTORY_WINDOW = 10;

export function suggestFromHistory(entries: SupplierHistoryEntry[]): SupplierHistorySuggestion | null {
  const recent = [...entries].sort((a, b) => b.date.localeCompare(a.date)).slice(0, HISTORY_WINDOW);
  if (!recent.length) return null;
  const counts = new Map<string, number>();
  for (const e of recent) counts.set(e.account, (counts.get(e.account) ?? 0) + 1);
  const max = Math.max(...counts.values());
  // Gleichstand: die jüngste der häufigsten Kategorien
  const code = recent.find((e) => counts.get(e.account) === max)!.account;
  const same = recent.filter((e) => e.account === code);
  const rates = new Map<number, number>();
  for (const e of same) if (e.taxRate != null) rates.set(e.taxRate, (rates.get(e.taxRate) ?? 0) + 1);
  const topRate = [...rates.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const lastOccasion = same.find((e) => e.occasion?.trim())?.occasion?.trim() ?? null;
  return { code, count: max, total: recent.length, taxRate: topRate, lastOccasion };
}

/** Index aller verbuchten Belege nach Lieferanten-Schlüssel (je höchstens 10, jüngste zuerst). */
export type SupplierIndex = Record<string, SupplierHistoryEntry[]>;

export function buildSupplierIndex(rows: (SupplierHistoryEntry & { supplierName: string | null })[]): SupplierIndex {
  const index: SupplierIndex = {};
  for (const r of [...rows].sort((a, b) => b.date.localeCompare(a.date))) {
    const key = supplierKey(r.supplierName);
    if (!key) continue;
    const list = (index[key] ??= []);
    if (list.length < HISTORY_WINDOW) list.push({ account: r.account, taxRate: r.taxRate, occasion: r.occasion, date: r.date });
  }
  return index;
}

/** Begründung im Stil der App: „wie bei deinen letzten 4 Belegen von Betahaus“ bzw. „wie bei 3 von 4 Belegen …“. */
export function historyReason(s: Pick<SupplierHistorySuggestion, "count" | "total">, supplier: string): string {
  const name = supplier.trim() || "diesem Lieferanten";
  if (s.count === 1 && s.total === 1) return `wie bei deinem letzten Beleg von ${name}`;
  if (s.count === s.total) return `wie bei deinen letzten ${s.count} Belegen von ${name}`;
  return `wie bei ${s.count} von ${s.total} Belegen von ${name}`;
}
