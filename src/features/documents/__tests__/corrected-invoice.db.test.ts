import { describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { convertQuoteToInvoice, createCancellation, createCorrectedInvoice, deleteDraft } from "../actions";
import { createDownPaymentInvoice } from "../installment-actions";
import { getDocument, listDocuments } from "../queries";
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
      items: [
        { title: "Konzeption", description: "Workshop", quantity: "2", quantityMax: "", unitCode: "HUR", unitPrice: "100,00", taxRate: "19", estimate: false },
        { title: "Gestaltung", description: "", quantity: "3", quantityMax: "", unitCode: "HUR", unitPrice: "90,00", taxRate: "19", estimate: false },
      ],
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
    expect(draft).toMatchObject({ type: "INVOICE", status: "DRAFT", number: null, finalizedAt: null, customerId: orig.customerId, subject: "Relaunch Website", sourceDocumentId: id, correctsId: id });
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

  async function billedQuote(tag: string) {
    const c = await db.customer.create({ data: { customerNumber: `K-KA-${RUN}-${tag}`, companyName: `Angebotskunde ${tag}` } });
    const q = await db.document.create({
      data: { type: "QUOTE", status: "OPEN", customerId: c.id, buyerName: "x", netTotal: 1000, taxTotal: 190, grossTotal: 1190, items: { create: [{ position: 1, title: "Website", quantity: 1, unitCode: "LS", unitPrice: 1000, taxRate: 19, taxCategory: "S", lineNet: 1000 }] } },
    });
    await db.document.update({ where: { id: q.id }, data: { number: `KA-${RUN}-${tag}`, finalizedAt: new Date() } });
    const inv = idOf(await convertQuoteToInvoice(q.id));
    await db.document.update({ where: { id: inv }, data: { number: `KAR-${RUN}-${tag}`, finalizedAt: new Date(), status: "CANCELLED" } });
    return { quote: q.id, inv };
  }

  it("bleibt am Angebot: Dort zählt die Korrektur als abgerechnet, mit Verweis auf die stornierte Rechnung", async () => {
    const { quote, inv } = await billedQuote("d");
    const fixed = idOf(await createCorrectedInvoice(inv));
    const doc = (await getDocument(fixed))!;
    expect([doc.source?.id, doc.corrects?.id]).toEqual([quote, inv]);
    expect((await getDocument(inv))!.reissued?.id).toBe(fixed);
    expect((await listDocuments("QUOTE")).find((x) => x.id === quote)?.convertedTo?.id).toBe(fixed);
    expect(await createDownPaymentInvoice(quote, null, { label: "", kind: "amount", value: 100 })).toMatchObject({ ok: false });
    // Auch festgeschrieben gibt es keine zweite Korrektur
    await db.document.update({ where: { id: fixed }, data: { number: `KAK-${RUN}`, finalizedAt: new Date(), status: "OPEN" } });
    expect(idOf(await createCorrectedInvoice(inv))).toBe(fixed);
    // Korrektur der Korrektur hängt weiter am Angebot
    await db.document.update({ where: { id: fixed }, data: { status: "CANCELLED" } });
    expect(await db.document.findUniqueOrThrow({ where: { id: idOf(await createCorrectedInvoice(fixed)) } })).toMatchObject({ sourceDocumentId: quote, correctsId: fixed });
    // Die erste Rechnung kennt die neueste Korrektur und legt keine zweite daneben an
    const newest = idOf(await createCorrectedInvoice(inv));
    expect(newest).toBe(idOf(await createCorrectedInvoice(fixed)));
    expect((await getDocument(inv))!.reissued?.id).toBe(newest);
  });

  it("korrigierte Korrektur ist storniert: Die nächste setzt an ihr an, die Liste zeigt sie", async () => {
    const id = await invoice("f");
    await createCancellation(id);
    const first = idOf(await createCorrectedInvoice(id));
    expect((await listDocuments("INVOICE")).find((x) => x.id === id)?.convertedTo?.id).toBe(first);
    await db.document.update({ where: { id: first }, data: { number: `KF-${RUN}`, finalizedAt: new Date(), status: "CANCELLED" } });
    const next = idOf(await createCorrectedInvoice(id));
    expect(await db.document.findUniqueOrThrow({ where: { id: next } })).toMatchObject({ correctsId: first });
  });

  it("warnt, wenn das Angebot nach dem Storno schon neu abgerechnet wurde", async () => {
    const { quote, inv } = await billedQuote("e");
    expect((await convertQuoteToInvoice(quote)).ok).toBe(true);
    expect(await createCorrectedInvoice(inv)).toMatchObject({ ok: true, message: expect.stringContaining("schon durch andere Rechnungen") });
  });

  describe("Zeiten der stornierten Rechnung", () => {
    async function billedHours(tag: string) {
      const id = await invoice(tag);
      const { customerId } = await db.document.findUniqueOrThrow({ where: { id } });
      const base = { customerId: customerId!, date: new Date(2026, 10, 1, 12), durationMinutes: 60, hourlyRate: 100, invoiced: true, invoiceId: id };
      const a = await db.timeEntry.create({ data: { ...base, description: "Workshop" } });
      const b = await db.timeEntry.create({ data: { ...base, description: "Gestaltung" } });
      return { id, customerId: customerId!, a: a.id, b: b.id };
    }
    const holders = async (...ids: string[]) => Promise.all(ids.map(async (id) => { const e = await db.timeEntry.findUniqueOrThrow({ where: { id } }); return e.invoiced ? e.invoiceId : null; }));

    it("die Korrektur belegt sie wieder, Löschen des Entwurfs gibt sie frei, die nächste Korrektur belegt sie erneut", async () => {
      const { id, a, b } = await billedHours("g");
      await createCancellation(id);
      expect(await holders(a, b)).toEqual([null, null]);
      const r = await createCorrectedInvoice(id);
      expect(r.message).toContain("gelten wieder als abgerechnet (2 Einträge)");
      expect(await holders(a, b)).toEqual([idOf(r), idOf(r)]);
      await deleteDraft(idOf(r));
      expect(await holders(a, b)).toEqual([null, null]);
      const again = idOf(await createCorrectedInvoice(id));
      expect(await holders(a, b)).toEqual([again, again]);
      // Auch die Korrektur storniert: Die nächste übernimmt sie von ihr
      await db.document.update({ where: { id: again }, data: { number: `KZ-${RUN}`, finalizedAt: new Date(), status: "OPEN" } });
      expect((await createCancellation(again)).ok).toBe(true);
      expect(await holders(a, b)).toEqual([null, null]);
      const next = idOf(await createCorrectedInvoice(id));
      expect(await holders(a, b)).toEqual([next, next]);
    });

    it("lässt Zeiten in einer anderen Rechnung dort und warnt; nicht abrechenbar gestellte bleiben frei", async () => {
      const { id, customerId, a, b } = await billedHours("h");
      await createCancellation(id);
      const other = await db.document.create({ data: { type: "INVOICE", status: "DRAFT", customerId, buyerName: "x", netTotal: 0, taxTotal: 0, grossTotal: 0 } });
      await db.timeEntry.update({ where: { id: a }, data: { invoiced: true, invoiceId: other.id } });
      await db.timeEntry.update({ where: { id: b }, data: { billable: false } });
      const r = await createCorrectedInvoice(id);
      expect(r).toMatchObject({ ok: true, data: { warn: true }, message: expect.stringContaining("Ein Zeiteintrag daraus steht inzwischen in einer anderen Rechnung") });
      expect(await holders(a, b)).toEqual([other.id, null]);
    });
  });
});
