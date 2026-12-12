import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { authMode } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { toDateInput } from "@/lib/dates";
import { filedPeriodOf } from "@/lib/vat-filing";

/**
 * Änderungsprotokoll (GoBD): wer (Kanal + Anmeldung), wann, welches Feld, alter und neuer Wert.
 * Die App hat einen einzigen Zugang; „wer“ ist deshalb ehrlich „angemeldet“ bzw. „ohne Anmeldung“ plus der Ort
 * der Änderung (Beleg-Formular, Bankabgleich, Zahlung erfassen …).
 */
export type Change = { field: string; label: string; from: string | null; to: string | null };
export type Channel = "Beleg-Formular" | "Belegliste" | "Bankabgleich" | "Zahlung erfassen" | "Zahlung entfernen" | "Fahrten" | "Anlagen" | "Umsatzsteuer" | "Angebot" | "Projekt";

type Tx = Prisma.TransactionClient | typeof db;

const actor = () => ({ on: "angemeldet", demo: "Demo" } as Record<string, string>)[authMode()] ?? "ohne Anmeldung";

export async function logChange(
  tx: Tx,
  e: { entity: "receipt" | "payment" | "asset" | "vat-payment" | "document"; entityId: string; refId: string; action: "create" | "update" | "delete" | "book"; channel: Channel; changes: Change[]; filedPeriod?: string | null },
) {
  if (e.action === "update" && e.changes.length === 0) return;
  await tx.changeLog.create({
    data: { entity: e.entity, entityId: e.entityId, refId: e.refId, action: e.action, channel: e.channel, actor: actor(), changes: JSON.stringify(e.changes), filedPeriod: e.filedPeriod ?? null },
  });
}

type Value = string | number | boolean | Date | { toString(): string } | null | undefined;
const show = (v: Value): string | null => {
  if (v == null || v === "") return null;
  if (v instanceof Date) return toDateInput(v);
  return String(v);
};

/** Feldweise Unterschiede zweier Stände; `fields` = [Feld, Bezeichnung, optionale Anzeige]. */
export function diffFields<T extends Record<string, Value>>(before: T, after: Partial<T>, fields: [keyof T & string, string, ((v: Value) => string | null)?][]): Change[] {
  const out: Change[] = [];
  for (const [field, label, fmt] of fields) {
    if (!(field in after)) continue;
    const f = (fmt ?? show)(before[field]);
    const t = (fmt ?? show)(after[field] as Value);
    if (f !== t) out.push({ field, label, from: f, to: t });
  }
  return out;
}

/** Zeiträume, für die eine Voranmeldung als abgegeben markiert ist (jeweils die letzte Version zählt). */
export async function filedPeriods(tx: Tx = db) {
  const rows = await tx.vatFiling.findMany({ select: { periodKey: true, from: true, to: true, label: true, method: true }, orderBy: { version: "desc" } });
  const seen = new Set<string>();
  return rows.filter((r) => (seen.has(r.periodKey) ? false : (seen.add(r.periodKey), true)));
}

/** Bezeichnung des gemeldeten Zeitraums, in den eines der Daten fällt (oder null). */
export async function filedPeriodForDates(dates: (Date | string | null | undefined)[], tx: Tx = db): Promise<string | null> {
  const periods = await filedPeriods(tx);
  if (!periods.length) return null;
  for (const d of dates) {
    const label = filedPeriodOf(d instanceof Date ? toDateInput(d) : d, periods);
    if (label) return label;
  }
  return null;
}
