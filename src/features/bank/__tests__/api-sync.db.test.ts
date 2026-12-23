import { describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import type { BankTransactionFromApi } from "@/lib/bank-api/vivid";
import { importBankFile } from "../import";
import { isSyncDue } from "../connection/config";
import { storeApiTransactions } from "../connection/sync";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));
assertTestDatabase(process.env.DATABASE_URL!);

const RUN = Date.now();
const YEAR = 2100 + (RUN % 700);
const IBAN = `DE${String(RUN).padStart(20, "0").slice(-20)}`;
const api = (id: string, date: string, amount: number): BankTransactionFromApi => ({
  hash: `api-${RUN}-${id}`, date: `${YEAR}-${date}`, valueDate: null, amount, currency: "EUR", counterpartyName: "Kunde", counterpartyIban: null, purpose: id, bankReference: id, accountIban: IBAN,
});
const csv = (...rows: [string, string][]) =>
  Buffer.from(["Auftragskonto;Buchungstag;Valutadatum;Buchungstext;Verwendungszweck;Beguenstigter/Zahlungspflichtiger;Kontonummer/IBAN;BIC;Betrag;Waehrung;Info", ...rows.map(([d, a]) => `${IBAN};${d}.${YEAR};${d}.${YEAR};UEBERWEISUNG;Zweck ${a} ${d};Jemand;;;${a};EUR;Umsatz gebucht`)].join("\n"), "utf8");
const amounts = async () => (await db.bankTransaction.findMany({ where: { accountIban: IBAN }, orderBy: { date: "asc" } })).map((t) => t.amount.toNumber());

describe("Automatischer Abruf und Dateiimport", () => {
  it("legt nichts doppelt an, in beide Richtungen", async () => {
    const file = await importBankFile(csv(["03.05", "200,00"]), "a.csv");
    expect(file).toMatchObject({ ok: true, imported: 1 });
    // Der Abruf kennt dieselbe Zahlung mit eigener Kennung und einen Tag früher
    const list = [api("a", "05-02", 200), api("b", "05-20", -15.4)];
    expect(await storeApiTransactions(list)).toBe(1);
    expect(await storeApiTransactions(list)).toBe(0);
    expect(await amounts()).toEqual([200, -15.4]);
    // Spätere Datei mit der abgerufenen und einer neuen Buchung
    expect(await importBankFile(csv(["21.05", "-15,40"], ["28.05", "-15,40"]), "b.csv")).toMatchObject({ ok: true, imported: 1, duplicates: 1 });
    expect(await amounts()).toEqual([200, -15.4, -15.4]);
  });
});

it("isSyncDue: einmal am Tag, nach Fehlern frühestens nach einer Stunde", () => {
  const now = new Date("2026-12-23T12:00:00Z");
  expect(isSyncDue({ syncedAt: null, triedAt: null }, now)).toBe(true);
  expect(isSyncDue({ syncedAt: "2026-12-23T02:00:00Z", triedAt: "2026-12-23T02:00:00Z" }, now)).toBe(false);
  expect(isSyncDue({ syncedAt: "2026-12-22T02:00:00Z", triedAt: "2026-12-23T11:30:00Z" }, now)).toBe(false);
  expect(isSyncDue({ syncedAt: "2026-12-22T02:00:00Z", triedAt: "2026-12-23T10:30:00Z" }, now)).toBe(true);
});
