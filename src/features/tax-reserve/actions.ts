"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { type ActionResult, validationFailed } from "@/lib/action-result";
import { parseDecimal } from "@/lib/calc";

const schema = z.object({
  year: z.number().int().min(2000).max(2200),
  amount: z
    .string()
    .trim()
    .regex(/^\d[\d.,\s]*$/, "Bitte einen Betrag eingeben, z. B. 1.200,00")
    .transform(parseDecimal)
    .refine((v) => Number.isFinite(v) && v >= 0, "Betrag muss 0 oder größer sein")
    .refine((v) => v < 1e8, "Unplausibler Betrag"),
});

/** Trägt ein, wie viel du für das Jahr schon für Steuern beiseitegelegt hast (Summe, nicht Zuwachs). */
export async function saveTaxReserveSaved(year: number, amount: string): Promise<ActionResult> {
  const parsed = schema.safeParse({ year, amount });
  if (!parsed.success) return validationFailed(parsed.error);
  await db.taxReserveYear.upsert({
    where: { year: parsed.data.year },
    update: { savedAmount: parsed.data.amount },
    create: { year: parsed.data.year, savedAmount: parsed.data.amount },
  });
  refresh();
  return { ok: true, message: "Zurückgelegter Betrag gespeichert" };
}
