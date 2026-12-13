import { describe, expect, it, onTestFinished, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { closeYear, reopenYear, setYearCheck } from "../year-close-actions";
import { loadOpenItems, loadYearClose } from "../year-close";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));
vi.mock("@/features/settings/queries", async (orig) => ({
  ...(await orig<typeof import("@/features/settings/queries")>()),
  getCompanySettings: async () => ({ isSmallBusiness: true, taxationMethod: "IST", vatPeriod: "MONTHLY", taxReservePercent: 0, companyName: "Testfirma" }),
}));

/** Jahresabschluss gegen die Testdatenbank, in einem eigenen leeren Jahr. */
assertTestDatabase(process.env.DATABASE_URL!);
// Gültiger Bereich der Aktionen (2000 bis 2100), weit weg von echten Jahren
const YEAR = 2040 + (Date.now() % 60);
const RUN = Date.now();
const day = (m: number, d: number) => new Date(YEAR, m - 1, d, 12);

async function invoice(tag: string, issue: Date, gross: number, extra: Record<string, unknown> = {}) {
  const draft = await db.document.create({
    data: { type: "INVOICE", status: "DRAFT", issueDate: issue, dueDate: new Date(issue.getTime() + 14 * 86_400_000), buyerName: `Kunde ${tag}`, netTotal: gross, taxTotal: 0, grossTotal: gross, smallBusiness: true,
      items: { create: [{ position: 1, title: "Leistung", quantity: 1, unitCode: "C62", unitPrice: gross, taxRate: 0, taxCategory: "E", lineNet: gross }] } },
  });
  return db.document.update({ where: { id: draft.id }, data: { status: "OPEN", number: `JA-${RUN}-${tag}`, finalizedAt: issue, ...extra } });
}

describe("Jahresabschluss", () => {
  it("Checkliste aus den Daten, Abhaken, Abschließen nur wenn alles erledigt ist", async () => {
    await db.yearClose.deleteMany({ where: { year: YEAR } });
    await db.receipt.deleteMany({ where: { status: { in: ["INBOX", "CLARIFY"] }, receiptDate: { gte: day(1, 1), lte: day(12, 31) } } });
    await db.document.deleteMany({ where: { status: "DRAFT", issueDate: { gte: day(1, 1), lte: day(12, 31) } } });
    // Ein Beleg im Vorjahr: Das Testjahr ist nie das erste Jahr, egal welche Daten andere Tests hinterlassen haben
    // (sonst kommt die Frage nach Geräten aus Privatbesitz dazu)
    const before = await db.receipt.create({ data: { status: "BOOKED", supplierName: `Vorjahr ${RUN}`, receiptDate: new Date(YEAR - 1, 5, 1, 12), fileName: "x.pdf", filePath: "", mimeType: "application/pdf", fileSize: 1, fileSha256: `${RUN}-vorjahr` } });
    onTestFinished(() => db.receipt.delete({ where: { id: before.id } }).then(() => {}));
    const r = await db.receipt.create({ data: { status: "INBOX", supplierName: `Lieferant ${RUN}`, receiptDate: day(6, 1), fileName: "x.pdf", filePath: "", mimeType: "application/pdf", fileSize: 1, fileSha256: `${RUN}-ja` } });
    const draft = await db.document.create({ data: { type: "INVOICE", status: "DRAFT", issueDate: day(12, 20), buyerName: "Entwurf", netTotal: 0, taxTotal: 0, grossTotal: 0 } });

    let s = await loadYearClose(YEAR);
    expect(s.smallBusiness).toBe(true);
    expect(s.checks.find((c) => c.id === "vat")).toBeUndefined();
    expect(s.checks.filter((c) => !c.done).map((c) => c.id)).toEqual(["complete", "receipts", "drafts", "private", "open-items"]);
    expect((await closeYear(YEAR)).ok).toBe(false);

    await db.receipt.delete({ where: { id: r.id } });
    await db.document.delete({ where: { id: draft.id } });
    expect((await setYearCheck(YEAR, "complete", true)).ok).toBe(true);
    expect((await setYearCheck(YEAR, "private", true)).ok).toBe(true);
    expect((await setYearCheck(YEAR, "open-items", true)).ok).toBe(true);
    s = await loadYearClose(YEAR);
    expect(s.allDone).toBe(true);

    expect((await closeYear(YEAR)).ok).toBe(true);
    expect((await loadYearClose(YEAR)).closedAt).not.toBeNull();
    expect((await reopenYear(YEAR)).ok).toBe(true);
    expect((await loadYearClose(YEAR)).closedAt).toBeNull();
    expect((await setYearCheck(YEAR, "private", false)).ok).toBe(true);
    expect((await loadYearClose(YEAR)).allDone).toBe(false);
  });

  it("Offene Posten aus Rechnungen, Zahlungen und Stornos", async () => {
    const paidLater = await invoice("a", day(12, 1), 1000);
    await db.payment.create({ data: { documentId: paidLater.id, paymentDate: new Date(YEAR + 1, 0, 10, 12), amount: 1000 } });
    const partly = await invoice("b", day(12, 5), 600);
    await db.payment.create({ data: { documentId: partly.id, paymentDate: day(12, 20), amount: 200 } });
    const cancelled = await invoice("c", day(12, 6), 300);
    await db.document.create({ data: { type: "CANCELLATION", status: "OPEN", number: `JA-${RUN}-c-st`, issueDate: day(12, 9), finalizedAt: day(12, 9), buyerName: "Kunde c", netTotal: -300, taxTotal: 0, grossTotal: -300, sourceDocumentId: cancelled.id } });

    const o = await loadOpenItems(`${YEAR}-12-31`);
    const mine = o.receivables.filter((i) => i.number.startsWith(`JA-${RUN}`));
    expect(mine.map((i) => [i.number.split("-").pop(), i.open])).toEqual([["a", 1000], ["b", 400]]);
  });
});
