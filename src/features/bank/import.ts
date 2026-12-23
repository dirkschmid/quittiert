import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { alreadyCovered } from "@/lib/bank-import/overlap";
import { API_IMPORT_FORMAT } from "./constants";
import { fromDateInput, toDateInput } from "@/lib/dates";
import { parseBankCsvWith, parseBankFile, profileMatches, transactionHashes, type BankCsvLayout, type BankProfileLike, type ParseResult } from "@/lib/bank-import";
import { headerSignature, parseCsv } from "@/lib/bank-import/csv";
import { decodeText } from "@/lib/bank-import/normalize";

/**
 * Kontoauszug importieren: CAMT.053, bekannte Bank-CSV, gemerktes Bankprofil oder eine eigene Zuordnung aus der
 * Ansicht „Spalten zuordnen“. Duplikate erkennt der Fingerabdruck. Kennt quittiert das Format nicht, kommt
 * `needsMapping` zurück und die Oberfläche lässt die Spalten zuordnen.
 */

const column = z.number().int().min(0).max(200).nullable().optional();
export const layoutSchema = z.object({
  settings: z.object({
    delimiter: z.enum([";", ",", "\t", "|"]),
    headerRow: z.number().int().min(0).max(100),
    encoding: z.enum(["auto", "utf-8", "windows-1252"]),
  }),
  mapping: z.object({
    columns: z.object({
      date: z.number().int().min(0).max(200),
      valueDate: column, amount: column, debit: column, credit: column, sign: column, name: column, payer: column, payee: column,
      iban: column, type: column, currency: column, reference: column, account: column, status: column,
      purpose: z.array(z.number().int().min(0).max(200)).max(5).optional(),
    }),
    dateOrder: z.enum(["auto", "dmy", "mdy", "ymd"]),
    decimal: z.enum(["auto", ",", "."]),
  }).refine((m) => m.columns.amount != null || (m.columns.debit != null && m.columns.credit != null), "Betrag oder Soll und Haben zuordnen"),
}) satisfies z.ZodType<BankCsvLayout>;

export type ImportOutcome =
  | { ok: true; importId: string; format: string; csv: boolean; total: number; imported: number; duplicates: number; skipped: number; warnings: string[]; period: { from: string; to: string } | null; profile: string | null; layout: BankCsvLayout | null }
  | { ok: false; status: number; error: string; needsMapping?: boolean };

const isXml = (buf: Uint8Array, fileName: string) => /\.xml$/i.test(fileName) || /^\s*</.test(decodeText(buf.subarray(0, 200)).replace(/^\uFEFF/, ""));

export async function loadBankProfiles(): Promise<(BankProfileLike & { id: string; headers: string[]; lastUsedAt: Date | null; createdAt: Date })[]> {
  const rows = await db.bankProfile.findMany({ orderBy: [{ lastUsedAt: "desc" }, { createdAt: "desc" }] });
  return rows.flatMap((r) => {
    const settings = JSON.parse(r.settings);
    const parsed = layoutSchema.safeParse({ settings, mapping: JSON.parse(r.mapping) });
    const headers: string[] = Array.isArray(settings.headers) ? settings.headers.map(String) : r.signature.split("|");
    return parsed.success ? [{ id: r.id, name: r.name, signature: r.signature, headers, lastUsedAt: r.lastUsedAt, createdAt: r.createdAt, ...parsed.data }] : [];
  });
}

/** Kopfzeile der Datei nach der Zuordnung: Kennung für das Bankprofil und Spaltennamen für die Übersicht. */
function headerOf(buf: Uint8Array, layout: BankCsvLayout): { signature: string; headers: string[] } | null {
  const rows = parseCsv(decodeText(buf, layout.settings.encoding).replace(/^\uFEFF/, "").slice(0, 20_000), layout.settings.delimiter);
  const header = rows[layout.settings.headerRow];
  return header ? { signature: headerSignature(header), headers: header.map((h) => h.trim()) } : null;
}

/**
 * Import zurücknehmen: löscht die Umsätze eines Imports, solange keiner zugeordnet oder ignoriert ist (sonst hängen
 * Zahlungen oder Entscheidungen daran). Für „Zuordnung prüfen“, wenn ein Format falsch gelesen wurde.
 */
