"use server";

import { refresh } from "next/cache";
import { db } from "@/lib/db";
import type { ActionResult } from "@/lib/action-result";
import { MANUAL_CHECKS, type ManualCheckId } from "@/lib/year-close";
import { loadYearClose, parseManual } from "./year-close";

const validYear = (y: number) => Number.isInteger(y) && y >= 2000 && y <= 2100;

/** Punkt zum Abhaken (Privatanteile, Offene Posten) setzen oder lösen. */
export async function setYearCheck(year: number, id: ManualCheckId, done: boolean): Promise<ActionResult> {
  if (!validYear(year) || !(MANUAL_CHECKS as readonly string[]).includes(id)) return { ok: false, message: "Unbekannter Punkt" };
  const current = parseManual((await db.yearClose.findUnique({ where: { year } }))?.manual);
  const next = done ? [...new Set([...current, id])] : current.filter((x) => x !== id);
  await db.yearClose.upsert({ where: { year }, create: { year, manual: JSON.stringify(next) }, update: { manual: JSON.stringify(next) } });
  refresh();
  return { ok: true, message: done ? "Abgehakt" : "Wieder offen" };
}

/** Jahr als abgeschlossen markieren: nur, wenn alle Punkte erledigt sind. Ändert keine Buchungen. */
export async function closeYear(year: number): Promise<ActionResult> {
  if (!validYear(year)) return { ok: false, message: "Ungültiges Jahr" };
  const state = await loadYearClose(year);
  if (!state.allDone) return { ok: false, message: `Noch ${state.checks.length - state.done} offene Punkte.` };
  await db.yearClose.upsert({ where: { year }, create: { year, closedAt: new Date() }, update: { closedAt: new Date() } });
  refresh();
  return { ok: true, message: `${year} abgeschlossen` };
}

export async function reopenYear(year: number): Promise<ActionResult> {
  if (!validYear(year)) return { ok: false, message: "Ungültiges Jahr" };
  await db.yearClose.upsert({ where: { year }, create: { year }, update: { closedAt: null } });
  refresh();
  return { ok: true, message: `${year} wieder geöffnet` };
}
