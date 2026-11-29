import { connection, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fromDateInput } from "@/lib/dates";
import { parseBankFile, transactionHashes } from "@/lib/bank-import";

const MAX_BYTES = 5 * 1024 * 1024;

/** Kontoauszug importieren (CAMT.053 oder Bank-CSV). Duplikate werden über den Fingerabdruck erkannt. */
export async function POST(req: NextRequest) {
  await connection();
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Keine Datei übermittelt" }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: "Datei ist größer als 5 MB" }, { status: 413 });

  let parsed;
  try {
    parsed = parseBankFile(new Uint8Array(await file.arrayBuffer()), file.name);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Datei konnte nicht gelesen werden" }, { status: 422 });
  }
  const list = parsed.transactions.filter((t) => t.currency === "EUR");
  const foreign = parsed.transactions.length - list.length;
  const hashes = transactionHashes(list);
  const existing = new Set((await db.bankTransaction.findMany({ where: { hash: { in: hashes } }, select: { hash: true } })).map((t) => t.hash));
  const fresh = list.map((t, i) => ({ t, hash: hashes[i] })).filter((x) => !existing.has(x.hash));
  const dates = list.map((t) => t.date).sort();

  const imp = await db.bankImport.create({
    data: {
      fileName: file.name.slice(0, 200),
      format: parsed.format,
      accountIban: parsed.accountIban,
      periodFrom: dates[0] ? fromDateInput(dates[0]) : null,
      periodTo: dates.at(-1) ? fromDateInput(dates.at(-1)!) : null,
      total: list.length,
      imported: fresh.length,
      duplicates: list.length - fresh.length,
    },
  });
  if (fresh.length) {
    await db.bankTransaction.createMany({
      data: fresh.map(({ t, hash }) => ({
        hash,
        importId: imp.id,
        accountIban: t.accountIban,
        date: fromDateInput(t.date)!,
        valueDate: t.valueDate ? fromDateInput(t.valueDate) : null,
        amount: t.amount,
        currency: t.currency,
        counterpartyName: t.counterpartyName,
        counterpartyIban: t.counterpartyIban,
        purpose: t.purpose,
        bankReference: t.bankReference,
      })),
    });
  }
  return Response.json({
    format: parsed.format,
    total: list.length,
    imported: fresh.length,
    duplicates: list.length - fresh.length,
    skipped: parsed.skipped + foreign,
    warnings: [...parsed.warnings, ...(foreign ? [`${foreign} Umsätze in Fremdwährung übersprungen`] : [])],
    period: dates.length ? { from: dates[0], to: dates.at(-1) } : null,
  });
}
