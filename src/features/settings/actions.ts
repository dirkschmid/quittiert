"use server";

import { refresh } from "next/cache";
import { syncBlockVoice } from "@/features/conditions/voice";
import { usesFirstPerson } from "@/features/conditions/blocks";
import { db } from "@/lib/db";
import { type ActionResult, formDataToObject, validationFailed } from "@/lib/action-result";
import { companySettingsSchema } from "./schema";

export async function saveCompanySettings(formData: FormData): Promise<ActionResult> {
  const parsed = companySettingsSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return validationFailed(parsed.error);

  // Wer die Einstellungen speichert, hat die Arbeitsweise gesehen: Die Frage im Dashboard entfällt
  const answered = { workProfileAt: new Date() };
  await db.companySettings.upsert({
    where: { id: 1 },
    update: { ...parsed.data, ...answered },
    create: { id: 1, ...parsed.data, ...answered },
  });
  // Textbausteine des Grundbestands in die Ich- oder Wir-Form der Rechtsform bringen (angepasste bleiben)
  const switched = await syncBlockVoice(parsed.data.legalForm);

  refresh();
  return { ok: true, message: switched ? `Firmeneinstellungen gespeichert, ${switched} ${switched === 1 ? "Text" : "Texte"} (Textbausteine und Texte im Layout) in die ${usesFirstPerson(parsed.data.legalForm) ? "Ich" : "Wir"}-Form gebracht` : "Firmeneinstellungen gespeichert" };
}

/**
 * Schnellweg aus dem Festschreiben-Dialog: Kleinunternehmergrenze überschritten → Regelbesteuerung.
 * Ist/Soll und Voranmeldungszeitraum bleiben, wie sie gespeichert sind (Standard: Ist-Versteuerung, monatlich);
 * die App bittet, sie in den Einstellungen zu bestätigen. Festgeschriebene Rechnungen behalten ihren Status.
 */
export async function switchToRegularTaxation(): Promise<ActionResult<{ method: "IST" | "SOLL"; vatPeriod: "MONTHLY" | "QUARTERLY" }>> {
  const s = await db.companySettings.findUnique({ where: { id: 1 }, select: { isSmallBusiness: true, taxationMethod: true, vatPeriod: true } });
  if (!s) return { ok: false, message: "Bitte zuerst die Firmendaten in den Einstellungen speichern." };
  if (s.isSmallBusiness) await db.companySettings.update({ where: { id: 1 }, data: { isSmallBusiness: false } });
  refresh();
  return {
    ok: true,
    message: "Auf Regelbesteuerung umgestellt",
    data: { method: s.taxationMethod as "IST" | "SOLL", vatPeriod: s.vatPeriod as "MONTHLY" | "QUARTERLY" },
  };
}
