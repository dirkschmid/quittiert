import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { getNavCounts } from "../counts";

/**
 * Menüzähler gegen die Testdatenbank. Andere Testdateien teilen sich die Datenbank, deshalb prüft der Test
 * den Unterschied vor und nach dem Anlegen der Beispieldaten und nicht absolute Zahlen.
 */
assertTestDatabase(process.env.DATABASE_URL!);

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000);
const docs: string[] = [];
const receipts: string[] = [];
const txs: string[] = [];

afterAll(async () => {
  await db.bankTransaction.deleteMany({ where: { id: { in: txs } } });
  await db.receipt.deleteMany({ where: { id: { in: receipts } } });
  await db.document.deleteMany({ where: { id: { in: docs }, finalizedAt: null } });
});

const invoice = async (
  status: "DRAFT" | "OPEN" | "PARTIALLY_PAID" | "PAID" | "OVERDUE" | "CANCELLED",
  dueDate: Date | null,
  type: "INVOICE" | "QUOTE" = "INVOICE",
) => {
  const doc = await db.document.create({ data: { type, status, dueDate } });
  docs.push(doc.id);
};
const receipt = async (status: "INBOX" | "BOOKED" | "ARCHIVED") => {
  const r = await db.receipt.create({
    data: { status, fileName: "b.pdf", filePath: "x/b.pdf", mimeType: "application/pdf", fileSize: 1, fileSha256: "00" },
  });
  receipts.push(r.id);
};
const tx = async (status: "UNMATCHED" | "MATCHED" | "IGNORED") => {
  const t = await db.bankTransaction.create({
    data: { hash: `nav-test-${status}-${Math.random()}`, date: new Date(), amount: 10, status },
  });
  txs.push(t.id);
};

describe("getNavCounts", () => {
  // Andere Testdateien legen parallel Rechnungen, Belege und Umsätze in derselben Datenbank an; misst ein Lauf
  // genau in diese Lücke, stimmt die Differenz nicht. Eine Wiederholung misst neu (Vorher-Wert inklusive).
  it("zählt überfällige Rechnungen, Belege zur Prüfung und ungeklärte Umsätze", { retry: 2 }, async () => {
    const before = await getNavCounts();

    // Rechnungen: drei überfällige, der Rest zählt nicht
    await invoice("OPEN", day(-3)); // offen, Fälligkeit vorbei → überfällig
    await invoice("PARTIALLY_PAID", day(-10)); // teilbezahlt, Fälligkeit vorbei → überfällig
    await invoice("OVERDUE", null); // als überfällig gespeichert → überfällig
    await invoice("OPEN", day(14)); // noch nicht fällig
    await invoice("PAID", day(-30)); // bezahlt
    await invoice("DRAFT", day(-5)); // Entwurf
    await invoice("CANCELLED", day(-5)); // storniert
    await invoice("OPEN", day(-5), "QUOTE"); // Angebot, keine Rechnung

    // Belege: zwei zu prüfen
    await receipt("INBOX");
    await receipt("INBOX");
    await receipt("BOOKED");
    await receipt("ARCHIVED");

    // Bankumsätze: einer ungeklärt
    await tx("UNMATCHED");
    await tx("MATCHED");
    await tx("IGNORED");

    const after = await getNavCounts();
    expect(after.overdue - before.overdue).toBe(3);
    expect(after.inbox - before.inbox).toBe(2);
    expect(after.bank - before.bank).toBe(1);
  });
});