export async function removeImport(importId: string): Promise<{ ok: true; removed: number } | { ok: false; error: string }> {
  const imp = await db.bankImport.findUnique({ where: { id: importId }, select: { id: true, transactions: { select: { status: true } } } });
  if (!imp) return { ok: false, error: "Import nicht gefunden" };
  const used = imp.transactions.filter((t) => t.status !== "UNMATCHED").length;
  if (used) return { ok: false, error: `${used} Umsätze aus diesem Import sind schon zugeordnet oder ignoriert. Löse das zuerst, dann lässt er sich zurücknehmen.` };
  const removed = await db.$transaction(async (tx) => {
    const r = await tx.bankTransaction.deleteMany({ where: { importId, status: "UNMATCHED" } });
    await tx.bankImport.delete({ where: { id: importId } });
    return r.count;
  });
  return { ok: true, removed };
}

export async function importBankFile(
  buf: Uint8Array,
  fileName: string,
  opts: { layout?: BankCsvLayout; profileName?: string | null; replaceImportId?: string | null } = {},
): Promise<ImportOutcome> {
  let parsed: ParseResult;
  let profile: string | null = null;
  let layout: BankCsvLayout | null = opts.layout ?? null;
  const csv = !isXml(buf, fileName);
  try {
    if (opts.layout && csv) {
      parsed = parseBankCsvWith(buf, opts.layout, { fileName, format: opts.profileName?.trim() || "CSV (eigene Zuordnung)" });
      if (!parsed.transactions.length) return { ok: false, status: 422, error: "Mit dieser Zuordnung findet quittiert keine Umsätze. Prüf Datum und Betrag." };
    } else {
      const match = csv ? (await loadBankProfiles()).find((p) => profileMatches(buf, p)) : undefined;
      if (match) {
        parsed = parseBankCsvWith(buf, match, { fileName, format: match.name });
        profile = match.name;
        layout = { settings: match.settings, mapping: match.mapping };
        await db.bankProfile.update({ where: { id: match.id }, data: { lastUsedAt: new Date() } });
      } else parsed = parseBankFile(buf, fileName);
    }
  } catch (e) {
    const error = e instanceof Error ? e.message : "Datei konnte nicht gelesen werden";
    return { ok: false, status: 422, error, needsMapping: csv && /Spalten nicht erkannt/.test(error) };
  }

  // Zuordnung merken: dieselbe Kopfzeile nimmt beim nächsten Mal dieses Profil
  if (opts.layout && opts.profileName?.trim() && csv) {
    const head = headerOf(buf, opts.layout);
    if (head) {
      const signature = head.signature;
      // Spaltennamen nur für die Übersicht unter Einstellungen; gelesen wird nach Spaltennummer
      const data = { name: opts.profileName.trim().slice(0, 80), settings: JSON.stringify({ ...opts.layout.settings, headers: head.headers }), mapping: JSON.stringify(opts.layout.mapping), lastUsedAt: new Date() };
      await db.bankProfile.upsert({ where: { signature }, create: { signature, ...data }, update: data });
      profile = data.name;
    }
  }

  if (opts.replaceImportId) {
    const removed = await removeImport(opts.replaceImportId);
    if (!removed.ok) return { ok: false, status: 409, error: removed.error };
  }

  const list = parsed.transactions.filter((t) => t.currency === "EUR");
  const foreign = parsed.transactions.length - list.length;
  const hashes = transactionHashes(list);
  const existing = new Set((await db.bankTransaction.findMany({ where: { hash: { in: hashes } }, select: { hash: true } })).map((t) => t.hash));
  const dates = list.map((t) => t.date).sort();
  const unseen = list.map((t, i) => ({ ...t, t, hash: hashes[i] })).filter((x) => !existing.has(x.hash));
  // Automatisch abgerufene Umsätze stehen vielleicht auch in der Datei, mit anderer Kennung
  const fetched = await db.bankTransaction.findMany({ where: { import: { format: API_IMPORT_FORMAT } }, select: { date: true, amount: true, accountIban: true } });
  const covered = alreadyCovered(unseen, fetched.map((f) => ({ date: toDateInput(f.date), amount: f.amount.toNumber(), accountIban: f.accountIban })));
  const fresh = unseen.filter((x) => !covered.has(x));

  const imp = await db.bankImport.create({
    data: {
      fileName: fileName.slice(0, 200),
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
  return {
    ok: true,
    importId: imp.id,
    format: parsed.format,
    csv,
    total: list.length,
    imported: fresh.length,
    duplicates: list.length - fresh.length,
    skipped: parsed.skipped + foreign,
    warnings: [...parsed.warnings, ...(foreign ? [`${foreign} Umsätze in Fremdwährung übersprungen`] : [])],
    period: dates.length ? { from: dates[0], to: dates.at(-1)! } : null,
    profile,
    layout: csv ? layout : null,
  };
}
