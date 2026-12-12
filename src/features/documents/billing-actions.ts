"use server";

import { db } from "@/lib/db";
import type { ActionResult } from "@/lib/action-result";
import { fromDateInput } from "@/lib/dates";

export type OpenTimeEntry = {
  id: string;
  date: string;
  description: string;
  minutes: number;
  projectId: string | null;
  projectName: string | null;
  /** Beim Erfassen gewählter Abschnitt dieses Angebots (Stufe 3): belegt die Zuordnung vor */
  section: string | null;
};

/** Monat „2026-11“ → erster und letzter Tag (YYYY-MM-DD) */
function monthRange(month: string) {
  const m = month.match(/^(\d{4})-(\d{2})$/);
  if (!m) return null;
  const last = new Date(Date.UTC(Number(m[1]), Number(m[2]), 0)).getUTCDate();
  return { start: `${m[1]}-${m[2]}-01`, end: `${m[1]}-${m[2]}-${String(last).padStart(2, "0")}` };
}

/**
 * Offene, abrechenbare Zeiten des Angebotskunden in einem Monat (für die Monatsabrechnung im Umwandeln-Dialog).
 * Zeiten hängen an Kunde und Projekt, nicht am Abschnitt; die Zuordnung wählst du im Dialog.
 */
export async function openTimeForQuote(quoteId: string, month: string): Promise<ActionResult<{ period: { start: string; end: string }; entries: OpenTimeEntry[] }>> {
  const range = monthRange(month);
  if (!range) return { ok: false, message: "Monat bitte als JJJJ-MM angeben" };
  const quote = await db.document.findUnique({ where: { id: quoteId }, select: { type: true, customerId: true } });
  if (!quote || quote.type !== "QUOTE") return { ok: false, message: "Angebot nicht gefunden" };
  if (!quote.customerId) return { ok: true, message: "", data: { period: range, entries: [] } };
  // Datum der Zeiteinträge: 12:00 Uhr lokal; Grenzen mit Puffer über ganze Tage
  const from = fromDateInput(range.start)!;
  const to = new Date(fromDateInput(range.end)!.getTime() + 24 * 3600 * 1000 - 1);
  const rows = await db.timeEntry.findMany({
    where: { customerId: quote.customerId, billable: true, invoiced: false, date: { gte: new Date(from.getTime() - 12 * 3600 * 1000), lte: to } },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
    include: { project: { select: { name: true } } },
  });
  return {
    ok: true,
    message: "",
    data: {
      period: range,
      entries: rows.map((r) => ({
        id: r.id,
        date: r.date.toISOString(),
        description: r.description,
        minutes: r.durationMinutes,
        projectId: r.projectId,
        projectName: r.project?.name ?? null,
        section: r.quoteId === quoteId ? r.quoteSection : null,
      })),
    },
  };
}
