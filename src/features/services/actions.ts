"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { type ActionResult, validationFailed } from "@/lib/action-result";
import { parseDecimal } from "@/lib/calc";
import { UNIT_CODES } from "@/lib/units";

const serviceSchema = z.object({
  title: z.string().trim().min(1, "Bezeichnung erforderlich").max(120),
  description: z.string().trim().max(500).transform((v) => v || null),
  /** Englische Fassung für Dokumente auf Englisch; leer = deutsche Fassung */
  titleEn: z.string().trim().max(120).optional().transform((v) => v ?? ""),
  descriptionEn: z.string().trim().max(500).optional().transform((v) => v || null),
  defaultRate: z.string().refine((v) => parseDecimal(v) >= 0 && v.trim() !== "", "Preis erforderlich").transform(parseDecimal),
  unit: z.string().refine((u) => u in UNIT_CODES, "Unbekannte Einheit"),
  taxRate: z.enum(["19", "7", "0"]).transform(Number),
  category: z
    .string()
    .trim()
    .max(60, "Kategorie höchstens 60 Zeichen")
    .optional()
    .transform((v) => v || null),
}).refine((s) => s.titleEn || !s.descriptionEn, { message: "Englisch: zur Beschreibung gehört eine Bezeichnung", path: ["titleEn"] });

export type ServiceInput = z.input<typeof serviceSchema>;

export async function saveService(id: string | null, input: ServiceInput): Promise<ActionResult> {
  const parsed = serviceSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  if (id) await db.serviceItem.update({ where: { id }, data: parsed.data });
  else await db.serviceItem.create({ data: parsed.data });
  refresh();
  return { ok: true, message: id ? "Leistung aktualisiert" : "Leistung angelegt" };
}

/** Leistungen mit Zeiteinträgen werden archiviert statt gelöscht (Nachvollziehbarkeit). */
export async function deleteService(id: string): Promise<ActionResult> {
  const used = await db.timeEntry.count({ where: { serviceItemId: id } });
  if (used > 0) {
    await db.serviceItem.update({ where: { id }, data: { archivedAt: new Date() } });
    refresh();
    return { ok: true, message: `Archiviert (in ${used} Zeiteinträgen verwendet)` };
  }
  await db.serviceItem.delete({ where: { id } });
  refresh();
  return { ok: true, message: "Leistung gelöscht" };
}

export async function restoreService(id: string): Promise<ActionResult> {
  await db.serviceItem.update({ where: { id }, data: { archivedAt: null } });
  refresh();
  return { ok: true, message: "Leistung wiederhergestellt" };
}
