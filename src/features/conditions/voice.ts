import "server-only";
import { db } from "@/lib/db";
import { blockVoiceUpdates, usesFirstPerson } from "./blocks";

/** Bausteine des Grundbestands passend zur Rechtsform setzen; gibt die Zahl der geänderten Bausteine zurück */
export async function syncBlockVoice(legalForm: string | null | undefined): Promise<number> {
  const rows = await db.conditionBlock.findMany({ select: { id: true, key: true, text: true, textEn: true } });
  const updates = blockVoiceUpdates(rows, usesFirstPerson(legalForm));
  for (const u of updates) await db.conditionBlock.update({ where: { id: u.id }, data: { text: u.text, textEn: u.textEn } });
  return updates.length;
}
