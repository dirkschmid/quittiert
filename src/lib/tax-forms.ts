/**
 * Ausfüllhilfe für die Jahreserklärungen: ordnet die Zahlen aus EÜR und Umsatzsteuer den Zeilen der amtlichen Vordrucke
 * zu. Mein ELSTER hat für beide keinen Datei-Import, deshalb zum Übertragen von Hand. Rein und testbar.
 *
 * Quellen: Anlage EÜR 2025 und 2026 (BMF-Schreiben vom 01.09.2026 für 2026), Umsatzsteuererklärung 2026 (USt 2 A,
 * BMF-Schreiben vom 29.12.2025). Jedes neue Jahr erst mit dem Vordruck vergleichen, dann unten freischalten.
 */
import { homeOfficeRow } from "./home-office";
import { euerVatRows, type IncomeStatement, type ReportEntry, type ReportLine, type VatReturn, type VatReturnLine } from "./reports";

export const EUER_FORM_YEARS: readonly number[] = [2025, 2026];
export const VAT_FORM_YEARS: readonly number[] = [2026];

/** Ein Feld zum Übertragen. `whole`: volle Euro ohne Cent */
export type FormField = { label?: string; amount: number; whole?: boolean };
export type FormRow = { row: number; label: string; hint?: string; fields: FormField[]; entries: ReportEntry[] };
export type FormGroup = { title: string; rows: FormRow[] };

const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;
/** Für ELSTER: ohne Tausenderpunkt, mit Komma */
export const fieldCopy = (f: FormField) => f.amount.toLocaleString("de-DE", { minimumFractionDigits: f.whole ? 0 : 2, maximumFractionDigits: f.whole ? 0 : 2, useGrouping: false });

// ── Anlage EÜR ────────────────────────────────────────────────

/**
 * Nummer einer Ausgabenzeile (ab 29) im Vordruck des Jahres, angegeben wie 2026. Dort kam bei den Ausgaben eine Zeile
 * dazu: 2025 stehen alle eins höher, nur der Wareneinkauf stand in Zeile 27.
 */
export const euerRow = (year: number, row2026: number) => (year >= 2026 ? row2026 : row2026 === 29 ? 27 : row2026 - 1);

type Target = { row: number; label: string; hint?: string };
const GOODS: Target = { row: 29, label: "Waren, Rohstoffe und Hilfsstoffe" };
const LEGAL: Target = { row: 47, label: "Rechts- und Steuerberatung, Buchführung" };
const SUPPLIES: Target = { row: 52, label: "Arbeitsmittel (Bürobedarf, Porto, Fachliteratur)" };
const OTHER: Target = { row: 61, label: "Übrige Betriebsausgaben" };
const TRAVEL_COSTS: Target = { row: 71, label: "Sonstige Fahrtkosten (Bahn, Taxi, Flug, Tanken)" };
const OWN_CAR: Target = { row: 72, label: "Fahrten mit dem privaten Auto (Kilometerpauschale)" };

/** Kategorie (SKR03-Konto) → Zeile der Anlage EÜR 2026 */
export const ACCOUNT_ROWS: Record<string, Target> = {
  "3300": GOODS,
  "3400": GOODS,
  "0480": { row: 37, label: "Geringwertige Wirtschaftsgüter (Geräte bis 800 €)" },
  "4210": { row: 40, label: "Miete für Geschäftsräume" },
  "4920": { row: 44, label: "Telekommunikation (Telefon, Internet)", hint: "Nur der berufliche Anteil. Nutzt du den Anschluss auch privat, zieh den privaten Teil vorher ab." },
  "4670": { row: 45, label: "Übernachtungs- und Reisenebenkosten", hint: "Flüge gehören nicht hierher, sondern zu den sonstigen Fahrtkosten. Sind welche dabei, zieh sie hier ab und zähl sie dort dazu." },
  "4945": { row: 46, label: "Fortbildungskosten" },
  "4950": LEGAL,
  "4955": LEGAL,
  "4806": { row: 49, label: "Instandhaltung, Wartung, Reparatur" },
  "4360": { row: 50, label: "Beiträge, Gebühren und Versicherungen" },
  "4964": { row: 51, label: "Laufende EDV-Kosten (Software, Abos)" },
  "4930": SUPPLIES,
  "4940": SUPPLIES,
  "4600": { row: 55, label: "Werbekosten" },
  "4900": OTHER,
  "4970": OTHER,
  "4980": OTHER,
  "4530": { ...TRAVEL_COSTS, hint: "Leasing, Kfz-Steuer und Kfz-Versicherung haben eigene Zeilen direkt darüber. Sind sie hier dabei, trag sie dort ein." },
  "4673": TRAVEL_COSTS,
};

