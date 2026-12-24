"use server";

import { refresh } from "next/cache";
import { syncBlockVoice } from "@/features/conditions/voice";
import { usesFirstPerson } from "@/features/conditions/blocks";
import { db } from "@/lib/db";
import { type ActionResult, formDataToObject, validationFailed } from "@/lib/action-result";
import { firstCompanySchema, SETTINGS_SECTIONS, settingsSectionSchemas, type SettingsSection } from "./schema";

/** Speichert genau einen Bereich der Einstellungen; alle übrigen Felder bleiben unberührt. */
export async function saveCompanySettings(section: SettingsSection, formData: FormData): Promise<ActionResult> {
  // Server Actions sind von außen aufrufbar: unbekannte Bereiche ablehnen
  if (!SETTINGS_SECTIONS.includes(section)) return { ok: false, message: "Unbekannter Bereich." };
  const values = formDataToObject(formData);
  const exists = await db.companySettings.findUnique({ where: { id: 1 }, select: { id: true } });
  if (section === "unternehmen") {
    let legalForm: string | null;
    if (exists) {
      const parsed = settingsSectionSchemas.unternehmen.safeParse(values);
      if (!parsed.success) return validationFailed(parsed.error);
      await db.companySettings.update({ where: { id: 1 }, data: parsed.data });
      legalForm = parsed.data.legalForm;
    } else {
      const parsed = firstCompanySchema.safeParse(values);
      if (!parsed.success) return validationFailed(parsed.error);
      await db.companySettings.create({ data: { id: 1, ...parsed.data } });
      legalForm = parsed.data.legalForm;
    }
    // Textbausteine des Grundbestands in die Ich- oder Wir-Form der Rechtsform bringen (angepasste bleiben)
    const switched = await syncBlockVoice(legalForm);
    refresh();
    return { ok: true, message: switched ? `Firmendaten gespeichert, ${switched} ${switched === 1 ? "Text" : "Texte"} (Textbausteine und Texte im Layout) in die ${usesFirstPerson(legalForm) ? "Ich" : "Wir"}-Form gebracht` : "Firmendaten gespeichert" };
  }

  if (!exists) return { ok: false, message: "Bitte zuerst die Firmendaten unter „Unternehmen“ speichern." };
  const parsed = settingsSectionSchemas[section].safeParse(values);
  if (!parsed.success) return validationFailed(parsed.error);
  // Wer diese Seite speichert, hat die Arbeitsweise gesehen: Die Frage im Dashboard entfällt
  await db.companySettings.update({ where: { id: 1 }, data: { ...parsed.data, ...(section === "arbeitsweise" ? { workProfileAt: new Date() } : {}) } });
  refresh();
  return { ok: true, message: "Einstellungen gespeichert" };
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
