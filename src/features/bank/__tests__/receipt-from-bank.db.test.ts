import { describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { deleteReceipt } from "@/features/receipts/actions";
import { attachReceiptToTransaction, createStatementReceipt } from "../actions";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));

/** Beleg direkt aus dem Bankabgleich gegen die Testdatenbank. */
assertTestDatabase(process.env.DATABASE_URL!);

const RUN = Date.now();
const tx = (amount: number, counterpartyName: string | null = `Hoster ${RUN}`) =>
  db.bankTransaction.create({ data: { hash: `rfb-${RUN}-${Math.random()}`, date: new Date(2026, 9, 14, 12), amount, counterpartyName, purpose: "Rechnung 4711" } });
const receipt = (data: Partial<{ supplierName: string; grossAmount: number; paidAt: Date; receiptDate: Date }> = {}) =>
  db.receipt.create({ data: { status: "INBOX", fileName: "x.pdf", filePath: "", mimeType: "application/pdf", fileSize: 1, fileSha256: `${RUN}-${Math.random()}`, ...data } });

// Gemeinsame SQLite-Testdatenbank: unter paralleler Last kann eine Transaktion auf die Sperre warten und abbrechen
describe("Beleg aus dem Bankabgleich", { retry: 2 }, () => {
  it("füllt Betrag, Lieferant, Datum und „bezahlt am“ aus dem Umsatz und ordnet zu", async () => {
    const t = await tx(-119);
    const r = await receipt();
    const res = await attachReceiptToTransaction(t.id, r.id);
    expect(res.ok, res.message).toBe(true);
    const after = await db.receipt.findUniqueOrThrow({ where: { id: r.id } });
    expect(after.grossAmount!.toNumber()).toBe(119);
    expect(after.netAmount!.toNumber()).toBe(100);
    expect(after.taxAmount!.toNumber()).toBe(19);
    expect(after.supplierName).toBe(`Hoster ${RUN}`);
    expect(after.paidAt!.getTime()).toBe(t.date.getTime());
    expect(after.receiptDate!.getTime()).toBe(t.date.getTime());
    expect(after.status).toBe("INBOX"); // wartet aufs Verbuchen
    expect(await db.bankTransaction.findUniqueOrThrow({ where: { id: t.id } })).toMatchObject({ status: "MATCHED", receiptId: r.id });
  });

  it("was der Beleg selbst hergibt, bleibt (Lieferant, Datum, Betrag)", async () => {
    const t = await tx(-50, "PAYPAL *ADOBE");
    const r = await receipt({ supplierName: "Adobe Systems", grossAmount: 49.99, receiptDate: new Date(2026, 9, 1, 12) });
    expect((await attachReceiptToTransaction(t.id, r.id)).ok).toBe(true);
    const after = await db.receipt.findUniqueOrThrow({ where: { id: r.id } });
    expect([after.supplierName, after.grossAmount!.toNumber(), after.receiptDate!.getDate()]).toEqual(["Adobe Systems", 49.99, 1]);
    expect(after.paidAt!.getTime()).toBe(t.date.getTime());
  });

  it("lehnt Eingänge, schon zugeordnete Umsätze und bezahlte Belege ab", async () => {
    expect((await attachReceiptToTransaction((await tx(100)).id, (await receipt()).id)).ok).toBe(false);
    const t = await tx(-10);
    await attachReceiptToTransaction(t.id, (await receipt()).id);
    expect((await attachReceiptToTransaction(t.id, (await receipt()).id)).ok).toBe(false);
    expect((await attachReceiptToTransaction((await tx(-10)).id, (await receipt({ paidAt: new Date() })).id)).ok).toBe(false);
  });

  it("„Kontoauszug genügt“: Beleg ohne Datei, Bankgebühren, ohne Vorsteuer, zugeordnet", async () => {
    const t = await tx(-7.9, "Sparkasse");
    const res = await createStatementReceipt(t.id);
    expect(res.ok, res.message).toBe(true);
    const r = await db.receipt.findUniqueOrThrow({ where: { id: res.ok ? res.data!.receiptId : "" } });
    expect(r).toMatchObject({ status: "INBOX", fileName: "Kontoauszug", filePath: "", skr03Account: "4970", supplierName: "Sparkasse" });
    expect([r.grossAmount!.toNumber(), r.taxAmount!.toNumber()]).toEqual([7.9, 0]);
    expect(r.description).toMatch(/^Nachweis: Kontoauszug vom 14\.10\.2026/);
    expect((await db.bankTransaction.findUniqueOrThrow({ where: { id: t.id } })).receiptId).toBe(r.id);
  });

  it("Löschen eines unverbuchten, zugeordneten Belegs gibt den Umsatz wieder frei", async () => {
    const t = await tx(-12);
    const res = await createStatementReceipt(t.id);
    const del = await deleteReceipt(res.ok ? res.data!.receiptId : "");
    expect(del.ok, del.message).toBe(true);
    expect(del.message).toMatch(/wieder offen/);
    expect(await db.bankTransaction.findUniqueOrThrow({ where: { id: t.id } })).toMatchObject({ status: "UNMATCHED", receiptId: null });
  });
});
