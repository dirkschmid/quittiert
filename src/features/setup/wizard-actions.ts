"use server";

import { refresh } from "next/cache";
import { db } from "@/lib/db";
import { type ActionResult, formDataToObject, validationFailed } from "@/lib/action-result";
import { syncBlockVoice } from "@/features/conditions/voice";
import { companySettingsFields } from "@/features/settings/schema";

/**
 * Einrichtungsassistent (Entscheidung E5): jeder Schritt speichert sofort, damit ein Abbruch nichts verliert. Die
 * Prüfungen kommen aus den Feldern der Einstellungen. Schritt 1 legt die Firmendaten an, die übrigen ergänzen sie.
 */
const companyStep = companySettingsFields.pick({ companyName: true, legalForm: true, ownerName: true, street: true, zip: true, city: true, countryCode: true, email: true, taxNumber: true, vatId: true });
const taxStep = companySettingsFields.pick({ isSmallBusiness: true, taxationMethod: true, vatPeriod: true, vatDeadlineExtension: true });
const bankStep = companySettingsFields.pick({ bankName: true, accountHolder: true, iban: true, bic: true });
const workStep = companySettingsFields.pick({ usesTime: true, usesProjects: true, usesTrips: true, usesRecurring: true });

export async function saveSetupCompany(formData: FormData): Promise<ActionResult> {
  const parsed = companyStep.safeParse({ countryCode: "DE", ...formDataToObject(formData) });
  if (!parsed.success) return validationFailed(parsed.error);
  await db.companySettings.upsert({ where: { id: 1 }, update: parsed.data, create: { id: 1, ...parsed.data } });
  // Kundentexte in die Ich- oder Wir-Form der Rechtsform bringen, wie beim Speichern der Einstellungen
  await syncBlockVoice(parsed.data.legalForm);
  return { ok: true, message: "Firmendaten gespeichert" };
}

async function updateStep(data: object, message: string): Promise<ActionResult> {
  const exists = await db.companySettings.findUnique({ where: { id: 1 }, select: { id: true } });
  if (!exists) return { ok: false, message: "Bitte zuerst deine Firmendaten angeben." };
  await db.companySettings.update({ where: { id: 1 }, data });
  return { ok: true, message };
}

export async function saveSetupTax(formData: FormData): Promise<ActionResult> {
  const parsed = taxStep.safeParse(formDataToObject(formData));
  if (!parsed.success) return validationFailed(parsed.error);
  return updateStep(parsed.data, "Steuern gespeichert");
}

export async function saveSetupBank(formData: FormData): Promise<ActionResult> {
  const parsed = bankStep.safeParse(formDataToObject(formData));
  if (!parsed.success) return validationFailed(parsed.error);
  return updateStep(parsed.data, "Bankverbindung gespeichert");
}

/** Letzter Schritt der Einrichtung und die Karte im Dashboard: Arbeitsweise speichern, als beantwortet markieren. */
export async function saveWorkProfile(formData: FormData, opts: { finishSetup?: boolean } = {}): Promise<ActionResult> {
  const parsed = workStep.safeParse(formDataToObject(formData));
  if (!parsed.success) return validationFailed(parsed.error);
  const now = new Date();
  const result = await updateStep({ ...parsed.data, workProfileAt: now, ...(opts.finishSetup ? { setupCompletedAt: now } : {}) }, opts.finishSetup ? "Eingerichtet" : "Gespeichert");
  if (result.ok) refresh();
  return result;
}
