"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { type ActionResult, validationFailed } from "@/lib/action-result";
import { parseDecimal } from "@/lib/calc";
import { isHexColor } from "@/lib/validation";

const optionalAmount = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() ? parseDecimal(v) : null))
  .refine((v) => v === null || (v >= 0 && v < 1e7), "Ungültiger Betrag");

const projectSchema = z
  .object({
    customerId: z.string().min(1, "Kunde auswählen"),
    name: z.string().trim().min(1, "Name erforderlich").max(120),
    description: z.string().trim().max(500).transform((v) => v || null),
    color: z.string().refine(isHexColor, "Ungültige Farbe"),
    status: z.enum(["ACTIVE", "PAUSED", "COMPLETED"]),
    hourlyRate: optionalAmount,
    budgetType: z.enum(["NONE", "HOURS", "AMOUNT"]),
    budget: optionalAmount,
  })
  .transform((d) => ({ ...d, budgetType: d.budgetType === "NONE" ? null : d.budgetType, budget: d.budgetType === "NONE" ? null : d.budget }))
  .refine((d) => !d.budgetType || (d.budget ?? 0) > 0, { path: ["budget"], message: "Budget angeben" });

export type ProjectInput = z.input<typeof projectSchema>;

export async function saveProject(id: string | null, input: ProjectInput): Promise<ActionResult<{ id: string }>> {
  const parsed = projectSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const data = parsed.data;
  if (id) {
    const existing = await db.project.findUnique({ where: { id }, include: { _count: { select: { timeEntries: true } } } });
    if (!existing) return { ok: false, message: "Projekt nicht gefunden" };
    if (existing.customerId !== data.customerId && existing._count.timeEntries > 0)
      return { ok: false, message: "Kunde kann nicht mehr geändert werden – es sind bereits Zeiten erfasst" };
    await db.project.update({ where: { id }, data });
    refresh();
    return { ok: true, message: "Projekt aktualisiert", data: { id } };
  }
  const created = await db.project.create({ data });
  refresh();
  return { ok: true, message: "Projekt angelegt", data: { id: created.id } };
}

export async function deleteProject(id: string): Promise<ActionResult> {
  const count = await db.timeEntry.count({ where: { projectId: id } });
  if (count > 0) return { ok: false, message: `Projekt hat ${count} Zeiteinträge – bitte stattdessen abschließen` };
  await db.project.delete({ where: { id } });
  refresh();
  return { ok: true, message: "Projekt gelöscht" };
}
