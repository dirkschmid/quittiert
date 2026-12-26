import { describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { loadDocumentXml } from "../files";
import { createLegacyDocument } from "../legacy-core";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));
vi.mock("@/lib/numbering", async (orig) => ({ ...(await orig<typeof import("@/lib/numbering")>()), allocateDocumentNumber: vi.fn(async (_tx: unknown, type: string) => `STUB-${type}-${Date.now()}`) }));
// Vollständige Verkäuferdaten, damit nur die Käuferseite den Ausschlag gibt
vi.mock("@/features/settings/queries", async (orig) => ({
  ...(await orig<typeof import("@/features/settings/queries")>()),
  getCompanySettings: async () => ({
    isSmallBusiness: false, companyName: "Testfirma GmbH", ownerName: "Alex Muster", street: "Teststraße 1", zip: "10115", city: "Berlin", countryCode: "DE",
    vatId: "DE123456789", taxNumber: "30/123/45678", email: "rechnung@testfirma.de", phone: "+49 30 123456",
    iban: "DE89 3704 0044 0532 0130 00", bic: "COBADEFFXXX", accountHolder: "Testfirma GmbH", companyShortCode: "TF", paymentTermDays: 14,
  }),
}));

/** Normale Firmenkunden ohne Leitweg-ID und ohne Käuferreferenz bekommen trotzdem eine XRechnung. */
assertTestDatabase(process.env.DATABASE_URL!);

const RUN = Date.now();

describe("XRechnung ohne Leitweg-ID", () => {
  it("nimmt die Kundennummer als Käuferreferenz und liefert die XML", async () => {
    const c = await db.customer.create({
      data: { customerNumber: `K-BR-${RUN}`, type: "COMPANY", companyName: "Muster GmbH", street: "Hafenstraße 8", zip: "20457", city: "Hamburg", email: "rechnung@muster.de" },
    });
    const r = await createLegacyDocument(
      { type: "INVOICE", number: `BR${RUN}`, issueDate: "2026-11-02", serviceDate: "2026-11-01", dueDate: "2099-12-31", status: "OPEN", paidAt: "", subject: "", customerId: c.id, items: [{ title: "Gestaltung", description: "", quantity: "2", quantityMax: "", unitCode: "HUR", unitPrice: "90,00", taxRate: "19", estimate: false }], bankOnOriginal: true },
      new TextEncoder().encode(`%PDF-1.4 BT10 ${RUN}`),
    );
    expect(r.ok, r.message).toBe(true);
    if (!r.ok || !r.data) return;
    const doc = await db.document.findUniqueOrThrow({ where: { id: r.data.id } });
    expect([doc.leitwegId ?? "", doc.buyerReference ?? ""]).toEqual(["", ""]);

    const xml = await loadDocumentXml(r.data.id, { archive: false });
    expect(xml.ok, xml.ok ? "" : JSON.stringify(xml)).toBe(true);
    if (!xml.ok) return;
    expect(new TextDecoder().decode(xml.data)).toContain(`<cbc:BuyerReference>K-BR-${RUN}</cbc:BuyerReference>`);
  });
});