const INCOME_ROWS: Record<string, Target> = {
  ku: { row: 12, label: "Betriebseinnahmen als Kleinunternehmer" },
  taxable: { row: 15, label: "Umsatzsteuerpflichtige Betriebseinnahmen (netto)" },
  taxfree: { row: 16, label: "Umsatzsteuerfreie und nicht steuerbare Einnahmen" },
  vat: { row: 17, label: "Vereinnahmte Umsatzsteuer" },
  "vat-refund": { row: 18, label: "Vom Finanzamt erstattete Umsatzsteuer" },
  withdrawal: { row: 19, label: "Veräußerung oder Entnahme von Anlagevermögen" },
};

export type EuerForm = { groups: FormGroup[]; totalIncome: FormRow; totalExpenses: FormRow; profit: number };

/** `mileageReceipts`: Eigenbelege für Fahrten mit dem eigenen Auto, sie haben eine andere Zeile als Bahn und Taxi. */
export function euerForm(s: IncomeStatement, year: number, mileageReceipts: ReadonlySet<string> = new Set()): EuerForm {
  const rows = new Map<number, FormRow>();
  const add = (t: Target, amount: number, entries: ReportEntry[], label?: string) => {
    const row = rows.get(t.row) ?? { row: t.row, label: t.label, fields: [], entries: [] };
    if (t.hint && !row.hint?.includes(t.hint)) row.hint = [row.hint, t.hint].filter(Boolean).join(" ");
    const field = row.fields.find((f) => f.label === label);
    if (field) field.amount = r2(field.amount + amount);
    else row.fields.push({ label, amount: r2(amount) });
    // Der nicht abziehbare Teil der Bewirtung beruht auf denselben Belegen: jeden nur einmal zeigen
    for (const e of entries) if (!row.entries.some((x) => x.id === e.id)) row.entries.push(e);
    rows.set(t.row, row);
  };

  for (const l of s.income) add(INCOME_ROWS[l.key], l.amount, l.entries);
  const income = [...rows.values()].sort((a, b) => a.row - b.row);
  rows.clear();

  const at = (row: number) => euerRow(year, row);
  const vatRows = euerVatRows(year);
  const expense = (l: ReportLine) => {
    if (l.key === "acc-4650") return add({ row: at(64), label: "Bewirtungsaufwendungen", hint: "Abziehbar sind 70 %. ELSTER fragt beide Teile ab." }, l.amount, l.entries, "abziehbar");
    if (l.key === "entertainment-nd") return add({ row: at(64), label: "Bewirtungsaufwendungen" }, l.amount, l.entries, "nicht abziehbar");
    if (l.key === "acc-4630") return add({ row: at(63), label: "Geschenke", hint: "Abziehbar nur bis 50 € je Person und Jahr. Teurere gehören ganz ins Feld „nicht abziehbar“." }, l.amount, l.entries, "abziehbar");
    if (l.key === "afa") return add({ row: at(34), label: "AfA auf bewegliche Wirtschaftsgüter", hint: "Einzeln stehen die Geräte in der Anlage AVEÜR. Die Werte findest du im Anlagenverzeichnis des Steuer-Pakets." }, l.amount, l.entries);
    if (l.key === "asset-rest") return add({ row: at(39), label: "Restbuchwerte ausgeschiedener Anlagen" }, l.amount, l.entries);
    if (l.key === "vst") return add({ row: vatRows.inputTax, label: "Gezahlte Vorsteuerbeträge" }, l.amount, l.entries);
    if (l.key === "vat-paid") return add({ row: vatRows.paid, label: "An das Finanzamt gezahlte Umsatzsteuer" }, l.amount, l.entries);
    if (l.key === "homeoffice") return add({ row: homeOfficeRow(year), label: "Tagespauschale für das Homeoffice" }, l.amount, l.entries);
    const account = l.key.replace(/^acc-/, "");
    const target = ACCOUNT_ROWS[account] ?? { ...OTHER, hint: account === "ohne" ? "Darin sind Belege ohne Kategorie. Mit Kategorie landen sie in der passenden Zeile." : undefined };
    if (account === "4673") {
      const own = l.entries.filter((e) => mileageReceipts.has(e.id));
      const rest = l.entries.filter((e) => !mileageReceipts.has(e.id));
      const total = (list: ReportEntry[]) => list.reduce((sum, e) => sum + e.amount, 0);
      if (own.length) add({ ...OWN_CAR, row: at(OWN_CAR.row) }, total(own), own);
      if (rest.length) add({ ...target, row: at(target.row) }, total(rest), rest);
      return;
    }
    add({ ...target, row: at(target.row) }, l.amount, l.entries);
  };
  for (const l of s.expenses) expense(l);

  return {
    groups: [
      { title: "Betriebseinnahmen", rows: income },
      { title: "Betriebsausgaben", rows: [...rows.values()].sort((a, b) => a.row - b.row) },
    ],
    totalIncome: { row: 23, label: "Summe Betriebseinnahmen", fields: [{ amount: s.totalIncome }], entries: [] },
    totalExpenses: { row: at(76), label: "Summe Betriebsausgaben", fields: [{ amount: s.totalExpenses }], entries: [] },
    profit: s.profit,
  };
}

