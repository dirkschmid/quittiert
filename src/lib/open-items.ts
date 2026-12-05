/**
 * Offene Posten zu einem Stichtag (z. B. 31.12.): offene Forderungen aus Rechnungen und unbezahlte Belege, aus den
 * Zahlungsdaten rekonstruiert. Eine Rechnung vom Dezember, im Januar bezahlt, ist zum 31.12. offen; eine Teilzahlung
 * zählt nur bis zum Stichtag. Rein und testbar, ohne Datenbank.
 */

export type OpenItemInvoice = {
  id: string;
  number: string;
  issueDate: string; // JJJJ-MM-TT
  dueDate: string | null;
  buyerName: string;
  gross: number;
  payments: { date: string; amount: number }[];
  /** Datum der Stornorechnung, falls storniert: ab dann ist die Rechnung aufgehoben */
  cancelledOn: string | null;
};

export type OpenItemReceipt = {
  id: string;
  supplierName: string;
  receiptNumber: string | null;
  receiptDate: string | null;
  paidAt: string | null;
  gross: number;
};

export type OpenItem = {
  id: string;
  number: string;
  date: string;
  due: string | null;
  partner: string;
  gross: number;
  /** bis zum Stichtag bezahlt */
  paid: number;
  open: number;
  /** Tage über der Fälligkeit zum Stichtag, 0 = nicht überfällig */
  overdueDays: number;
};

export type OpenItems = { cutoff: string; receivables: OpenItem[]; payables: OpenItem[]; totalReceivables: number; totalPayables: number };

const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;
const days = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);

export function openItemsAt(invoices: OpenItemInvoice[], receipts: OpenItemReceipt[], cutoff: string): OpenItems {
  const receivables = invoices
    .filter((i) => i.issueDate <= cutoff && !(i.cancelledOn && i.cancelledOn <= cutoff))
    .map((i) => {
      const paid = r2(i.payments.filter((p) => p.date <= cutoff).reduce((s, p) => s + p.amount, 0));
      const open = r2(i.gross - paid);
      return { id: i.id, number: i.number, date: i.issueDate, due: i.dueDate, partner: i.buyerName, gross: i.gross, paid, open, overdueDays: i.dueDate && i.dueDate < cutoff ? days(i.dueDate, cutoff) : 0 };
    })
    .filter((i) => Math.abs(i.open) >= 0.01)
    .sort((a, b) => a.date.localeCompare(b.date) || a.number.localeCompare(b.number));

  const payables = receipts
    .filter((r) => r.receiptDate && r.receiptDate <= cutoff && (!r.paidAt || r.paidAt > cutoff) && Math.abs(r.gross) >= 0.01)
    .map((r) => ({ id: r.id, number: r.receiptNumber ?? "", date: r.receiptDate!, due: null, partner: r.supplierName, gross: r.gross, paid: 0, open: r2(r.gross), overdueDays: 0 }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.partner.localeCompare(b.partner));

  return {
    cutoff,
    receivables,
    payables,
    totalReceivables: r2(receivables.reduce((s, i) => s + i.open, 0)),
    totalPayables: r2(payables.reduce((s, i) => s + i.open, 0)),
  };
}

const de = (v: number) => v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
const deDate = (iso: string | null) => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : "");
const cell = (v: string) => (/[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** CSV für Excel und die Steuerberatung: Semikolon, Dezimalkomma, BOM. Forderungen und Verbindlichkeiten in einer Liste. */
export function openItemsCsv(o: OpenItems): string {
  const head = ["Art", "Nummer", "Datum", "Fällig", "Kunde/Lieferant", "Brutto", "Bezahlt bis Stichtag", `Offen am ${deDate(o.cutoff)}`, "Tage überfällig"];
  const row = (kind: string, i: OpenItem) => [kind, i.number, deDate(i.date), deDate(i.due), i.partner, de(i.gross), de(i.paid), de(i.open), i.overdueDays ? String(i.overdueDays) : ""];
  const lines = [
    head,
    ...o.receivables.map((i) => row("Forderung", i)),
    ...o.payables.map((i) => row("Verbindlichkeit", i)),
    [],
    ["Summe Forderungen", "", "", "", "", "", "", de(o.totalReceivables), ""],
    ["Summe Verbindlichkeiten", "", "", "", "", "", "", de(o.totalPayables), ""],
  ];
  return "﻿" + lines.map((l) => l.map(cell).join(";")).join("\r\n") + "\r\n";
}
