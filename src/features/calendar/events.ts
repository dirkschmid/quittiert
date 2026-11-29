import type { CalendarEvent } from "@/lib/ical";
import { FOLLOW_UP_BEFORE_DAYS } from "@/features/documents/follow-up";
import { monthPeriod, quarterPeriod, vatDueDate, type Period } from "@/lib/periods";

/**
 * Termine fürs Kalender-Abo, aus den Daten abgeleitet. Bewusst ohne Beträge: Kalender-Dienste (Apple, Google …)
 * sehen Titel und Beschreibung. Rein und testbar; die Datenbankabfrage steht in feed.ts.
 */

export type CalendarInput = {
  /** heute, YYYY-MM-DD (Berlin) */
  today: string;
  smallBusiness: boolean;
  vatPeriod: "MONTHLY" | "QUARTERLY";
  /** Dauerfristverlängerung: alles einen Monat später fällig */
  vatDeadlineExtension?: boolean;
  invoices: { id: string; number: string | null; buyerName: string | null; dueDate: string | null }[];
  quotes: { id: string; number: string | null; buyerName: string | null; validUntil: string | null }[];
  /** Adresse der App, z. B. https://buchhaltung.example; ohne: keine Links */
  baseUrl?: string;
};

const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
/** Wie weit der Kalender zurück und voraus reicht */
const BACK_DAYS = 31;
const AHEAD_MONTHS = 12;

const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export function calendarEvents(i: CalendarInput): CalendarEvent[] {
  const from = addDays(i.today, -BACK_DAYS);
  const [y, m] = i.today.split("-").map(Number);
  const link = (path: string) => (i.baseUrl ? `${i.baseUrl.replace(/\/$/, "")}${path}` : undefined);
  const events: CalendarEvent[] = [];

  // Umsatzsteuer-Voranmeldung und Zahlung (nur Regelbesteuerung): Zeiträume von zwei zurück bis ein Jahr voraus
  if (!i.smallBusiness) {
    const periods: Period[] = [];
    for (let k = -2; k <= AHEAD_MONTHS; k++) {
      const d = new Date(Date.UTC(y, m - 1 + k, 15));
      if (i.vatPeriod === "MONTHLY") periods.push(monthPeriod(d.getUTCFullYear(), d.getUTCMonth()));
      else if (d.getUTCMonth() % 3 === 0) periods.push(quarterPeriod(d.getUTCFullYear(), d.getUTCMonth() / 3 + 1));
    }
    for (const p of periods) {
      const due = vatDueDate(p, i.vatDeadlineExtension);
      if (due < from) continue;
      events.push({
        uid: `ust-${p.key}@quittiert`,
        date: due,
        summary: `USt-Voranmeldung ${p.label}`,
        description: i.vatDeadlineExtension ? "Abgeben und die Zahllast überweisen (mit Dauerfristverlängerung)." : "Abgeben und die Zahllast überweisen.",
        url: link("/berichte"),
        remindDaysBefore: 3,
      });
    }
  }

  // Monatsabschluss am Ersten: Vormonat abschließen (Belege, Bank, Rücklage)
  for (let k = 0; k <= AHEAD_MONTHS; k++) {
    const d = new Date(Date.UTC(y, m - 1 + k, 1));
    const date = d.toISOString().slice(0, 10);
    if (date < from) continue;
    const prev = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1));
    events.push({
      uid: `abschluss-${prev.toISOString().slice(0, 7)}@quittiert`,
      date,
      summary: `Monatsabschluss ${MONTHS[prev.getUTCMonth()]}`,
      description: "Belege prüfen, Bank abgleichen, Steuer-Rücklage zurücklegen.",
      url: link("/"),
    });
  }

  for (const inv of i.invoices) {
    if (!inv.dueDate || !inv.number || inv.dueDate.slice(0, 10) < from) continue;
    events.push({
      uid: `rechnung-${inv.id}@quittiert`,
      date: inv.dueDate.slice(0, 10),
      summary: `Rechnung ${inv.number} fällig`,
      description: inv.buyerName ? `Kunde: ${inv.buyerName}` : undefined,
      url: link(`/rechnungen/${inv.id}`),
    });
  }

  for (const q of i.quotes) {
    if (!q.validUntil || !q.number || q.validUntil.slice(0, 10) < from) continue;
    events.push({
      uid: `angebot-${q.id}@quittiert`,
      date: q.validUntil.slice(0, 10),
      summary: `Angebot ${q.number} läuft ab`,
      description: q.buyerName ? `Kunde: ${q.buyerName}. Kurz nachfassen?` : "Kurz nachfassen?",
      url: link(`/angebote/${q.id}`),
      remindDaysBefore: FOLLOW_UP_BEFORE_DAYS,
    });
  }

  return events.sort((a, b) => a.date.localeCompare(b.date) || a.uid.localeCompare(b.uid));
}