// ── Umsatzsteuererklärung ─────────────────────────────────────

export type FiledVat = { periodKey: string; payable: number };

const quarterMonths = (key: string) => [2, 1, 0].map((back) => `${key.slice(0, 4)}-${String(Number(key.slice(6)) * 3 - back).padStart(2, "0")}`);
const quarterOf = (key: string) => `${key.slice(0, 4)}-Q${Math.ceil(Number(key.slice(5, 7)) / 3)}`;

/**
 * Vorauszahlungssoll: je Zeitraum die letzte Abgabe. Sind ein Quartal und Monate daraus gemeldet, zählen die Monate nur,
 * wenn alle drei da sind, sonst das Quartal. So zählt nichts doppelt und nichts fehlt.
 */
export function prepaidVat(filed: FiledVat[], year: number): number {
  const latest = new Map(filed.filter((f) => f.periodKey.startsWith(`${year}-`)).map((f) => [f.periodKey, f.payable]));
  const byMonth = (quarter: string) => quarterMonths(quarter).every((m) => latest.has(m));
  return r2([...latest].reduce((sum, [key, v]) => ((key.includes("Q") ? byMonth(key) : latest.has(quarterOf(key)) && !byMonth(quarterOf(key))) ? sum : sum + v), 0));
}

/** Zeiträume ohne Abgabe. Nach einem Wechsel zwischen Monat und Quartal deckt das eine das andere ab. */
export function missingVatPeriods(expected: string[], filed: string[]): string[] {
  const done = new Set(filed);
  return expected.filter((k) => !done.has(k) && !(k.includes("Q") ? quarterMonths(k).every((m) => done.has(m)) : done.has(quarterOf(k))));
}

