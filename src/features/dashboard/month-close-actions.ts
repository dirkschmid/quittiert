"use server";

import { refresh } from "next/cache";
import { db } from "@/lib/db";
import type { ActionResult } from "@/lib/action-result";

/** „Alle Belege da“ für einen Monat ("2026-11") bestätigen oder zurücknehmen. Ändert keine Buchungen. */
export async function setMonthReceiptsConfirmed(month: string, confirmed: boolean): Promise<ActionResult> {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return { ok: false, message: "Ungültiger Monat" };
  const receiptsConfirmedAt = confirmed ? new Date() : null;
  await db.monthClose.upsert({ where: { month }, create: { month, receiptsConfirmedAt }, update: { receiptsConfirmedAt } });
  refresh();
  return { ok: true, message: confirmed ? "Bestätigt: alle Belege da" : "Bestätigung zurückgenommen" };
}
