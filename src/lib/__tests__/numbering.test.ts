import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";
import { freshTestDatabase, removeTestDatabase } from "@/test/test-db";
import { allocateDocumentNumber, peekDocumentNumber } from "../numbering";
import { DEFAULT_NUMBER_TEMPLATES as T } from "../number-format";

/**
 * Nummernvergabe: Format ABC-R-JJJJMMTT-0001, lückenlos, ein globaler Zähler je Art, auch bei gleichzeitigen Transaktionen.
 * Läuft gegen eine eigene, frisch migrierte Datenbank (storage/db/test-numbering.db). In der gemeinsamen test.db
 * vergeben andere Testdateien parallel Nummern und halten Schreibsperren; das machte die exakten Zähler unzuverlässig.
 */
const URL = "file:./storage/db/test-numbering.db";
const STORAGE = "./storage/test-numbering";
let db: PrismaClient;

beforeAll(async () => {
  freshTestDatabase(URL, STORAGE);
  db = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: URL }) });
}, 120_000);

afterAll(async () => {
  await db?.$disconnect();
  removeTestDatabase(URL, STORAGE);
});

const nov12 = new Date(2026, 10, 12, 12);
const ctx = (date = nov12, company = "ABC") => ({ company, date });
const next = (type: "INVOICE" | "QUOTE" | "CANCELLATION", c = ctx()) => db.$transaction((tx) => allocateDocumentNumber(tx, type, T[type], c));

describe("Nummern-Generator {COMPANY}-R/A/S-YYYYMMDD-{SEQ4}", () => {
  it("Rechnung, Angebot und Storno: Firmenkürzel, Art, 8-stelliges Datum, 4-stelliger Zähler", async () => {
    expect(await next("INVOICE")).toBe("ABC-R-20261112-0001");
    expect(await next("QUOTE")).toBe("ABC-A-20261112-0001");
    expect(await next("CANCELLATION")).toBe("ABC-S-20261112-0001");
  });

  it("zählt global je Art fortlaufend weiter – über Tage und Jahre, ohne Rücksetzen", async () => {
    expect(await next("INVOICE", ctx(new Date(2026, 10, 13, 12)))).toBe("ABC-R-20261113-0002");
    expect(await next("INVOICE", ctx(new Date(2026, 10, 14, 12)))).toBe("ABC-R-20261114-0003");
    expect(await next("INVOICE", ctx(new Date(2026, 10, 20, 12)))).toBe("ABC-R-20261120-0004");
    expect(await next("QUOTE", ctx(new Date(2026, 10, 20, 12)))).toBe("ABC-A-20261120-0002"); // Angebote zählen getrennt
    expect(await next("INVOICE", ctx(new Date(2027, 0, 2, 12)))).toBe("ABC-R-20270102-0005"); // kein Neustart im neuen Jahr
  });

  it("Vorschau verbraucht keine Nummer", async () => {
    const day = new Date(2026, 11, 24, 12);
    expect(await peekDocumentNumber(db, "INVOICE", T.INVOICE, ctx(day))).toBe("ABC-R-20261224-0006");
    expect(await peekDocumentNumber(db, "INVOICE", T.INVOICE, ctx(day))).toBe("ABC-R-20261224-0006");
    expect(await next("INVOICE", ctx(day))).toBe("ABC-R-20261224-0006");
    expect(await peekDocumentNumber(db, "INVOICE", T.INVOICE, ctx(day))).toBe("ABC-R-20261224-0007");
  });

  it("vergibt bei gleichzeitigen Festschreibungen keine Nummer doppelt und lückenlos", async () => {
    const day = new Date(2026, 11, 1, 12);
    const numbers = await Promise.all(Array.from({ length: 12 }, () => next("INVOICE", ctx(day))));
    expect([...numbers].sort()).toEqual(Array.from({ length: 12 }, (_, i) => `ABC-R-20261201-${String(i + 7).padStart(4, "0")}`));
  });

  it("verwirft eine Nummer, wenn die Transaktion scheitert (keine Lücke)", async () => {
    const day = new Date(2026, 11, 2, 12);
    await expect(
      db.$transaction(async (tx) => {
        await allocateDocumentNumber(tx, "INVOICE", T.INVOICE, ctx(day));
        throw new Error("Festschreiben abgebrochen");
      }),
    ).rejects.toThrow("abgebrochen");
    expect(await next("INVOICE", ctx(day))).toBe("ABC-R-20261202-0019");
  });

  it("neues Firmenkürzel oder eigene Vorlage zählen weiter", async () => {
    expect(await next("INVOICE", ctx(nov12, "XYZ"))).toBe("XYZ-R-20261112-0020");
    expect(await db.$transaction((tx) => allocateDocumentNumber(tx, "INVOICE", "RE-YYYY-{SEQ4}", { company: "ABC", date: nov12 }))).toBe("RE-2026-0021");
  });

  it("erste Vergabe nach dem Update übernimmt den Stand aus bereits vergebenen Nummern", async () => {
    // Stornos: Zähler entfernen, bestehende Nummern im alten Tageszähler-Schema simulieren
    await db.numberSequence.deleteMany({ where: { key: "NUM:CANCELLATION" } });
    const made = await Promise.all(
      ["ZZT-S-20261110-0001", "ZZT-S-20261110-0002", "ZZT-S-20261111-0001", "ALT-2025-17"].map((number) =>
        db.document.create({ data: { type: "CANCELLATION", status: "OPEN", number } }),
      ),
    );
    try {
      // 3 Nummern im aktuellen Format (die alte „ALT-2025-17“ zählt nicht) → weiter mit 0004
      expect(await peekDocumentNumber(db, "CANCELLATION", T.CANCELLATION, ctx(nov12, "ZZT"))).toBe("ZZT-S-20261112-0004");
      expect(await next("CANCELLATION", ctx(nov12, "ZZT"))).toBe("ZZT-S-20261112-0004");
      expect(await next("CANCELLATION", ctx(nov12, "ZZT"))).toBe("ZZT-S-20261112-0005");
    } finally {
      await db.document.deleteMany({ where: { id: { in: made.map((d) => d.id) } } });
    }
  });
});
