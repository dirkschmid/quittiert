import "server-only";
import { db } from "@/lib/db";
import { buildCalendar } from "@/lib/ical";
import { APP_NAME } from "@/lib/brand";
import { toDateInput } from "@/lib/dates";
import { getCompanySettings } from "@/features/settings/queries";
import { calendarEvents } from "./events";

/** Daten für den Kalender: offene Rechnungen und gesendete Angebote, Steuerprofil */
export async function calendarInput(baseUrl?: string, now = new Date()) {
  const [company, invoices, quotes] = await Promise.all([
    getCompanySettings(),
    db.document.findMany({
      where: { type: "INVOICE", status: { in: ["OPEN", "PARTIALLY_PAID", "OVERDUE"] }, dueDate: { not: null } },
      select: { id: true, number: true, buyerName: true, dueDate: true },
    }),
    db.document.findMany({
      where: { type: "QUOTE", status: "OPEN", validUntil: { not: null } },
      select: { id: true, number: true, buyerName: true, validUntil: true },
    }),
  ]);
  return {
    today: toDateInput(now),
    smallBusiness: company?.isSmallBusiness ?? false,
    vatPeriod: (company?.vatPeriod ?? "MONTHLY") as "MONTHLY" | "QUARTERLY",
    vatDeadlineExtension: !!company?.vatDeadlineExtension,
    invoices: invoices.map((d) => ({ ...d, dueDate: d.dueDate ? toDateInput(d.dueDate) : null })),
    quotes: quotes.map((d) => ({ ...d, validUntil: d.validUntil ? toDateInput(d.validUntil) : null })),
    baseUrl,
  };
}

export async function calendarFeed(baseUrl?: string): Promise<string> {
  return buildCalendar({ name: `${APP_NAME}: Termine`, events: calendarEvents(await calendarInput(baseUrl)) });
}
