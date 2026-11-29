"use server";

import { refresh } from "next/cache";
import { db } from "@/lib/db";
import type { ActionResult } from "@/lib/action-result";
import { computeVatReturn, parseReportPeriod } from "@/lib/reports";
import { snapshotOf } from "@/lib/vat-filing";
import { getCompanySettings } from "@/features/settings/queries";
import { loadDocuments, loadReceipts } from "./queries";

/**
 * Voranmeldung als abgegeben markieren: Die heutigen Werte (mit Einzelposten) werden als neue Version gespeichert.
 * Erste Abgabe = Version 1 (Erstmeldung), jede weitere eine Berichtigung. Nichts lässt sich löschen (Trigger).
 */
export async function markVatReturnFiled(year: number, code: string): Promise<ActionResult<{ version: number }>> {
  const period = parseReportPeriod(year, code);
  if (period.kind === "year") return { ok: false, message: "Abgegeben werden Monate oder Quartale, nicht das ganze Jahr." };
  const company = await getCompanySettings();
  if (company?.isSmallBusiness) return { ok: false, message: "Als Kleinunternehmer gibst du keine Voranmeldung ab." };
  const method = company?.taxationMethod ?? "IST";
  const [docs, receipts] = await Promise.all([loadDocuments(), loadReceipts()]);
  const snap = snapshotOf(computeVatReturn(docs, receipts, period, method));
  const last = await db.vatFiling.findFirst({ where: { periodKey: period.key }, orderBy: { version: "desc" }, select: { version: true } });
  const version = (last?.version ?? 0) + 1;
  await db.vatFiling.create({
    data: { periodKey: period.key, label: period.label, from: period.from, to: period.to, method, version, lines: JSON.stringify(snap.lines), payable: snap.payable },
  });
  refresh();
  return { ok: true, message: version === 1 ? `${period.label} als abgegeben gespeichert` : `Berichtigung ${version - 1} für ${period.label} gespeichert`, data: { version } };
}
