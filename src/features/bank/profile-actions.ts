"use server";

import { refresh } from "next/cache";
import { db } from "@/lib/db";
import type { ActionResult } from "@/lib/action-result";
import { removeImport } from "./import";

/** Import zurücknehmen (nur solange kein Umsatz daraus zugeordnet oder ignoriert ist). */
export async function undoBankImport(importId: string): Promise<ActionResult<{ removed: number }>> {
  const r = await removeImport(importId);
  if (!r.ok) return { ok: false, message: r.error };
  refresh();
  return { ok: true, message: `Import zurückgenommen, ${r.removed} ${r.removed === 1 ? "Umsatz" : "Umsätze"} entfernt`, data: { removed: r.removed } };
}

export async function renameBankProfile(id: string, name: string): Promise<ActionResult> {
  const clean = name.trim().slice(0, 80);
  if (!clean) return { ok: false, message: "Gib dem Bankprofil einen Namen." };
  await db.bankProfile.update({ where: { id }, data: { name: clean } });
  refresh();
  return { ok: true, message: "Bankprofil umbenannt" };
}

export async function deleteBankProfile(id: string): Promise<ActionResult> {
  await db.bankProfile.delete({ where: { id } });
  refresh();
  return { ok: true, message: "Bankprofil gelöscht. Beim nächsten Import fragt quittiert wieder nach den Spalten." };
}
