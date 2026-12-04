import "server-only";
import { db } from "@/lib/db";
import { elsterReadiness } from "@/lib/elster/readiness";
import { toElsterTaxNumber } from "@/lib/elster/tax-number";
import { encodeLatin9, ustvaFileName, ustvaUploadXml } from "@/lib/elster/ustva-upload";
import type { Period } from "@/lib/periods";
import { computeVatReturn, parseReportPeriod } from "@/lib/reports";
import { getCompanySettings } from "@/features/settings/queries";
import { loadDocuments, loadReceipts } from "./queries";

export type UstvaFile = { ok: true; bytes: Uint8Array; fileName: string; correction: boolean } | { ok: false; message: string };

/**
 * Voranmeldung eines Monats oder Quartals als Datei für Mein ELSTER. Gibt es schon eine Abgabe für den Zeitraum,
 * ist die Datei eine berichtigte Anmeldung (Kz 10). Ändert nichts in der Datenbank.
 */
export async function buildUstvaFile(year: number, code: string, period: Period = parseReportPeriod(year, code)): Promise<UstvaFile> {
  if (period.kind === "year") return { ok: false, message: "Die Voranmeldung gilt für einen Monat oder ein Quartal." };
  const company = await getCompanySettings();
  const problem = elsterReadiness(company);
  if (problem || !company) return { ok: false, message: problem ?? "Firmendaten fehlen." };
  const taxNumber = toElsterTaxNumber(company.taxNumber, company.taxState);
  if (!taxNumber.ok) return { ok: false, message: taxNumber.message };

  const [docs, receipts, filed] = await Promise.all([loadDocuments(), loadReceipts(), db.vatFiling.count({ where: { periodKey: period.key } })]);
  const vat = computeVatReturn(docs, receipts, period, company.taxationMethod ?? "IST");
  const correction = filed > 0;
  const xml = ustvaUploadXml({
    vat,
    period,
    taxNumber13: taxNumber.value,
    supplier: { name: company.companyName, street: company.street, zip: company.zip, city: company.city },
    correction,
  });
  return { ok: true, bytes: encodeLatin9(xml), fileName: ustvaFileName(period, correction), correction };
}
