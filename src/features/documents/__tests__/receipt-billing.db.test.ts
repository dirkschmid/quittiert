import { describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { createCancellation, createCorrectedInvoice, saveDocument } from "../actions";
import { invoicesForReceipts, listBillableReceipts } from "../receipt-billing";
import { type DocumentDraft, EMPTY_BUYER, newItem } from "../types";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));
vi.mock("@/lib/numbering", async (orig) => ({ ...(await orig<typeof import("@/lib/numbering")>()), allocateDocumentNumber: vi.fn(async (_tx: unknown, type: string) => `STUB-${type}-${Date.now()}-${Math.random()}`) }));
vi.mock("@/features/settings/queries", async (orig) => ({
  ...(await orig<typeof import("@/features/settings/queries")>()),
  getCompanySettings: async () => ({ isSmallBusiness: false, companyName: "Testfirma", companyShortCode: "TF", iban: "DE00TEST", bic: "TESTBIC", accountHolder: "Testfirma", paymentTermDays: 14 }),
}));

assertTestDatabase(process.env.DATABASE_URL!);
const RUN = Date.now();

const receipt = (tag: string, status: "BOOKED" | "INBOX" = "BOOKED") =>
  db.receipt.create({
    data: { status, supplierName: `Bahn ${tag}`, receiptDate: new Date("2020-01-12"), netAmount: 100, taxAmount: 7, grossAmount: 107, taxRate: 7, skr03Account: "4673", fileName: "x.pdf", filePath: "", mimeType: "application/pdf", fileSize: 1, fileSha256: `weiter-${RUN}-${tag}` },
  });

const draft = (receiptId?: string): DocumentDraft => ({
  type: "INVOICE", customerId: null, buyer: { ...EMPTY_BUYER, name: "Kunde Weiter" }, templateId: null, issueDate: "2020-02-01", serviceDateStart: "2020-01-12", serviceDateEnd: "", dueDate: "2099-12-31", validUntil: "",
  subject: "", introText: "", closingText: "", items: [{ ...newItem("19"), title: "Fahrtkosten", unitPrice: "100,00", receiptId }], leitwegId: "", buyerReference: "", purchaseOrderReference: "", salesOrderReference: "", contractReference: "",
  paymentTermsText: "", paymentMeansCode: "58", paymentReference: "", taxExemptionReason: "", structure: null, language: "DE", addressForm: "SIE",
});
const save = async (id: string | null, d: DocumentDraft) => {
  const r = await saveDocument(id, d);
  if (!r.ok) throw new Error(r.message);
  return r.data!.id;
};
const offered = async (id: string, exclude?: string) => (await listBillableReceipts(exclude)).some((r) => r.id === id);

describe("Beleg weiterberechnen", () => {
  it("bietet nur verbuchte Belege an, sperrt den zweiten Entwurf und gibt den Beleg nach dem Entfernen frei", async () => {
    const [r, open] = [await receipt("a"), await receipt("offen", "INBOX")];
    expect(await offered(r.id)).toBe(true);
    expect(await offered(open.id)).toBe(false);

    const id = await save(null, draft(r.id));
    expect(await offered(r.id)).toBe(false);
    expect(await offered(r.id, id)).toBe(true); // im eigenen Entwurf weiter bekannt
    await save(id, draft(r.id)); // erneut speichern geht

    const second = await saveDocument(null, draft(r.id));
    expect(second.ok).toBe(false);
    expect(second.message).toContain("Kunde Weiter");

    await save(id, draft());
    expect(await offered(r.id)).toBe(true);
  });

  it("nach dem Storno wieder frei, die korrigierte Rechnung übernimmt den Bezug nur, wenn er noch frei ist", async () => {
    const r = await receipt("b");
    const id = await save(null, draft(r.id));
    await db.document.update({ where: { id }, data: { number: `WB-${RUN}`, status: "OPEN", finalizedAt: new Date() } });
    expect((await createCancellation(id)).ok).toBe(true);
    expect(await invoicesForReceipts([r.id])).toEqual([]);

    const corrected = await createCorrectedInvoice(id);
    if (!corrected.ok) throw new Error(corrected.message);
    expect((await invoicesForReceipts([r.id])).map((x) => x.id)).toEqual([corrected.data!.id]);

    await db.document.delete({ where: { id: corrected.data!.id } });
    const other = await save(null, draft(r.id));
    const again = await createCorrectedInvoice(id);
    if (!again.ok) throw new Error(again.message);
    expect((await invoicesForReceipts([r.id])).map((x) => x.id)).toEqual([other]);
  });
});
