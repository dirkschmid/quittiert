import "server-only";
import { db } from "@/lib/db";
import type { Period } from "@/lib/periods";
import { computeVatReturn, type ReportDocument, type ReportReceipt } from "@/lib/reports";
import { compareFiling, deviationMessage, snapshotOf, type FiledSnapshot, type FilingComparison } from "@/lib/vat-filing";

export type FilingState = {
  versions: { version: number; filedAt: string; payable: number }[];
  latest: { version: number; filedAt: string; payable: number };
  comparison: FilingComparison;
  message: string | null;
};

const periodOfFiling = (f: { periodKey: string; label: string; from: string; to: string }): Period => ({
  kind: f.periodKey.includes("Q") ? "quarter" : "month",
  key: f.periodKey,
  label: f.label,
  from: f.from,
  to: f.to,
});

/** Abgaben eines Zeitraums und Vergleich der letzten mit dem heutigen Stand (null, wenn nicht abgegeben). */
export async function filingStateFor(period: Period, docs: ReportDocument[], receipts: ReportReceipt[]): Promise<FilingState | null> {
  const rows = await db.vatFiling.findMany({ where: { periodKey: period.key }, orderBy: { version: "asc" } });
  if (!rows.length) return null;
  const last = rows.at(-1)!;
  const filed = JSON.parse(last.lines) as FiledSnapshot["lines"];
  // Verglichen wird mit der Versteuerungsart der Abgabe, damit ein späterer Profilwechsel keine Scheinabweichung erzeugt
  const now = snapshotOf(computeVatReturn(docs, receipts, period, last.method as "IST" | "SOLL"));
  const comparison = compareFiling({ lines: filed, payable: last.payable.toNumber() }, now);
  return {
    versions: rows.map((r) => ({ version: r.version, filedAt: r.filedAt.toISOString(), payable: r.payable.toNumber() })),
    latest: { version: last.version, filedAt: last.filedAt.toISOString(), payable: last.payable.toNumber() },
    comparison,
    message: deviationMessage(period.label, comparison),
  };
}

/** Alle gemeldeten Zeiträume, deren heutiger Stand von der letzten Abgabe abweicht (für Dashboard und Monatsabschluss). */
export async function filingDeviations(docs: ReportDocument[], receipts: ReportReceipt[]) {
  const rows = await db.vatFiling.findMany({ orderBy: [{ periodKey: "asc" }, { version: "desc" }] });
  const latest = new Map<string, (typeof rows)[number]>();
  for (const r of rows) if (!latest.has(r.periodKey)) latest.set(r.periodKey, r);
  const out: { period: Period; message: string }[] = [];
  for (const f of latest.values()) {
    const period = periodOfFiling(f);
    const now = snapshotOf(computeVatReturn(docs, receipts, period, f.method as "IST" | "SOLL"));
    const c = compareFiling({ lines: JSON.parse(f.lines), payable: f.payable.toNumber() }, now);
    const needs = c.payableDiff !== 0 || c.lines.some((l) => l.diff !== 0);
    if (needs) out.push({ period, message: deviationMessage(period.label, c)! });
  }
  return out;
}
