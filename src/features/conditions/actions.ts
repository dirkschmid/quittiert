"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { type ActionResult, validationFailed } from "@/lib/action-result";

const blockSchema = z.object({
  title: z.string().trim().min(1, "Titel fehlt").max(80, "Höchstens 80 Zeichen"),
  key: z
    .string()
    .trim()
    .min(1, "Kürzel fehlt")
    .max(40, "Höchstens 40 Zeichen")
    .regex(/^[a-z0-9_]+$/, "Nur Kleinbuchstaben, Ziffern und _ (so steht es im YAML)"),
  text: z.string().trim().min(1, "Text fehlt").max(2000, "Höchstens 2000 Zeichen"),
  // Englische Fassung: beide Felder oder keins
  titleEn: z.string().trim().max(80, "Höchstens 80 Zeichen").default(""),
  textEn: z.string().trim().max(2000, "Höchstens 2000 Zeichen").default(""),
  defaultOn: z.boolean(),
})
  .refine((b) => !b.titleEn === !b.textEn, { message: "Englisch: Titel und Text zusammen angeben", path: ["textEn"] });

export type ConditionBlockInput = z.input<typeof blockSchema>;

export async function saveConditionBlock(id: string | null, input: ConditionBlockInput): Promise<ActionResult> {
  const parsed = blockSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const clash = await db.conditionBlock.findFirst({ where: { key: parsed.data.key, ...(id && { NOT: { id } }) }, select: { title: true } });
  if (clash) return { ok: false, message: "Das Kürzel gibt es schon", fieldErrors: { key: [`Schon vergeben an „${clash.title}“`] } };
  if (id) await db.conditionBlock.update({ where: { id }, data: parsed.data });
  else {
    const last = await db.conditionBlock.aggregate({ _max: { sort: true } });
    await db.conditionBlock.create({ data: { ...parsed.data, sort: (last._max.sort ?? 0) + 10 } });
  }
  refresh();
  return { ok: true, message: id ? "Baustein gespeichert" : "Baustein angelegt" };
}

/** Dokumente behalten ihren Text: Konditionen werden beim Einfügen kopiert, nicht verknüpft */
export async function deleteConditionBlock(id: string): Promise<ActionResult> {
  await db.conditionBlock.delete({ where: { id } });
  refresh();
  return { ok: true, message: "Baustein gelöscht. Bestehende Angebote und Rechnungen behalten ihren Text." };
}

export async function moveConditionBlock(id: string, direction: -1 | 1): Promise<ActionResult> {
  const rows = await db.conditionBlock.findMany({ orderBy: [{ sort: "asc" }, { title: "asc" }], select: { id: true } });
  const i = rows.findIndex((r) => r.id === id);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= rows.length) return { ok: true, message: "" };
  [rows[i], rows[j]] = [rows[j], rows[i]];
  await db.$transaction(rows.map((r, n) => db.conditionBlock.update({ where: { id: r.id }, data: { sort: (n + 1) * 10 } })));
  refresh();
  return { ok: true, message: "" };
}
