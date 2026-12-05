/**
 * Monatsabschluss als ruhiges Ritual: vom 1. bis zum 10. eines Monats eine Karte für den Vormonat.
 * Die Häkchen setzen sich aus den vorhandenen Daten; nicht zutreffende Punkte (keine Bank-Importe, Kleinunternehmer,
 * Quartalszahler ohne Abgabe in diesem Monat, Rücklage 0 %) werden ausgeblendet. Nur „Alle Belege da“ bestätigst du
 * selbst: Was nie hochgeladen wurde, kann quittiert nicht sehen. Ohne diese Bestätigung ist der Monat nicht abgeschlossen.
 */
import { supplierList, type MissingReceipt } from "./expected-receipts";

export const MONTH_CLOSE_LAST_DAY = 10;

export type MonthCloseCheckId = "complete" | "receipts" | "clarify" | "bank" | "time" | "vat" | "reserve";
export type MonthCloseCheck = { id: MonthCloseCheckId; label: string; done: boolean; detail: string | null; href: string | null; manual?: boolean };

export type MonthCloseInput = {
  /** Heute (für das Zeitfenster) */
  today: Date;
  /** Vormonat, z. B. „Oktober“ */
  monthLabel: string;
  /** Vormonat als Schlüssel, z. B. "2026-10" */
  month: string;
  /** „Alle Belege da“ von dir bestätigt */
  receiptsConfirmed: boolean;
  /** Monatliche Lieferanten, deren Beleg für den Vormonat fehlt */
  missing: MissingReceipt[];
  inbox: number;
  clarify: number;
  /** null = keine Bank-Importe, Punkt entfällt */
  bankUnmatched: number | null;
  /** null = keine Voranmeldung für diesen Monat fällig (Kleinunternehmer oder kein Quartalsende) */
  vat: { filed: boolean; deviates: boolean; href: string } | null;
  /** Abrechenbare Zeiten des Vormonats, die noch auf keiner Rechnung stehen; null = keine Zeiten erfasst, Punkt entfällt */
  openTime?: { minutes: number; href: string } | null;
  /** null = Rücklage auf 0 % */
  reserve: { due: number; saved: number } | null;
  figures: { revenue: number; expenses: number; reserveMonth: number };
};

export type MonthClose = { monthLabel: string; month: string; checks: MonthCloseCheck[]; done: number; allDone: boolean; summary: string | null };

const eur = (v: number) => `${v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export function buildMonthClose(i: MonthCloseInput): MonthClose | null {
  if (i.today.getDate() > MONTH_CLOSE_LAST_DAY) return null;
  const names = i.missing.map((m) => m.supplier);
  const checks: MonthCloseCheck[] = [
    {
      id: "complete",
      label: "Alle Belege da",
      done: i.receiptsConfirmed,
      detail: i.receiptsConfirmed
        ? "Von dir bestätigt"
        : names.length
          ? `Von ${supplierList(names)} kam bisher jeden Monat ein Beleg, für ${i.monthLabel} fehlt er noch.`
          : `Rechnungen, Quittungen, Abos und Fahrten aus ${i.monthLabel} hochgeladen? Das weißt nur du.`,
      href: null,
      manual: true,
    },
    { id: "receipts", label: "Hochgeladene Belege verbucht", done: i.inbox === 0, detail: i.inbox ? `Noch ${n(i.inbox, "Beleg", "Belege")} zu prüfen` : null, href: i.inbox ? "/belege?status=inbox" : null },
    { id: "clarify", label: "Nichts in Klärung", done: i.clarify === 0, detail: i.clarify ? `${n(i.clarify, "Beleg wartet", "Belege warten")} auf Klärung` : null, href: i.clarify ? "/belege?status=klaerung" : null },
  ];
  if (i.bankUnmatched !== null)
    checks.push({ id: "bank", label: "Bankumsätze zugeordnet", done: i.bankUnmatched === 0, detail: i.bankUnmatched ? `${n(i.bankUnmatched, "Umsatz", "Umsätze")} offen` : null, href: i.bankUnmatched ? "/bankabgleich" : null });
  if (i.openTime) {
    const h = (i.openTime.minutes / 60).toLocaleString("de-DE", { maximumFractionDigits: 1 });
    checks.push({
      id: "time",
      label: "Zeiten abgerechnet",
      done: i.openTime.minutes === 0,
      detail: i.openTime.minutes ? `${h} h aus ${i.monthLabel} noch nicht abgerechnet` : null,
      href: i.openTime.minutes ? i.openTime.href : null,
    });
  }
  if (i.vat)
    checks.push({
      id: "vat",
      label: "Voranmeldung abgegeben",
      done: i.vat.filed && !i.vat.deviates,
      detail: !i.vat.filed ? "Noch nicht als abgegeben markiert" : i.vat.deviates ? "Weicht von der Abgabe ab" : null,
      href: i.vat.filed && !i.vat.deviates ? null : i.vat.href,
    });
  if (i.reserve) {
    const missing = Math.max(0, Math.round((i.reserve.due - i.reserve.saved) * 100) / 100);
    checks.push({ id: "reserve", label: "Rücklage zurückgelegt", done: missing === 0, detail: missing ? `Noch ${eur(missing)} zurückzulegen` : null, href: null });
  }
  const done = checks.filter((c) => c.done).length;
  const allDone = done === checks.length;
  const parts = [`${eur(i.figures.revenue)} Umsatz`, `${eur(i.figures.expenses)} Ausgaben`];
  if (i.reserve) parts.push(`${eur(i.figures.reserveMonth)} zurückgelegt`);
  return { monthLabel: i.monthLabel, month: i.month, checks, done, allDone, summary: allDone ? `${i.monthLabel} abgeschlossen. ${parts.join(", ")}.` : null };
}
