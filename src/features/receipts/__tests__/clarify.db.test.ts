import { describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { deleteReceipt, saveReceipt } from "../actions";
import { getReceipt } from "../queries";
import type { ReceiptDraft } from "../types";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));

/**
 * Klärungsbedarf und Bewirtungsangaben gegen die Testdatenbank.
 * Belege starten im Klärungsbedarf statt „zu prüfen“: Der Menüzähler-Test zählt parallel die Belege „zu prüfen“
 * in derselben Datenbank, und beide Status sind für das Verbuchen gleichwertig (noch nicht verbucht).
 */
assertTestDatabase(process.env.DATABASE_URL!);

const RUN = Date.now();
async function receipt(tag: string) {
  const r = await db.receipt.create({
    data: { status: "CLARIFY", clarifyNote: "Testbeleg", fileName: `${tag}.pdf`, filePath: "", mimeType: "application/pdf", fileSize: 1, fileSha256: `${RUN}-${tag}` },
  });
  return r.id;
}
const draft = (patch: Partial<ReceiptDraft> = {}): ReceiptDraft => ({
  supplierName: "Trattoria Muster",
  receiptDate: "2026-11-10",
  receiptNumber: `B-${RUN}`,
  description: "",
  grossAmount: "119,00",
  netAmount: "100,00",
  taxAmount: "19,00",
  taxRate: "19",
  taxLines: [],
  reverseCharge: "", skr03Account: "",
  entertainmentOccasion: "",
  entertainmentGuests: "",
  paid: true,
  paidAt: "2026-11-10",
  ...patch,
});

describe("Klärungsbedarf", () => {
  it("Verbuchen ohne Kategorie geht nicht und verweist auf Klärungsbedarf", async () => {
    const id = await receipt("a");
    const r = await saveReceipt(id, draft(), { book: true });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.fieldErrors?.skr03Account?.[0]).toMatch(/Klärungsbedarf/);
  });

  it("markiert ohne Kategorie, mit Notiz; zu kurze Notiz wird abgelehnt", async () => {
    const id = await receipt("b");
    expect((await saveReceipt(id, draft(), { book: false, clarify: "x" })).ok).toBe(false);
    const r = await saveReceipt(id, draft(), { book: false, clarify: "  Privatanteil prüfen " });
    expect(r.ok, r.message).toBe(true);
    const row = await db.receipt.findUniqueOrThrow({ where: { id } });
    expect(row.status).toBe("CLARIFY");
    expect(row.clarifyNote).toBe("Privatanteil prüfen");
    expect(row.skr03Account).toBeNull();
    expect((await getReceipt(id))!.clarifyNote).toBe("Privatanteil prüfen");
  });

  it("Verbuchen aus dem Klärungsbedarf: Status verbucht, Notiz entfällt", async () => {
    const id = await receipt("c");
    await saveReceipt(id, draft(), { book: false, clarify: "Kategorie unklar" });
    const r = await saveReceipt(id, draft({ skr03Account: "4930" }), { book: true });
    expect(r.ok, r.message).toBe(true);
    const row = await db.receipt.findUniqueOrThrow({ where: { id } });
    expect(row.status).toBe("BOOKED");
    expect(row.clarifyNote).toBeNull();
  });

  it("Reverse Charge: Sitz des Anbieters nur bei 0 % speichern, sonst zählte die Steuer doppelt", async () => {
    const id = await receipt("rc");
    const zero = { taxRate: "0", grossAmount: "60,00", netAmount: "60,00", taxAmount: "0,00", skr03Account: "4964", reverseCharge: "EU" } as const;
    expect((await saveReceipt(id, draft(zero), { book: true })).ok).toBe(true);
    expect((await db.receipt.findUniqueOrThrow({ where: { id } })).reverseCharge).toBe("EU");
    await saveReceipt(id, draft({ ...zero, netAmount: "50,00", taxAmount: "10,00" }), { book: false });
    expect((await db.receipt.findUniqueOrThrow({ where: { id } })).reverseCharge).toBeNull();
    await saveReceipt(id, draft(zero), { book: false });
    await saveReceipt(id, draft({ ...zero, taxRate: "19", grossAmount: "119,00", netAmount: "100,00", taxAmount: "19,00" }), { book: false });
    expect((await db.receipt.findUniqueOrThrow({ where: { id } })).reverseCharge).toBeNull();
  });

  it("verbuchte Belege lassen sich nicht zurück in die Klärung schieben", async () => {
    const id = await receipt("d");
    await saveReceipt(id, draft({ skr03Account: "4930" }), { book: true });
    expect((await saveReceipt(id, draft({ skr03Account: "4930" }), { book: false, clarify: "doch unklar" })).ok).toBe(false);
  });

  it("Belege im Klärungsbedarf lassen sich noch löschen", async () => {
    const id = await receipt("e");
    await saveReceipt(id, draft(), { book: false, clarify: "Doppelt?" });
    expect((await deleteReceipt(id)).ok).toBe(true);
  });
});

describe("Bewirtung", () => {
  it("verlangt Anlass und Gäste und speichert sie", async () => {
    const id = await receipt("f");
    const missing = await saveReceipt(id, draft({ skr03Account: "4650" }), { book: true });
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(Object.keys(missing.fieldErrors ?? {})).toEqual(expect.arrayContaining(["entertainmentOccasion", "entertainmentGuests"]));
    const ok = await saveReceipt(id, draft({ skr03Account: "4650", entertainmentOccasion: "Projektbesprechung", entertainmentGuests: "Anna Muster (Muster GmbH)" }), { book: true });
    expect(ok.ok, ok.message).toBe(true);
    const row = await db.receipt.findUniqueOrThrow({ where: { id } });
    expect([row.entertainmentOccasion, row.entertainmentGuests]).toEqual(["Projektbesprechung", "Anna Muster (Muster GmbH)"]);
  });

  it("andere Kategorien speichern keine Bewirtungsangaben", async () => {
    const id = await receipt("g");
    await saveReceipt(id, draft({ skr03Account: "4930", entertainmentOccasion: "alt", entertainmentGuests: "alt" }), { book: true });
    const row = await db.receipt.findUniqueOrThrow({ where: { id } });
    expect([row.entertainmentOccasion, row.entertainmentGuests]).toEqual([null, null]);
  });
});
