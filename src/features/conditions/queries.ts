import "server-only";
import { db } from "@/lib/db";

/** Textbausteine in ihrer Reihenfolge (Einstellungen, Editor, YAML-Import) */
export async function listConditionBlocks() {
  const rows = await db.conditionBlock.findMany({ orderBy: [{ sort: "asc" }, { title: "asc" }] });
  return rows.map((r) => ({ id: r.id, key: r.key, title: r.title, text: r.text, titleEn: r.titleEn, textEn: r.textEn, defaultOn: r.defaultOn }));
}

export type ConditionBlockRow = Awaited<ReturnType<typeof listConditionBlocks>>[number];
