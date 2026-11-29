import { db } from "@/lib/db";

/**
 * Schaltet „Dokumente auch auf Englisch“ ein, sobald Englisch tatsächlich genutzt wird (Kunde oder Dokument auf
 * Englisch). Bis dahin bleiben die englischen Felder bei Textbausteinen, Leistungen und Vorlagen verborgen.
 * Ohne Firmendaten passiert nichts; die Einstellung kommt dann mit dem ersten Speichern.
 */
export async function enableEnglishOnUse(language: string | null | undefined) {
  if (language !== "EN") return;
  await db.companySettings.updateMany({ where: { id: 1, documentsEnglish: false }, data: { documentsEnglish: true } });
}
