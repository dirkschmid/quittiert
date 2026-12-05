/**
 * Fehlt ein Beleg? quittiert kann nicht wissen, was nie hochgeladen wurde, aber es kennt deine Gewohnheiten: Kam von
 * einem Lieferanten drei Monate in Folge jeden Monat ein Beleg (Hosting, Telefon, Software-Abo), wird er im nächsten
 * Monat wieder erwartet. Fehlt er, nennt der Monats- bzw. Jahresabschluss ihn. Rein und testbar.
 */
export type SupplierReceipt = { supplier: string | null; /** YYYY-MM-DD */ date: string };
export type MissingReceipt = { supplier: string; months: string[] };

/** So viele Monate in Folge machen einen Lieferanten „monatlich“ */
export const STREAK = 3;

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/** "2026-11" → "2026-10" usw. */
export function addMonths(month: string, delta: number): string {
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7)) - 1 + delta;
  const d = new Date(y, m, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** Je Lieferant (normalisiert) die Monate mit Beleg und der zuletzt verwendete Name */
function index(receipts: SupplierReceipt[]) {
  const map = new Map<string, { name: string; last: string; months: Set<string> }>();
  for (const r of receipts) {
    if (!r.supplier?.trim()) continue;
    const key = norm(r.supplier);
    const e = map.get(key) ?? { name: r.supplier.trim(), last: "", months: new Set<string>() };
    e.months.add(r.date.slice(0, 7));
    if (r.date >= e.last) {
      e.last = r.date;
      e.name = r.supplier.trim();
    }
    map.set(key, e);
  }
  return map;
}

/** Erwartet, aber nicht da: monatliche Lieferanten ohne Beleg in den genannten Monaten */
export function missingReceipts(receipts: SupplierReceipt[], months: string[]): MissingReceipt[] {
  const out: MissingReceipt[] = [];
  for (const e of index(receipts).values()) {
    const gaps = months.filter((m) => !e.months.has(m) && Array.from({ length: STREAK }, (_, i) => addMonths(m, -(i + 1))).every((p) => e.months.has(p)));
    if (gaps.length) out.push({ supplier: e.name, months: gaps });
  }
  return out.sort((a, b) => a.supplier.localeCompare(b.supplier, "de"));
}

/** „Hetzner“, „Hetzner und Adobe“, „Hetzner, Adobe und 2 weitere“ */
export function supplierList(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  if (names.length === 2) return `${names[0]} und ${names[1]}`;
  if (names.length === 3) return `${names[0]}, ${names[1]} und ${names[2]}`;
  return `${names[0]}, ${names[1]} und ${names.length - 2} weitere`;
}
