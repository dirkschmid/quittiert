import { describe, expect, it } from "vitest";
import { addDays } from "@/lib/dates";
import { applyCustomer } from "../draft-customer";
import { newDraft } from "../new-draft";
import type { EditorContext, EditorCustomer } from "../queries";

const ctx = { company: { isSmallBusiness: false, paymentTermDays: 14 }, templates: [], projects: [{ id: "p1", customerId: "k1" }], services: [], billableReceipts: [], conditionBlocks: [] } as unknown as EditorContext;
const customer = (p: Partial<EditorCustomer> = {}) =>
  ({ id: "k1", customerNumber: "K-1", type: "COMPANY", companyName: "Muster GmbH", contactName: "Anna Muster", street: "Weg 1", zip: "12345", city: "Berlin", countryCode: "DE", vatId: null, email: "a@example.com", leitwegId: null, buyerReference: null, paymentTermDays: 30, language: "DE", reverseCharge: false, ...p }) as EditorCustomer;

describe("Kunde in einen Entwurf übernehmen", () => {
  it("trägt Anschrift, Nummer und das Zahlungsziel des Kunden ein", () => {
    const d = applyCustomer(newDraft("INVOICE", ctx), customer(), ctx);
    expect(d.customerId).toBe("k1");
    expect(d.buyer).toMatchObject({ name: "Muster GmbH", contact: "Anna Muster", city: "Berlin", customerNumber: "K-1" });
    expect(d.dueDate).toBe(addDays(d.issueDate, 30));
  });

  it("stellt auf Reverse Charge um und bei einem anderen Kunden wieder zurück", () => {
    const rc = applyCustomer(newDraft("INVOICE", ctx), customer({ reverseCharge: true, language: "EN" }), ctx);
    expect(rc.language).toBe("EN");
    expect(rc.items[0]).toMatchObject({ taxRate: "0", taxCategory: "AE" });
    expect(applyCustomer(rc, customer({ id: "k2" }), ctx).items[0]).toMatchObject({ taxRate: "19", taxCategory: "S" });
  });

  it("behält ein Projekt nur, wenn es zum Kunden gehört", () => {
    const d = { ...newDraft("INVOICE", ctx), projectId: "p1" };
    expect(applyCustomer(d, customer(), ctx).projectId).toBe("p1");
    expect(applyCustomer(d, customer({ id: "k2" }), ctx).projectId).toBeNull();
  });
});
