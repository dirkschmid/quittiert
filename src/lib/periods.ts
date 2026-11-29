import { toDateInput } from "./dates";

export type PeriodKind = "month" | "quarter" | "year";
export type Period = { kind: PeriodKind; key: string; label: string; from: string; to: string };

const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

export function monthPeriod(year: number, month0: number): Period {
  return {
    kind: "month",
    key: `${year}-${String(month0 + 1).padStart(2, "0")}`,
    label: `${MONTHS[month0]} ${year}`,
    from: toDateInput(new Date(year, month0, 1, 12)),
    to: toDateInput(new Date(year, month0 + 1, 0, 12)),
  };
}

export function quarterPeriod(year: number, q: number): Period {
  return {
    kind: "quarter",
    key: `${year}-Q${q}`,
    label: `${q}. Quartal ${year}`,
    from: toDateInput(new Date(year, (q - 1) * 3, 1, 12)),
    to: toDateInput(new Date(year, q * 3, 0, 12)),
  };
}

export const yearPeriod = (year: number): Period => ({ kind: "year", key: `${year}`, label: `Jahr ${year}`, from: `${year}-01-01`, to: `${year}-12-31` });

/** Die letzten n Monate bzw. Quartale (neueste zuerst). */
export function recentPeriods(kind: PeriodKind, count: number, now = new Date()): Period[] {
  const out: Period[] = [];
  if (kind === "month") for (let i = 0; i < count; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push(monthPeriod(d.getFullYear(), d.getMonth()));
  }
  if (kind === "quarter") {
    let y = now.getFullYear();
    let q = Math.floor(now.getMonth() / 3) + 1;
    for (let i = 0; i < count; i++) {
      out.push(quarterPeriod(y, q));
      if (--q === 0) { q = 4; y--; }
    }
  }
  if (kind === "year") for (let i = 0; i < count; i++) out.push(yearPeriod(now.getFullYear() - i));
  return out;
}

export function currentPeriod(kind: "month" | "quarter", now = new Date()): Period {
  return kind === "month" ? monthPeriod(now.getFullYear(), now.getMonth()) : quarterPeriod(now.getFullYear(), Math.floor(now.getMonth() / 3) + 1);
}

/**
 * Fälligkeit der USt-Voranmeldung und der Zahlung: 10. Tag nach Ablauf des Zeitraums (§ 18 Abs. 1 UStG), mit
 * Dauerfristverlängerung einen Monat später (§ 46 UStDV), also der 10. des übernächsten Monats.
 */
export function vatDueDate(p: Period, extended = false) {
  const end = new Date(p.to);
  return toDateInput(new Date(end.getFullYear(), end.getMonth() + (extended ? 2 : 1), 10, 12));
}

export const inPeriod = (iso: string | null | undefined, p: Period) => !!iso && iso.slice(0, 10) >= p.from && iso.slice(0, 10) <= p.to;
