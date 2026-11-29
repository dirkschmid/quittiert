import { describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { parseReportPeriod } from "@/lib/reports";
import { saveReceipt } from "@/features/receipts/actions";
import { getReceipt } from "@/features/receipts/queries";
import { recordPayment } from "@/features/payments/actions";
import { markVatReturnFiled } from "../actions";
import { filingStateFor } from "../filings";
import { loadDocuments, loadReceipts } from "../queries";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));
vi.mock("@/features/settings/queries", async (orig) => ({
  ...(await orig<typeof import("@/features/settings/queries")>()),
  getCompanySettings: async () => ({ isSmallBusiness: false, taxationMethod: "IST", vatPeriod: "MONTHLY", taxReservePercent: 0, companyName: "Testfirma" }),
}));

/** Abgegebene Voranmeldung, Rückfrage, Protokoll und Berichtigung gegen die Testdatenbank (eigenes, leeres Jahr). */
assertTestDatabase(process.env.DATABASE_URL!);

const YEAR = 3500 + (Date.now() % 400);
const RUN = Date.now();
const code = "M03";
const period = parseReportPeriod(YEAR, code);
const state = async () => filingStateFor(period, await loadDocuments(), await loadReceipts());
const GoBD = async (p: Promise<unknown>) => {
  const e = await p.then(
    () => null,
    (x: unknown) => x,
  );
  expect(e).not.toBeNull();
  const msg = (e as { meta?: { driverAdapterError?: { cause?: { originalMessage?: string } } } }).meta?.driverAdapterError?.cause?.originalMessage ?? String(e);
  expect(msg).toMatch(/GoBD/);
};

describe("Voranmeldung als abgegeben", () => {
  it("hält die Werte fest, fragt bei Änderung nach, protokolliert und zeigt die Abweichung", async () => {
    const r = await db.receipt.create({
      data: {
        status: "BOOKED", supplierName: `Hoster ${RUN}`, receiptDate: new Date(YEAR, 2, 5, 12), grossAmount: 119, netAmount: 100, taxAmount: 19, taxRate: 19, skr03Account: "4920",
        paidAt: new Date(YEAR, 2, 6, 12), fileName: "x.pdf", filePath: "", mimeType: "application/pdf", fileSize: 1, fileSha256: `${RUN}-f1`,
      },
    });

    const first = await markVatReturnFiled(YEAR, code);
    expect(first.ok, first.message).toBe(true);
    expect((await state())!.comparison.changed).toBe(false);

    // Änderung am verbuchten Beleg im gemeldeten Monat: Rückfrage statt Speichern
    const draft = { ...(await getReceipt(r.id))!.draft, grossAmount: "238,00", netAmount: "200,00", taxAmount: "38,00" };
    const ask = await saveReceipt(r.id, draft, { book: false });
    expect(ask.ok).toBe(false);
    if (!ask.ok) expect(ask.confirm?.title).toMatch(/schon gemeldet/);
    expect((await db.receipt.findUniqueOrThrow({ where: { id: r.id } })).taxAmount!.toNumber()).toBe(19);

    const ok = await saveReceipt(r.id, draft, { book: false, confirmed: true });
    expect(ok.ok, ok.message).toBe(true);
    const log = await db.changeLog.findMany({ where: { refId: r.id } });
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ entity: "receipt", action: "update", channel: "Beleg-Formular", filedPeriod: period.label });
    expect(JSON.parse(log[0].changes)).toEqual(expect.arrayContaining([expect.objectContaining({ field: "taxAmount", from: "19.00", to: "38.00" })]));

    const s = (await state())!;
    expect(s.message).toBe(`${period.label}: 19,00 € Vorsteuer mehr als gemeldet. Korrigierte Voranmeldung nötig.`);
    expect(s.comparison.entries).toEqual([expect.objectContaining({ kind: "geändert", before: 19, after: 38 })]);

    // Berichtigung: neue Version, danach wieder im Einklang
    const second = await markVatReturnFiled(YEAR, code);
    expect(second.ok && second.data?.version).toBe(2);
    expect((await state())!.comparison.changed).toBe(false);

    // Abgaben und Protokoll sind unveränderbar
    const filing = await db.vatFiling.findFirstOrThrow({ where: { periodKey: period.key } });
    await GoBD(db.vatFiling.update({ where: { id: filing.id }, data: { label: "x" } }));
    await GoBD(db.vatFiling.delete({ where: { id: filing.id } }));
    await GoBD(db.changeLog.delete({ where: { id: log[0].id } }));
  });

  it("Zahlung bei Ist-Versteuerung im gemeldeten Monat: Rückfrage, dann Protokoll", async () => {
    const doc = await db.document.create({
      data: { type: "INVOICE", status: "OPEN", number: `FIL-${RUN}`, finalizedAt: new Date(), issueDate: new Date(YEAR, 1, 20, 12), netTotal: 1000, taxTotal: 190, grossTotal: 1190 },
    });
    const input = { amount: "1190", paymentDate: `${YEAR}-03-10`, method: "BANK_TRANSFER", note: "" };
    const ask = await recordPayment(doc.id, input);
    expect(ask.ok).toBe(false);
    if (!ask.ok) expect(ask.confirm).toBeDefined();
    expect(await db.payment.count({ where: { documentId: doc.id } })).toBe(0);
    const ok = await recordPayment(doc.id, input, { confirmed: true });
    expect(ok.ok, ok.message).toBe(true);
    expect(await db.changeLog.findMany({ where: { refId: doc.id } })).toEqual([expect.objectContaining({ entity: "payment", action: "create", filedPeriod: period.label })]);
    // Außerhalb gemeldeter Zeiträume keine Rückfrage
    expect((await recordPayment(doc.id, { ...input, amount: "1", paymentDate: `${YEAR}-05-10` })).ok).toBe(true);
  });
});
