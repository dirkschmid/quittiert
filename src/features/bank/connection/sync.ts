import "server-only";
import { db } from "@/lib/db";
import { fromDateInput, toDateInput } from "@/lib/dates";
import { BankApiError, fetchVividTransactions, type BankTransactionFromApi } from "@/lib/bank-api/vivid";
import { alreadyCovered } from "@/lib/bank-import/overlap";
import { API_IMPORT_FORMAT } from "../constants";
import { isSyncDue, readBankConnection, writeBankConnection } from "./config";

/** Neue Umsätze übernehmen. Schon abgerufene erkennt die Kennung der Bank, aus einer Datei importierte der Abgleich. */
export async function storeApiTransactions(list: BankTransactionFromApi[]): Promise<number> {
  if (!list.length) return 0;
  const dates = list.map((t) => t.date).sort();
  const [from, to] = [fromDateInput(dates[0])!, fromDateInput(dates.at(-1)!)!];
  return db.$transaction(async (tx) => {
    const known = new Set((await tx.bankTransaction.findMany({ where: { hash: { in: list.map((t) => t.hash) } }, select: { hash: true } })).map((t) => t.hash));
    const margin = 4 * 86_400_000;
    const files = await tx.bankTransaction.findMany({
      where: { date: { gte: new Date(from.getTime() - margin), lte: new Date(to.getTime() + margin) }, OR: [{ importId: null }, { import: { format: { not: API_IMPORT_FORMAT } } }] },
      select: { date: true, amount: true, accountIban: true },
    });
    const unseen = list.filter((t) => !known.has(t.hash));
    const covered = alreadyCovered(unseen, files.map((f) => ({ date: toDateInput(f.date), amount: f.amount.toNumber(), accountIban: f.accountIban })));
    const fresh = unseen.filter((t) => !covered.has(t));
    if (!fresh.length) return 0;
    const imp = await tx.bankImport.create({
      data: {
        fileName: "Automatischer Abruf",
        format: API_IMPORT_FORMAT,
        accountIban: fresh[0].accountIban,
        periodFrom: fromDateInput(fresh[0].date),
        periodTo: fromDateInput(fresh.at(-1)!.date),
        total: fresh.length,
        imported: fresh.length,
        duplicates: 0,
      },
    });
    await tx.bankTransaction.createMany({ data: fresh.map(({ date, valueDate, ...t }) => ({ ...t, importId: imp.id, date: fromDateInput(date)!, valueDate: valueDate ? fromDateInput(valueDate) : null })) });
    return fresh.length;
  });
}

export type SyncResult = { ok: true; imported: number } | { ok: false; message: string };
const g = globalThis as { __quittiertBankSync?: Promise<SyncResult> };

/** Abrufen und das Ergebnis an der Verbindung vermerken. Läuft schon ein Abruf, wartet dieser Aufruf auf ihn. */
export function syncBank(): Promise<SyncResult> {
  g.__quittiertBankSync ??= run().finally(() => {
    g.__quittiertBankSync = undefined;
  });
  return g.__quittiertBankSync;
}

async function run(): Promise<SyncResult> {
  const c = readBankConnection();
  if (!c) return { ok: false, message: "Keine Bank verbunden." };
  let result: SyncResult;
  try {
    result = { ok: true, imported: await storeApiTransactions((await fetchVividTransactions(c.apiKey)).transactions) };
  } catch (e) {
    if (!(e instanceof BankApiError)) console.error("Bankabruf:", e);
    result = { ok: false, message: e instanceof BankApiError ? e.message : "Die Umsätze konnten nicht gespeichert werden." };
  }
  // Inzwischen getrennt oder mit neuem Schlüssel verbunden: nichts überschreiben
  if (readBankConnection()?.apiKey === c.apiKey) {
    const now = new Date().toISOString();
    writeBankConnection({ ...c, triedAt: now, syncedAt: result.ok ? now : c.syncedAt, error: result.ok ? null : result.message });
  }
  return result;
}

const CHECK_EVERY_MS = 30 * 60 * 1000;
/** Kurz nach dem Start: holt Verpasstes nach (Server war aus oder angehalten) */
const FIRST_CHECK_MS = 45 * 1000;
const timer = globalThis as { __quittiertBankTimer?: ReturnType<typeof setInterval> };

async function tick() {
  try {
    const c = readBankConnection();
    if (c && isSyncDue(c, new Date())) await syncBank();
  } catch (e) {
    console.error("Bankabruf nach Zeitplan:", e);
  }
}

/** Startet den täglichen Abruf einmal je Serverprozess (instrumentation.ts) */
export function startBankSync() {
  if (timer.__quittiertBankTimer) return;
  setTimeout(tick, FIRST_CHECK_MS).unref();
  timer.__quittiertBankTimer = setInterval(tick, CHECK_EVERY_MS);
  timer.__quittiertBankTimer.unref();
}
