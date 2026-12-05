"use server";

import { voiceTexts } from "./default-texts";
import { getCompanySettings } from "@/features/settings/queries";
import { refresh } from "next/cache";
import { db } from "@/lib/db";
import { type ActionResult, validationFailed } from "@/lib/action-result";
import { templateSchema } from "./schema";
import { LogoError, persistLogo } from "@/lib/server/logo-storage";
import { TEMPLATE_DB_DEFAULTS, TEMPLATE_PRESETS, type TemplateConfig, type TemplatePreset } from "./types";

export async function updateTemplate(id: string, input: TemplateConfig): Promise<ActionResult> {
  const parsed = templateSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const { logoUrl, ...data } = parsed.data;
  let logoPath: string | null;
  try {
    logoPath = await persistLogo(logoUrl);
  } catch (e) {
    if (e instanceof LogoError) return { ok: false, message: e.message, fieldErrors: { logoUrl: [e.message] } };
    throw e;
  }
  await db.documentTemplate.update({ where: { id }, data: { ...data, logoPath } });
  refresh();
  return { ok: true, message: "Vorlage gespeichert" };
}

export async function createTemplate(preset: TemplatePreset = "studio"): Promise<ActionResult<{ id: string }>> {
  const start = Object.hasOwn(TEMPLATE_PRESETS, preset) ? TEMPLATE_PRESETS[preset] : TEMPLATE_PRESETS.studio;
  const count = await db.documentTemplate.count();
  const name = start === TEMPLATE_PRESETS.studio ? `Vorlage ${count + 1}` : start.label;
  const created = await db.documentTemplate.create({
    data: voiceTexts({ ...TEMPLATE_DB_DEFAULTS, ...start.style, ...start.colors, name, isDefault: count === 0 }, (await getCompanySettings())?.legalForm),
  });
  refresh();
  return { ok: true, message: "Vorlage erstellt", data: { id: created.id } };
}

export async function duplicateTemplate(id: string): Promise<ActionResult<{ id: string }>> {
  const src = await db.documentTemplate.findUnique({ where: { id } });
  if (!src) return { ok: false, message: "Vorlage nicht gefunden" };
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { id: _id, createdAt, updatedAt, isDefault, name, ...rest } = src;
  const copy = await db.documentTemplate.create({ data: { ...rest, name: `${name} (Kopie)`, isDefault: false } });
  refresh();
  return { ok: true, message: "Vorlage dupliziert", data: { id: copy.id } };
}

export async function setDefaultTemplate(id: string): Promise<ActionResult> {
  await db.$transaction([
    db.documentTemplate.updateMany({ where: { isDefault: true }, data: { isDefault: false } }),
    db.documentTemplate.update({ where: { id }, data: { isDefault: true } }),
  ]);
  refresh();
  return { ok: true, message: "Als Standardvorlage festgelegt" };
}

export async function deleteTemplate(id: string): Promise<ActionResult> {
  const t = await db.documentTemplate.findUnique({ where: { id }, include: { _count: { select: { documents: true } } } });
  if (!t) return { ok: false, message: "Vorlage nicht gefunden" };
  if (t.isDefault) return { ok: false, message: "Die Standardvorlage kann nicht gelöscht werden" };
  if (t._count.documents > 0)
    return { ok: false, message: `Vorlage wird von ${t._count.documents} Dokument(en) verwendet` };
  await db.documentTemplate.delete({ where: { id } });
  refresh();
  return { ok: true, message: "Vorlage gelöscht" };
}
