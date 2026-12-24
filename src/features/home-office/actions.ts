"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { type ActionResult, validationFailed } from "@/lib/action-result";
import { berlinToday, fromDateInput, toDateInput } from "@/lib/dates";
import { dayCount, FIRST_YEAR } from "@/lib/home-office";

const daySchema = z.string().refine((s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && toDateInput(fromDateInput(s)) === s && Number(s.slice(0, 4)) >= FIRST_YEAR, "Ungültiges Datum");
const daysSchema = z.object({ dates: z.array(daySchema).min(1).max(366), atHome: z.boolean().nullable() });

/** Tage setzen: true = zu Hause gearbeitet, false = Vorschlag abgelehnt, null = keine Angabe */
export async function setHomeOfficeDays(dates: string[], atHome: boolean | null): Promise<ActionResult> {
  const parsed = daysSchema.safeParse({ dates, atHome });
  if (!parsed.success) return validationFailed(parsed.error);
  const unique = [...new Set(parsed.data.dates)];
  if (unique.some((d) => d > toDateInput(berlinToday()))) return { ok: false, message: "Tage in der Zukunft trägst du ein, wenn es so weit ist." };
  await db.$transaction(async (tx) => {
    await tx.homeOfficeDay.deleteMany({ where: { date: { in: unique } } });
    if (atHome !== null) await tx.homeOfficeDay.createMany({ data: unique.map((date) => ({ date, atHome })) });
  });
  refresh();
  return { ok: true, message: atHome ? `${dayCount(unique.length)} eingetragen` : `${dayCount(unique.length)} nicht gezählt` };
}

const otherSchema = z.object({
  year: z.number().int().min(FIRST_YEAR).max(2999),
  days: z.string().trim().regex(/^\d{0,3}$/, "Bitte eine ganze Zahl eingeben").transform((s) => Number(s || 0)).refine((n) => n <= 366, "Ein Jahr hat höchstens 366 Tage"),
});

export async function saveOtherJobDays(year: number, days: string): Promise<ActionResult> {
  const parsed = otherSchema.safeParse({ year, days });
  if (!parsed.success) return validationFailed(parsed.error);
  const otherJobDays = parsed.data.days;
  await db.homeOfficeYear.upsert({ where: { year }, update: { otherJobDays }, create: { year, otherJobDays } });
  refresh();
  return { ok: true, message: "Gespeichert" };
}
