import "server-only";
import { voiceTexts } from "./default-texts";
import { getCompanySettings } from "@/features/settings/queries";
import { db } from "@/lib/db";
import { TEMPLATE_DB_DEFAULTS, toTemplateConfig } from "./types";

/** Liefert alle Vorlagen; legt bei Bedarf eine Standardvorlage an. */
export async function listTemplates() {
  let rows = await db.documentTemplate.findMany({
    orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
    include: { _count: { select: { documents: true } } },
  });
  if (rows.length === 0) {
    await db.documentTemplate.create({ data: voiceTexts({ ...TEMPLATE_DB_DEFAULTS, name: "Standard", isDefault: true }, (await getCompanySettings())?.legalForm) });
    rows = await db.documentTemplate.findMany({ include: { _count: { select: { documents: true } } } });
  }
  return rows.map((r) => ({
    id: r.id,
    isDefault: r.isDefault,
    updatedAt: r.updatedAt,
    documentCount: r._count.documents,
    config: toTemplateConfig(r),
  }));
}

export async function getTemplate(id: string) {
  const row = await db.documentTemplate.findUnique({
    where: { id },
    include: { _count: { select: { documents: true } } },
  });
  if (!row) return null;
  return { id: row.id, isDefault: row.isDefault, documentCount: row._count.documents, config: toTemplateConfig(row) };
}

export type TemplateRecord = NonNullable<Awaited<ReturnType<typeof getTemplate>>>;