const VAT_ROWS: Record<string, Target & { group: 0 | 1 | 2; taxKey?: string }> = {
  kz81: { group: 0, row: 24, label: "Lieferungen und sonstige Leistungen zu 19\u00a0%" },
  kz86: { group: 0, row: 27, label: "Lieferungen und sonstige Leistungen zu 7\u00a0%" },
  kz87: { group: 0, row: 30, label: "Umsätze zu 0\u00a0%" },
  kz41: { group: 0, row: 42, label: "Lieferungen an Firmen im EU-Ausland" },
  kz43: { group: 0, row: 45, label: "Ausfuhrlieferungen", hint: "Nur Waren, die du in ein Land außerhalb der EU geliefert hast. Andere steuerfreie Umsätze mit Vorsteuerabzug gehören in Zeile 46." },
  kz48: { group: 0, row: 52, label: "Steuerfreie Umsätze ohne Vorsteuerabzug", hint: "Zum Beispiel Unterricht oder Heilberufe. ELSTER fragt nach dem Paragrafen, der auf der Rechnung steht. Mieteinnahmen gehören in Zeile 51, Finanz- und Versicherungsumsätze (§ 4 Nr. 8 und 10) meist in Zeile 54." },
  kz46: { group: 1, row: 71, label: "Leistungen von Anbietern in der EU", taxKey: "kz47" },
  kz84: { group: 1, row: 73, label: "Leistungen von Anbietern außerhalb der EU", taxKey: "kz85" },
  kz60: { group: 1, row: 76, label: "Umsätze, für die dein Kunde die Steuer schuldet" },
  kz21: { group: 1, row: 80, label: "Leistungen an Firmen im EU-Ausland", hint: "Sitzt ein Kunde außerhalb der EU, etwa in der Schweiz, gehört sein Betrag in Zeile 81." },
  kz45: { group: 1, row: 81, label: "Übrige Umsätze mit Leistungsort im Ausland" },
  kz66: { group: 2, row: 85, label: "Vorsteuer aus Rechnungen von anderen Unternehmern" },
  kz67: { group: 2, row: 89, label: "Vorsteuer aus Leistungen nach § 13b UStG" },
};
const TAX_KEYS = new Set(["kz47", "kz85"]);

export type VatForm = { groups: FormGroup[]; result: FormRow[]; /** Nachzahlung (positiv) oder Erstattung (negativ) */ due: number };

/** `v` ist die Umsatzsteuer des ganzen Jahres, `filed` die abgegebenen Voranmeldungen. */
export function vatForm(v: VatReturn, year: number, filed: FiledVat[]): VatForm {
  const line = (key: string): VatReturnLine | undefined => v.lines.find((l) => l.key === key);
  const groups: FormGroup[] = [
    { title: "Deine Umsätze", rows: [] },
    { title: "Reverse Charge und Ausland", rows: [] },
    { title: "Vorsteuer", rows: [] },
  ];
  for (const l of v.lines) {
    if (TAX_KEYS.has(l.key)) continue;
    const t = VAT_ROWS[l.key];
    // Neue Kennziffer ohne Zeile: lieber laut scheitern als still eine Zahl weglassen
    if (!t) throw new Error(`Keine Zeile der Umsatzsteuererklärung für ${l.key}`);
    const tax = t.taxKey ? line(t.taxKey) : undefined;
    const fields: FormField[] = t.group === 2 ? [{ amount: l.amount }] : [{ label: tax ? "Betrag" : undefined, amount: l.amount, whole: true }];
    if (tax) fields.push({ label: "Steuer", amount: tax.amount });
    groups[t.group].rows.push({ row: t.row, label: t.label, hint: t.hint, fields, entries: l.entries });
  }
  for (const g of groups) g.rows.sort((a, b) => a.row - b.row);
  const prepaid = prepaidVat(filed, year);
  const due = r2(v.payable - prepaid);
  return {
    groups: groups.filter((g) => g.rows.length),
    result: [
      { row: 124, label: v.payable >= 0 ? "Verbleibende Umsatzsteuer" : "Verbleibender Überschuss", fields: [{ amount: v.payable }], entries: [] },
      { row: 125, label: `Vorauszahlungssoll ${year}`, hint: "Summe deiner abgegebenen Voranmeldungen, auch wenn noch nicht alles bezahlt ist.", fields: [{ amount: prepaid }], entries: [] },
      { row: 126, label: due >= 0 ? "Noch zu zahlen (Abschlusszahlung)" : "Erstattungsanspruch", fields: [{ amount: due }], entries: [] },
    ],
    due,
  };
}

// ── Frist ─────────────────────────────────────────────────────

/** Abgabefrist ohne Steuerberatung: 31. Juli des Folgejahres, am Wochenende der nächste Montag (§ 149 Abs. 2, § 108 Abs. 3 AO). */
export function returnDeadline(year: number): string {
  const day = new Date(Date.UTC(year + 1, 6, 31)).getUTCDay();
  return day === 6 ? `${year + 1}-08-02` : day === 0 ? `${year + 1}-08-01` : `${year + 1}-07-31`;
}
