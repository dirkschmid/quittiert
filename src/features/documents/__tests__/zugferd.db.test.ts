import { describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { parseEInvoice } from "@/lib/einvoice";
import { extractEInvoice } from "@/lib/server/einvoice-extract";
import { assertTestDatabase } from "@/test/test-db";
import { GET as versandpaket } from "@/app/api/dokumente/[id]/versandpaket/route";
import { finalizeDocument } from "../actions";
import { loadDocumentPdf } from "../files";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));
vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), connection: async () => {} }));
vi.mock("@/lib/numbering", async (orig) => ({ ...(await orig<typeof import("@/lib/numbering")>()), allocateDocumentNumber: vi.fn(async (_tx: unknown, type: string) => `ZF-${type}-${Date.now()}-${Math.round(Math.random() * 1e6)}`) }));
vi.mock("@/features/settings/queries", async (orig) => ({
  ...(await orig<typeof import("@/features/settings/queries")>()),
  getCompanySettings: async () => ({
    isSmallBusiness: false, companyName: "Testfirma GmbH", ownerName: "Alex Muster", street: "Teststraße 1", zip: "10115", city: "Berlin", countryCode: "DE",
    vatId: "DE123456789", taxNumber: "30/123/45678", email: "rechnung@testfirma.de", phone: "+49 30 123456",
    iban: "DE89 3704 0044 0532 0130 00", bic: "COBADEFFXXX", accountHolder: "Testfirma GmbH", companyShortCode: "TF", paymentTermDays: 14, quoteValidityDays: 30, defaultTaxRate: 19,
  }),
}));

/** Festschreiben archiviert die Rechnung als ZUGFeRD-PDF; das Versandpaket legt die XRechnung nur noch für Behörden bei. */
assertTestDatabase(process.env.DATABASE_URL!);
const RUN = Date.now();

async function invoice(tag: string, leitwegId: string | null = null) {
  const c = await db.customer.create({ data: { customerNumber: `K-ZF-${RUN}-${tag}`, type: "COMPANY", companyName: `ZUGFeRD-Kunde ${tag}`, street: "Hafenstraße 8", zip: "20457", city: "Hamburg", email: "rechnung@kunde.example" } });
  const d = await db.document.create({
    data: {
      type: "INVOICE", status: "DRAFT", issueDate: new Date("2026-12-04T12:00:00Z"), dueDate: new Date("2026-12-18T12:00:00Z"), serviceDateStart: new Date("2026-11-30T12:00:00Z"),
      customerId: c.id, buyerName: c.companyName!, buyerStreet: "Hafenstraße 8", buyerZip: "20457", buyerCity: "Hamburg", buyerCountryCode: "DE", buyerEmail: "rechnung@kunde.example", buyerCustomerNumber: c.customerNumber, leitwegId,
      subject: `Gestaltung ${tag}`, netTotal: 1000, taxTotal: 190, grossTotal: 1190,
      items: { create: [{ position: 1, title: "Gestaltung", quantity: 10, unitCode: "HUR", unitPrice: 100, taxRate: 19, taxCategory: "S", lineNet: 1000 }] },
    },
  });
  const r = await finalizeDocument(d.id);
  expect(r.ok, r.message).toBe(true);
  return db.document.findUniqueOrThrow({ where: { id: d.id } });
}

const zipNames = async (res: Response) => (res.headers.get("X-Package-Contents") ?? "").split(", ");

describe("ZUGFeRD beim Festschreiben", () => {
  it("archiviert die Rechnung als PDF mit eingebetteter E-Rechnung", async () => {
    const doc = await invoice("a");
    expect(doc.archivedPdfZugferd).toBe(true);
    expect(doc.archivedXmlSha256).toBeTruthy();

    const pdf = await loadDocumentPdf(doc.id);
    if (!pdf.ok) throw new Error(pdf.error);
    const extracted = await extractEInvoice(pdf.data, "application/pdf");
    expect(extracted?.fileName).toBe("factur-x.xml");
    const e = parseEInvoice(extracted!.xml);
    expect(e).toMatchObject({ syntax: "CII", number: doc.number, totals: { payable: 1190 } });

    // Versandpaket: nur die PDF, sie ist schon die E-Rechnung
    expect(await zipNames(await versandpaket(new Request("http://x") as never, { params: Promise.resolve({ id: doc.id }) }))).toEqual([`${doc.number}.pdf`]);
  }, 60_000);

  it("Behörde mit Leitweg-ID: Paket mit ZUGFeRD-PDF und XRechnung", async () => {
    const doc = await invoice("b", "991-12345-67");
    expect(doc.archivedPdfZugferd).toBe(true);
    expect(await zipNames(await versandpaket(new Request("http://x") as never, { params: Promise.resolve({ id: doc.id }) }))).toEqual([`${doc.number}.pdf`, `${doc.number}.xml`]);
  }, 60_000);
});
