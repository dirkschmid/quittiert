import { describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { createCancellation, createCorrectedInvoice } from "../actions";
import { createLegacyDocument } from "../legacy-core";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));
// Nummern nur als Stub: die echten Zähler gehören numbering.test
vi.mock("@/lib/numbering", async (orig) => ({ ...(await orig<typeof import("@/lib/numbering")>()), allocateDocumentNumber: vi.fn(async (_tx: unknown, type: string) => `STUB-${type}-${Date.now()}-${Math.random()}`) }));
vi.mock("@/features/settings/queries", async (orig) => ({
  ...(await orig<typeof import("@/features/settings/queries")>()),
  getCompanySettings: async () => ({ isSmallBusiness: false, companyName: "Testfirma", companyShortCode: "TF", iban: "DE00TEST", bic: "TESTBIC", accountHolder: "Testfirma", paymentTermDays: 14 }),
}));

/** Storno mit Ausweg: korrigierte Rechnung als Entwurf mit allen Positionen. */
assertTestDatabase(process.env.DATABASE_URL!);

const RUN = Date.now();
const idOf = (r: Awaited<ReturnType<typeof createCorrectedInvoice>>) => {
  if (!r.ok || !r.data) throw new Error(r.message);
  return r.data.id;
};
const pdf = new TextEncoder().encode(`%PDF-1.4 Korrektur ${RUN}`);

async function invoice(tag: string) {
  const c = await db.customer.create({ data: { customerNumber: `K-KO-${RUN}-${tag}`, type: "COMPANY", companyName: `Korrektur-Kunde ${tag}` } });
  const r = await createLegacyDocument(
    {
      type: "INVOICE",
      number: `KO${RUN}-${tag}`,
      issueDate: "2026-11-02",
      serviceDate: "2026-11-01",
      // Fälligkeit in der Zukunft: Der Menüzähler-Test zählt parallel überfällige Rechnungen
      dueDate: "2099-12-31",
      status: "OPEN",
      paidAt: "",
      subject: "Relaunch Website",
      customerId: c.id,
      itemsText: "Konzeption | 2 | h | 100,00 | Workshop\nGestaltung | 3 | h | 90,00",
      bankOnOriginal: true,
    },
    pdf,
  );
  if (!r.ok || !r.data) throw new Error(r.message);
  return r.data.id;
}

describe("Korrigierte Rechnung nach Storno", () => {
  it("nur für stornierte Rechnungen", async () => {
    const id = await invoice("a");
    const r = await createCorrectedInvoice(id);
    expect(r.ok).toBe(false);
  });

  it("legt einen Entwurf mit Kunde, Betreff und allen Positionen an, ohne Nummer, mit Bezug zur stornierten Rechnung", async () => {
    const id = await invoice("b");
    expect((await createCancellation(id)).ok).toBe(true);
    const r = await createCorrectedInvoice(id);
    expect(r.ok, r.message).toBe(true);
    const [orig, draft] = await Promise.all([
      db.document.findUniqueOrThrow({ where: { id }, include: { items: { orderBy: { position: "asc" } } } }),
      db.document.findUniqueOrThrow({ where: { id: idOf(r) }, include: { items: { orderBy: { position: "asc" } } } }),
    ]);
    expect(draft).toMatchObject({ type: "INVOICE", status: "DRAFT", number: null, finalizedAt: null, customerId: orig.customerId, subject: "Relaunch Website", sourceDocumentId: id });
    expect(draft.items.map((i) => [i.title, i.quantity.toNumber(), i.unitPrice.toNumber()])).toEqual(orig.items.map((i) => [i.title, i.quantity.toNumber(), i.unitPrice.toNumber()]));
    expect(draft.grossTotal.toNumber()).toBe(orig.grossTotal.toNumber());
    // Entwurf lässt sich bearbeiten (keine GoBD-Sperre)
    await db.document.update({ where: { id: draft.id }, data: { subject: "Relaunch Website (korrigiert)" } });
  });

  it("ein zweiter Klick öffnet denselben Entwurf statt einen neuen anzulegen", async () => {
    const id = await invoice("c");
    await createCancellation(id);
    const first = await createCorrectedInvoice(id);
    const second = await createCorrectedInvoice(id);
    expect(idOf(second)).toBe(idOf(first));
    expect(await db.document.count({ where: { sourceDocumentId: id, type: "INVOICE" } })).toBe(1);
  });
});
