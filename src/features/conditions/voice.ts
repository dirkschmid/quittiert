import "server-only";
import { db } from "@/lib/db";
import { voiceText } from "@/features/templates/default-texts";
import { blockVoiceUpdates, usesFirstPerson } from "./blocks";

/**
 * Bausteine des Grundbestands und unveränderte Standardtexte der Vorlagen passend zur Rechtsform setzen (Ich- oder
 * Wir-Form); gibt die Zahl der geänderten Bausteine und Vorlagen zurück. Eigene Texte bleiben unberührt.
 */
export async function syncBlockVoice(legalForm: string | null | undefined): Promise<number> {
  const firstPerson = usesFirstPerson(legalForm);
  const rows = await db.conditionBlock.findMany({ select: { id: true, key: true, text: true, textEn: true } });
  const updates = blockVoiceUpdates(rows, firstPerson);
  for (const u of updates) await db.conditionBlock.update({ where: { id: u.id }, data: { text: u.text, textEn: u.textEn } });

  const templates = await db.documentTemplate.findMany({ select: { id: true, quoteIntroText: true, quoteClosingText: true, invoiceIntroText: true, invoiceClosingText: true } });
  let changedTemplates = 0;
  for (const t of templates) {
    const data: Record<string, string> = {};
    for (const k of ["quoteIntroText", "quoteClosingText", "invoiceIntroText", "invoiceClosingText"] as const) {
      const v = t[k];
      if (v && voiceText(v, firstPerson) !== v) data[k] = voiceText(v, firstPerson);
    }
    if (Object.keys(data).length) {
      await db.documentTemplate.update({ where: { id: t.id }, data });
      changedTemplates++;
    }
  }
  return updates.length + changedTemplates;
}
