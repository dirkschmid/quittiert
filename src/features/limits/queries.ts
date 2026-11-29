import "server-only";
import { db } from "@/lib/db";
import { addDays, toDateInput, todayInput } from "@/lib/dates";
import { itemHours, limitState, mondayOf, weeklyLoads, type HoursSource, type LimitState } from "./weekly-hours";

/**
 * Abgerechnete Stunden je Woche aus Rechnungen (Stunden- und Tagespositionen, Stornos mindern).
 * Entwürfe zählen mit, damit die Warnung schon beim Schreiben greift. Jede Rechnung verteilt ihre Stunden auf
 * die Wochen ihres Leistungszeitraums. `excludeId` lässt die Rechnung aus, die gerade im Editor offen ist.
 */
export async function getBilledWeeklyLoads(excludeId?: string): Promise<Record<string, number>> {
  const since = new Date();
  since.setFullYear(since.getFullYear() - 1);
  const items = await db.documentItem.findMany({
    where: {
      unitCode: { in: ["HUR", "DAY"] },
      document: { type: { in: ["INVOICE", "CANCELLATION"] }, issueDate: { gte: since }, ...(excludeId ? { id: { not: excludeId } } : {}) },
    },
    select: { quantity: true, unitCode: true, document: { select: { id: true, serviceDateStart: true, serviceDateEnd: true, issueDate: true } } },
  });
  const sources: HoursSource[] = items.map((it) => ({
    hours: itemHours(it.unitCode, it.quantity.toNumber()),
    start: toDateInput(it.document.serviceDateStart) || null,
    end: toDateInput(it.document.serviceDateEnd) || null,
    fallback: toDateInput(it.document.issueDate),
  }));
  return weeklyLoads(sources);
}

export type WeeklyLimitOverview = {
  limit: number;
  /** Diese Woche (Montag) */
  currentWeek: string;
  current: LimitState;
  /** Die letzten Wochen bis einschließlich dieser (älteste zuerst) */
  weeks: { week: string; hours: number; level: LimitState["level"] }[];
  /** Erfasste, abrechenbare und noch nicht abgerechnete Stunden */
  unbilledHours: number;
};

/** Übersicht für Zeiterfassung und Dashboard; null, wenn kein Limit hinterlegt ist. */
export async function getWeeklyLimitOverview(weeksBack = 7): Promise<WeeklyLimitOverview | null> {
  const company = await db.companySettings.findUnique({ where: { id: 1 }, select: { weeklyHourLimit: true, advancedFeatures: true } });
  // Das Wochenlimit gehört zu den erweiterten Funktionen; ausgeschaltet bleibt der Wert gespeichert, aber unsichtbar
  const limit = company?.advancedFeatures ? (company.weeklyHourLimit?.toNumber() ?? null) : null;
  if (!limit) return null;
  const [loads, unbilled] = await Promise.all([
    getBilledWeeklyLoads(),
    db.timeEntry.aggregate({ where: { billable: true, invoiced: false }, _sum: { durationMinutes: true } }),
  ]);
  const currentWeek = mondayOf(todayInput());
  const weeks = Array.from({ length: weeksBack + 1 }, (_, i) => {
    const week = addDays(currentWeek, -7 * (weeksBack - i));
    const hours = Math.round((loads[week] ?? 0) * 100) / 100;
    return { week, hours, level: limitState(hours, limit).level };
  });
  return {
    limit,
    currentWeek,
    current: limitState(loads[currentWeek] ?? 0, limit),
    weeks,
    unbilledHours: Math.round(((unbilled._sum.durationMinutes ?? 0) / 60) * 100) / 100,
  };
}
