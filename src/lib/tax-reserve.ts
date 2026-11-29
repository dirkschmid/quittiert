/**
 * Steuer-Rücklage: Anteil vom Netto der bezahlten Rechnungen, den du beiseitelegen solltest.
 * Ein Hinweis, keine Buchung und keine Steuerberechnung. Gezählt wird erst bei Zahlungseingang;
 * Netto, weil Umsatzsteuer nicht dir gehört (bei Kleinunternehmern ist netto gleich brutto).
 */

export const DEFAULT_RESERVE_PERCENT = 35;

const r2 = (v: number) => Math.round(v * 100) / 100;

export type ReserveInvoice = {
  type: string;
  status: string;
  netTotal: number;
  grossTotal: number;
  /** date als YYYY-MM-DD */
  payments: { amount: number; date: string }[];
};

/** Nur festgeschriebene, nicht stornierte Rechnungen zählen (Entwürfe, Angebote und Stornobelege nicht). */
export const countsForReserve = (i: Pick<ReserveInvoice, "type" | "status">) =>
  i.type === "INVOICE" && i.status !== "DRAFT" && i.status !== "CANCELLED";

export const reserveFor = (net: number, percent: number) => r2((net * percent) / 100);

/** Netto-Anteile je Zahlung: Zahlung × Netto/Brutto der Rechnung. Überzahlungen zählen nicht. */
export function paidNetShares(i: ReserveInvoice): { date: string; net: number }[] {
  if (!countsForReserve(i) || i.grossTotal <= 0) return [];
  let running = 0;
  const out: { date: string; net: number }[] = [];
  for (const p of [...i.payments].sort((a, b) => a.date.localeCompare(b.date))) {
    const effective = Math.min(p.amount, i.grossTotal - running);
    if (effective <= 0) continue;
    running += effective;
    out.push({ date: p.date, net: (effective * i.netTotal) / i.grossTotal });
  }
  return out;
}

/** Für eine einzelne Rechnung: gesamte Rücklage und der Teil, der durch Zahlungen schon fällig ist. */
export function invoiceReserve(netTotal: number, grossTotal: number, paid: number, percent: number) {
  const total = reserveFor(Math.max(0, netTotal), percent);
  if (grossTotal <= 0) return { total, due: 0 };
  const share = Math.min(Math.max(paid, 0), grossTotal) / grossTotal;
  return { total, due: reserveFor(netTotal * share, percent) };
}

export type TaxReserveSummary = {
  percent: number;
  year: { paidNet: number; reserve: number; saved: number; missing: number; ahead: number };
  month: { paidNet: number; reserve: number };
  /** noch offene Rechnungen: wird fällig, sobald das Geld eingeht */
  expected: { openNet: number; reserve: number };
};

/** today als YYYY-MM-DD (Datum in Berliner Zeit). */
export function taxReserveSummary(invoices: ReserveInvoice[], percent: number, savedThisYear: number, today: string): TaxReserveSummary {
  const year = today.slice(0, 4);
  const month = today.slice(0, 7);
  let yearNet = 0;
  let monthNet = 0;
  let openNet = 0;
  for (const inv of invoices) {
    if (!countsForReserve(inv) || inv.grossTotal <= 0) continue;
    let paid = 0;
    for (const s of paidNetShares(inv)) {
      if (s.date.startsWith(year)) yearNet += s.net;
      if (s.date.startsWith(month)) monthNet += s.net;
    }
    for (const p of inv.payments) paid += p.amount;
    const open = Math.max(0, inv.grossTotal - paid);
    openNet += (open * inv.netTotal) / inv.grossTotal;
  }
  const reserve = reserveFor(yearNet, percent);
  const saved = r2(Math.max(0, savedThisYear));
  return {
    percent,
    year: { paidNet: r2(yearNet), reserve, saved, missing: r2(Math.max(0, reserve - saved)), ahead: r2(Math.max(0, saved - reserve)) },
    month: { paidNet: r2(monthNet), reserve: reserveFor(monthNet, percent) },
    expected: { openNet: r2(openNet), reserve: reserveFor(openNet, percent) },
  };
}
